import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import { shell } from 'electron';
import type { DirectoryEntry, DirectoryPreview, DriveInfo } from '../shared/types';
import { recordDirectoryVisit, topDirectories } from './db';
import { getSettings } from './settings';

const pExec = promisify(exec);

// ---------- Directory listing ----------

export async function listDirectory(dirPath: string, includeHidden = false): Promise<DirectoryEntry[]> {
  let entries: fs.Dirent[];
  try {
    entries = await fsp.readdir(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: DirectoryEntry[] = [];
  for (const e of entries) {
    if (!includeHidden && e.name.startsWith('.')) continue;
    const full = path.join(dirPath, e.name);
    out.push({
      path: full,
      name: e.name,
      isDirectory: e.isDirectory(),
      isHidden: e.name.startsWith('.'),
      isProject: false,
    });
  }
  out.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name, ['he', 'en'], { numeric: true });
  });
  // Mark projects for top-level directories
  await Promise.all(
    out
      .filter((e) => e.isDirectory)
      .slice(0, 50)
      .map(async (e) => {
        const kind = await detectProjectKind(e.path);
        if (kind) {
          e.isProject = true;
          e.projectKind = kind;
        }
      }),
  );
  return out;
}

// ---------- Project detection ----------

async function fileExists(p: string): Promise<boolean> {
  try {
    await fsp.access(p);
    return true;
  } catch {
    return false;
  }
}

export async function detectProjectKind(dir: string): Promise<DirectoryEntry['projectKind'] | undefined> {
  const checks: Array<[DirectoryEntry['projectKind'], string[]]> = [
    ['node', ['package.json']],
    ['python', ['pyproject.toml', 'requirements.txt', 'Pipfile', 'setup.py']],
    ['rust', ['Cargo.toml']],
    ['go', ['go.mod']],
    ['dotnet', ['*.csproj', '*.sln', '*.fsproj']],
    ['java', ['pom.xml', 'build.gradle', 'build.gradle.kts']],
  ];
  for (const [kind, files] of checks) {
    for (const f of files) {
      if (f.includes('*')) {
        try {
          const list = await fsp.readdir(dir);
          const re = new RegExp('^' + f.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$');
          if (list.some((n) => re.test(n))) return kind;
        } catch {
          // ignore
        }
      } else if (await fileExists(path.join(dir, f))) {
        return kind;
      }
    }
  }
  return undefined;
}

// ---------- Preview ----------

export async function getPreview(dirPath: string): Promise<DirectoryPreview> {
  const preview: DirectoryPreview = { path: dirPath, topEntries: [] };
  try {
    const stat = await fsp.stat(dirPath);
    preview.modifiedAt = stat.mtimeMs;
  } catch {
    return preview;
  }
  preview.topEntries = (await listDirectory(dirPath, false)).slice(0, 12);
  preview.projectKind = await detectProjectKind(dirPath);

  // README
  try {
    const list = await fsp.readdir(dirPath);
    const readme = list.find((n) => /^readme(\.|$)/i.test(n));
    if (readme) {
      const content = await fsp.readFile(path.join(dirPath, readme), 'utf8');
      preview.readmeSnippet = content.split('\n').slice(0, 8).join('\n').slice(0, 600);
    }
  } catch {
    // no readme
  }

  // git status (best-effort)
  try {
    const gitDir = path.join(dirPath, '.git');
    if (await fileExists(gitDir)) {
      const head = await fsp.readFile(path.join(gitDir, 'HEAD'), 'utf8');
      const m = /ref:\s*refs\/heads\/(.+)/.exec(head.trim());
      if (m) preview.gitBranch = m[1];
      try {
        const { stdout: porcelain } = await pExec('git status --porcelain=v2 --branch', {
          cwd: dirPath,
          maxBuffer: 4 * 1024 * 1024,
          timeout: 1500,
        });
        let modified = 0;
        let staged = 0;
        let untracked = 0;
        let ahead = 0;
        let behind = 0;
        for (const line of porcelain.split(/\r?\n/)) {
          if (line.startsWith('# branch.ab')) {
            const ab = /\+(\d+)\s+-(\d+)/.exec(line);
            if (ab) {
              ahead = Number(ab[1]);
              behind = Number(ab[2]);
            }
          } else if (line.startsWith('?')) {
            untracked++;
          } else if (line.startsWith('1') || line.startsWith('2')) {
            const cols = line.split(' ');
            const xy = cols[1] ?? '..';
            if (xy[0] !== '.') staged++;
            if (xy[1] !== '.') modified++;
          }
        }
        preview.gitStatus = { modified, staged, untracked, ahead, behind };
      } catch {
        // git CLI missing or repo broken
      }
    }
  } catch {
    // ignore
  }

  return preview;
}

// ---------- Drives ----------

export async function listDrives(): Promise<DriveInfo[]> {
  if (process.platform !== 'win32') {
    return [{ letter: '/', label: 'root', freeBytes: 0, totalBytes: 0 }];
  }
  try {
    const { stdout } = await pExec(
      'wmic logicaldisk get caption,volumename,freespace,size /format:csv',
      { maxBuffer: 4 * 1024 * 1024 },
    );
    const lines = stdout.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('Node'));
    const out: DriveInfo[] = [];
    for (const line of lines) {
      const cols = line.split(',');
      if (cols.length < 5) continue;
      const caption = cols[1];
      const free = Number(cols[2]) || 0;
      const size = Number(cols[3]) || 0;
      const label = cols[4] || '';
      if (caption && /^[A-Z]:$/.test(caption)) {
        out.push({ letter: caption, label: label || caption, freeBytes: free, totalBytes: size });
      }
    }
    out.sort((a, b) => a.letter.localeCompare(b.letter));
    return out;
  } catch {
    return [{ letter: 'C:', label: 'C:', freeBytes: 0, totalBytes: 0 }];
  }
}

// ---------- Search (frecency + indexed) ----------

interface IndexEntry {
  path: string;
  name: string;
  lower: string;
  lowerName: string;
}

let indexCache: IndexEntry[] = [];
let indexerRunning = false;
let lastIndexTime = 0;

export function indexerStatus(): { running: boolean; entries: number; lastIndexAt: number } {
  return { running: indexerRunning, entries: indexCache.length, lastIndexAt: lastIndexTime };
}

export async function rebuildIndex(): Promise<void> {
  if (indexerRunning) return;
  indexerRunning = true;
  const next: IndexEntry[] = [];
  const settings = getSettings();
  const excludes = new Set(settings.indexerExcludes.map((s) => s.toLowerCase()));
  const seen = new Set<string>();
  const MAX_DEPTH = 5;
  const MAX_ENTRIES = 50000;
  try {
    for (const root of settings.indexerPaths) {
      if (!fs.existsSync(root)) continue;
      await walk(root, 0);
    }
  } finally {
    indexCache = next;
    lastIndexTime = Date.now();
    indexerRunning = false;
  }

  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > MAX_DEPTH) return;
    if (next.length >= MAX_ENTRIES) return;
    if (seen.has(dir)) return;
    seen.add(dir);
    const base = path.basename(dir).toLowerCase();
    if (excludes.has(base)) return;
    let entries: fs.Dirent[] = [];
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    next.push({ path: dir, name: path.basename(dir) || dir, lower: dir.toLowerCase(), lowerName: base });
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      const n = e.name.toLowerCase();
      if (n.startsWith('.') || excludes.has(n)) continue;
      await walk(path.join(dir, e.name), depth + 1);
      if (next.length >= MAX_ENTRIES) return;
      // Yield to event loop occasionally
      if (next.length % 500 === 0) await new Promise((r) => setImmediate(r));
    }
  }
}

// Fuzzy score: subsequence match with bonus for consecutive runs and word boundaries.
function fuzzyScore(needle: string, hay: string): number {
  if (!needle) return 1;
  const n = needle.toLowerCase();
  const h = hay.toLowerCase();
  if (h === n) return 1000;
  const idx = h.indexOf(n);
  if (idx >= 0) {
    return 500 - idx * 2 + (idx === 0 ? 50 : 0);
  }
  let i = 0;
  let score = 0;
  let prev = -2;
  let consec = 0;
  for (let j = 0; j < h.length && i < n.length; j++) {
    if (h[j] === n[i]) {
      if (prev === j - 1) {
        consec++;
        score += 8 + consec;
      } else {
        consec = 0;
        score += 4;
      }
      if (j === 0 || /[\\/_\-. ]/.test(h[j - 1])) score += 6;
      prev = j;
      i++;
    }
  }
  if (i !== n.length) return -1;
  return score - Math.max(0, h.length - n.length) * 0.1;
}

export interface DirectorySearchHit extends DirectoryEntry {
  score: number;
}

export function searchDirectories(query: string, limit = 50): DirectorySearchHit[] {
  const frecency = topDirectories(400);
  const frecencyMap = new Map<string, { score: number; visits: number; lastVisit: number }>();
  for (const f of frecency) {
    frecencyMap.set(f.path.toLowerCase(), { score: f.score, visits: f.visits, lastVisit: f.lastVisit });
  }
  if (!query.trim()) {
    return frecency.slice(0, limit).map((f) => ({
      path: f.path,
      name: f.name,
      isDirectory: true,
      isHidden: false,
      isProject: false,
      visits: f.visits,
      lastVisit: f.lastVisit,
      score: f.score,
    }));
  }
  const seen = new Set<string>();
  const hits: DirectorySearchHit[] = [];
  // First pass - frecency entries
  for (const f of frecency) {
    const s = fuzzyScore(query, f.name) * 1.5 + fuzzyScore(query, f.path);
    if (s < 0) continue;
    const boost = 1 + Math.log2(1 + f.visits) * 0.4;
    hits.push({
      path: f.path,
      name: f.name,
      isDirectory: true,
      isHidden: false,
      isProject: false,
      visits: f.visits,
      lastVisit: f.lastVisit,
      score: (s + 30) * boost,
    });
    seen.add(f.path.toLowerCase());
  }
  // Second pass - indexed entries
  for (const e of indexCache) {
    if (seen.has(e.lower)) continue;
    const s = fuzzyScore(query, e.name) * 1.5 + fuzzyScore(query, e.path);
    if (s < 0) continue;
    const f = frecencyMap.get(e.lower);
    const boost = f ? 1 + Math.log2(1 + f.visits) * 0.4 : 1;
    hits.push({
      path: e.path,
      name: e.name,
      isDirectory: true,
      isHidden: false,
      isProject: false,
      visits: f?.visits ?? 0,
      lastVisit: f?.lastVisit ?? 0,
      score: s * boost,
    });
    seen.add(e.lower);
  }
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

// ---------- Visits ----------

export function recordVisit(dirPath: string): void {
  try {
    const name = path.basename(dirPath) || dirPath;
    recordDirectoryVisit(dirPath, name);
  } catch {
    // ignore
  }
}

// ---------- Open externally ----------

export async function revealInExplorer(target: string): Promise<void> {
  try {
    shell.showItemInFolder(target);
  } catch {
    // ignore
  }
}

export async function openInEditor(target: string, editor = 'code'): Promise<void> {
  if (editor === 'code') {
    try {
      await pExec(`code "${target}"`, { timeout: 4000 });
      return;
    } catch {
      // fallback to OS open
    }
  }
  await shell.openPath(target);
}

export async function ensureDirectoryExists(dirPath: string): Promise<{ created: boolean }> {
  if (fs.existsSync(dirPath)) return { created: false };
  await fsp.mkdir(dirPath, { recursive: true });
  return { created: true };
}

export async function pathExists(target: string): Promise<{ exists: boolean; isDirectory: boolean }> {
  try {
    const s = await fsp.stat(target);
    return { exists: true, isDirectory: s.isDirectory() };
  } catch {
    return { exists: false, isDirectory: false };
  }
}

export function getHomeDir(): string {
  return os.homedir();
}

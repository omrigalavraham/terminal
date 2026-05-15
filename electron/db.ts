import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';
import { app } from 'electron';
import type {
  CommandRecord,
  NoteRecord,
  SearchHit,
  SessionRecord,
} from '../shared/types';

let db: Database.Database | null = null;

export function initDb(): Database.Database {
  if (db) return db;
  const userData = app.getPath('userData');
  fs.mkdirSync(userData, { recursive: true });
  const file = path.join(userData, 'neon-terminal.db');
  db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('foreign_keys = ON');
  migrate(db);
  return db;
}

export function getDb(): Database.Database {
  if (!db) throw new Error('DB not initialized');
  return db;
}

function migrate(d: Database.Database): void {
  d.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS commands (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      pty_id TEXT NOT NULL,
      command TEXT NOT NULL,
      output TEXT NOT NULL DEFAULT '',
      exit_code INTEGER,
      cwd TEXT NOT NULL,
      branch TEXT,
      started_at INTEGER NOT NULL,
      ended_at INTEGER,
      duration_ms INTEGER,
      pinned INTEGER NOT NULL DEFAULT 0,
      tags TEXT NOT NULL DEFAULT '',
      embedding BLOB,
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_commands_session ON commands(session_id);
    CREATE INDEX IF NOT EXISTS idx_commands_cwd ON commands(cwd);
    CREATE INDEX IF NOT EXISTS idx_commands_started ON commands(started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_commands_pinned ON commands(pinned) WHERE pinned = 1;

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      content TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '',
      command_id INTEGER,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (command_id) REFERENCES commands(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS directories (
      path TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      visits INTEGER NOT NULL DEFAULT 0,
      last_visit INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      is_project INTEGER NOT NULL DEFAULT 0,
      project_kind TEXT,
      git_branch TEXT,
      tags TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_dirs_last_visit ON directories(last_visit DESC);
    CREATE INDEX IF NOT EXISTS idx_dirs_visits ON directories(visits DESC);

    CREATE TABLE IF NOT EXISTS bookmarks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT NOT NULL,
      hotkey TEXT,
      ord INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE VIRTUAL TABLE IF NOT EXISTS commands_fts USING fts5(
      command,
      output,
      tags,
      cwd UNINDEXED,
      content='commands',
      content_rowid='id',
      tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TRIGGER IF NOT EXISTS commands_ai AFTER INSERT ON commands BEGIN
      INSERT INTO commands_fts(rowid, command, output, tags, cwd)
      VALUES (new.id, new.command, new.output, new.tags, new.cwd);
    END;

    CREATE TRIGGER IF NOT EXISTS commands_ad AFTER DELETE ON commands BEGIN
      INSERT INTO commands_fts(commands_fts, rowid, command, output, tags, cwd)
      VALUES ('delete', old.id, old.command, old.output, old.tags, old.cwd);
    END;

    CREATE TRIGGER IF NOT EXISTS commands_au AFTER UPDATE ON commands BEGIN
      INSERT INTO commands_fts(commands_fts, rowid, command, output, tags, cwd)
      VALUES ('delete', old.id, old.command, old.output, old.tags, old.cwd);
      INSERT INTO commands_fts(rowid, command, output, tags, cwd)
      VALUES (new.id, new.command, new.output, new.tags, new.cwd);
    END;

    CREATE VIRTUAL TABLE IF NOT EXISTS notes_fts USING fts5(
      content,
      tags,
      content='notes',
      content_rowid='id',
      tokenize='unicode61 remove_diacritics 2'
    );

    CREATE TRIGGER IF NOT EXISTS notes_ai AFTER INSERT ON notes BEGIN
      INSERT INTO notes_fts(rowid, content, tags) VALUES (new.id, new.content, new.tags);
    END;
    CREATE TRIGGER IF NOT EXISTS notes_ad AFTER DELETE ON notes BEGIN
      INSERT INTO notes_fts(notes_fts, rowid, content, tags) VALUES ('delete', old.id, old.content, old.tags);
    END;
    CREATE TRIGGER IF NOT EXISTS notes_au AFTER UPDATE ON notes BEGIN
      INSERT INTO notes_fts(notes_fts, rowid, content, tags) VALUES ('delete', old.id, old.content, old.tags);
      INSERT INTO notes_fts(rowid, content, tags) VALUES (new.id, new.content, new.tags);
    END;
  `);
}

// ----- Sessions -----

export function createSession(id: string, name: string): SessionRecord {
  const now = Date.now();
  getDb().prepare('INSERT INTO sessions (id, name, started_at) VALUES (?, ?, ?)').run(id, name, now);
  return { id, name, startedAt: now, endedAt: null };
}

export function endSession(id: string): void {
  getDb().prepare('UPDATE sessions SET ended_at = ? WHERE id = ?').run(Date.now(), id);
}

// ----- Commands -----

export interface SaveCommandInput {
  sessionId: string;
  ptyId: string;
  command: string;
  cwd: string;
  branch: string | null;
  startedAt: number;
}

export function saveCommand(input: SaveCommandInput): number {
  const result = getDb()
    .prepare(
      `INSERT INTO commands (session_id, pty_id, command, cwd, branch, started_at)
       VALUES (@sessionId, @ptyId, @command, @cwd, @branch, @startedAt)`,
    )
    .run(input);
  return Number(result.lastInsertRowid);
}

export interface UpdateCommandInput {
  id: number;
  output?: string;
  exitCode?: number | null;
  endedAt?: number;
}

export function updateCommand(input: UpdateCommandInput): void {
  const cur = getDb().prepare('SELECT started_at FROM commands WHERE id = ?').get(input.id) as
    | { started_at: number }
    | undefined;
  if (!cur) return;
  const duration = input.endedAt ? input.endedAt - cur.started_at : null;
  getDb()
    .prepare(
      `UPDATE commands
       SET output = COALESCE(?, output),
           exit_code = COALESCE(?, exit_code),
           ended_at = COALESCE(?, ended_at),
           duration_ms = COALESCE(?, duration_ms)
       WHERE id = ?`,
    )
    .run(input.output ?? null, input.exitCode ?? null, input.endedAt ?? null, duration, input.id);
}

export function pinCommand(id: number, pinned: boolean): void {
  getDb().prepare('UPDATE commands SET pinned = ? WHERE id = ?').run(pinned ? 1 : 0, id);
}

export function tagCommand(id: number, tags: string): void {
  getDb().prepare('UPDATE commands SET tags = ? WHERE id = ?').run(tags, id);
}

export function recentCommands(limit = 50, cwd?: string): CommandRecord[] {
  const rows = cwd
    ? getDb()
        .prepare(
          'SELECT * FROM commands WHERE cwd = ? ORDER BY started_at DESC LIMIT ?',
        )
        .all(cwd, limit)
    : getDb().prepare('SELECT * FROM commands ORDER BY started_at DESC LIMIT ?').all(limit);
  return rows.map(rowToCommand);
}

export function historyForCwd(cwd: string, limit = 30): string[] {
  const rows = getDb()
    .prepare(
      `SELECT command, MAX(started_at) AS last, COUNT(*) AS uses
       FROM commands
       WHERE cwd = ?
       GROUP BY command
       ORDER BY uses DESC, last DESC
       LIMIT ?`,
    )
    .all(cwd, limit) as { command: string }[];
  return rows.map((r) => r.command);
}

// ----- Search -----

const FTS_SAFE = /[^\p{L}\p{N}_]+/gu;

function toFtsQuery(raw: string): string {
  const tokens = raw
    .trim()
    .split(FTS_SAFE)
    .filter((t) => t.length > 0)
    .map((t) => `"${t.replace(/"/g, '""')}"*`);
  return tokens.join(' ');
}

export function searchMemory(query: string, limit = 25): SearchHit[] {
  if (!query.trim()) return [];
  const q = toFtsQuery(query);
  if (!q) return [];
  const cmdRows = getDb()
    .prepare(
      `SELECT c.id, c.command, c.cwd, c.started_at,
              snippet(commands_fts, 0, '⟦', '⟧', '…', 12) AS cmd_snip,
              snippet(commands_fts, 1, '⟦', '⟧', '…', 12) AS out_snip,
              bm25(commands_fts) AS rank
       FROM commands_fts
       JOIN commands c ON c.id = commands_fts.rowid
       WHERE commands_fts MATCH ?
       ORDER BY rank LIMIT ?`,
    )
    .all(q, limit) as Array<{
    id: number;
    command: string;
    cwd: string;
    started_at: number;
    cmd_snip: string;
    out_snip: string;
    rank: number;
  }>;
  const noteRows = getDb()
    .prepare(
      `SELECT n.id, snippet(notes_fts, 0, '⟦', '⟧', '…', 12) AS snip, n.created_at, bm25(notes_fts) AS rank
       FROM notes_fts
       JOIN notes n ON n.id = notes_fts.rowid
       WHERE notes_fts MATCH ?
       ORDER BY rank LIMIT ?`,
    )
    .all(q, limit) as Array<{ id: number; snip: string; created_at: number; rank: number }>;
  const hits: SearchHit[] = [
    ...cmdRows.map((r) => ({
      kind: 'command' as const,
      id: r.id,
      snippet: r.cmd_snip || r.command,
      cwd: r.cwd,
      when: r.started_at,
      score: -r.rank,
    })),
    ...cmdRows
      .filter((r) => r.out_snip && r.out_snip !== r.cmd_snip)
      .map((r) => ({
        kind: 'output' as const,
        id: r.id,
        snippet: r.out_snip,
        cwd: r.cwd,
        when: r.started_at,
        score: -r.rank * 0.8,
      })),
    ...noteRows.map((r) => ({
      kind: 'note' as const,
      id: r.id,
      snippet: r.snip,
      when: r.created_at,
      score: -r.rank,
    })),
  ];
  hits.sort((a, b) => b.score - a.score);
  return hits.slice(0, limit);
}

export function dbStats(): { commands: number; notes: number; sessions: number; directories: number } {
  const d = getDb();
  return {
    commands: (d.prepare('SELECT COUNT(*) AS c FROM commands').get() as { c: number }).c,
    notes: (d.prepare('SELECT COUNT(*) AS c FROM notes').get() as { c: number }).c,
    sessions: (d.prepare('SELECT COUNT(*) AS c FROM sessions').get() as { c: number }).c,
    directories: (d.prepare('SELECT COUNT(*) AS c FROM directories').get() as { c: number }).c,
  };
}

// ----- Notes -----

export function addNote(content: string, tags = '', commandId: number | null = null): number {
  const r = getDb()
    .prepare('INSERT INTO notes (content, tags, command_id, created_at) VALUES (?, ?, ?, ?)')
    .run(content, tags, commandId, Date.now());
  return Number(r.lastInsertRowid);
}

// ----- Directory frecency -----

export function recordDirectoryVisit(dirPath: string, name: string): void {
  const now = Date.now();
  const d = getDb();
  const exists = d.prepare('SELECT path FROM directories WHERE path = ?').get(dirPath);
  if (exists) {
    d.prepare('UPDATE directories SET visits = visits + 1, last_visit = ? WHERE path = ?').run(now, dirPath);
  } else {
    d.prepare(
      'INSERT INTO directories (path, name, visits, last_visit, created_at) VALUES (?, ?, 1, ?, ?)',
    ).run(dirPath, name, now, now);
  }
}

// Frecency = (frequency log) * (recency decay).
// Half life ~ 7 days.
export function topDirectories(limit = 200): Array<{ path: string; name: string; score: number; visits: number; lastVisit: number }> {
  const now = Date.now();
  const rows = getDb()
    .prepare('SELECT path, name, visits, last_visit FROM directories ORDER BY last_visit DESC LIMIT 2000')
    .all() as Array<{ path: string; name: string; visits: number; last_visit: number }>;
  const HALF_LIFE = 7 * 24 * 60 * 60 * 1000;
  return rows
    .map((r) => {
      const ageMs = Math.max(0, now - r.last_visit);
      const recency = Math.pow(0.5, ageMs / HALF_LIFE);
      const freq = Math.log2(1 + r.visits);
      return { path: r.path, name: r.name, visits: r.visits, lastVisit: r.last_visit, score: freq * recency };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function recentDirectories(limit = 20): Array<{ path: string; name: string; visits: number; lastVisit: number }> {
  return getDb()
    .prepare('SELECT path, name, visits, last_visit AS lastVisit FROM directories ORDER BY last_visit DESC LIMIT ?')
    .all(limit) as Array<{ path: string; name: string; visits: number; lastVisit: number }>;
}

// ----- Bookmarks -----

export interface BookmarkRow {
  id: string;
  name: string;
  path: string;
  hotkey: string | null;
  ord: number;
}

export function listBookmarks(): BookmarkRow[] {
  return getDb()
    .prepare('SELECT id, name, path, hotkey, ord FROM bookmarks ORDER BY ord ASC, name ASC')
    .all() as BookmarkRow[];
}

export function addBookmark(b: { id: string; name: string; path: string; hotkey?: string }): void {
  const max = (getDb().prepare('SELECT COALESCE(MAX(ord), 0) AS m FROM bookmarks').get() as { m: number }).m;
  getDb()
    .prepare('INSERT INTO bookmarks (id, name, path, hotkey, ord, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(b.id, b.name, b.path, b.hotkey ?? null, max + 1, Date.now());
}

export function removeBookmark(id: string): void {
  getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(id);
}

export function reorderBookmarks(ids: string[]): void {
  const stmt = getDb().prepare('UPDATE bookmarks SET ord = ? WHERE id = ?');
  const tx = getDb().transaction((arr: string[]) => {
    arr.forEach((id, i) => stmt.run(i, id));
  });
  tx(ids);
}

// ----- Helpers -----

function rowToCommand(row: any): CommandRecord {
  return {
    id: row.id,
    sessionId: row.session_id,
    ptyId: row.pty_id,
    command: row.command,
    output: row.output ?? '',
    exitCode: row.exit_code,
    cwd: row.cwd,
    branch: row.branch,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    durationMs: row.duration_ms,
    pinned: (row.pinned ? 1 : 0) as 0 | 1,
    tags: row.tags ?? '',
  };
}

export function closeDb(): void {
  db?.close();
  db = null;
}

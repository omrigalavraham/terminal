import { spawn, IPty } from 'node-pty';
import { BrowserWindow } from 'electron';
import os from 'node:os';
import path from 'node:path';
import { IPC, type PtyOptions, type ShellKind } from '../shared/types';

interface PtyEntry {
  proc: IPty;
  cwd: string;
  shell: ShellKind;
  buffer: string;
  bufferLimit: number;
}

const ptys = new Map<string, PtyEntry>();

function resolveShellExe(shell: ShellKind): { exe: string; baseArgs: string[] } {
  if (process.platform === 'win32') {
    switch (shell) {
      case 'pwsh':
        return { exe: 'pwsh.exe', baseArgs: ['-NoLogo'] };
      case 'powershell':
        return { exe: 'powershell.exe', baseArgs: ['-NoLogo'] };
      case 'cmd':
        return { exe: process.env.ComSpec || 'cmd.exe', baseArgs: [] };
      case 'gitbash': {
        const candidate = path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe');
        return { exe: candidate, baseArgs: ['--login', '-i'] };
      }
      case 'wsl':
        return { exe: 'wsl.exe', baseArgs: [] };
    }
  }
  return { exe: process.env.SHELL || '/bin/bash', baseArgs: [] };
}

function defaultCwd(): string {
  return os.homedir();
}

export function createPty(window: BrowserWindow, opts: PtyOptions): void {
  if (ptys.has(opts.id)) {
    throw new Error(`pty ${opts.id} already exists`);
  }
  const { exe, baseArgs } = resolveShellExe(opts.shell);
  const cwd = opts.cwd && opts.cwd.length > 0 ? opts.cwd : defaultCwd();
  const env: Record<string, string> = { ...process.env, ...(opts.env || {}) } as Record<string, string>;
  env.TERM = env.TERM || 'xterm-256color';
  env.COLORTERM = env.COLORTERM || 'truecolor';
  env.LANG = env.LANG || 'en_US.UTF-8';

  const proc = spawn(exe, baseArgs, {
    name: 'xterm-256color',
    cols: Math.max(20, opts.cols || 100),
    rows: Math.max(5, opts.rows || 30),
    cwd,
    env,
    useConpty: process.platform === 'win32',
  });

  const entry: PtyEntry = { proc, cwd, shell: opts.shell, buffer: '', bufferLimit: 1024 * 1024 };
  ptys.set(opts.id, entry);

  proc.onData((data) => {
    entry.buffer += data;
    if (entry.buffer.length > entry.bufferLimit) {
      entry.buffer = entry.buffer.slice(entry.buffer.length - entry.bufferLimit);
    }
    if (!window.isDestroyed()) {
      window.webContents.send(IPC.PtyData, { id: opts.id, data });
    }
  });

  proc.onExit(({ exitCode, signal }) => {
    if (!window.isDestroyed()) {
      window.webContents.send(IPC.PtyExit, { id: opts.id, exitCode, signal });
    }
    ptys.delete(opts.id);
  });
}

export function writePty(id: string, data: string): void {
  const entry = ptys.get(id);
  if (!entry) return;
  entry.proc.write(data);
}

export function resizePty(id: string, cols: number, rows: number): void {
  const entry = ptys.get(id);
  if (!entry) return;
  try {
    entry.proc.resize(Math.max(20, cols), Math.max(5, rows));
  } catch {
    // resize errors are non-fatal
  }
}

export function killPty(id: string): void {
  const entry = ptys.get(id);
  if (!entry) return;
  try {
    entry.proc.kill();
  } catch {
    // already dead
  }
  ptys.delete(id);
}

export function setCwd(id: string, cwd: string): void {
  const entry = ptys.get(id);
  if (!entry) return;
  entry.cwd = cwd;
}

export function getCwd(id: string): string | null {
  return ptys.get(id)?.cwd ?? null;
}

// Emit a synthetic `cd <path>` into the running shell. Quoted properly per shell.
export function sendCd(id: string, target: string): void {
  const entry = ptys.get(id);
  if (!entry) return;
  const safe = target.replace(/"/g, '\\"');
  const line = entry.shell === 'cmd' ? `cd /d "${safe}"\r` : `cd "${safe}"\r`;
  entry.proc.write(line);
  entry.cwd = target;
}

export function killAll(): void {
  for (const id of [...ptys.keys()]) killPty(id);
}

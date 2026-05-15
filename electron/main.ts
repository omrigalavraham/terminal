import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { IPC, type HostInfo, type PtyOptions, type ShellKind } from '../shared/types';
import { initDb, closeDb, createSession, endSession, saveCommand, updateCommand, searchMemory, recentCommands, historyForCwd, pinCommand, tagCommand, addNote, dbStats, listBookmarks, addBookmark, removeBookmark, reorderBookmarks } from './db';
import { initSettings, getSettings, setSettings, resetSettings } from './settings';
import { createPty, writePty, resizePty, killPty, killAll, sendCd, setCwd } from './pty';
import { listPorts, killPid } from './ports';
import { listDirectory, getPreview, listDrives, searchDirectories, recordVisit, revealInExplorer, openInEditor, ensureDirectoryExists, pathExists, rebuildIndex, indexerStatus } from './filesystem';
import { redactCommand, redactText } from './secrets';

let mainWindow: BrowserWindow | null = null;
let sessionId = '';

function detectAvailableShells(): ShellKind[] {
  if (process.platform !== 'win32') return ['pwsh'];
  const found: ShellKind[] = [];
  const probes: Array<[ShellKind, string]> = [
    ['pwsh', 'pwsh.exe'],
    ['powershell', 'powershell.exe'],
    ['cmd', process.env.ComSpec || 'cmd.exe'],
    ['gitbash', path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Git', 'bin', 'bash.exe')],
    ['wsl', 'wsl.exe'],
  ];
  for (const [kind, exe] of probes) {
    if (path.isAbsolute(exe)) {
      if (fs.existsSync(exe)) found.push(kind);
    } else {
      // PATH lookup
      const dirs = (process.env.PATH || '').split(path.delimiter);
      if (dirs.some((d) => fs.existsSync(path.join(d, exe)))) found.push(kind);
    }
  }
  return found.length ? found : ['cmd'];
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#1e1e2e',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc(): void {
  // ---- System ----
  ipcMain.handle(IPC.SysHostInfo, async (): Promise<HostInfo> => {
    const settings = getSettings();
    return {
      platform: process.platform,
      hostname: os.hostname(),
      username: os.userInfo().username,
      homeDir: os.homedir(),
      defaultShell: settings.shell,
      availableShells: detectAvailableShells(),
      cpuCount: os.cpus().length,
      totalMemoryBytes: os.totalmem(),
    };
  });

  // ---- Settings ----
  ipcMain.handle(IPC.SettingsGet, () => getSettings());
  ipcMain.handle(IPC.SettingsSet, (_e, patch) => setSettings(patch));
  ipcMain.handle(IPC.SettingsReset, () => resetSettings());

  // ---- PTY ----
  ipcMain.handle(IPC.PtyCreate, (_e, opts: PtyOptions) => {
    if (!mainWindow) return;
    createPty(mainWindow, opts);
  });
  ipcMain.handle(IPC.PtyWrite, (_e, payload: { id: string; data: string }) => writePty(payload.id, payload.data));
  ipcMain.handle(IPC.PtyResize, (_e, p: { id: string; cols: number; rows: number }) => resizePty(p.id, p.cols, p.rows));
  ipcMain.handle(IPC.PtyKill, (_e, p: { id: string }) => killPty(p.id));
  ipcMain.handle(IPC.PtyCwd, (_e, p: { id: string; cwd: string }) => setCwd(p.id, p.cwd));

  // ---- DB ----
  ipcMain.handle(IPC.DbSaveCommand, (_e, payload) => {
    const redact = getSettings().redactSecrets;
    const cmd = redact ? redactCommand(payload.command) : payload.command;
    return saveCommand({ ...payload, command: cmd });
  });
  ipcMain.handle(IPC.DbUpdateCommand, (_e, payload) => {
    const redact = getSettings().redactSecrets;
    const out = redact && typeof payload.output === 'string' ? redactText(payload.output) : payload.output;
    return updateCommand({ ...payload, output: out });
  });
  ipcMain.handle(IPC.DbSearch, (_e, p: { query: string; limit?: number }) => searchMemory(p.query, p.limit));
  ipcMain.handle(IPC.DbRecent, (_e, p: { limit?: number; cwd?: string } = {}) => recentCommands(p.limit, p.cwd));
  ipcMain.handle(IPC.DbHistoryForCwd, (_e, p: { cwd: string; limit?: number }) => historyForCwd(p.cwd, p.limit));
  ipcMain.handle(IPC.DbPin, (_e, p: { id: number; pinned: boolean }) => pinCommand(p.id, p.pinned));
  ipcMain.handle(IPC.DbTag, (_e, p: { id: number; tags: string }) => tagCommand(p.id, p.tags));
  ipcMain.handle(IPC.DbAddNote, (_e, p: { content: string; tags?: string; commandId?: number | null }) =>
    addNote(p.content, p.tags ?? '', p.commandId ?? null),
  );
  ipcMain.handle(IPC.DbStats, () => dbStats());

  // ---- Ports ----
  ipcMain.handle(IPC.PortsList, () => listPorts());
  ipcMain.handle(IPC.PortsKill, (_e, p: { pid: number }) => killPid(p.pid));

  // ---- Filesystem ----
  ipcMain.handle(IPC.FsListDirectory, (_e, p: { path: string; includeHidden?: boolean }) =>
    listDirectory(p.path, p.includeHidden),
  );
  ipcMain.handle(IPC.FsDirectoryPreview, (_e, p: { path: string }) => getPreview(p.path));
  ipcMain.handle(IPC.FsSearchDirectories, (_e, p: { query: string; limit?: number }) =>
    searchDirectories(p.query, p.limit),
  );
  ipcMain.handle(IPC.FsCreateDirectory, (_e, p: { path: string }) => ensureDirectoryExists(p.path));
  ipcMain.handle(IPC.FsExists, (_e, p: { path: string }) => pathExists(p.path));
  ipcMain.handle(IPC.FsRevealInExplorer, (_e, p: { path: string }) => revealInExplorer(p.path));
  ipcMain.handle(IPC.FsOpenInEditor, (_e, p: { path: string; editor?: string }) =>
    openInEditor(p.path, p.editor),
  );
  ipcMain.handle(IPC.FsDrives, () => listDrives());
  ipcMain.handle(IPC.FsRecordVisit, (_e, p: { path: string }) => recordVisit(p.path));
  ipcMain.handle(IPC.FsIndexerStatus, () => indexerStatus());
  ipcMain.handle(IPC.FsIndexerRescan, async () => {
    rebuildIndex().catch(() => {});
    return indexerStatus();
  });

  // ---- Bookmarks ----
  ipcMain.handle(IPC.BookmarksList, () => listBookmarks());
  ipcMain.handle(IPC.BookmarksAdd, (_e, p: { name: string; path: string; hotkey?: string }) => {
    addBookmark({ id: randomUUID(), ...p });
    return listBookmarks();
  });
  ipcMain.handle(IPC.BookmarksRemove, (_e, p: { id: string }) => {
    removeBookmark(p.id);
    return listBookmarks();
  });
  ipcMain.handle(IPC.BookmarksReorder, (_e, p: { ids: string[] }) => {
    reorderBookmarks(p.ids);
    return listBookmarks();
  });

  // ---- Window ----
  ipcMain.handle(IPC.WindowMinimize, () => mainWindow?.minimize());
  ipcMain.handle(IPC.WindowMaximize, () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle(IPC.WindowClose, () => mainWindow?.close());
  ipcMain.handle(IPC.WindowIsMaximized, () => mainWindow?.isMaximized() ?? false);
}

app.whenReady().then(() => {
  initSettings();
  initDb();
  sessionId = randomUUID();
  createSession(sessionId, `session-${new Date().toISOString()}`);
  registerIpc();
  createWindow();
  // Kick off indexer in background.
  setTimeout(() => {
    rebuildIndex().catch(() => {});
  }, 2500);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  killAll();
  if (sessionId) endSession(sessionId);
  closeDb();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  killAll();
});

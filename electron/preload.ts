import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/types';
import type {
  AppSettings,
  Bookmark,
  CommandRecord,
  DirectoryEntry,
  DirectoryPreview,
  DriveInfo,
  HostInfo,
  PortInfo,
  PtyOptions,
  SearchHit,
} from '../shared/types';

const api = {
  // ---- System ----
  hostInfo(): Promise<HostInfo> {
    return ipcRenderer.invoke(IPC.SysHostInfo);
  },

  // ---- Settings ----
  getSettings(): Promise<AppSettings> {
    return ipcRenderer.invoke(IPC.SettingsGet);
  },
  setSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
    return ipcRenderer.invoke(IPC.SettingsSet, patch);
  },
  resetSettings(): Promise<AppSettings> {
    return ipcRenderer.invoke(IPC.SettingsReset);
  },

  // ---- PTY ----
  ptyCreate(opts: PtyOptions): Promise<void> {
    return ipcRenderer.invoke(IPC.PtyCreate, opts);
  },
  ptyWrite(id: string, data: string): Promise<void> {
    return ipcRenderer.invoke(IPC.PtyWrite, { id, data });
  },
  ptyResize(id: string, cols: number, rows: number): Promise<void> {
    return ipcRenderer.invoke(IPC.PtyResize, { id, cols, rows });
  },
  ptyKill(id: string): Promise<void> {
    return ipcRenderer.invoke(IPC.PtyKill, { id });
  },
  ptySetCwd(id: string, cwd: string): Promise<void> {
    return ipcRenderer.invoke(IPC.PtyCwd, { id, cwd });
  },
  onPtyData(cb: (id: string, data: string) => void): () => void {
    const listener = (_e: unknown, p: { id: string; data: string }) => cb(p.id, p.data);
    ipcRenderer.on(IPC.PtyData, listener);
    return () => ipcRenderer.off(IPC.PtyData, listener);
  },
  onPtyExit(cb: (id: string, exitCode: number, signal?: number) => void): () => void {
    const listener = (_e: unknown, p: { id: string; exitCode: number; signal?: number }) =>
      cb(p.id, p.exitCode, p.signal);
    ipcRenderer.on(IPC.PtyExit, listener);
    return () => ipcRenderer.off(IPC.PtyExit, listener);
  },

  // ---- DB / memory ----
  saveCommand(payload: { sessionId: string; ptyId: string; command: string; cwd: string; branch: string | null; startedAt: number }): Promise<number> {
    return ipcRenderer.invoke(IPC.DbSaveCommand, payload);
  },
  updateCommand(payload: { id: number; output?: string; exitCode?: number | null; endedAt?: number }): Promise<void> {
    return ipcRenderer.invoke(IPC.DbUpdateCommand, payload);
  },
  searchMemory(query: string, limit = 25): Promise<SearchHit[]> {
    return ipcRenderer.invoke(IPC.DbSearch, { query, limit });
  },
  recentCommands(limit?: number, cwd?: string): Promise<CommandRecord[]> {
    return ipcRenderer.invoke(IPC.DbRecent, { limit, cwd });
  },
  historyForCwd(cwd: string, limit?: number): Promise<string[]> {
    return ipcRenderer.invoke(IPC.DbHistoryForCwd, { cwd, limit });
  },
  pinCommand(id: number, pinned: boolean): Promise<void> {
    return ipcRenderer.invoke(IPC.DbPin, { id, pinned });
  },
  tagCommand(id: number, tags: string): Promise<void> {
    return ipcRenderer.invoke(IPC.DbTag, { id, tags });
  },
  addNote(payload: { content: string; tags?: string; commandId?: number | null }): Promise<number> {
    return ipcRenderer.invoke(IPC.DbAddNote, payload);
  },
  dbStats(): Promise<{ commands: number; notes: number; sessions: number; directories: number }> {
    return ipcRenderer.invoke(IPC.DbStats);
  },

  // ---- Ports ----
  listPorts(): Promise<PortInfo[]> {
    return ipcRenderer.invoke(IPC.PortsList);
  },
  killPort(pid: number): Promise<{ ok: boolean; error?: string }> {
    return ipcRenderer.invoke(IPC.PortsKill, { pid });
  },

  // ---- Filesystem / navigation ----
  listDirectory(path: string, includeHidden = false): Promise<DirectoryEntry[]> {
    return ipcRenderer.invoke(IPC.FsListDirectory, { path, includeHidden });
  },
  directoryPreview(path: string): Promise<DirectoryPreview> {
    return ipcRenderer.invoke(IPC.FsDirectoryPreview, { path });
  },
  searchDirectories(query: string, limit = 50): Promise<DirectoryEntry[]> {
    return ipcRenderer.invoke(IPC.FsSearchDirectories, { query, limit });
  },
  createDirectory(path: string): Promise<{ created: boolean }> {
    return ipcRenderer.invoke(IPC.FsCreateDirectory, { path });
  },
  pathExists(path: string): Promise<{ exists: boolean; isDirectory: boolean }> {
    return ipcRenderer.invoke(IPC.FsExists, { path });
  },
  revealInExplorer(path: string): Promise<void> {
    return ipcRenderer.invoke(IPC.FsRevealInExplorer, { path });
  },
  openInEditor(path: string, editor = 'code'): Promise<void> {
    return ipcRenderer.invoke(IPC.FsOpenInEditor, { path, editor });
  },
  listDrives(): Promise<DriveInfo[]> {
    return ipcRenderer.invoke(IPC.FsDrives);
  },
  recordVisit(path: string): Promise<void> {
    return ipcRenderer.invoke(IPC.FsRecordVisit, { path });
  },
  indexerStatus(): Promise<{ running: boolean; entries: number; lastIndexAt: number }> {
    return ipcRenderer.invoke(IPC.FsIndexerStatus);
  },
  indexerRescan(): Promise<{ running: boolean; entries: number; lastIndexAt: number }> {
    return ipcRenderer.invoke(IPC.FsIndexerRescan);
  },

  // ---- Bookmarks ----
  listBookmarks(): Promise<Bookmark[]> {
    return ipcRenderer.invoke(IPC.BookmarksList);
  },
  addBookmark(payload: { name: string; path: string; hotkey?: string }): Promise<Bookmark[]> {
    return ipcRenderer.invoke(IPC.BookmarksAdd, payload);
  },
  removeBookmark(id: string): Promise<Bookmark[]> {
    return ipcRenderer.invoke(IPC.BookmarksRemove, { id });
  },
  reorderBookmarks(ids: string[]): Promise<Bookmark[]> {
    return ipcRenderer.invoke(IPC.BookmarksReorder, { ids });
  },

  // ---- Window ----
  windowMinimize(): Promise<void> {
    return ipcRenderer.invoke(IPC.WindowMinimize);
  },
  windowMaximize(): Promise<boolean> {
    return ipcRenderer.invoke(IPC.WindowMaximize);
  },
  windowClose(): Promise<void> {
    return ipcRenderer.invoke(IPC.WindowClose);
  },
  windowIsMaximized(): Promise<boolean> {
    return ipcRenderer.invoke(IPC.WindowIsMaximized);
  },
};

contextBridge.exposeInMainWorld('neon', api);

export type NeonApi = typeof api;

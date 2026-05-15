// Shared types between Electron main and renderer.
// Kept tiny and pure - no imports.

export type ShellKind = 'pwsh' | 'powershell' | 'cmd' | 'gitbash' | 'wsl';

export interface PtyOptions {
  id: string;
  shell: ShellKind;
  cwd: string;
  cols: number;
  rows: number;
  env?: Record<string, string>;
}

export interface CommandRecord {
  id: number;
  sessionId: string;
  ptyId: string;
  command: string;
  output: string;
  exitCode: number | null;
  cwd: string;
  branch: string | null;
  startedAt: number;
  endedAt: number | null;
  durationMs: number | null;
  pinned: 0 | 1;
  tags: string;
}

export interface NoteRecord {
  id: number;
  content: string;
  tags: string;
  commandId: number | null;
  createdAt: number;
}

export interface SessionRecord {
  id: string;
  name: string;
  startedAt: number;
  endedAt: number | null;
}

export interface SearchHit {
  kind: 'command' | 'note' | 'output';
  id: number;
  snippet: string;
  cwd?: string;
  when: number;
  score: number;
}

export interface PortInfo {
  protocol: 'TCP' | 'UDP';
  localAddress: string;
  localPort: number;
  state: string;
  pid: number;
  processName: string;
  commandLine?: string;
  startedAt?: number;
}

export interface DirectoryEntry {
  path: string;
  name: string;
  isDirectory: boolean;
  isHidden: boolean;
  isProject: boolean;
  projectKind?: 'node' | 'python' | 'rust' | 'go' | 'dotnet' | 'java' | 'other';
  gitBranch?: string;
  gitDirty?: boolean;
  modifiedAt?: number;
  size?: number;
  visits?: number;
  lastVisit?: number;
  score?: number;
}

export interface DirectoryPreview {
  path: string;
  readmeSnippet?: string;
  gitBranch?: string;
  gitStatus?: { modified: number; staged: number; untracked: number; ahead: number; behind: number };
  topEntries: DirectoryEntry[];
  projectKind?: DirectoryEntry['projectKind'];
  modifiedAt?: number;
  size?: number;
  commandsRunHere?: number;
}

export interface DriveInfo {
  letter: string;
  label: string;
  freeBytes: number;
  totalBytes: number;
}

export interface Bookmark {
  id: string;
  name: string;
  path: string;
  hotkey?: string;
  order: number;
}

export interface ThemePreset {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  description: string;
  colors: ThemeColors;
}

export interface ThemeColors {
  background: string;
  foreground: string;
  cursor: string;
  cursorAccent: string;
  selectionBackground: string;
  selectionForeground?: string;
  surface: string;
  surfaceAlt: string;
  surfaceDeep: string;
  border: string;
  borderStrong: string;
  textMuted: string;
  textSubtle: string;
  accent: string;
  accentDim: string;
  success: string;
  warning: string;
  danger: string;
  black: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  magenta: string;
  cyan: string;
  white: string;
  brightBlack: string;
  brightRed: string;
  brightGreen: string;
  brightYellow: string;
  brightBlue: string;
  brightMagenta: string;
  brightCyan: string;
  brightWhite: string;
}

export interface AppSettings {
  themeId: string;
  customThemes: ThemePreset[];
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  cursorStyle: 'block' | 'bar' | 'underline';
  cursorBlink: boolean;
  backgroundOpacity: number;
  backgroundBlur: number;
  enableGlow: boolean;
  enableScanlines: boolean;
  enableLigatures: boolean;
  scrollback: number;
  shell: ShellKind;
  startupCwd: string | null;
  redactSecrets: boolean;
  enableHebrewBidi: boolean;
  shortcuts: Record<string, string>;
  showFileTree: boolean;
  showPortsPanel: boolean;
  indexerPaths: string[];
  indexerExcludes: string[];
}

// ------ IPC channel names ------

export const IPC = {
  // PTY lifecycle
  PtyCreate: 'pty:create',
  PtyWrite: 'pty:write',
  PtyResize: 'pty:resize',
  PtyKill: 'pty:kill',
  PtyData: 'pty:data',
  PtyExit: 'pty:exit',
  PtyCwd: 'pty:cwd',

  // Memory DB
  DbSaveCommand: 'db:save-command',
  DbUpdateCommand: 'db:update-command',
  DbSearch: 'db:search',
  DbRecent: 'db:recent',
  DbHistoryForCwd: 'db:history-for-cwd',
  DbPin: 'db:pin',
  DbTag: 'db:tag',
  DbAddNote: 'db:add-note',
  DbStats: 'db:stats',

  // Ports
  PortsList: 'ports:list',
  PortsKill: 'ports:kill',
  PortsWatch: 'ports:watch',
  PortsUpdate: 'ports:update',

  // Filesystem
  FsListDirectory: 'fs:list-directory',
  FsDirectoryPreview: 'fs:directory-preview',
  FsSearchDirectories: 'fs:search-directories',
  FsCreateDirectory: 'fs:create-directory',
  FsExists: 'fs:exists',
  FsRevealInExplorer: 'fs:reveal-in-explorer',
  FsOpenInEditor: 'fs:open-in-editor',
  FsDrives: 'fs:drives',
  FsRecordVisit: 'fs:record-visit',
  FsRecentDirectories: 'fs:recent-directories',
  FsIndexerStatus: 'fs:indexer-status',
  FsIndexerRescan: 'fs:indexer-rescan',

  // Settings
  SettingsGet: 'settings:get',
  SettingsSet: 'settings:set',
  SettingsReset: 'settings:reset',

  // Bookmarks
  BookmarksList: 'bookmarks:list',
  BookmarksAdd: 'bookmarks:add',
  BookmarksRemove: 'bookmarks:remove',
  BookmarksReorder: 'bookmarks:reorder',

  // Window
  WindowMinimize: 'window:minimize',
  WindowMaximize: 'window:maximize',
  WindowClose: 'window:close',
  WindowIsMaximized: 'window:is-maximized',

  // System info
  SysHostInfo: 'sys:host-info',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

export interface HostInfo {
  platform: NodeJS.Platform;
  hostname: string;
  username: string;
  homeDir: string;
  defaultShell: ShellKind;
  availableShells: ShellKind[];
  cpuCount: number;
  totalMemoryBytes: number;
}

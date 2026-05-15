import Store from 'electron-store';
import os from 'node:os';
import path from 'node:path';
import type { AppSettings, ShellKind } from '../shared/types';

const DEFAULT_SHORTCUTS: Record<string, string> = {
  'app.commandPalette': 'Ctrl+Shift+P',
  'app.directoryPicker': 'Ctrl+G',
  'app.settings': 'Ctrl+,',
  'app.toggleFileTree': 'Ctrl+B',
  'app.togglePortsPanel': 'Ctrl+Shift+L',
  'tab.new': 'Ctrl+T',
  'tab.close': 'Ctrl+W',
  'tab.next': 'Ctrl+Tab',
  'tab.previous': 'Ctrl+Shift+Tab',
  'tab.splitVertical': 'Ctrl+\\',
  'terminal.clear': 'Ctrl+K',
  'terminal.search': 'Ctrl+F',
  'terminal.copy': 'Ctrl+Insert',
  'terminal.paste': 'Shift+Insert',
  'nav.back': 'Alt+Left',
  'nav.forward': 'Alt+Right',
  'nav.up': 'Alt+Up',
  'memory.search': 'Ctrl+R',
  'bookmark.1': 'Alt+1',
  'bookmark.2': 'Alt+2',
  'bookmark.3': 'Alt+3',
  'bookmark.4': 'Alt+4',
  'bookmark.5': 'Alt+5',
  'bookmark.6': 'Alt+6',
  'bookmark.7': 'Alt+7',
  'bookmark.8': 'Alt+8',
  'bookmark.9': 'Alt+9',
};

function defaultIndexerPaths(): string[] {
  const home = os.homedir();
  const candidates = [
    home,
    path.join(home, 'Documents'),
    path.join(home, 'Desktop'),
    path.join(home, 'Downloads'),
    path.join(home, 'projects'),
    path.join(home, 'code'),
    path.join(home, 'dev'),
    'C:\\dev',
    'C:\\projects',
    'C:\\src',
  ];
  return Array.from(new Set(candidates));
}

const DEFAULT_INDEXER_EXCLUDES = [
  'node_modules',
  '.git',
  '.next',
  '.nuxt',
  'dist',
  'build',
  'out',
  'target',
  '.venv',
  'venv',
  '__pycache__',
  '.cache',
  'AppData',
  '$Recycle.Bin',
  'Program Files',
  'Program Files (x86)',
  'Windows',
  'ProgramData',
  '.gradle',
  '.m2',
];

function defaultSettings(): AppSettings {
  const defaultShell: ShellKind = process.platform === 'win32' ? 'pwsh' : 'pwsh';
  return {
    themeId: 'nebula',
    customThemes: [],
    fontFamily: 'JetBrains Mono',
    fontSize: 14,
    fontWeight: 400,
    lineHeight: 1.35,
    cursorStyle: 'bar',
    cursorBlink: true,
    backgroundOpacity: 1,
    backgroundBlur: 0,
    enableGlow: false,
    enableScanlines: false,
    enableLigatures: true,
    scrollback: 10000,
    shell: defaultShell,
    startupCwd: null,
    redactSecrets: true,
    enableHebrewBidi: true,
    shortcuts: { ...DEFAULT_SHORTCUTS },
    showFileTree: true,
    showPortsPanel: false,
    indexerPaths: defaultIndexerPaths(),
    indexerExcludes: DEFAULT_INDEXER_EXCLUDES,
  };
}

let store: Store<AppSettings> | null = null;

export function initSettings(): void {
  store = new Store<AppSettings>({
    name: 'settings',
    defaults: defaultSettings(),
    clearInvalidConfig: true,
  });
  // Re-merge defaults for fields added in later versions.
  const merged = { ...defaultSettings(), ...store.store };
  merged.shortcuts = { ...DEFAULT_SHORTCUTS, ...store.store.shortcuts };
  store.store = merged;
}

export function getSettings(): AppSettings {
  if (!store) throw new Error('Settings not initialized');
  return store.store;
}

export function setSettings(patch: Partial<AppSettings>): AppSettings {
  if (!store) throw new Error('Settings not initialized');
  const next = { ...store.store, ...patch };
  store.store = next;
  return next;
}

export function resetSettings(): AppSettings {
  if (!store) throw new Error('Settings not initialized');
  store.store = defaultSettings();
  return store.store;
}

export function getShortcuts(): Record<string, string> {
  return getSettings().shortcuts;
}

export { DEFAULT_SHORTCUTS };

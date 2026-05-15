# Neon Terminal

A smart, beautifully designed Windows terminal with conversation memory, smart directory navigation, port management, RTL UI, and full theme customization.

## Status

Work in progress. This commit lands the foundation:

- Electron 33 + React 18 + Vite + TypeScript + Tailwind project scaffold
- `node-pty` shell host with support for `pwsh`, `powershell`, `cmd`, `git bash`, `wsl`
- `better-sqlite3` memory database with FTS5 full-text search across commands, outputs, notes
- Directory frecency tracking + indexer for fast fuzzy navigation
- Port listing (`netstat`) + kill (`taskkill`) on Windows; `lsof`/`SIGKILL` fallback elsewhere
- Auto-redaction of common secrets (Anthropic / OpenAI / GitHub / AWS / Bearer tokens / private keys / env vars matching `*SECRET|TOKEN|KEY|PASS*`)
- Destructive command detection (`rm -rf`, `git push --force`, `format C:`, ...)
- Settings store with default keyboard shortcuts registry
- IPC bridge (`window.neon.*`) exposed via a context-isolated preload

The next commit adds the renderer UI: tabs, the xterm.js terminal view, the 7 themes, the directory picker (`Ctrl+G`), the file tree, the breadcrumbs, the bookmark bar, the ports panel, the command palette, and the settings screen.

## Requirements

- Node.js 20+
- Windows 10/11 for the full experience (the app is cross-platform but several features target Windows specifically: port management, drive listing, ConPTY)
- Build tools for native modules:
  - Windows: Visual Studio Build Tools 2022 with the "Desktop development with C++" workload
  - For `better-sqlite3` and `node-pty` native compilation

## Develop

```bash
npm install
npm run dev
```

This boots Vite on `:5173`, compiles the Electron main process to `dist-electron/`, and launches Electron pointing at the dev server.

## Build a Windows installer

```bash
npm run package
```

Outputs an NSIS installer and a portable `.exe` under `release/`.

## Architecture

```
electron/        Electron main process
  main.ts        App lifecycle, IPC handlers
  preload.ts     Context bridge exposed to renderer as window.neon
  pty.ts         node-pty wrapper, one entry per terminal
  db.ts          SQLite schema + queries + FTS5 search
  settings.ts    electron-store wrapper, default shortcuts
  secrets.ts     Redaction + destructive-command detection
  filesystem.ts  Directory indexer, preview, drives, fuzzy search
  ports.ts       netstat parser + taskkill

shared/types.ts  IPC channel names + shared TypeScript types

src/             React renderer
  main.tsx       React entry
  App.tsx        Shell (will host tabs + terminal + panels)
  styles/        Tailwind + CSS variables driven by the active theme
  types/         Window.neon type declaration
```

The renderer never touches Node APIs directly. Everything goes through `window.neon.*`, which forwards to `ipcMain.handle` in `electron/main.ts`. Themes flip CSS custom properties on `<html>` so the entire UI - including the terminal palette - reskins instantly.

## Hebrew / BIDI

The UI shell runs `dir="rtl"` with the `Heebo` font. The terminal grid itself stays LTR (commands and shell output do not flip) but text inside the grid uses Unicode 11 width tables (via `@xterm/addon-unicode11`) and the renderer applies a `bidi-js` pass on output lines when `enableHebrewBidi` is on, so Hebrew text reads correctly inside command output.

Future AI conversations will render in a dedicated React panel with full browser BIDI, not inside the terminal grid.

## Privacy

When `redactSecrets` is on (default), command lines and outputs are scrubbed of common secret patterns _before_ they are written to the SQLite memory database. The redactor is best-effort - inspect `electron/secrets.ts` for the patterns. If you find a leak, please open an issue.

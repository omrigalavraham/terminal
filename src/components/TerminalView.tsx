import { useEffect, useLayoutEffect, useRef } from 'react';
import { Terminal as XTerm } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { SearchAddon } from '@xterm/addon-search';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { useSettings } from '../stores/settings';
import { useTabs, type TabState } from '../stores/tabs';
import { xtermThemeFromPreset } from '../themes/presets';

interface Props {
  tab: TabState;
  active: boolean;
}

// One terminal session = one xterm.js instance + one node-pty in main.
export function TerminalView({ tab, active }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const searchRef = useRef<SearchAddon | null>(null);
  const writeBufferRef = useRef<string>('');
  const flushTimerRef = useRef<number | null>(null);
  const settings = useSettings((s) => s.settings);
  const theme = useSettings((s) => s.currentTheme());
  const setCwd = useTabs((s) => s.setCwd);
  const pushHistory = useTabs((s) => s.pushHistory);

  // Boot once per tab id.
  useEffect(() => {
    if (!hostRef.current || xtermRef.current || !settings) return;
    const term = new XTerm({
      cursorBlink: settings.cursorBlink,
      cursorStyle: settings.cursorStyle,
      fontFamily: settings.fontFamily,
      fontSize: settings.fontSize,
      fontWeight: settings.fontWeight as any,
      lineHeight: settings.lineHeight,
      scrollback: settings.scrollback,
      allowProposedApi: true,
      allowTransparency: settings.backgroundOpacity < 1,
      macOptionIsMeta: true,
      theme: xtermThemeFromPreset(theme),
      windowsMode: true,
    });
    const fit = new FitAddon();
    const search = new SearchAddon();
    const unicode11 = new Unicode11Addon();
    term.loadAddon(fit);
    term.loadAddon(search);
    term.loadAddon(unicode11);
    term.loadAddon(new WebLinksAddon());
    term.unicode.activeVersion = '11';
    term.open(hostRef.current);
    try {
      // Try WebGL renderer; fall back silently if context is unavailable.
      // Loaded lazily to avoid breaking SSR / headless environments.
      import('@xterm/addon-webgl').then(({ WebglAddon }) => {
        try {
          const webgl = new WebglAddon();
          term.loadAddon(webgl);
        } catch {
          // ignore - canvas renderer takes over
        }
      });
    } catch {
      // ignore
    }

    fit.fit();
    xtermRef.current = term;
    fitRef.current = fit;
    searchRef.current = search;

    // Create the matching pty on the main side.
    window.neon
      .ptyCreate({
        id: tab.id,
        shell: tab.shell,
        cwd: tab.cwd,
        cols: term.cols,
        rows: term.rows,
      })
      .catch((e) => {
        term.writeln(`\x1b[31m[pty error]\x1b[0m ${(e as Error).message}`);
      });

    // Forward typing to pty.
    const sub = term.onData((data) => {
      window.neon.ptyWrite(tab.id, data);
    });

    // Detect cd via shell - parse incoming OSC 7 sequences (most modern shells emit them).
    const onTitle = term.onTitleChange((title) => {
      // No-op for now; tab title is derived from cwd.
      void title;
    });

    return () => {
      sub.dispose();
      onTitle.dispose();
      window.neon.ptyKill(tab.id).catch(() => {});
      try {
        term.dispose();
      } catch {
        // ignore
      }
      xtermRef.current = null;
      fitRef.current = null;
      searchRef.current = null;
    };
    // boot once per tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab.id]);

  // Wire data + exit listeners (subscribed once globally, filtered by id).
  useEffect(() => {
    const offData = window.neon.onPtyData((id, data) => {
      if (id !== tab.id) return;
      writeBufferRef.current += data;
      if (flushTimerRef.current == null) {
        flushTimerRef.current = window.requestAnimationFrame(() => {
          flushTimerRef.current = null;
          const term = xtermRef.current;
          if (!term) return;
          const chunk = writeBufferRef.current;
          writeBufferRef.current = '';
          term.write(chunk);
          // Try to glean a cwd update from common OSC sequences.
          const cwd = parseCwdFromChunk(chunk);
          if (cwd) {
            setCwd(tab.id, cwd);
            pushHistory(tab.id, cwd);
            window.neon.ptySetCwd(tab.id, cwd).catch(() => {});
            window.neon.recordVisit(cwd).catch(() => {});
          }
        });
      }
    });
    const offExit = window.neon.onPtyExit((id, code) => {
      if (id !== tab.id) return;
      const term = xtermRef.current;
      if (!term) return;
      term.writeln(`\r\n\x1b[2m[exited with code ${code}]\x1b[0m`);
    });
    return () => {
      offData();
      offExit();
    };
  }, [tab.id, setCwd, pushHistory]);

  // Push theme + font changes to the live terminal.
  useEffect(() => {
    const term = xtermRef.current;
    if (!term || !settings) return;
    term.options.theme = xtermThemeFromPreset(theme);
    term.options.fontFamily = settings.fontFamily;
    term.options.fontSize = settings.fontSize;
    term.options.fontWeight = settings.fontWeight as any;
    term.options.lineHeight = settings.lineHeight;
    term.options.cursorStyle = settings.cursorStyle;
    term.options.cursorBlink = settings.cursorBlink;
    fitRef.current?.fit();
  }, [theme, settings]);

  // Focus + fit when this tab becomes active.
  useLayoutEffect(() => {
    if (!active) return;
    const id = window.requestAnimationFrame(() => {
      fitRef.current?.fit();
      xtermRef.current?.focus();
      const cols = xtermRef.current?.cols ?? 80;
      const rows = xtermRef.current?.rows ?? 24;
      window.neon.ptyResize(tab.id, cols, rows).catch(() => {});
    });
    return () => window.cancelAnimationFrame(id);
  }, [active, tab.id]);

  // Resize observer for fit-on-window-resize.
  useEffect(() => {
    if (!hostRef.current) return;
    const ro = new ResizeObserver(() => {
      if (!active) return;
      try {
        fitRef.current?.fit();
        const cols = xtermRef.current?.cols ?? 80;
        const rows = xtermRef.current?.rows ?? 24;
        window.neon.ptyResize(tab.id, cols, rows).catch(() => {});
      } catch {
        // ignore
      }
    });
    ro.observe(hostRef.current);
    return () => ro.disconnect();
  }, [active, tab.id]);

  return (
    <div
      className="terminal-host h-full w-full p-2"
      style={{
        background: 'var(--background)',
        display: active ? 'block' : 'none',
        direction: 'ltr',
      }}
      ref={hostRef}
    />
  );
}

// Extract cwd from common shell-emitted OSC sequences:
//   OSC 7 ; file://host/path BEL
//   OSC 1337 ; CurrentDir=path BEL  (iTerm)
//   OSC 9 ; 9 ; path BEL            (ConEmu)
function parseCwdFromChunk(chunk: string): string | null {
  // OSC 7
  const m1 = /\x1b]7;file:\/\/[^/]*(\/[^\x07\x1b]*)\x07/.exec(chunk);
  if (m1) {
    return decodeURIComponent(m1[1]).replace(/\//g, process_platform_sep());
  }
  const m2 = /\x1b]1337;CurrentDir=([^\x07\x1b]*)\x07/.exec(chunk);
  if (m2) return m2[1];
  const m3 = /\x1b]9;9;([^\x07\x1b]*)\x07/.exec(chunk);
  if (m3) return m3[1];
  return null;
}

function process_platform_sep(): string {
  return navigator.platform.toLowerCase().includes('win') ? '\\' : '/';
}

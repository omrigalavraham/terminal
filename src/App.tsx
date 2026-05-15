import { useEffect, useState } from 'react';

export function App() {
  const [ready, setReady] = useState(false);
  const [host, setHost] = useState<{ hostname: string; username: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const info = await window.neon.hostInfo();
        if (!cancelled) {
          setHost({ hostname: info.hostname, username: info.username });
          setReady(true);
        }
      } catch (e) {
        // Renderer may load before main is ready in dev.
        setTimeout(() => setReady(true), 250);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex h-full w-full flex-col" style={{ background: 'var(--background)' }}>
      <header
        className="flex h-9 select-none items-center justify-between px-3 text-xs"
        style={{ borderBottom: '1px solid var(--border)', WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        <div className="flex items-center gap-2 font-ui" style={{ color: 'var(--text-muted)' }}>
          <span
            className="inline-block h-2 w-2 rounded-full animate-pulse-soft"
            style={{ background: 'var(--accent)', boxShadow: '0 0 8px var(--accent)' }}
          />
          <span style={{ color: 'var(--text)' }}>Neon Terminal</span>
          {host && (
            <span className="text-xs" style={{ color: 'var(--text-subtle)' }}>
              · {host.username}@{host.hostname}
            </span>
          )}
        </div>
        <div
          className="flex items-center gap-1"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <WindowButton onClick={() => window.neon.windowMinimize()} label="—" />
          <WindowButton onClick={() => window.neon.windowMaximize()} label="▢" />
          <WindowButton
            onClick={() => window.neon.windowClose()}
            label="×"
            style={{ color: 'var(--danger)' }}
          />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center">
        {ready ? <SkeletonHero /> : <Loading />}
      </main>
    </div>
  );
}

function Loading() {
  return (
    <div className="font-ui text-sm" style={{ color: 'var(--text-muted)' }}>
      טוען...
    </div>
  );
}

function SkeletonHero() {
  return (
    <div className="flex max-w-xl flex-col items-center gap-3 text-center font-ui">
      <div
        className="text-2xl font-semibold"
        style={{ color: 'var(--text)', textShadow: '0 0 18px var(--accent-dim)' }}
      >
        Neon Terminal
      </div>
      <p style={{ color: 'var(--text-muted)' }}>
        תשתית עלתה. הליבה של ה-UI (טאבים, טרמינל xterm.js, ערכות נושא, פאלטת תיקיות) תוטען ב-commit
        הבא.
      </p>
      <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
        Ctrl+Shift+P — Command Palette · Ctrl+G — Directory Picker · Ctrl+, — Settings
      </p>
    </div>
  );
}

function WindowButton({
  onClick,
  label,
  style,
}: {
  onClick: () => void;
  label: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      onClick={onClick}
      className="grid h-7 w-9 place-items-center rounded transition"
      style={{ color: 'var(--text-muted)', ...style }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'var(--surface-alt)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      <span className="text-base leading-none">{label}</span>
    </button>
  );
}

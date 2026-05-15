import { Minus, Square, X, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';

export function TitleBar({ host }: { host: { username: string; hostname: string } | null }) {
  const [maxed, setMaxed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    window.neon.windowIsMaximized().then((v) => !cancelled && setMaxed(v));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className="flex h-9 select-none items-center justify-between px-3 text-xs"
      style={{
        borderBottom: '1px solid var(--border)',
        background: 'var(--surface-alt)',
        WebkitAppRegion: 'drag',
      } as React.CSSProperties}
    >
      <div className="flex items-center gap-2 font-ui">
        <Sparkles size={14} style={{ color: 'var(--accent)' }} className="animate-pulse-soft" />
        <span style={{ color: 'var(--text)' }} className="font-semibold tracking-wide">
          Neon Terminal
        </span>
        {host && (
          <span className="text-xs" style={{ color: 'var(--text-subtle)' }}>
            · {host.username}@{host.hostname}
          </span>
        )}
      </div>
      <div
        className="flex items-center gap-0.5"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <WindowBtn onClick={() => window.neon.windowMinimize()}>
          <Minus size={14} />
        </WindowBtn>
        <WindowBtn
          onClick={async () => setMaxed(await window.neon.windowMaximize())}
        >
          <Square size={12} />
        </WindowBtn>
        <WindowBtn onClick={() => window.neon.windowClose()} dangerOnHover>
          <X size={14} />
        </WindowBtn>
      </div>
    </div>
  );
}

function WindowBtn({
  onClick,
  children,
  dangerOnHover = false,
}: {
  onClick: () => void;
  children: React.ReactNode;
  dangerOnHover?: boolean;
}) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      className="grid h-7 w-9 place-items-center rounded transition"
      style={{
        background: hover ? (dangerOnHover ? 'var(--danger)' : 'var(--surface)') : 'transparent',
        color: hover && dangerOnHover ? '#fff' : 'var(--text-muted)',
      }}
    >
      {children}
    </button>
  );
}

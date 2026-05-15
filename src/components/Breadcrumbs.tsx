import { ChevronLeft, House, ArrowLeft, ArrowRight } from 'lucide-react';
import { useTabs } from '../stores/tabs';
import { useEffect, useState } from 'react';
import { sendCdToActive } from '../lib/cd';

export function Breadcrumbs() {
  const { tabs, activeId, navigateBack, navigateForward } = useTabs();
  const active = tabs.find((t) => t.id === activeId);
  const [home, setHome] = useState<string>('');

  useEffect(() => {
    window.neon.hostInfo().then((h) => setHome(h.homeDir));
  }, []);

  if (!active) return null;

  const cwd = active.cwd;
  const parts = splitPath(cwd);
  const canBack = active.historyIndex > 0;
  const canForward = active.historyIndex < active.history.length - 1;

  return (
    <div
      className="flex h-9 items-center gap-1 px-2"
      dir="ltr"
      style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface-alt)' }}
    >
      <NavBtn
        onClick={() => {
          const cwd = navigateBack(active.id);
          if (cwd) sendCdToActive(cwd);
        }}
        disabled={!canBack}
        title="חזור (Alt+Left)"
      >
        <ArrowLeft size={14} />
      </NavBtn>
      <NavBtn
        onClick={() => {
          const cwd = navigateForward(active.id);
          if (cwd) sendCdToActive(cwd);
        }}
        disabled={!canForward}
        title="קדימה (Alt+Right)"
      >
        <ArrowRight size={14} />
      </NavBtn>
      <NavBtn onClick={() => home && sendCdToActive(home)} title="בית">
        <House size={14} />
      </NavBtn>
      <div className="mx-1 h-5 w-px" style={{ background: 'var(--border)' }} />
      <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto text-xs font-mono">
        {parts.map((p, i) => {
          const segPath = joinPath(parts.slice(0, i + 1));
          return (
            <div key={i} className="flex items-center gap-0.5">
              <button
                onClick={() => sendCdToActive(segPath)}
                className="rounded px-1.5 py-0.5 transition"
                style={{ color: i === parts.length - 1 ? 'var(--accent)' : 'var(--text-muted)' }}
                onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
                onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
              >
                {p}
              </button>
              {i < parts.length - 1 && (
                <ChevronLeft
                  size={10}
                  style={{ color: 'var(--text-subtle)', transform: 'scaleX(-1)' }}
                />
              )}
            </div>
          );
        })}
      </div>
      {active.branch && (
        <div
          className="rounded px-2 py-0.5 text-xs font-mono"
          style={{
            background: 'color-mix(in srgb, var(--accent) 14%, transparent)',
            color: 'var(--accent)',
            border: '1px solid var(--accent-dim)',
          }}
          dir="ltr"
        >
          {active.branch}
        </div>
      )}
    </div>
  );
}

function NavBtn({
  onClick,
  disabled,
  children,
  title,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className="grid h-7 w-7 place-items-center rounded transition"
      style={{
        color: disabled ? 'var(--text-subtle)' : 'var(--text-muted)',
        opacity: disabled ? 0.5 : 1,
      }}
      onMouseEnter={(e) => {
        if (!disabled) e.currentTarget.style.background = 'var(--surface)';
      }}
      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
    >
      {children}
    </button>
  );
}

function splitPath(p: string): string[] {
  if (!p) return [];
  // Windows: C:\Users\Omri\projects
  const winDrive = /^([A-Za-z]:)([\\/](.*))?$/.exec(p);
  if (winDrive) {
    const drive = winDrive[1];
    const rest = winDrive[3] || '';
    return [drive, ...rest.split(/[\\/]/).filter(Boolean)];
  }
  // POSIX: /home/user
  if (p.startsWith('/')) {
    const parts = p.split('/').filter(Boolean);
    return ['/', ...parts];
  }
  return p.split(/[\\/]/).filter(Boolean);
}

function joinPath(parts: string[]): string {
  if (parts.length === 0) return '';
  const first = parts[0];
  if (/^[A-Za-z]:$/.test(first)) {
    return [first, ...parts.slice(1)].join('\\') + (parts.length === 1 ? '\\' : '');
  }
  if (first === '/') {
    return '/' + parts.slice(1).join('/');
  }
  return parts.join('/');
}

import { Search, Settings as SettingsIcon, Command, FolderSearch, Network, Database } from 'lucide-react';
import { useUi } from '../stores/ui';
import { useEffect, useState } from 'react';
import { useSettings } from '../stores/settings';
import { formatShortcut } from '../hooks/useShortcut';

export function StatusBar() {
  const { openOverlay } = useUi();
  const settings = useSettings((s) => s.settings);
  const [stats, setStats] = useState<{ commands: number; directories: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const s = await window.neon.dbStats();
        if (!cancelled) setStats({ commands: s.commands, directories: s.directories });
      } catch {
        // ignore
      }
    };
    tick();
    const id = window.setInterval(tick, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const k = (id: string) => (settings?.shortcuts[id] ? formatShortcut(settings.shortcuts[id]) : '');

  return (
    <div
      className="flex h-7 select-none items-center justify-between px-3 text-[11px] font-ui"
      style={{
        background: 'var(--surface-alt)',
        borderTop: '1px solid var(--border)',
        color: 'var(--text-muted)',
      }}
    >
      <div className="flex items-center gap-1">
        <Pill onClick={() => openOverlay('commandPalette')} title={k('app.commandPalette')}>
          <Command size={11} /> פקודות
        </Pill>
        <Pill onClick={() => openOverlay('directoryPicker')} title={k('app.directoryPicker')}>
          <FolderSearch size={11} /> תיקיות
        </Pill>
        <Pill onClick={() => openOverlay('memorySearch')} title={k('memory.search')}>
          <Search size={11} /> זיכרון
        </Pill>
        <Pill onClick={() => openOverlay('portsPanel')} title={k('app.togglePortsPanel')}>
          <Network size={11} /> פורטים
        </Pill>
      </div>
      <div className="flex items-center gap-3" dir="ltr">
        {stats && (
          <span className="flex items-center gap-1" style={{ color: 'var(--text-subtle)' }}>
            <Database size={11} /> {stats.commands} cmds · {stats.directories} dirs
          </span>
        )}
        <button
          onClick={() => openOverlay('settings')}
          className="flex items-center gap-1 rounded px-2 py-0.5 transition"
          style={{ color: 'var(--text-muted)' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          title={k('app.settings')}
        >
          <SettingsIcon size={11} /> הגדרות
        </button>
      </div>
    </div>
  );
}

function Pill({
  onClick,
  children,
  title,
}: {
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 rounded px-2 py-0.5 transition"
      style={{ color: 'var(--text-muted)' }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'var(--surface)';
        e.currentTarget.style.color = 'var(--text)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = 'var(--text-muted)';
      }}
      title={title}
    >
      {children}
    </button>
  );
}

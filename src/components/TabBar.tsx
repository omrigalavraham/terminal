import { useEffect } from 'react';
import { Plus, X, GitBranch } from 'lucide-react';
import { useTabs, type TabState } from '../stores/tabs';
import { useSettings } from '../stores/settings';
import { randomId } from '../lib/id';

export function TabBar() {
  const { tabs, activeId, add, remove, setActive } = useTabs();
  const settings = useSettings((s) => s.settings);

  // Ensure we always have at least one tab.
  useEffect(() => {
    if (!settings) return;
    if (tabs.length > 0) return;
    (async () => {
      const host = await window.neon.hostInfo();
      const cwd = settings.startupCwd ?? host.homeDir;
      add({ id: randomId(), cwd, shell: settings.shell });
    })();
  }, [tabs.length, settings, add]);

  const newTab = async () => {
    const host = await window.neon.hostInfo();
    const cwd = settings?.startupCwd ?? host.homeDir;
    add({ id: randomId(), cwd, shell: settings?.shell ?? host.defaultShell });
  };

  return (
    <div
      className="flex h-10 select-none items-center gap-1 overflow-x-auto px-2"
      style={{
        background: 'var(--surface-alt)',
        borderBottom: '1px solid var(--border)',
      }}
    >
      {tabs.map((t) => (
        <Tab
          key={t.id}
          tab={t}
          active={t.id === activeId}
          onClick={() => setActive(t.id)}
          onClose={() => {
            remove(t.id);
            window.neon.ptyKill(t.id).catch(() => {});
          }}
        />
      ))}
      <button
        onClick={newTab}
        className="grid h-7 w-7 place-items-center rounded transition"
        style={{ color: 'var(--text-muted)' }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        title="טאב חדש (Ctrl+T)"
      >
        <Plus size={16} />
      </button>
    </div>
  );
}

function Tab({
  tab,
  active,
  onClick,
  onClose,
}: {
  tab: TabState;
  active: boolean;
  onClick: () => void;
  onClose: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="group flex h-8 max-w-[220px] cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-ui transition"
      style={{
        background: active ? 'var(--background)' : 'transparent',
        border: `1px solid ${active ? 'var(--border-strong)' : 'transparent'}`,
        color: active ? 'var(--text)' : 'var(--text-muted)',
        boxShadow: active ? 'inset 0 1px 0 var(--accent-dim)' : 'none',
      }}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{
          background: active ? 'var(--accent)' : 'var(--text-subtle)',
          boxShadow: active ? '0 0 6px var(--accent)' : 'none',
        }}
      />
      <span className="truncate" dir="ltr">
        {tab.title}
      </span>
      {tab.branch && (
        <span
          className="flex items-center gap-0.5 text-[10px]"
          style={{ color: 'var(--text-subtle)' }}
          dir="ltr"
        >
          <GitBranch size={9} />
          {tab.branch}
        </span>
      )}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="ml-1 grid h-4 w-4 place-items-center rounded opacity-0 transition group-hover:opacity-100"
        style={{ color: 'var(--text-muted)' }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--danger)';
          e.currentTarget.style.color = '#fff';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = 'var(--text-muted)';
        }}
      >
        <X size={10} />
      </button>
    </div>
  );
}

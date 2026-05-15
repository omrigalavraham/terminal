import { useState } from 'react';
import { Overlay } from '../Overlay';
import { Palette, Type, Keyboard, ShieldCheck, Terminal as TerminalIcon, Folder, X, Sparkles } from 'lucide-react';
import { ThemeTab } from './ThemeTab';
import { TypographyTab } from './TypographyTab';
import { ShortcutsTab } from './ShortcutsTab';
import { ShellTab } from './ShellTab';
import { PrivacyTab } from './PrivacyTab';
import { IndexerTab } from './IndexerTab';

type TabId = 'theme' | 'typography' | 'shortcuts' | 'shell' | 'privacy' | 'indexer';

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<TabId>('theme');

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'theme', label: 'ערכת נושא', icon: <Palette size={14} /> },
    { id: 'typography', label: 'גופן ותצוגה', icon: <Type size={14} /> },
    { id: 'shortcuts', label: 'מקשי קיצור', icon: <Keyboard size={14} /> },
    { id: 'shell', label: 'מעטפת', icon: <TerminalIcon size={14} /> },
    { id: 'privacy', label: 'פרטיות וזיכרון', icon: <ShieldCheck size={14} /> },
    { id: 'indexer', label: 'אינדקסר תיקיות', icon: <Folder size={14} /> },
  ];

  return (
    <Overlay onClose={onClose} width={980} height={640}>
      <div className="flex h-full" dir="rtl">
        <aside
          className="w-48 shrink-0 p-2"
          style={{ background: 'var(--surface-alt)', borderInlineStart: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-2 px-2 py-2 text-xs font-ui font-semibold uppercase tracking-wide" style={{ color: 'var(--text-subtle)' }}>
            <Sparkles size={12} style={{ color: 'var(--accent)' }} /> הגדרות
          </div>
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm font-ui transition"
              style={{
                background: tab === t.id ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : 'transparent',
                color: tab === t.id ? 'var(--accent)' : 'var(--text-muted)',
                border: tab === t.id ? '1px solid var(--accent-dim)' : '1px solid transparent',
              }}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className="flex items-center justify-between px-4 py-2"
            style={{ borderBottom: '1px solid var(--border)' }}
          >
            <div className="text-sm font-ui font-semibold" style={{ color: 'var(--text)' }}>
              {tabs.find((t) => t.id === tab)?.label}
            </div>
            <button onClick={onClose} className="neon-button" style={{ padding: '4px 8px' }}>
              <X size={12} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin p-5">
            {tab === 'theme' && <ThemeTab />}
            {tab === 'typography' && <TypographyTab />}
            {tab === 'shortcuts' && <ShortcutsTab />}
            {tab === 'shell' && <ShellTab />}
            {tab === 'privacy' && <PrivacyTab />}
            {tab === 'indexer' && <IndexerTab />}
          </div>
        </div>
      </div>
    </Overlay>
  );
}

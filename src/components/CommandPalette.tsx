import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Command as CmdIcon,
  Search,
  Settings as SettingsIcon,
  Network,
  FolderSearch,
  Database,
  Plus,
  X,
  Palette,
  HardDrive,
  ArrowLeft,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { Overlay } from './Overlay';
import { useUi } from '../stores/ui';
import { useSettings } from '../stores/settings';
import { useTabs } from '../stores/tabs';
import { THEMES } from '../themes/presets';
import { sendCdToActive } from '../lib/cd';

interface Action {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  run: () => void | Promise<void>;
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const ui = useUi();
  const settingsStore = useSettings();

  const actions = useMemo<Action[]>(() => {
    const list: Action[] = [
      {
        id: 'overlay.directoryPicker',
        label: 'חיפוש תיקייה',
        hint: 'Ctrl+G',
        icon: <FolderSearch size={14} />,
        run: () => {
          ui.openOverlay('directoryPicker');
        },
      },
      {
        id: 'overlay.memorySearch',
        label: 'חיפוש בזיכרון',
        hint: 'Ctrl+R',
        icon: <Database size={14} />,
        run: () => ui.openOverlay('memorySearch'),
      },
      {
        id: 'overlay.ports',
        label: 'פאנל פורטים',
        hint: 'Ctrl+Shift+L',
        icon: <Network size={14} />,
        run: () => ui.openOverlay('portsPanel'),
      },
      {
        id: 'overlay.settings',
        label: 'הגדרות',
        hint: 'Ctrl+,',
        icon: <SettingsIcon size={14} />,
        run: () => ui.openOverlay('settings'),
      },
      {
        id: 'tab.new',
        label: 'טאב חדש',
        hint: 'Ctrl+T',
        icon: <Plus size={14} />,
        run: async () => {
          const host = await window.neon.hostInfo();
          const { randomId } = await import('../lib/id');
          useTabs.getState().add({
            id: randomId(),
            cwd: settingsStore.settings?.startupCwd ?? host.homeDir,
            shell: settingsStore.settings?.shell ?? host.defaultShell,
          });
        },
      },
      {
        id: 'tab.close',
        label: 'סגור טאב נוכחי',
        hint: 'Ctrl+W',
        icon: <X size={14} />,
        run: () => {
          const id = useTabs.getState().activeId;
          if (!id) return;
          window.neon.ptyKill(id).catch(() => {});
          useTabs.getState().remove(id);
        },
      },
      {
        id: 'nav.back',
        label: 'נווט אחורה',
        hint: 'Alt+Left',
        icon: <ArrowLeft size={14} />,
        run: () => {
          const id = useTabs.getState().activeId;
          if (!id) return;
          const cwd = useTabs.getState().navigateBack(id);
          if (cwd) sendCdToActive(cwd);
        },
      },
      {
        id: 'nav.forward',
        label: 'נווט קדימה',
        hint: 'Alt+Right',
        icon: <ArrowRight size={14} />,
        run: () => {
          const id = useTabs.getState().activeId;
          if (!id) return;
          const cwd = useTabs.getState().navigateForward(id);
          if (cwd) sendCdToActive(cwd);
        },
      },
      {
        id: 'fs.reindex',
        label: 'סרוק תיקיות מחדש',
        icon: <HardDrive size={14} />,
        run: async () => {
          await window.neon.indexerRescan();
          ui.setToast({ kind: 'success', message: 'אינדקסר התחיל מחדש' });
        },
      },
      {
        id: 'view.toggleFileTree',
        label: ui.fileTreeOpen ? 'הסתר עץ קבצים' : 'הצג עץ קבצים',
        hint: 'Ctrl+B',
        icon: <FolderSearch size={14} />,
        run: () => ui.setFileTreeOpen(!ui.fileTreeOpen),
      },
    ];

    // Themes
    for (const t of THEMES) {
      list.push({
        id: `theme.${t.id}`,
        label: `ערכת נושא: ${t.name}`,
        hint: t.description,
        icon: <Palette size={14} style={{ color: t.colors.accent }} />,
        run: () => settingsStore.patch({ themeId: t.id }),
      });
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.fileTreeOpen, settingsStore.settings?.themeId]);

  const filtered = useMemo(() => {
    if (!q.trim()) return actions;
    const s = q.toLowerCase();
    return actions
      .map((a) => ({ a, score: score(s, a.label.toLowerCase()) + score(s, a.id.toLowerCase()) * 0.5 }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.a);
  }, [q, actions]);

  useEffect(() => setSelected(0), [q]);

  const runIdx = async (i: number) => {
    const a = filtered[i];
    if (!a) return;
    await a.run();
    onClose();
  };

  const onKey = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(filtered.length - 1, s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      await runIdx(selected);
    }
  };

  return (
    <Overlay onClose={onClose} width={680} height={520}>
      <div className="flex h-full flex-col" dir="rtl">
        <div className="flex items-center gap-2 px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <CmdIcon size={14} style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="הקלד פעולה…"
            className="neon-input"
            style={{ background: 'transparent', border: 'none', padding: 0, fontSize: 14 }}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          {filtered.length === 0 && (
            <div className="grid h-full place-items-center text-sm font-ui" style={{ color: 'var(--text-subtle)' }}>
              לא נמצא
            </div>
          )}
          {filtered.map((a, i) => (
            <button
              key={a.id}
              onClick={() => runIdx(i)}
              onMouseEnter={() => setSelected(i)}
              className="flex w-full items-center gap-3 px-3 py-2 text-right text-sm transition"
              style={{
                background: i === selected ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'transparent',
                color: 'var(--text)',
                borderRight: i === selected ? '2px solid var(--accent)' : '2px solid transparent',
              }}
            >
              <span style={{ color: 'var(--accent)' }}>{a.icon}</span>
              <span className="flex-1 truncate text-right font-ui">{a.label}</span>
              {a.hint && (
                <span className="font-mono text-[10px]" style={{ color: 'var(--text-subtle)' }} dir="ltr">
                  {a.hint}
                </span>
              )}
            </button>
          ))}
        </div>
        <div
          className="flex items-center justify-between gap-3 px-3 py-1.5 text-[10px] font-ui"
          style={{ background: 'var(--surface-alt)', borderTop: '1px solid var(--border)', color: 'var(--text-subtle)' }}
          dir="ltr"
        >
          <span className="flex items-center gap-1">
            <Sparkles size={10} /> Command Palette
          </span>
          <span>↑↓ select · Enter run · Esc close</span>
        </div>
      </div>
    </Overlay>
  );
}

function score(needle: string, hay: string): number {
  if (!needle) return 1;
  if (hay === needle) return 1000;
  const idx = hay.indexOf(needle);
  if (idx >= 0) return 500 - idx;
  let i = 0;
  let s = 0;
  for (let j = 0; j < hay.length && i < needle.length; j++) {
    if (hay[j] === needle[i]) {
      s += 4;
      i++;
    }
  }
  return i === needle.length ? s : 0;
}

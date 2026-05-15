import { useEffect, useState } from 'react';
import { Overlay } from './Overlay';
import { Database, Search, Terminal, FileText, MessageSquare, Pin, Pencil } from 'lucide-react';
import type { SearchHit } from '../../shared/types';
import { useUi } from '../stores/ui';
import { useTabs } from '../stores/tabs';

export function MemorySearch({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [selected, setSelected] = useState(0);
  const setToast = useUi((s) => s.setToast);

  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(async () => {
      if (!q.trim()) {
        setHits([]);
        return;
      }
      const list = await window.neon.searchMemory(q, 40);
      if (!cancelled) {
        setHits(list);
        setSelected(0);
      }
    }, 100);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q]);

  const insertIntoActive = async (snippet: string) => {
    const activeId = useTabs.getState().activeId;
    if (!activeId) return;
    const text = stripSnippetMarkers(snippet);
    await window.neon.ptyWrite(activeId, text);
    setToast({ kind: 'success', message: 'הוזרק לטרמינל' });
    onClose();
  };

  const copy = async (s: string) => {
    await navigator.clipboard.writeText(stripSnippetMarkers(s));
    setToast({ kind: 'success', message: 'הועתק' });
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(hits.length - 1, s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const h = hits[selected];
      if (!h) return;
      if (e.ctrlKey) {
        copy(h.snippet);
      } else {
        insertIntoActive(h.snippet);
      }
    }
  };

  return (
    <Overlay onClose={onClose} width={780} height={520}>
      <div className="flex h-full flex-col" dir="rtl">
        <div className="flex items-center gap-2 px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <Database size={14} style={{ color: 'var(--accent)' }} />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="חפש בפקודות, פלטים, והערות מהעבר…"
            className="neon-input"
            style={{ background: 'transparent', border: 'none', padding: 0, fontSize: 14 }}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          {!q.trim() && (
            <div className="grid h-full place-items-center font-ui text-sm" style={{ color: 'var(--text-subtle)' }}>
              <div className="text-center">
                <Search className="mx-auto mb-2" size={20} />
                <div>חפש בזיכרון שיחות</div>
                <div className="mt-1 text-[10px]">FTS5 על פקודות, פלטים, הערות</div>
              </div>
            </div>
          )}
          {q.trim() && hits.length === 0 && (
            <div className="grid h-full place-items-center font-ui text-sm" style={{ color: 'var(--text-subtle)' }}>
              לא נמצא
            </div>
          )}
          {hits.map((h, i) => (
            <button
              key={`${h.kind}:${h.id}:${i}`}
              onClick={() => insertIntoActive(h.snippet)}
              onMouseEnter={() => setSelected(i)}
              className="flex w-full items-start gap-3 px-3 py-2 text-right transition"
              style={{
                background: i === selected ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'transparent',
                borderRight: i === selected ? '2px solid var(--accent)' : '2px solid transparent',
              }}
            >
              <KindIcon kind={h.kind} />
              <div className="min-w-0 flex-1">
                <div className="break-words font-mono text-xs" style={{ color: 'var(--text)' }} dir="ltr">
                  {renderSnippet(h.snippet)}
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[10px] font-ui" style={{ color: 'var(--text-subtle)' }}>
                  <span>{kindLabel(h.kind)}</span>
                  {h.cwd && <span dir="ltr">· {h.cwd}</span>}
                  <span>· {formatWhen(h.when)}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
        <div
          className="flex items-center justify-between gap-3 px-3 py-1.5 text-[10px] font-ui"
          style={{ background: 'var(--surface-alt)', borderTop: '1px solid var(--border)', color: 'var(--text-subtle)' }}
          dir="ltr"
        >
          <span>Enter: הזרק לטרמינל · Ctrl+Enter: העתק</span>
          <span>Esc לסגירה</span>
        </div>
      </div>
    </Overlay>
  );
}

function KindIcon({ kind }: { kind: SearchHit['kind'] }) {
  const map = {
    command: { I: Terminal, c: 'var(--accent)' },
    output: { I: FileText, c: 'var(--success)' },
    note: { I: MessageSquare, c: 'var(--warning)' },
  } as const;
  const { I, c } = map[kind];
  return <I size={14} style={{ color: c, flexShrink: 0, marginTop: 2 }} />;
}

function kindLabel(kind: SearchHit['kind']): string {
  return { command: 'פקודה', output: 'פלט', note: 'הערה' }[kind];
}

function renderSnippet(s: string): React.ReactNode {
  // The DB returns highlights wrapped in ⟦…⟧.
  const parts = s.split(/(⟦[^⟧]+⟧)/g);
  return parts.map((part, i) => {
    if (part.startsWith('⟦') && part.endsWith('⟧')) {
      return (
        <span
          key={i}
          style={{
            background: 'color-mix(in srgb, var(--accent) 28%, transparent)',
            color: 'var(--accent)',
            padding: '1px 2px',
            borderRadius: 2,
          }}
        >
          {part.slice(1, -1)}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function stripSnippetMarkers(s: string): string {
  return s.replace(/⟦([^⟧]+)⟧/g, '$1').replace(/…/g, '');
}

function formatWhen(ms: number): string {
  const d = new Date(ms);
  const now = Date.now();
  const diff = now - ms;
  if (diff < 60_000) return 'הרגע';
  if (diff < 3600_000) return `לפני ${Math.round(diff / 60_000)} ד`;
  if (diff < 86400_000) return `לפני ${Math.round(diff / 3600_000)} ש`;
  if (diff < 7 * 86400_000) return `לפני ${Math.round(diff / 86400_000)} ימים`;
  return d.toLocaleDateString('he-IL');
}

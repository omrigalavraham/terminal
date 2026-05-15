import { useEffect, useState } from 'react';
import { useSettings } from '../../stores/settings';
import { Folder, RefreshCw, X, Plus } from 'lucide-react';

export function IndexerTab() {
  const settings = useSettings((s) => s.settings);
  const patch = useSettings((s) => s.patch);
  const [status, setStatus] = useState<{ running: boolean; entries: number; lastIndexAt: number } | null>(null);
  const [newPath, setNewPath] = useState('');
  const [newExclude, setNewExclude] = useState('');

  useEffect(() => {
    const tick = () => window.neon.indexerStatus().then(setStatus);
    tick();
    const id = window.setInterval(tick, 1500);
    return () => window.clearInterval(id);
  }, []);

  if (!settings) return null;

  return (
    <div className="space-y-5">
      <div
        className="flex items-center justify-between rounded-lg p-3"
        style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}
      >
        <div className="text-sm font-ui">
          <div className="flex items-center gap-2" style={{ color: 'var(--text)' }}>
            <Folder size={14} style={{ color: 'var(--accent)' }} />
            סטטוס אינדקסר
          </div>
          {status && (
            <div className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              {status.running ? 'סורק…' : 'לא פעיל'} · {status.entries.toLocaleString()} תיקיות
              {status.lastIndexAt > 0 && ` · אחרון: ${new Date(status.lastIndexAt).toLocaleTimeString('he-IL')}`}
            </div>
          )}
        </div>
        <button
          onClick={() => window.neon.indexerRescan()}
          className="neon-button"
          style={{ padding: '6px 10px' }}
        >
          <RefreshCw size={12} /> סרוק מחדש
        </button>
      </div>

      <ListEditor
        title="נתיבי סריקה"
        description="האינדקסר יסרוק את כל הנתיבים הללו עד עומק 5. פנימי 50,000 תיקיות."
        items={settings.indexerPaths}
        onChange={(items) => patch({ indexerPaths: items })}
        newValue={newPath}
        setNewValue={setNewPath}
        placeholder="C:\dev"
      />

      <ListEditor
        title="החרגות (שמות תיקיות שלא יוסרקו)"
        description="כל תיקייה ששמה תואם אחד מהשמות הללו תידלג."
        items={settings.indexerExcludes}
        onChange={(items) => patch({ indexerExcludes: items })}
        newValue={newExclude}
        setNewValue={setNewExclude}
        placeholder="node_modules"
      />
    </div>
  );
}

function ListEditor({
  title,
  description,
  items,
  onChange,
  newValue,
  setNewValue,
  placeholder,
}: {
  title: string;
  description: string;
  items: string[];
  onChange: (items: string[]) => void;
  newValue: string;
  setNewValue: (v: string) => void;
  placeholder: string;
}) {
  const add = () => {
    const v = newValue.trim();
    if (!v) return;
    if (items.includes(v)) return;
    onChange([...items, v]);
    setNewValue('');
  };
  return (
    <div>
      <div className="mb-1 text-xs font-ui font-semibold uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
        {title}
      </div>
      <p className="mb-2 text-xs font-ui" style={{ color: 'var(--text-muted)' }}>
        {description}
      </p>
      <div className="space-y-1">
        {items.map((it) => (
          <div
            key={it}
            className="flex items-center justify-between rounded px-2 py-1 text-xs font-mono"
            style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}
            dir="ltr"
          >
            <span style={{ color: 'var(--text)' }}>{it}</span>
            <button
              onClick={() => onChange(items.filter((x) => x !== it))}
              className="grid h-5 w-5 place-items-center rounded transition"
              style={{ color: 'var(--text-subtle)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--danger)';
                e.currentTarget.style.color = '#fff';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--text-subtle)';
              }}
            >
              <X size={11} />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add();
          }}
          placeholder={placeholder}
          className="neon-input"
          dir="ltr"
        />
        <button onClick={add} className="neon-button-accent neon-button" style={{ padding: '6px 10px' }}>
          <Plus size={12} /> הוסף
        </button>
      </div>
    </div>
  );
}

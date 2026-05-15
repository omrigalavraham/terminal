import { useState } from 'react';
import { useSettings } from '../../stores/settings';
import { formatShortcut } from '../../hooks/useShortcut';
import { RotateCcw } from 'lucide-react';

const GROUPS: Array<{ title: string; items: Array<{ id: string; label: string }> }> = [
  {
    title: 'יישום',
    items: [
      { id: 'app.commandPalette', label: 'Command Palette' },
      { id: 'app.directoryPicker', label: 'חיפוש תיקייה' },
      { id: 'app.settings', label: 'פתח הגדרות' },
      { id: 'app.toggleFileTree', label: 'הצג/הסתר עץ קבצים' },
      { id: 'app.togglePortsPanel', label: 'פאנל פורטים' },
    ],
  },
  {
    title: 'טאבים',
    items: [
      { id: 'tab.new', label: 'טאב חדש' },
      { id: 'tab.close', label: 'סגור טאב' },
      { id: 'tab.next', label: 'טאב הבא' },
      { id: 'tab.previous', label: 'טאב קודם' },
      { id: 'tab.splitVertical', label: 'פיצול אנכי' },
    ],
  },
  {
    title: 'טרמינל',
    items: [
      { id: 'terminal.clear', label: 'נקה מסך' },
      { id: 'terminal.search', label: 'חפש בפלט' },
      { id: 'terminal.copy', label: 'העתק' },
      { id: 'terminal.paste', label: 'הדבק' },
    ],
  },
  {
    title: 'ניווט תיקיות',
    items: [
      { id: 'nav.back', label: 'חזור אחורה' },
      { id: 'nav.forward', label: 'קדימה' },
      { id: 'nav.up', label: 'תיקייה מעלה' },
    ],
  },
  {
    title: 'זיכרון',
    items: [{ id: 'memory.search', label: 'חיפוש בזיכרון' }],
  },
  {
    title: 'סימניות (Alt+1..9)',
    items: Array.from({ length: 9 }, (_, i) => ({
      id: `bookmark.${i + 1}`,
      label: `סימנייה ${i + 1}`,
    })),
  },
];

export function ShortcutsTab() {
  const settings = useSettings((s) => s.settings);
  const patch = useSettings((s) => s.patch);
  const reset = useSettings((s) => s.reset);
  const [capturing, setCapturing] = useState<string | null>(null);

  if (!settings) return null;

  const capture = (id: string) => (e: React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setCapturing(null);
      return;
    }
    if (e.key === 'Backspace') {
      patch({ shortcuts: { ...settings.shortcuts, [id]: '' } });
      setCapturing(null);
      return;
    }
    const parts: string[] = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.shiftKey) parts.push('Shift');
    if (e.altKey) parts.push('Alt');
    if (e.metaKey) parts.push('Meta');
    const key = e.key;
    if (key === 'Control' || key === 'Shift' || key === 'Alt' || key === 'Meta') return;
    const norm = key.length === 1 ? key.toUpperCase() : key;
    parts.push(norm);
    const spec = parts.join('+');
    patch({ shortcuts: { ...settings.shortcuts, [id]: spec } });
    setCapturing(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm font-ui" style={{ color: 'var(--text-muted)' }}>
          לחץ על תיבת קיצור כדי לעדכן. הקלד את הצירוף החדש. Backspace מנקה, Esc מבטל.
        </p>
        <button
          onClick={() => {
            if (window.confirm('לאפס את כל מקשי הקיצור לברירת המחדל?')) reset();
          }}
          className="neon-button"
          style={{ padding: '4px 10px' }}
        >
          <RotateCcw size={12} /> איפוס
        </button>
      </div>
      {GROUPS.map((g) => (
        <div key={g.title}>
          <div className="mb-2 text-xs font-ui font-semibold uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
            {g.title}
          </div>
          <div className="grid grid-cols-1 gap-1 md:grid-cols-2">
            {g.items.map((item) => {
              const value = settings.shortcuts[item.id] || '';
              const isCapturing = capturing === item.id;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded px-3 py-2"
                  style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}
                >
                  <span className="text-sm font-ui" style={{ color: 'var(--text)' }}>
                    {item.label}
                  </span>
                  <button
                    onKeyDown={isCapturing ? capture(item.id) : undefined}
                    onClick={() => setCapturing(item.id)}
                    onBlur={() => setCapturing(null)}
                    className="min-w-[120px] rounded px-2 py-1 text-xs font-mono transition"
                    style={{
                      background: isCapturing ? 'var(--accent)' : 'var(--surface)',
                      color: isCapturing ? 'var(--background)' : 'var(--text)',
                      border: `1px solid ${isCapturing ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                    dir="ltr"
                  >
                    {isCapturing ? 'הקלד צירוף...' : value ? formatShortcut(value) : '—'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

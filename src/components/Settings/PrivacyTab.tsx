import { useEffect, useState } from 'react';
import { useSettings } from '../../stores/settings';
import { ShieldCheck, Database, AlertTriangle } from 'lucide-react';

export function PrivacyTab() {
  const settings = useSettings((s) => s.settings);
  const patch = useSettings((s) => s.patch);
  const [stats, setStats] = useState<{ commands: number; notes: number; sessions: number; directories: number } | null>(null);

  useEffect(() => {
    window.neon.dbStats().then(setStats);
  }, []);

  if (!settings) return null;

  return (
    <div className="space-y-5">
      <div
        className="rounded-lg p-4"
        style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}
      >
        <div className="mb-1 flex items-center gap-2">
          <ShieldCheck size={16} style={{ color: 'var(--success)' }} />
          <span className="text-sm font-ui font-semibold" style={{ color: 'var(--text)' }}>
            הסתרת סודות אוטומטית
          </span>
        </div>
        <p className="mb-3 text-xs font-ui" style={{ color: 'var(--text-muted)' }}>
          לפני שפקודות ופלטים נכתבים ל-DB, מערכת ההסתרה מסננת מפתחות API ידועים (Anthropic / OpenAI /
          GitHub / AWS / Google), טוקני Bearer, מפתחות פרטיים, ומשתני סביבה שתואמים את הדפוס
          <code className="mx-1" style={{ color: 'var(--accent)' }}>*SECRET|TOKEN|KEY|PASS*</code>.
        </p>
        <button
          onClick={() => patch({ redactSecrets: !settings.redactSecrets })}
          className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition"
          style={{
            background: settings.redactSecrets ? 'color-mix(in srgb, var(--success) 18%, transparent)' : 'var(--surface)',
            border: `1px solid ${settings.redactSecrets ? 'var(--success)' : 'var(--border)'}`,
            color: settings.redactSecrets ? 'var(--success)' : 'var(--text-muted)',
          }}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: settings.redactSecrets ? 'var(--success)' : 'var(--text-subtle)' }}
          />
          {settings.redactSecrets ? 'פעיל - מומלץ' : 'כבוי'}
        </button>
        {!settings.redactSecrets && (
          <div
            className="mt-2 flex items-start gap-1 rounded px-2 py-1.5 text-xs font-ui"
            style={{ background: 'color-mix(in srgb, var(--warning) 12%, transparent)', color: 'var(--warning)' }}
          >
            <AlertTriangle size={12} className="mt-0.5" />
            כיבוי ההסתרה משמעו שכל מה שתקליד - כולל סיסמאות וטוקנים - יישמר ב-DB המקומי.
          </div>
        )}
      </div>

      {stats && (
        <div
          className="rounded-lg p-4"
          style={{ background: 'var(--surface-alt)', border: '1px solid var(--border)' }}
        >
          <div className="mb-2 flex items-center gap-2">
            <Database size={16} style={{ color: 'var(--accent)' }} />
            <span className="text-sm font-ui font-semibold" style={{ color: 'var(--text)' }}>
              נתוני זיכרון מקומי
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <Stat n={stats.commands} l="פקודות" />
            <Stat n={stats.notes} l="הערות" />
            <Stat n={stats.sessions} l="sessions" />
            <Stat n={stats.directories} l="תיקיות" />
          </div>
          <p className="mt-3 text-xs font-ui" style={{ color: 'var(--text-subtle)' }}>
            ה-DB נשמר ב-userData של היישום (לא נשלח לשום מקום). אפשר למצוא אותו ב-
            <code className="mx-1" style={{ color: 'var(--accent)' }} dir="ltr">%APPDATA%\Neon Terminal</code>.
          </p>
        </div>
      )}
    </div>
  );
}

function Stat({ n, l }: { n: number; l: string }) {
  return (
    <div className="rounded-md py-2" style={{ background: 'var(--surface)' }}>
      <div className="font-mono text-lg" style={{ color: 'var(--accent)' }}>
        {n.toLocaleString()}
      </div>
      <div className="text-[10px] font-ui" style={{ color: 'var(--text-subtle)' }}>
        {l}
      </div>
    </div>
  );
}

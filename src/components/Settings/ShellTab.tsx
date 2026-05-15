import { useEffect, useState } from 'react';
import { useSettings } from '../../stores/settings';
import type { ShellKind, HostInfo } from '../../../shared/types';

const LABELS: Record<ShellKind, string> = {
  pwsh: 'PowerShell 7 (pwsh)',
  powershell: 'Windows PowerShell',
  cmd: 'cmd.exe',
  gitbash: 'Git Bash',
  wsl: 'WSL',
};

export function ShellTab() {
  const settings = useSettings((s) => s.settings);
  const patch = useSettings((s) => s.patch);
  const [host, setHost] = useState<HostInfo | null>(null);

  useEffect(() => {
    window.neon.hostInfo().then(setHost);
  }, []);

  if (!settings || !host) return null;
  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 text-xs font-ui font-semibold uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
          ברירת מחדל של מעטפת
        </div>
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {host.availableShells.map((s) => {
            const active = settings.shell === s;
            return (
              <button
                key={s}
                onClick={() => patch({ shell: s })}
                className="flex items-center justify-between rounded-md px-3 py-2 text-sm transition"
                style={{
                  background: active ? 'color-mix(in srgb, var(--accent) 16%, transparent)' : 'var(--surface-alt)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                  color: active ? 'var(--accent)' : 'var(--text)',
                }}
                dir="ltr"
              >
                <span>{LABELS[s] || s}</span>
                {active && (
                  <span className="rounded px-1.5 text-[10px]" style={{ background: 'var(--accent)', color: 'var(--background)' }}>
                    ברירת מחדל
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 text-xs font-ui font-semibold uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
          תיקיית עבודה התחלתית
        </div>
        <input
          value={settings.startupCwd ?? ''}
          onChange={(e) => patch({ startupCwd: e.target.value || null })}
          placeholder={host.homeDir}
          className="neon-input"
          dir="ltr"
        />
        <p className="mt-1 text-[10px] font-ui" style={{ color: 'var(--text-subtle)' }}>
          השאר ריק כדי לפתוח בתיקיית הבית.
        </p>
      </div>

      <div>
        <div className="mb-2 text-xs font-ui font-semibold uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
          תמיכת BIDI עברית בפלט הטרמינל
        </div>
        <button
          onClick={() => patch({ enableHebrewBidi: !settings.enableHebrewBidi })}
          className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition"
          style={{
            background: settings.enableHebrewBidi ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'var(--surface-alt)',
            border: `1px solid ${settings.enableHebrewBidi ? 'var(--accent-dim)' : 'var(--border)'}`,
            color: settings.enableHebrewBidi ? 'var(--accent)' : 'var(--text-muted)',
          }}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: settings.enableHebrewBidi ? 'var(--accent)' : 'var(--text-subtle)' }}
          />
          {settings.enableHebrewBidi ? 'דולק' : 'כבוי'}
        </button>
        <p className="mt-2 text-xs font-ui" style={{ color: 'var(--text-muted)' }}>
          מפעיל אלגוריתם Unicode BIDI על פלט שכולל עברית כדי שטקסט עברי יקרא נכון. רשת הטרמינל
          נשארת LTR (פקודות לא מתהפכות).
        </p>
      </div>
    </div>
  );
}

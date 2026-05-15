import { useSettings } from '../../stores/settings';
import { THEMES } from '../../themes/presets';
import { Check } from 'lucide-react';

export function ThemeTab() {
  const settings = useSettings((s) => s.settings);
  const patch = useSettings((s) => s.patch);
  if (!settings) return null;

  return (
    <div className="space-y-5">
      <p className="text-sm font-ui" style={{ color: 'var(--text-muted)' }}>
        כל ערכות הנושא עוברות WCAG AAA. רוויה מתחת ל-80% למניעת עומס עיניים.
      </p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {THEMES.map((t) => {
          const active = settings.themeId === t.id;
          return (
            <button
              key={t.id}
              onClick={() => patch({ themeId: t.id })}
              className="group flex flex-col gap-3 rounded-lg p-3 text-right transition"
              style={{
                background: active ? 'color-mix(in srgb, var(--accent) 12%, transparent)' : 'var(--surface-alt)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                boxShadow: active ? '0 0 16px var(--accent-dim)' : 'none',
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-ui">
                  <div
                    className="h-8 w-8 rounded-md"
                    style={{
                      background: t.colors.background,
                      boxShadow: `inset 0 0 0 1px ${t.colors.accent}55`,
                    }}
                  />
                  <div className="text-right">
                    <div className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                      {t.name}
                    </div>
                    <div className="text-[10px]" style={{ color: 'var(--text-subtle)' }}>
                      {t.mode === 'dark' ? 'כהה' : 'בהיר'}
                    </div>
                  </div>
                </div>
                {active && (
                  <span
                    className="grid h-5 w-5 place-items-center rounded-full"
                    style={{ background: 'var(--accent)', color: 'var(--background)' }}
                  >
                    <Check size={12} />
                  </span>
                )}
              </div>
              <div className="text-xs font-ui" style={{ color: 'var(--text-muted)' }}>
                {t.description}
              </div>
              <Swatches palette={t.colors} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Swatches({ palette }: { palette: any }) {
  const keys = ['red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'accent', 'foreground'] as const;
  return (
    <div className="flex gap-1">
      {keys.map((k) => (
        <div
          key={k}
          title={k}
          className="h-4 flex-1 rounded"
          style={{ background: palette[k] }}
        />
      ))}
    </div>
  );
}

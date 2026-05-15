import { useSettings } from '../../stores/settings';

export function TypographyTab() {
  const settings = useSettings((s) => s.settings);
  const patch = useSettings((s) => s.patch);
  if (!settings) return null;

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Field label="משפחת גופן">
        <select
          value={settings.fontFamily}
          onChange={(e) => patch({ fontFamily: e.target.value })}
          className="neon-input"
          dir="ltr"
        >
          <option>JetBrains Mono</option>
          <option>Cascadia Code</option>
          <option>Fira Code</option>
          <option>Consolas</option>
          <option>Hack</option>
          <option>monospace</option>
        </select>
      </Field>

      <Field label={`גודל גופן: ${settings.fontSize}px`}>
        <input
          type="range"
          min={9}
          max={28}
          value={settings.fontSize}
          onChange={(e) => patch({ fontSize: Number(e.target.value) })}
          className="w-full"
        />
      </Field>

      <Field label={`משקל גופן: ${settings.fontWeight}`}>
        <input
          type="range"
          min={300}
          max={700}
          step={100}
          value={settings.fontWeight}
          onChange={(e) => patch({ fontWeight: Number(e.target.value) })}
          className="w-full"
        />
      </Field>

      <Field label={`גובה שורה: ${settings.lineHeight.toFixed(2)}`}>
        <input
          type="range"
          min={1}
          max={2}
          step={0.05}
          value={settings.lineHeight}
          onChange={(e) => patch({ lineHeight: Number(e.target.value) })}
          className="w-full"
        />
      </Field>

      <Field label="סגנון סמן">
        <select
          value={settings.cursorStyle}
          onChange={(e) => patch({ cursorStyle: e.target.value as any })}
          className="neon-input"
          dir="ltr"
        >
          <option value="bar">bar | קו דק</option>
          <option value="block">block ▮ בלוק</option>
          <option value="underline">underline _ קו תחתון</option>
        </select>
      </Field>

      <Field label="הבהוב סמן">
        <Toggle
          value={settings.cursorBlink}
          onChange={(v) => patch({ cursorBlink: v })}
          label={settings.cursorBlink ? 'מהבהב' : 'קבוע'}
        />
      </Field>

      <Field label={`שקיפות רקע: ${Math.round(settings.backgroundOpacity * 100)}%`}>
        <input
          type="range"
          min={0.5}
          max={1}
          step={0.02}
          value={settings.backgroundOpacity}
          onChange={(e) => patch({ backgroundOpacity: Number(e.target.value) })}
          className="w-full"
        />
      </Field>

      <Field label={`Scrollback: ${settings.scrollback.toLocaleString()} שורות`}>
        <input
          type="range"
          min={1000}
          max={100000}
          step={1000}
          value={settings.scrollback}
          onChange={(e) => patch({ scrollback: Number(e.target.value) })}
          className="w-full"
        />
      </Field>

      <Field label="זוהר ניאון (Glow)">
        <Toggle
          value={settings.enableGlow}
          onChange={(v) => patch({ enableGlow: v })}
          label={settings.enableGlow ? 'דולק' : 'כבוי'}
        />
      </Field>

      <Field label="קווי סריקה (Scanlines)">
        <Toggle
          value={settings.enableScanlines}
          onChange={(v) => patch({ enableScanlines: v })}
          label={settings.enableScanlines ? 'דולק' : 'כבוי'}
        />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="space-y-1.5">
      <div className="text-xs font-ui" style={{ color: 'var(--text-muted)' }}>
        {label}
      </div>
      {children}
    </label>
  );
}

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition"
      style={{
        background: value ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'var(--surface-alt)',
        border: `1px solid ${value ? 'var(--accent-dim)' : 'var(--border)'}`,
        color: value ? 'var(--accent)' : 'var(--text-muted)',
      }}
    >
      <span
        className="h-2.5 w-2.5 rounded-full"
        style={{ background: value ? 'var(--accent)' : 'var(--text-subtle)' }}
      />
      {label}
    </button>
  );
}

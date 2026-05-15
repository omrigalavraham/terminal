import { useUi } from '../stores/ui';
import { CheckCircle2, AlertCircle, XCircle, Info } from 'lucide-react';

export function Toast() {
  const toast = useUi((s) => s.toast);
  if (!toast) return null;
  const colors = {
    info: 'var(--accent)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    error: 'var(--danger)',
  } as const;
  const Icon = { info: Info, success: CheckCircle2, warning: AlertCircle, error: XCircle }[toast.kind];
  return (
    <div
      className="pointer-events-none fixed bottom-12 right-1/2 z-[120] translate-x-1/2 animate-slide-up"
      role="status"
    >
      <div
        className="pointer-events-auto flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-ui shadow-glow"
        style={{
          background: 'var(--surface)',
          color: 'var(--text)',
          border: `1px solid ${colors[toast.kind]}`,
        }}
      >
        <Icon size={14} style={{ color: colors[toast.kind] }} />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}

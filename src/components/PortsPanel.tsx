import { useEffect, useState } from 'react';
import { Overlay } from './Overlay';
import { RefreshCw, X, Skull, Network } from 'lucide-react';
import type { PortInfo } from '../../shared/types';
import { useUi } from '../stores/ui';

export function PortsPanel({ onClose }: { onClose: () => void }) {
  const [ports, setPorts] = useState<PortInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const setToast = useUi((s) => s.setToast);

  const refresh = async () => {
    setLoading(true);
    const list = await window.neon.listPorts();
    setPorts(list);
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, 5000);
    return () => window.clearInterval(id);
  }, []);

  const filtered = ports.filter((p) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      String(p.localPort).includes(q) ||
      p.processName.toLowerCase().includes(q) ||
      String(p.pid).includes(q)
    );
  });

  const kill = async (p: PortInfo) => {
    if (!window.confirm(`להרוג את ${p.processName} (PID ${p.pid}) על פורט ${p.localPort}?`)) return;
    const res = await window.neon.killPort(p.pid);
    if (res.ok) {
      setToast({ kind: 'success', message: `נהרג ${p.processName} (פורט ${p.localPort})` });
      refresh();
    } else {
      setToast({ kind: 'error', message: res.error || 'הרג נכשל' });
    }
  };

  return (
    <Overlay onClose={onClose} width={820} height={560}>
      <div className="flex h-full flex-col">
        <div
          className="flex items-center justify-between px-4 py-3"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div className="flex items-center gap-2 font-ui">
            <Network size={16} style={{ color: 'var(--accent)' }} />
            <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
              פורטים פתוחים
            </span>
            <span className="text-xs" style={{ color: 'var(--text-subtle)' }}>
              ({filtered.length})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={refresh}
              className="neon-button"
              title="רענן"
              style={{ padding: '4px 8px' }}
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            </button>
            <button onClick={onClose} className="neon-button" style={{ padding: '4px 8px' }}>
              <X size={12} />
            </button>
          </div>
        </div>
        <div className="px-4 py-2" style={{ borderBottom: '1px solid var(--border)' }}>
          <input
            autoFocus
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="חיפוש לפי פורט / תהליך / PID"
            className="neon-input"
            dir="auto"
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          <table className="w-full text-xs font-mono" dir="ltr">
            <thead className="sticky top-0" style={{ background: 'var(--surface)' }}>
              <tr style={{ color: 'var(--text-subtle)', borderBottom: '1px solid var(--border)' }}>
                <Th>Port</Th>
                <Th>Proto</Th>
                <Th>Address</Th>
                <Th>PID</Th>
                <Th>Process</Th>
                <Th>State</Th>
                <Th>Action</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p, i) => (
                <tr
                  key={`${p.pid}:${p.localPort}:${p.protocol}:${i}`}
                  style={{ borderBottom: '1px solid var(--border)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface-alt)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <Td>
                    <span
                      className="rounded px-1.5 py-0.5"
                      style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}
                    >
                      {p.localPort}
                    </span>
                  </Td>
                  <Td style={{ color: 'var(--text-subtle)' }}>{p.protocol}</Td>
                  <Td style={{ color: 'var(--text-muted)' }}>{p.localAddress}</Td>
                  <Td style={{ color: 'var(--text-muted)' }}>{p.pid}</Td>
                  <Td style={{ color: 'var(--text)' }}>{p.processName}</Td>
                  <Td style={{ color: 'var(--text-subtle)' }}>{p.state}</Td>
                  <Td>
                    <button
                      onClick={() => kill(p)}
                      className="flex items-center gap-1 rounded px-2 py-0.5 text-xs font-ui transition"
                      style={{
                        color: 'var(--danger)',
                        border: '1px solid color-mix(in srgb, var(--danger) 35%, transparent)',
                        background: 'color-mix(in srgb, var(--danger) 10%, transparent)',
                      }}
                    >
                      <Skull size={11} /> Kill
                    </button>
                  </Td>
                </tr>
              ))}
              {filtered.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="py-12 text-center font-ui" style={{ color: 'var(--text-subtle)' }}>
                    אין פורטים תפוסים תואמים
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Overlay>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-3 py-2 text-left font-ui font-medium uppercase tracking-wider">{children}</th>;
}
function Td({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <td className="px-3 py-1.5 text-left" style={style}>
      {children}
    </td>
  );
}

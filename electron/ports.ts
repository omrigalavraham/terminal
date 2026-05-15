import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { PortInfo } from '../shared/types';

const pExec = promisify(exec);

interface Raw {
  protocol: 'TCP' | 'UDP';
  local: string;
  state: string;
  pid: number;
}

function parseNetstatLine(line: string): Raw | null {
  // Windows netstat -ano output (English locale):
  //   Proto  Local Address          Foreign Address        State           PID
  //   TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       1234
  const parts = line.trim().split(/\s+/);
  if (parts.length < 4) return null;
  const proto = parts[0]?.toUpperCase();
  if (proto !== 'TCP' && proto !== 'UDP') return null;
  if (proto === 'TCP' && parts.length < 5) return null;
  const local = parts[1];
  const state = proto === 'TCP' ? parts[3] : '';
  const pid = Number(parts[parts.length - 1]);
  if (!Number.isFinite(pid)) return null;
  return { protocol: proto, local, state, pid };
}

function splitAddress(addr: string): { address: string; port: number } {
  const idx = addr.lastIndexOf(':');
  if (idx < 0) return { address: addr, port: 0 };
  const host = addr.slice(0, idx);
  const port = Number(addr.slice(idx + 1));
  return { address: host, port: Number.isFinite(port) ? port : 0 };
}

async function listProcessNames(pids: number[]): Promise<Map<number, { name: string; cmd?: string }>> {
  const out = new Map<number, { name: string; cmd?: string }>();
  if (pids.length === 0) return out;
  try {
    const list = Array.from(new Set(pids)).join(',');
    // tasklist /FI "PID eq X" can only filter one PID at a time so use CSV listing.
    const { stdout } = await pExec(`tasklist /FO CSV /NH`, { maxBuffer: 32 * 1024 * 1024 });
    for (const raw of stdout.split(/\r?\n/)) {
      if (!raw) continue;
      const cols = raw.split('","').map((c) => c.replace(/^"|"$/g, ''));
      if (cols.length < 2) continue;
      const name = cols[0];
      const pid = Number(cols[1]);
      if (!Number.isFinite(pid)) continue;
      out.set(pid, { name });
    }
  } catch {
    // tasklist not available on non-Windows
  }
  return out;
}

export async function listPorts(): Promise<PortInfo[]> {
  if (process.platform !== 'win32') {
    return listPortsUnix();
  }
  let stdout = '';
  try {
    const res = await pExec('netstat -ano', { maxBuffer: 32 * 1024 * 1024 });
    stdout = res.stdout;
  } catch (e) {
    return [];
  }
  const raws: Raw[] = [];
  for (const line of stdout.split(/\r?\n/)) {
    const r = parseNetstatLine(line);
    if (!r) continue;
    if (r.protocol === 'TCP' && r.state !== 'LISTENING') continue;
    raws.push(r);
  }
  const procs = await listProcessNames(raws.map((r) => r.pid));
  const result: PortInfo[] = raws.map((r) => {
    const { address, port } = splitAddress(r.local);
    const meta = procs.get(r.pid);
    return {
      protocol: r.protocol,
      localAddress: address,
      localPort: port,
      state: r.state || 'LISTENING',
      pid: r.pid,
      processName: meta?.name || `pid:${r.pid}`,
      commandLine: meta?.cmd,
    };
  });
  // Dedupe by pid+port
  const seen = new Set<string>();
  return result.filter((p) => {
    const k = `${p.pid}:${p.localPort}:${p.protocol}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

async function listPortsUnix(): Promise<PortInfo[]> {
  try {
    const { stdout } = await pExec('lsof -nP -iTCP -sTCP:LISTEN', { maxBuffer: 16 * 1024 * 1024 });
    const lines = stdout.split('\n').slice(1).filter(Boolean);
    return lines.map((line) => {
      const cols = line.split(/\s+/);
      const name = cols[0];
      const pid = Number(cols[1]);
      const addr = cols[8] || '';
      const idx = addr.lastIndexOf(':');
      const host = idx >= 0 ? addr.slice(0, idx) : addr;
      const port = idx >= 0 ? Number(addr.slice(idx + 1)) : 0;
      return {
        protocol: 'TCP' as const,
        localAddress: host,
        localPort: port,
        state: 'LISTEN',
        pid,
        processName: name,
      };
    });
  } catch {
    return [];
  }
}

export async function killPid(pid: number, force = true): Promise<{ ok: boolean; error?: string }> {
  if (!Number.isFinite(pid) || pid <= 0) return { ok: false, error: 'invalid pid' };
  try {
    if (process.platform === 'win32') {
      await pExec(`taskkill ${force ? '/F ' : ''}/PID ${pid}`);
    } else {
      process.kill(pid, force ? 'SIGKILL' : 'SIGTERM');
    }
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: e?.message || String(e) };
  }
}

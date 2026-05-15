import { useTabs } from '../stores/tabs';

// Send a `cd` command into the active terminal and update bookkeeping.
export async function sendCdToActive(target: string): Promise<void> {
  const { tabs, activeId, pushHistory } = useTabs.getState();
  const active = tabs.find((t) => t.id === activeId);
  if (!active) return;
  const exists = await window.neon.pathExists(target);
  if (!exists.exists || !exists.isDirectory) return;
  // Write the cd command synthetically so the user sees it in scrollback.
  const line = active.shell === 'cmd' ? `cd /d "${target}"\r` : `cd "${target}"\r`;
  await window.neon.ptyWrite(active.id, line);
  await window.neon.ptySetCwd(active.id, target);
  await window.neon.recordVisit(target);
  pushHistory(active.id, target);
}

export async function sendCdToTab(tabId: string, target: string): Promise<void> {
  const tab = useTabs.getState().tabs.find((t) => t.id === tabId);
  if (!tab) return;
  const line = tab.shell === 'cmd' ? `cd /d "${target}"\r` : `cd "${target}"\r`;
  await window.neon.ptyWrite(tabId, line);
  await window.neon.ptySetCwd(tabId, target);
  await window.neon.recordVisit(target);
  useTabs.getState().pushHistory(tabId, target);
}

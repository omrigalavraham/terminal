import { useEffect, useState } from 'react';
import { useSettings } from './stores/settings';
import { useTabs } from './stores/tabs';
import { useUi } from './stores/ui';
import { TitleBar } from './components/TitleBar';
import { TabBar } from './components/TabBar';
import { Breadcrumbs } from './components/Breadcrumbs';
import { Sidebar } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { TerminalView } from './components/TerminalView';
import { DirectoryPicker } from './components/DirectoryPicker';
import { CommandPalette } from './components/CommandPalette';
import { PortsPanel } from './components/PortsPanel';
import { SettingsPanel } from './components/Settings';
import { MemorySearch } from './components/MemorySearch';
import { Toast } from './components/Toast';
import { useShortcut } from './hooks/useShortcut';
import { sendCdToActive } from './lib/cd';

export function App() {
  const load = useSettings((s) => s.load);
  const ready = useSettings((s) => !!s.settings);
  const tabs = useTabs((s) => s.tabs);
  const activeId = useTabs((s) => s.activeId);
  const { overlay, openOverlay, closeOverlay, toggleOverlay, fileTreeOpen, setFileTreeOpen } = useUi();
  const [host, setHost] = useState<{ username: string; hostname: string } | null>(null);

  useEffect(() => {
    load();
    window.neon.hostInfo().then((h) => setHost({ username: h.username, hostname: h.hostname }));
  }, [load]);

  // Global shortcuts
  useShortcut('app.commandPalette', () => toggleOverlay('commandPalette'));
  useShortcut('app.directoryPicker', () => toggleOverlay('directoryPicker'));
  useShortcut('app.settings', () => toggleOverlay('settings'));
  useShortcut('app.togglePortsPanel', () => toggleOverlay('portsPanel'));
  useShortcut('app.toggleFileTree', () => setFileTreeOpen(!fileTreeOpen));
  useShortcut('memory.search', () => toggleOverlay('memorySearch'));
  useShortcut('nav.back', () => {
    const id = useTabs.getState().activeId;
    if (!id) return;
    const cwd = useTabs.getState().navigateBack(id);
    if (cwd) sendCdToActive(cwd);
  });
  useShortcut('nav.forward', () => {
    const id = useTabs.getState().activeId;
    if (!id) return;
    const cwd = useTabs.getState().navigateForward(id);
    if (cwd) sendCdToActive(cwd);
  });
  useShortcut('tab.new', async () => {
    const settings = useSettings.getState().settings;
    if (!settings) return;
    const info = await window.neon.hostInfo();
    const { randomId } = await import('./lib/id');
    useTabs.getState().add({
      id: randomId(),
      cwd: settings.startupCwd ?? info.homeDir,
      shell: settings.shell,
    });
  });
  useShortcut('tab.close', () => {
    const id = useTabs.getState().activeId;
    if (!id) return;
    window.neon.ptyKill(id).catch(() => {});
    useTabs.getState().remove(id);
  });

  if (!ready) {
    return (
      <div className="grid h-full w-full place-items-center font-ui" style={{ background: 'var(--background)', color: 'var(--text-muted)' }}>
        טוען...
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col" style={{ background: 'var(--background)' }}>
      <TitleBar host={host} />
      <TabBar />
      <Breadcrumbs />
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          {tabs.map((t) => (
            <div
              key={t.id}
              className="absolute inset-0"
              style={{ display: t.id === activeId ? 'block' : 'none' }}
            >
              <TerminalView tab={t} active={t.id === activeId} />
            </div>
          ))}
          {tabs.length === 0 && (
            <div
              className="grid h-full place-items-center font-ui text-sm"
              style={{ color: 'var(--text-subtle)' }}
            >
              אין טאבים פעילים
            </div>
          )}
        </div>
        <Sidebar />
      </div>
      <StatusBar />

      {overlay === 'directoryPicker' && <DirectoryPicker onClose={closeOverlay} />}
      {overlay === 'commandPalette' && <CommandPalette onClose={closeOverlay} />}
      {overlay === 'settings' && <SettingsPanel onClose={closeOverlay} />}
      {overlay === 'portsPanel' && <PortsPanel onClose={closeOverlay} />}
      {overlay === 'memorySearch' && <MemorySearch onClose={closeOverlay} />}
      <Toast />
    </div>
  );
}

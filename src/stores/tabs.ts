import { create } from 'zustand';
import type { ShellKind } from '../../shared/types';

export interface TabState {
  id: string;
  title: string;
  cwd: string;
  shell: ShellKind;
  branch: string | null;
  createdAt: number;
  // navigation history (back/forward)
  history: string[];
  historyIndex: number;
}

interface TabsStore {
  tabs: TabState[];
  activeId: string | null;
  add(opts: { id: string; title?: string; cwd: string; shell: ShellKind }): void;
  remove(id: string): void;
  setActive(id: string): void;
  rename(id: string, title: string): void;
  setCwd(id: string, cwd: string): void;
  setBranch(id: string, branch: string | null): void;
  navigateBack(id: string): string | null;
  navigateForward(id: string): string | null;
  pushHistory(id: string, cwd: string): void;
}

export const useTabs = create<TabsStore>((set, get) => ({
  tabs: [],
  activeId: null,
  add(opts) {
    set((state) => {
      const tab: TabState = {
        id: opts.id,
        title: opts.title ?? deriveTitle(opts.cwd),
        cwd: opts.cwd,
        shell: opts.shell,
        branch: null,
        createdAt: Date.now(),
        history: [opts.cwd],
        historyIndex: 0,
      };
      return { tabs: [...state.tabs, tab], activeId: tab.id };
    });
  },
  remove(id) {
    set((state) => {
      const idx = state.tabs.findIndex((t) => t.id === id);
      const next = state.tabs.filter((t) => t.id !== id);
      let activeId = state.activeId;
      if (state.activeId === id) {
        activeId = next[Math.max(0, idx - 1)]?.id ?? next[0]?.id ?? null;
      }
      return { tabs: next, activeId };
    });
  },
  setActive(id) {
    set({ activeId: id });
  },
  rename(id, title) {
    set((state) => ({ tabs: state.tabs.map((t) => (t.id === id ? { ...t, title } : t)) }));
  },
  setCwd(id, cwd) {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, cwd, title: deriveTitle(cwd) } : t)),
    }));
  },
  setBranch(id, branch) {
    set((state) => ({ tabs: state.tabs.map((t) => (t.id === id ? { ...t, branch } : t)) }));
  },
  pushHistory(id, cwd) {
    set((state) => ({
      tabs: state.tabs.map((t) => {
        if (t.id !== id) return t;
        if (t.history[t.historyIndex] === cwd) return t;
        const trimmed = t.history.slice(0, t.historyIndex + 1);
        const history = [...trimmed, cwd].slice(-50);
        return { ...t, history, historyIndex: history.length - 1, cwd, title: deriveTitle(cwd) };
      }),
    }));
  },
  navigateBack(id) {
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab || tab.historyIndex <= 0) return null;
    const newIndex = tab.historyIndex - 1;
    const cwd = tab.history[newIndex];
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, historyIndex: newIndex, cwd, title: deriveTitle(cwd) } : t)),
    }));
    return cwd;
  },
  navigateForward(id) {
    const tab = get().tabs.find((t) => t.id === id);
    if (!tab || tab.historyIndex >= tab.history.length - 1) return null;
    const newIndex = tab.historyIndex + 1;
    const cwd = tab.history[newIndex];
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, historyIndex: newIndex, cwd, title: deriveTitle(cwd) } : t)),
    }));
    return cwd;
  },
}));

function deriveTitle(cwd: string): string {
  if (!cwd) return 'terminal';
  const trimmed = cwd.replace(/[\\/]+$/, '');
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] || trimmed;
}

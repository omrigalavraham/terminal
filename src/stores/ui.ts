import { create } from 'zustand';

type OverlayKind = 'directoryPicker' | 'commandPalette' | 'settings' | 'portsPanel' | 'memorySearch' | null;

interface UiStore {
  overlay: OverlayKind;
  fileTreeOpen: boolean;
  sidebarWidth: number;
  toast: { kind: 'info' | 'success' | 'warning' | 'error'; message: string } | null;
  openOverlay(kind: Exclude<OverlayKind, null>): void;
  closeOverlay(): void;
  toggleOverlay(kind: Exclude<OverlayKind, null>): void;
  setFileTreeOpen(open: boolean): void;
  setSidebarWidth(px: number): void;
  setToast(toast: UiStore['toast']): void;
}

export const useUi = create<UiStore>((set, get) => ({
  overlay: null,
  fileTreeOpen: true,
  sidebarWidth: 260,
  toast: null,
  openOverlay(kind) {
    set({ overlay: kind });
  },
  closeOverlay() {
    set({ overlay: null });
  },
  toggleOverlay(kind) {
    set({ overlay: get().overlay === kind ? null : kind });
  },
  setFileTreeOpen(open) {
    set({ fileTreeOpen: open });
  },
  setSidebarWidth(px) {
    set({ sidebarWidth: Math.max(180, Math.min(480, px)) });
  },
  setToast(toast) {
    set({ toast });
    if (toast) {
      window.setTimeout(() => {
        if (get().toast === toast) set({ toast: null });
      }, 3200);
    }
  },
}));

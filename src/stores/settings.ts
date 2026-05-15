import { create } from 'zustand';
import type { AppSettings, ThemePreset } from '../../shared/types';
import { applyThemeToDocument, getThemeById, THEMES } from '../themes/presets';

interface SettingsState {
  settings: AppSettings | null;
  loading: boolean;
  load(): Promise<void>;
  patch(partial: Partial<AppSettings>): Promise<void>;
  reset(): Promise<void>;
  currentTheme(): ThemePreset;
}

export const useSettings = create<SettingsState>((set, get) => ({
  settings: null,
  loading: true,
  async load() {
    const s = await window.neon.getSettings();
    set({ settings: s, loading: false });
    applyThemeToDocument(getThemeById(s.themeId, s.customThemes));
  },
  async patch(partial) {
    const next = await window.neon.setSettings(partial);
    set({ settings: next });
    applyThemeToDocument(getThemeById(next.themeId, next.customThemes));
  },
  async reset() {
    const next = await window.neon.resetSettings();
    set({ settings: next });
    applyThemeToDocument(getThemeById(next.themeId, next.customThemes));
  },
  currentTheme() {
    const s = get().settings;
    if (!s) return THEMES[0];
    return getThemeById(s.themeId, s.customThemes);
  },
}));

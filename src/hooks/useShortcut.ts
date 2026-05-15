import { useEffect } from 'react';
import { useSettings } from '../stores/settings';

// Parse a shortcut string like "Ctrl+Shift+P" or "Alt+1" into a matcher.
interface ParsedShortcut {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  meta: boolean;
  key: string;
}

function parse(spec: string): ParsedShortcut {
  const parts = spec.split('+').map((p) => p.trim());
  const last = parts[parts.length - 1] ?? '';
  return {
    ctrl: parts.some((p) => /^(ctrl|control)$/i.test(p)),
    shift: parts.some((p) => /^shift$/i.test(p)),
    alt: parts.some((p) => /^alt$/i.test(p)),
    meta: parts.some((p) => /^(meta|cmd|super|win)$/i.test(p)),
    key: normalizeKey(last),
  };
}

function normalizeKey(k: string): string {
  const lower = k.toLowerCase();
  const map: Record<string, string> = {
    left: 'arrowleft',
    right: 'arrowright',
    up: 'arrowup',
    down: 'arrowdown',
    esc: 'escape',
    return: 'enter',
    space: ' ',
  };
  return map[lower] ?? lower;
}

function matches(spec: string, e: KeyboardEvent): boolean {
  const p = parse(spec);
  if (e.ctrlKey !== p.ctrl) return false;
  if (e.shiftKey !== p.shift) return false;
  if (e.altKey !== p.alt) return false;
  if (e.metaKey !== p.meta) return false;
  const pressed = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  return pressed === p.key;
}

export function useShortcut(actionId: string, handler: (e: KeyboardEvent) => void, deps: unknown[] = []): void {
  const settings = useSettings((s) => s.settings);
  useEffect(() => {
    if (!settings) return;
    const spec = settings.shortcuts[actionId];
    if (!spec) return;
    const onKey = (e: KeyboardEvent) => {
      if (matches(spec, e)) {
        e.preventDefault();
        e.stopPropagation();
        handler(e);
      }
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionId, settings?.shortcuts[actionId], ...deps]);
}

export function formatShortcut(spec: string): string {
  return spec
    .split('+')
    .map((p) => p.trim())
    .map((p) => {
      if (/^ctrl$/i.test(p)) return 'Ctrl';
      if (/^shift$/i.test(p)) return 'Shift';
      if (/^alt$/i.test(p)) return 'Alt';
      if (p.length === 1) return p.toUpperCase();
      return p[0]?.toUpperCase() + p.slice(1).toLowerCase();
    })
    .join('+');
}

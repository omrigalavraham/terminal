import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Folder,
  FolderGit2,
  HardDrive,
  Star,
  Clock,
  GitBranch,
  Plus,
  ExternalLink,
  Pencil,
  Pin,
  FileText,
  ChevronLeft,
} from 'lucide-react';
import { Overlay } from './Overlay';
import type { DirectoryEntry, DirectoryPreview, DriveInfo, Bookmark } from '../../shared/types';
import { sendCdToActive, sendCdToTab } from '../lib/cd';
import { useTabs } from '../stores/tabs';
import { useUi } from '../stores/ui';
import { randomId } from '../lib/id';
import { useSettings } from '../stores/settings';

export function DirectoryPicker({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<DirectoryEntry[]>([]);
  const [selected, setSelected] = useState(0);
  const [preview, setPreview] = useState<DirectoryPreview | null>(null);
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [pathExistsState, setPathExistsState] = useState<{ exists: boolean; isDirectory: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const setToast = useUi((s) => s.setToast);
  const enableHebrewBidi = useSettings((s) => s.settings?.enableHebrewBidi ?? true);

  // Load drives + bookmarks once.
  useEffect(() => {
    window.neon.listDrives().then(setDrives);
    window.neon.listBookmarks().then(setBookmarks);
  }, []);

  // Re-run search whenever query changes (debounced).
  useEffect(() => {
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const list = await window.neon.searchDirectories(query, 80);
      if (!cancelled) {
        setHits(list);
        setSelected(0);
      }
    }, 80);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [query]);

  // Check if literal path exists (for quick-create + jump-to-path).
  useEffect(() => {
    const candidate = query.trim();
    if (!candidate || !looksLikePath(candidate)) {
      setPathExistsState(null);
      return;
    }
    let cancelled = false;
    window.neon.pathExists(candidate).then((r) => {
      if (!cancelled) setPathExistsState(r);
    });
    return () => {
      cancelled = true;
    };
  }, [query]);

  // Preview for selected entry.
  useEffect(() => {
    const hit = hits[selected];
    if (!hit) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    window.neon.directoryPreview(hit.path).then((p) => {
      if (!cancelled) setPreview(p);
    });
    return () => {
      cancelled = true;
    };
  }, [hits, selected]);

  // Scroll selected into view.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-idx="${selected}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const choose = async (hit: DirectoryEntry, mode: 'cd' | 'newTab' | 'split' | 'explorer' | 'editor' | 'copy') => {
    if (mode === 'copy') {
      await navigator.clipboard.writeText(hit.path);
      setToast({ kind: 'success', message: 'נתיב הועתק' });
      return;
    }
    if (mode === 'explorer') {
      window.neon.revealInExplorer(hit.path);
      return;
    }
    if (mode === 'editor') {
      window.neon.openInEditor(hit.path);
      return;
    }
    if (mode === 'cd') {
      await sendCdToActive(hit.path);
      onClose();
      return;
    }
    if (mode === 'newTab') {
      const id = randomId();
      const settings = useSettings.getState().settings;
      const host = await window.neon.hostInfo();
      useTabs.getState().add({
        id,
        cwd: hit.path,
        shell: settings?.shell ?? host.defaultShell,
      });
      await window.neon.recordVisit(hit.path);
      onClose();
      return;
    }
    if (mode === 'split') {
      // Splits not yet implemented as a layout; for now open a new tab.
      const id = randomId();
      const settings = useSettings.getState().settings;
      const host = await window.neon.hostInfo();
      useTabs.getState().add({
        id,
        cwd: hit.path,
        shell: settings?.shell ?? host.defaultShell,
      });
      onClose();
      return;
    }
  };

  const create = async () => {
    const target = query.trim();
    if (!target) return;
    const { created } = await window.neon.createDirectory(target);
    if (created) setToast({ kind: 'success', message: 'תיקייה נוצרה' });
    await sendCdToActive(target);
    onClose();
  };

  const onKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((s) => Math.min(hits.length - 1, s + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((s) => Math.max(0, s - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const hit = hits[selected];
      if (e.ctrlKey && e.key === 'Enter') return; // handled below
      if (!hit) {
        // Maybe quick-create
        if (e.ctrlKey || (pathExistsState && !pathExistsState.exists)) {
          await create();
        }
        return;
      }
      if (e.ctrlKey) {
        await choose(hit, 'newTab');
      } else if (e.shiftKey) {
        await choose(hit, 'split');
      } else if (e.altKey) {
        await choose(hit, 'explorer');
      } else {
        await choose(hit, 'cd');
      }
    } else if (e.key === 'n' && e.ctrlKey) {
      e.preventDefault();
      await create();
    }
  };

  const dirSep = useMemo(() => (navigator.platform.toLowerCase().includes('win') ? '\\' : '/'), []);

  return (
    <Overlay onClose={onClose} width={960} height={580}>
      <div className="flex h-full flex-col" dir="rtl">
        {/* Header / drives */}
        <div className="flex items-center gap-2 px-3 py-2" style={{ borderBottom: '1px solid var(--border)' }}>
          {drives.map((d) => (
            <button
              key={d.letter}
              onClick={() => setQuery(d.letter + dirSep)}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs font-mono transition"
              style={{
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--accent-dim)';
                e.currentTarget.style.color = 'var(--accent)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border)';
                e.currentTarget.style.color = 'var(--text-muted)';
              }}
              title={`${d.label} - ${formatBytes(d.freeBytes)} פנוי`}
              dir="ltr"
            >
              <HardDrive size={11} /> {d.letter}
            </button>
          ))}
          <div className="mx-1 h-5 w-px" style={{ background: 'var(--border)' }} />
          {bookmarks.slice(0, 9).map((b, i) => (
            <button
              key={b.id}
              onClick={() => sendCdToActive(b.path).then(onClose)}
              className="flex items-center gap-1 rounded px-2 py-1 text-xs font-ui transition"
              style={{
                background: 'var(--surface-alt)',
                border: '1px solid var(--border)',
                color: 'var(--text-muted)',
              }}
              title={`${b.path} · Alt+${i + 1}`}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = 'var(--accent-dim)';
                e.currentTarget.style.color = 'var(--accent)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = 'var(--border)';
                e.currentTarget.style.color = 'var(--text-muted)';
              }}
            >
              <Star size={11} /> {b.name}
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="px-3 py-2.5" style={{ borderBottom: '1px solid var(--border)' }}>
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="הקלד שם תיקייה או נתיב מלא… (Enter: cd, Ctrl+Enter: טאב חדש, Shift+Enter: split, Alt+Enter: Explorer, Ctrl+N: צור+cd)"
            className="neon-input text-sm"
            style={{ fontFamily: 'JetBrains Mono, monospace', direction: enableHebrewBidi ? 'auto' : 'ltr' }}
          />
          {query.trim() && pathExistsState && !pathExistsState.exists && (
            <div className="mt-2 flex items-center justify-between rounded px-2 py-1.5 text-xs font-ui"
              style={{ background: 'color-mix(in srgb, var(--warning) 12%, transparent)', color: 'var(--warning)' }}>
              <span>הנתיב לא קיים. צור אותו?</span>
              <button onClick={create} className="flex items-center gap-1 rounded px-2 py-0.5"
                style={{ background: 'var(--warning)', color: 'var(--background)' }}>
                <Plus size={11} /> צור (Ctrl+N)
              </button>
            </div>
          )}
        </div>

        {/* List + preview */}
        <div className="flex min-h-0 flex-1">
          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto scrollbar-thin" dir="ltr">
            {hits.length === 0 ? (
              <div className="grid h-full place-items-center font-ui text-sm" style={{ color: 'var(--text-subtle)' }}>
                {query.trim() ? 'לא נמצא' : 'התחל להקליד או בחר דיסק / סימנייה'}
              </div>
            ) : (
              hits.map((h, i) => (
                <div
                  key={h.path}
                  data-idx={i}
                  onClick={() => setSelected(i)}
                  onDoubleClick={() => choose(h, 'cd')}
                  className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-xs"
                  style={{
                    background: i === selected ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'transparent',
                    borderLeft: i === selected ? '2px solid var(--accent)' : '2px solid transparent',
                  }}
                >
                  {h.projectKind ? (
                    <FolderGit2 size={13} style={{ color: 'var(--accent)' }} />
                  ) : (
                    <Folder size={13} style={{ color: 'var(--warning)' }} />
                  )}
                  <span className="font-mono truncate" style={{ color: 'var(--text)' }}>
                    {h.name}
                  </span>
                  <span className="truncate text-[10px]" style={{ color: 'var(--text-subtle)' }} dir="ltr">
                    {h.path}
                  </span>
                  {h.projectKind && (
                    <span
                      className="ml-auto rounded px-1 text-[9px] uppercase"
                      style={{ background: 'var(--surface-alt)', color: 'var(--accent)' }}
                    >
                      {h.projectKind}
                    </span>
                  )}
                  {(h.visits ?? 0) > 0 && (
                    <span
                      className="flex items-center gap-0.5 text-[10px]"
                      style={{ color: 'var(--text-subtle)' }}
                      title={`${h.visits} ביקורים`}
                    >
                      <Clock size={9} /> {h.visits}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Preview pane */}
          <div
            className="w-[340px] shrink-0 overflow-y-auto scrollbar-thin"
            style={{ background: 'var(--surface-alt)', borderInlineStart: '1px solid var(--border)' }}
            dir="ltr"
          >
            {preview ? <PreviewPane preview={preview} /> : (
              <div className="grid h-full place-items-center font-ui text-xs" style={{ color: 'var(--text-subtle)' }}>
                {hits.length > 0 ? 'טוען תצוגה…' : ''}
              </div>
            )}
          </div>
        </div>

        {/* Footer hints */}
        <div
          className="flex items-center justify-between gap-3 px-3 py-1.5 text-[10px] font-ui"
          style={{ background: 'var(--surface-alt)', borderTop: '1px solid var(--border)', color: 'var(--text-subtle)' }}
          dir="ltr"
        >
          <div className="flex items-center gap-3">
            <Kbd>↑↓</Kbd> בחר
            <Kbd>Enter</Kbd> cd
            <Kbd>Ctrl+Enter</Kbd> טאב חדש
            <Kbd>Shift+Enter</Kbd> split
            <Kbd>Alt+Enter</Kbd> Explorer
            <Kbd>Ctrl+N</Kbd> צור
          </div>
          <span>Esc לסגירה</span>
        </div>
      </div>
    </Overlay>
  );
}

function PreviewPane({ preview }: { preview: DirectoryPreview }) {
  return (
    <div className="space-y-3 p-3 text-xs">
      <div>
        <div className="text-[10px] font-ui uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
          נתיב
        </div>
        <div className="mt-0.5 break-all font-mono" style={{ color: 'var(--text)' }}>
          {preview.path}
        </div>
      </div>

      {preview.projectKind && (
        <div className="flex items-center gap-2">
          <span
            className="rounded px-2 py-0.5 text-[10px] uppercase font-ui"
            style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}
          >
            {preview.projectKind}
          </span>
          <span style={{ color: 'var(--text-subtle)' }} className="text-[10px] font-ui">
            project detected
          </span>
        </div>
      )}

      {preview.gitBranch && (
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-mono"
            style={{ background: 'color-mix(in srgb, var(--success) 14%, transparent)', color: 'var(--success)' }}>
            <GitBranch size={10} /> {preview.gitBranch}
          </span>
          {preview.gitStatus && (
            <span className="text-[10px] font-ui" style={{ color: 'var(--text-subtle)' }}>
              {preview.gitStatus.modified ? `${preview.gitStatus.modified} M ` : ''}
              {preview.gitStatus.staged ? `${preview.gitStatus.staged} S ` : ''}
              {preview.gitStatus.untracked ? `${preview.gitStatus.untracked} ?` : ''}
              {preview.gitStatus.ahead ? ` ↑${preview.gitStatus.ahead}` : ''}
              {preview.gitStatus.behind ? ` ↓${preview.gitStatus.behind}` : ''}
              {!preview.gitStatus.modified && !preview.gitStatus.staged && !preview.gitStatus.untracked && 'clean'}
            </span>
          )}
        </div>
      )}

      {preview.readmeSnippet && (
        <div>
          <div className="flex items-center gap-1 text-[10px] font-ui uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
            <FileText size={10} /> README
          </div>
          <pre
            className="mt-1 max-h-32 overflow-y-auto whitespace-pre-wrap rounded p-2 text-[11px] font-mono"
            style={{ background: 'var(--surface)', color: 'var(--text-muted)' }}
          >
{preview.readmeSnippet}
          </pre>
        </div>
      )}

      {preview.topEntries.length > 0 && (
        <div>
          <div className="text-[10px] font-ui uppercase tracking-wider" style={{ color: 'var(--text-subtle)' }}>
            תכולה
          </div>
          <div className="mt-1 space-y-0.5">
            {preview.topEntries.map((e) => (
              <div key={e.path} className="flex items-center gap-1.5 font-mono text-[11px]">
                {e.isDirectory ? (
                  <Folder size={10} style={{ color: 'var(--warning)' }} />
                ) : (
                  <FileText size={10} style={{ color: 'var(--text-subtle)' }} />
                )}
                <span style={{ color: e.isDirectory ? 'var(--text)' : 'var(--text-muted)' }}>{e.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-2 pt-2">
        <button
          onClick={() => window.neon.revealInExplorer(preview.path)}
          className="neon-button flex-1"
          style={{ padding: '4px 8px', fontSize: 11 }}
        >
          <ExternalLink size={10} /> Explorer
        </button>
        <button
          onClick={() => window.neon.openInEditor(preview.path)}
          className="neon-button flex-1"
          style={{ padding: '4px 8px', fontSize: 11 }}
        >
          <Pencil size={10} /> VS Code
        </button>
      </div>
    </div>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="rounded px-1 font-mono text-[10px]"
      style={{
        background: 'var(--surface)',
        color: 'var(--text-muted)',
        border: '1px solid var(--border)',
        padding: '1px 4px',
      }}
    >
      {children}
    </span>
  );
}

function formatBytes(n: number): string {
  if (!n) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

function looksLikePath(s: string): boolean {
  return /[\\/]/.test(s) || /^[A-Za-z]:/.test(s);
}

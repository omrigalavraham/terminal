import { useEffect, useState } from 'react';
import { Folder, FolderOpen, FileText, ChevronLeft, ChevronDown, FolderGit2, X, Search } from 'lucide-react';
import type { DirectoryEntry, Bookmark } from '../../shared/types';
import { useTabs } from '../stores/tabs';
import { useUi } from '../stores/ui';
import { sendCdToActive } from '../lib/cd';
import { useShortcut } from '../hooks/useShortcut';

interface TreeNode {
  entry: DirectoryEntry;
  loaded: boolean;
  open: boolean;
  children: TreeNode[];
}

export function Sidebar() {
  const { tabs, activeId } = useTabs();
  const active = tabs.find((t) => t.id === activeId);
  const { fileTreeOpen, sidebarWidth, setFileTreeOpen, openOverlay } = useUi();
  const [root, setRoot] = useState<TreeNode | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);

  useEffect(() => {
    if (!active || !fileTreeOpen) return;
    let cancelled = false;
    (async () => {
      const children = await window.neon.listDirectory(active.cwd, false);
      if (cancelled) return;
      setRoot({
        entry: { path: active.cwd, name: nameOf(active.cwd), isDirectory: true, isHidden: false, isProject: false },
        loaded: true,
        open: true,
        children: children.map(entryToNode),
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [active?.cwd, fileTreeOpen]);

  useEffect(() => {
    window.neon.listBookmarks().then(setBookmarks);
  }, []);

  useShortcut('app.toggleFileTree', () => setFileTreeOpen(!fileTreeOpen));

  if (!fileTreeOpen) return null;

  return (
    <aside
      className="flex shrink-0 flex-col"
      style={{
        width: sidebarWidth,
        background: 'var(--surface-alt)',
        borderLeft: '1px solid var(--border)',
      }}
    >
      <div
        className="flex h-9 items-center justify-between px-3 text-xs font-ui font-semibold uppercase tracking-wide"
        style={{ color: 'var(--text-subtle)', borderBottom: '1px solid var(--border)' }}
      >
        <span>סייר</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => openOverlay('directoryPicker')}
            title="חיפוש תיקייה (Ctrl+G)"
            className="grid h-6 w-6 place-items-center rounded transition"
            style={{ color: 'var(--text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <Search size={12} />
          </button>
          <button
            onClick={() => setFileTreeOpen(false)}
            title="סגור (Ctrl+B)"
            className="grid h-6 w-6 place-items-center rounded transition"
            style={{ color: 'var(--text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
          >
            <X size={12} />
          </button>
        </div>
      </div>

      <BookmarkBar bookmarks={bookmarks} onChange={setBookmarks} />

      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin py-1" dir="ltr">
        {root ? (
          <TreeView node={root} depth={0} onChange={setRoot} />
        ) : (
          <div className="px-3 py-2 text-xs font-ui" style={{ color: 'var(--text-subtle)' }}>
            אין תיקייה פעילה
          </div>
        )}
      </div>
    </aside>
  );
}

function BookmarkBar({
  bookmarks,
  onChange,
}: {
  bookmarks: Bookmark[];
  onChange: (b: Bookmark[]) => void;
}) {
  const { tabs, activeId } = useTabs();
  const active = tabs.find((t) => t.id === activeId);

  const addCurrent = async () => {
    if (!active) return;
    const name = window.prompt('שם הסימנייה:', nameOf(active.cwd));
    if (!name) return;
    const next = await window.neon.addBookmark({ name, path: active.cwd });
    onChange(next);
  };

  // Bind Alt+1..9 to first 9 bookmarks
  for (let i = 1; i <= 9; i++) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useShortcut(
      `bookmark.${i}`,
      () => {
        const b = bookmarks[i - 1];
        if (b) sendCdToActive(b.path);
      },
      [bookmarks],
    );
  }

  if (bookmarks.length === 0) {
    return (
      <div
        className="flex h-8 items-center justify-between px-3 text-xs font-ui"
        style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-subtle)' }}
      >
        <span>אין סימניות</span>
        <button
          onClick={addCurrent}
          className="rounded px-1.5 py-0.5 transition"
          style={{ color: 'var(--accent)' }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
        >
          הוסף נוכחית
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex flex-wrap items-center gap-1 px-2 py-1.5"
      style={{ borderBottom: '1px solid var(--border)' }}
    >
      {bookmarks.slice(0, 9).map((b, i) => (
        <button
          key={b.id}
          onClick={() => sendCdToActive(b.path)}
          onContextMenu={async (e) => {
            e.preventDefault();
            if (window.confirm(`למחוק את ${b.name}?`)) {
              const next = await window.neon.removeBookmark(b.id);
              onChange(next);
            }
          }}
          className="group flex items-center gap-1 rounded px-2 py-0.5 text-xs font-ui transition"
          style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            color: 'var(--text-muted)',
          }}
          title={`${b.path} · Alt+${i + 1} (קליק ימני למחיקה)`}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--accent-dim)';
            e.currentTarget.style.color = 'var(--text)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.color = 'var(--text-muted)';
          }}
        >
          <span
            className="grid h-4 w-4 place-items-center rounded text-[9px] font-bold"
            style={{ background: 'var(--accent-dim)', color: 'var(--accent)' }}
          >
            {i + 1}
          </span>
          {b.name}
        </button>
      ))}
      <button
        onClick={addCurrent}
        className="rounded px-2 py-0.5 text-xs font-ui transition"
        style={{ color: 'var(--text-subtle)', border: '1px dashed var(--border-strong)' }}
        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--accent)')}
        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-subtle)')}
      >
        + הוסף
      </button>
    </div>
  );
}

function TreeView({
  node,
  depth,
  onChange,
}: {
  node: TreeNode;
  depth: number;
  onChange: (n: TreeNode) => void;
}) {
  const toggle = async () => {
    if (!node.entry.isDirectory) return;
    if (!node.loaded) {
      const children = await window.neon.listDirectory(node.entry.path, false);
      onChange({ ...node, loaded: true, open: true, children: children.map(entryToNode) });
      return;
    }
    onChange({ ...node, open: !node.open });
  };

  const dblClick = () => {
    if (node.entry.isDirectory) sendCdToActive(node.entry.path);
  };

  return (
    <div>
      <button
        onClick={toggle}
        onDoubleClick={dblClick}
        className="group flex w-full items-center gap-1 px-2 py-0.5 text-xs transition"
        style={{
          paddingInlineStart: 8 + depth * 12,
          color: 'var(--text)',
          background: 'transparent',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--surface)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        {node.entry.isDirectory ? (
          node.open ? (
            <ChevronDown size={12} style={{ color: 'var(--text-subtle)' }} />
          ) : (
            <ChevronLeft size={12} style={{ color: 'var(--text-subtle)', transform: 'scaleX(-1)' }} />
          )
        ) : (
          <span style={{ width: 12 }} />
        )}
        {node.entry.isDirectory ? (
          node.entry.isProject ? (
            <FolderGit2 size={13} style={{ color: 'var(--accent)' }} />
          ) : node.open ? (
            <FolderOpen size={13} style={{ color: 'var(--warning)' }} />
          ) : (
            <Folder size={13} style={{ color: 'var(--warning)' }} />
          )
        ) : (
          <FileText size={12} style={{ color: 'var(--text-subtle)' }} />
        )}
        <span className="truncate font-mono">{node.entry.name}</span>
        {node.entry.projectKind && (
          <span
            className="ml-auto rounded px-1 text-[9px] uppercase"
            style={{ background: 'var(--surface)', color: 'var(--accent)' }}
          >
            {node.entry.projectKind}
          </span>
        )}
      </button>
      {node.entry.isDirectory && node.open && node.loaded && (
        <div>
          {node.children.map((c, i) => (
            <TreeView
              key={c.entry.path}
              node={c}
              depth={depth + 1}
              onChange={(updated) => {
                const next = [...node.children];
                next[i] = updated;
                onChange({ ...node, children: next });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function entryToNode(e: DirectoryEntry): TreeNode {
  return { entry: e, loaded: false, open: false, children: [] };
}

function nameOf(p: string): string {
  const trimmed = p.replace(/[\\/]+$/, '');
  const parts = trimmed.split(/[\\/]/);
  return parts[parts.length - 1] || trimmed;
}

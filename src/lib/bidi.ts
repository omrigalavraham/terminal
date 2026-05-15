import bidiFactory from 'bidi-js';

// We only need a single instance.
const bidi = bidiFactory();

// Detect whether a line contains any RTL characters worth reordering.
const RTL_RE = /[֐-׿؀-ۿ܀-ݏיִ-ﭏﭐ-﷿ﹰ-﻿]/;

export function hasRtl(text: string): boolean {
  return RTL_RE.test(text);
}

// Run Unicode bidi reordering on a single visual line.
// This is best-effort; xterm.js writes per-cell so we apply it only to lines emitted via the AI/notes panel.
export function reorder(text: string): string {
  if (!hasRtl(text)) return text;
  try {
    const embeddingLevels = bidi.getEmbeddingLevels(text);
    const reorderSegments = bidi.getReorderSegments(text, embeddingLevels);
    let arr = Array.from(text);
    for (const [start, end] of reorderSegments) {
      const slice = arr.slice(start, end + 1).reverse();
      arr.splice(start, end - start + 1, ...slice);
    }
    return arr.join('');
  } catch {
    return text;
  }
}

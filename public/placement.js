// Pure geometry for placing and sizing a definition window next to the window that was clicked.
// All values are in canvas coordinates (pixels).
export const GAP = 25;
export const MAX_WIDTH = 600;

// Left edge of a definition window: GAP to the right of the clicked window.
export function computeLeft(srcRight, gap = GAP) {
  return srcRight + gap;
}

// Top of a definition window so that the first declaration line (which sits `lineOffset` below the window's top) is
// level with the clicked symbol at `symTop`.
export function computeTop(symTop, lineOffset) {
  return symTop - lineOffset;
}

// Outer window size that frames exactly a block of text.
//   contentWidth/Height  size of the declaration text itself
//   chromeWidth/Height   everything around the text inside the window (borders, body padding, title bar)
//   scrollbar            thickness of a scrollbar
//   moreX/moreY          the file has content beyond the declaration horizontally / vertically, so the body
//                        will show a scrollbar on that axis even when the declaration itself fits
//   maxWidth/maxHeight   caps; beyond them the body scrolls
// Returns { width, height, hScroll, vScroll }. A scrollbar takes room away from the text, so the window is grown by
// its thickness to keep every declaration line fully visible.
export function computeSize({ contentWidth, contentHeight, chromeWidth, chromeHeight, scrollbar = 0, moreX = false, moreY = false, maxWidth = MAX_WIDTH, maxHeight }) {
  const textW = chromeWidth + Math.ceil(contentWidth);
  const textH = chromeHeight + Math.ceil(contentHeight);
  let vScroll = moreY || textH > maxHeight;
  let hScroll = moreX || textW + (vScroll ? scrollbar : 0) > maxWidth;
  if (!vScroll && hScroll && textH + scrollbar > maxHeight) vScroll = true;
  if (!hScroll && vScroll && textW + scrollbar > maxWidth) hScroll = true;
  return {
    width: Math.min(textW + (vScroll ? scrollbar : 0), maxWidth),
    height: Math.min(textH + (hScroll ? scrollbar : 0), maxHeight),
    hScroll,
    vScroll,
  };
}

export const CONTEXT_ABOVE = 5;
export const CONTEXT_BELOW = 10;

// Lines (1-based, inclusive) to show when re-framing a window on a symbol: the whole declaration, widened to at least
// `above` lines above and `below` lines below the symbol's line, limited to the file's lines.
export function contextRange({ declStartLine, declEndLine, symLine, totalLines, above = CONTEXT_ABOVE, below = CONTEXT_BELOW }) {
  const start = Math.max(1, Math.min(declStartLine, symLine - above));
  const end = Math.min(Math.max(1, totalLines), Math.max(declEndLine, symLine + below));
  return { startLine: start, endLine: Math.max(start, end) };
}

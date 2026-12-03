// Pure geometry for connection lines between a clicked symbol and its declaration (no DOM access).
// All values are canvas pixels unless noted.

export function clampY(y, top, bottom) {
  return Math.min(bottom, Math.max(top, y));
}

// Which side of each symbol the line attaches to, so the line never crosses over a symbol.
// If the destination window is to the right, the line leaves the source symbol's end (right) and enters the
// declaration's start (left); otherwise it leaves the source symbol's start (left) and enters the declaration's end (right).
export function anchorSide(srcCenterX, dstCenterX) {
  return dstCenterX >= srcCenterX ? { src: 'right', dst: 'left' } : { src: 'left', dst: 'right' };
}

// An end is { x0, x1, y, view } where x0/x1/y are the symbol's left edge, right edge and vertical center in the
// scrolling content of its window body, and view = { left, top, w, h, scrollLeft, scrollTop } describes the visible
// body (inside the window border) in canvas coordinates.
// Returns the line's endpoints and the horizontal direction (+1 right / -1 left) each end leaves its symbol with.
export function linkEndpoints(src, dst) {
  const side = anchorSide(src.view.left + src.view.w / 2, dst.view.left + dst.view.w / 2);
  const end = (e, s) => {
    const v = e.view;
    return {
      x: clampY(v.left + (s === 'right' ? e.x1 : e.x0) - v.scrollLeft, v.left, v.left + v.w), // also kept inside the body when scrolled sideways
      y: clampY(v.top + e.y - v.scrollTop, v.top, v.top + v.h),
    };
  };
  const a = end(src, side.src);
  const b = end(dst, side.dst);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, dir1: side.src === 'right' ? 1 : -1, dir2: side.dst === 'left' ? -1 : 1 };
}

// Cubic Bézier path with horizontal tangents leaving/entering each symbol.
export function linkPath({ x1, y1, x2, y2, dir1, dir2 }) {
  const k = Math.max(40, Math.abs(x2 - x1) / 2);
  const f = (n) => Math.round(n * 10) / 10;
  return `M${f(x1)} ${f(y1)}C${f(x1 + dir1 * k)} ${f(y1)} ${f(x2 + dir2 * k)} ${f(y2)} ${f(x2)} ${f(y2)}`;
}

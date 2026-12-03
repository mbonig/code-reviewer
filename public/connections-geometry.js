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
  const dir1 = side.src === 'right' ? 1 : -1;
  const dir2 = side.dst === 'left' ? -1 : 1;
  // X of each window's border on the side the line leaves/enters through.
  const border = (v, dir) => (dir > 0 ? v.left + v.w : v.left);
  return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, dir1, dir2, bx1: border(src.view, dir1), bx2: border(dst.view, dir2) };
}

// Straight horizontal run from the symbol to its window's border, a cubic Bézier with horizontal tangents between the
// two borders, then a straight horizontal run from the destination window's border to the declaration.
export function linkPath({ x1, y1, x2, y2, dir1, dir2, bx1 = x1, bx2 = x2 }) {
  const k = Math.max(20, Math.abs(bx2 - bx1) / 2);
  const f = (n) => Math.round(n * 10) / 10;
  return `M${f(x1)} ${f(y1)}H${f(bx1)}C${f(bx1 + dir1 * k)} ${f(y1)} ${f(bx2 + dir2 * k)} ${f(y2)} ${f(bx2)} ${f(y2)}H${f(x2)}`;
}

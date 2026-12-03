// Pure viewport math. A view is { x, y, scale }: world point (wx, wy) is drawn at screen (x + wx*scale, y + wy*scale),
// relative to the canvas's top-left corner.
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;
export const ZOOM_STEP = 1.2;
export const DEFAULT_VIEW = { x: 0, y: 0, scale: 1 };

export function clampZoom(scale) {
  if (!Number.isFinite(scale)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scale));
}

export function screenToWorld(view, sx, sy) {
  return { x: (sx - view.x) / view.scale, y: (sy - view.y) / view.scale };
}

// Multiplies the scale by `factor` (clamped) keeping the world point under screen (px, py) fixed.
export function zoomAt(view, factor, px, py) {
  const scale = clampZoom(view.scale * factor);
  const k = scale / view.scale;
  return { x: px - (px - view.x) * k, y: py - (py - view.y) * k, scale };
}

// Sets an absolute scale around screen point (px, py).
export function zoomTo(view, scale, px, py) {
  return zoomAt(view, clampZoom(scale) / view.scale, px, py);
}

export function panBy(view, dx, dy) {
  return { ...view, x: view.x + dx, y: view.y + dy };
}

// bounds: { left, top, right, bottom } in world coordinates, or null when there is nothing to show.
// Shows all of it with `padding` screen px around it; never zooms in beyond 100%.
export function fitView(bounds, width, height, padding = 40) {
  if (!bounds) return { ...DEFAULT_VIEW };
  const bw = Math.max(1, bounds.right - bounds.left), bh = Math.max(1, bounds.bottom - bounds.top);
  const availW = Math.max(1, width - 2 * padding), availH = Math.max(1, height - 2 * padding);
  const scale = clampZoom(Math.min(1, availW / bw, availH / bh));
  return centerView(bounds, { x: 0, y: 0, scale }, width, height);
}

// Keeps the scale and moves the center of `bounds` to the center of the canvas.
export function centerView(bounds, view, width, height) {
  if (!bounds) return { ...DEFAULT_VIEW };
  const cx = (bounds.left + bounds.right) / 2, cy = (bounds.top + bounds.bottom) / 2;
  return { x: width / 2 - cx * view.scale, y: height / 2 - cy * view.scale, scale: view.scale };
}

// Validates a stored view; returns null when unusable.
export function sanitizeView(v) {
  if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.scale) || v.scale <= 0) return null;
  return { x: v.x, y: v.y, scale: clampZoom(v.scale) };
}

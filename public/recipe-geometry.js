// Pure geometry for the recipe selection rectangle. Rects are { left, top, right, bottom } in world coordinates.
export const MIN_SIZE = 20;

export function normalizeRect(x0, y0, x1, y1) {
  return { left: Math.min(x0, x1), top: Math.min(y0, y1), right: Math.max(x0, x1), bottom: Math.max(y0, y1) };
}

// Moves one corner ('nw' | 'ne' | 'sw' | 'se') to (x, y); the opposite corner stays put. Dragging past it flips the rect.
export function resizeCorner(rect, corner, x, y) {
  const fixedX = corner.endsWith('w') ? rect.right : rect.left;
  const fixedY = corner.startsWith('n') ? rect.bottom : rect.top;
  return normalizeRect(fixedX, fixedY, x, y);
}

export function moveRect(rect, dx, dy) {
  return { left: rect.left + dx, top: rect.top + dy, right: rect.right + dx, bottom: rect.bottom + dy };
}

// True when `inner` lies completely within `outer`.
export function contains(outer, inner) {
  return inner.left >= outer.left && inner.top >= outer.top && inner.right <= outer.right && inner.bottom <= outer.bottom;
}

// Items are { left, top, right, bottom, ... }; returns those fully inside the rect.
export function membersIn(rect, items) {
  return items.filter((it) => contains(rect, it));
}

// Position of a window relative to the selection's top-left corner.
export function relativeTo(rect, x, y) {
  return { x: x - rect.left, y: y - rect.top };
}

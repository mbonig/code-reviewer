// Fits saved window geometry to the minimum window size. The canvas is unbounded, so positions are kept as saved.
export function clampGeometry(g, minW, minH) {
  return { x: g.x, y: g.y, width: Math.max(minW, g.width), height: Math.max(minH, g.height) };
}

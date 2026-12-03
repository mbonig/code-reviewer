// Fits saved window geometry into the current canvas, respecting the minimum window size.
export function clampGeometry(g, canvasW, canvasH, minW, minH) {
  const width = Math.max(minW, Math.min(g.width, canvasW));
  const height = Math.max(minH, Math.min(g.height, canvasH));
  return {
    width,
    height,
    x: Math.max(0, Math.min(g.x, canvasW - width)),
    y: Math.max(0, Math.min(g.y, canvasH - height)),
  };
}

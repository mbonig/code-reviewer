// Deterministic color from a relative path: FNV-1a hash -> hue.
export function pathColor(path) {
  let h = 0x811c9dc5;
  for (let i = 0; i < path.length; i++) {
    h ^= path.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `hsl(${h % 360} 70% 50%)`;
}

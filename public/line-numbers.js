// Gutter text for a file: one number per line, newline-separated so each sits on its code line.
export function lineNumbers(text) {
  const lines = text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  return Array.from({ length: lines }, (_, i) => i + 1).join('\n');
}

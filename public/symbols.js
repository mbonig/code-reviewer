// Applying server-provided identifier ranges to a rendered code element, and measuring text positions in it.

// Wraps each identifier range ({ start, end, line, col }) in <span class="sym">. Ranges are offsets into
// code.textContent. Only text nodes are split; existing highlight markup stays intact.
export function wrapSymbols(code, symbols) {
  const nodes = [];
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  let offset = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    nodes.push({ node: n, start: offset });
    offset += n.nodeValue.length;
  }
  const sorted = [...symbols].sort((a, b) => a.start - b.start);
  let s = 0;
  for (const { node, start } of nodes) {
    const end = start + node.nodeValue.length;
    while (s < sorted.length && sorted[s].end <= start) s++;
    const inNode = [];
    while (s < sorted.length && sorted[s].start < end) {
      if (sorted[s].start >= start && sorted[s].end <= end) inNode.push(sorted[s]); // skip ranges straddling nodes
      s++;
    }
    if (!inNode.length) continue;
    const frag = document.createDocumentFragment();
    let pos = 0;
    const text = node.nodeValue;
    for (const sym of inNode) {
      const a = sym.start - start;
      const b = sym.end - start;
      if (a > pos) frag.append(text.slice(pos, a));
      const span = document.createElement('span');
      span.className = 'sym';
      span.dataset.start = sym.start;
      span.dataset.line = sym.line;
      span.dataset.col = sym.col;
      if (sym.callEnd) span.dataset.callEnd = sym.callEnd;
      span.textContent = text.slice(a, b);
      frag.append(span);
      pos = b;
    }
    if (pos < text.length) frag.append(text.slice(pos));
    node.replaceWith(frag);
  }
}

// Bounding rect of the character at `offset` in code.textContent (falls back to the element's own rect).
export function rectAtOffset(code, offset) {
  const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
  let pos = 0;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const len = n.nodeValue.length;
    if (offset < pos + len) {
      const range = document.createRange();
      range.setStart(n, offset - pos);
      range.setEnd(n, Math.min(len, offset - pos + 1));
      const r = range.getBoundingClientRect();
      if (r.height > 0) return r;
      break;
    }
    pos += len;
  }
  return code.getBoundingClientRect();
}

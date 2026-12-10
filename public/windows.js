import { highlight } from './highlight.js';
import { wrapSymbols, rectAtOffset, rightEdgeOfRange } from './symbols.js';
import { computeLeft, computeTop, computeSize, contextRange, GAP, MAX_WIDTH } from './placement.js';
import { pathColor } from './path-color.js';
import { clampGeometry } from './geometry.js';
import { scheduleSave } from './workspace.js';
import { getScale, getView, clientToWorld } from './viewport.js';
import { addLink, notifyMoved, removeLinksFor, removeLink, linksFor, serializeLinks } from './connections.js';
import { initWatch, syncWatch } from './watch.js';
import { lineNumbers } from './line-numbers.js';

const canvas = document.getElementById('canvas');
const world = document.getElementById('world');
const MIN_W = 200;
const MIN_H = 120;
const windows = new Map(); // key -> element (key is the path for tree-opened windows, or path#<window id> for symbol-opened ones)
let nextId = 1;
let zCounter = 1;
let opened = 0;

// Current layout of all windows, back to front.
export function serializeWindows() {
  return [...windows.values()]
    .filter((el) => el.style.visibility !== 'hidden') // definition windows are saved once placed
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map((el) => ({ id: Number(el.dataset.id), path: el.dataset.path, x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, scrollTop: Math.round(el.querySelector('pre').scrollTop), scrollLeft: Math.round(el.querySelector('pre').scrollLeft), ...(el._entry.searchSymbol && { searchSymbol: el._entry.searchSymbol }) }));
}

// How the window was opened, derived from the search symbol that main persists on symbol-search windows.
const originOf = (el) => (el._entry.searchSymbol ? { origin: 'symbol-search', symbol: el._entry.searchSymbol.name } : { origin: 'file', symbol: null });

const windowEl = (id) => [...windows.values()].find((el) => Number(el.dataset.id) === id);

// Visible windows as recipe candidates: id (creation order), provenance, geometry and bounds in world coordinates.
export function recipeWindows() {
  return serializeWindows().map((w) => ({ ...w, ...originOf(windowEl(w.id)), left: w.x, top: w.y, right: w.x + w.width, bottom: w.y + w.height }));
}

// Marks the windows with the given ids as part of the current recipe selection.
export function highlightWindows(ids) {
  for (const el of windows.values()) el.classList.toggle('recipe-member', ids.has(Number(el.dataset.id)));
}

// Windows plus the links between them (only links whose both windows are saved).
export function serializeState() {
  const windows = serializeWindows();
  const ids = new Set(windows.map((w) => w.id));
  return { windows, links: serializeLinks().filter((l) => ids.has(l.src) && ids.has(l.dst)), viewport: { ...getView() } };
}

function save() {
  scheduleSave(serializeState);
}

function closeWindow(key, el) {
  windows.delete(key);
  removeLinksFor(el);
  el.remove();
}

export const windowCount = () => windows.size;

// Closes every window and link, stops watching their files, and saves the empty state.
export function clearAll() {
  for (const [key, el] of [...windows]) closeWindow(key, el);
  syncWatch();
  save();
}
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function raise(el) {
  el.style.zIndex = ++zCounter;
}

function makeDraggable(el, handle) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    const startX = e.clientX, startY = e.clientY;
    const scale = getScale();
    const startLeft = el.offsetLeft, startTop = el.offsetTop;
    handle.setPointerCapture(e.pointerId);
    const move = (ev) => {
      el.style.left = startLeft + (ev.clientX - startX) / scale + 'px'; // screen pixels -> world pixels
      el.style.top = startTop + (ev.clientY - startY) / scale + 'px';
      notifyMoved(el);
    };
    const up = () => {
      save();
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  });
}

// Shows (or clears, with '') the warning banner overlaid on the bottom of the window (it does not shift the code).
function setWarning(el, message) {
  const banner = el.querySelector('.warn');
  banner.hidden = !message;
  banner.textContent = message ? '⚠ ' + message : '';
}

function showError(code, message) {
  setWarning(code.closest('.window'), '');
  setGutter(code, '');
  code.textContent = message;
  code.parentElement.classList.add('error-body');
}

// The whole file is numbered, so a window framed on a declaration shows that line's real number.
function setGutter(code, text) {
  code.parentElement.querySelector('.gutter').textContent = lineNumbers(text);
}

// Loads (or reloads) the file into the window. A newer call supersedes an older one still in flight. Reloads keep the
// scroll position, skip identical content, and reconcile connection lines with the new text.
function fill(el, entry) {
  return (el._pending = doFill(el, entry));
}

async function doFill(el, entry) {
  const pre = el.querySelector('pre');
  const code = pre.querySelector('code');
  const seq = (el._seq = (el._seq ?? 0) + 1);
  const stale = () => seq !== el._seq;
  let file;
  try {
    const res = await fetch('/api/file?path=' + encodeURIComponent(entry.path));
    if (stale()) return el._pending; // a newer load owns the window now
    if (!res.ok) {
      const reasons = { 413: 'File is too large to display.', 415: 'Binary file cannot be displayed.' };
      el._content = null;
      showError(code, reasons[res.status] ?? `Cannot load file (${res.status}).`);
      return res.status === 404 ? 'missing' : 'error';
    }
    file = await res.json();
  } catch {
    if (stale()) return el._pending; // a newer load owns the window now
    el._content = null;
    showError(code, 'Cannot load file.');
    return 'error';
  }
  if (stale()) return el._pending; // a newer load owns the window now
  if (file.content === el._content && !pre.classList.contains('error-body')) return 'ok'; // nothing changed
  const reload = el._content !== undefined; // false for the first successful load
  const { scrollTop, scrollLeft } = pre;
  const restoreScroll = () => {
    if (!reload) return;
    pre.scrollTop = scrollTop;
    pre.scrollLeft = scrollLeft;
  };
  pre.classList.remove('error-body');
  el._content = file.content;
  code.textContent = file.content; // plain text first, never interpreted as HTML
  setGutter(code, file.content);
  restoreScroll();
  // null (not []) marks a failed analysis, so the window can warn that symbols and links are unavailable
  const symbols = fetch('/api/symbols?path=' + encodeURIComponent(entry.path)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  try {
    const html = await highlight(file.content, entry.name);
    if (stale()) return el._pending; // a newer load owns the window now
    if (html !== null) code.innerHTML = html; // escaped by highlight.js
  } catch {
    // keep plain text if the highlighter fails to load
  }
  const list = await symbols;
  if (stale()) return el._pending; // a newer load owns the window now
  setWarning(el, list === null ? 'Symbols unavailable: this file could not be analysed, so symbols and connection lines don’t work.' : '');
  if (code.textContent === file.content) wrapSymbols(code, list ?? []); // ranges are offsets into the original text
  restoreScroll();
  if (reload) {
    reconcileLinks(el);
  }
  return 'ok';
}

// After a reload, re-resolves every link touching the window against the new text: a link survives only while its
// source symbol still resolves to a declaration in the destination window (re-anchored, or moved if the declaration
// shifted); otherwise it is removed.
async function reconcileLinks(el) {
  const seq = el._seq;
  await Promise.all(linksFor(el).map(async (link) => {
    const { srcEl, dstEl } = link;
    const sym = srcEl.querySelector(`.sym[data-start="${link.srcOffset}"]`);
    let def = null;
    let unknown = false; // lookup failed for a reason other than "not found": leave the link alone
    if (sym) {
      try {
        const res = await fetch(`/api/definition?path=${encodeURIComponent(srcEl.dataset.path)}&line=${sym.dataset.line}&col=${sym.dataset.col}`);
        if (res.ok) def = await res.json();
        else unknown = res.status !== 404;
      } catch {
        unknown = true;
      }
    }
    if (el._seq !== seq || !linksFor(el).includes(link)) return; // superseded by a newer reload, or closed meanwhile
    if (unknown) return;
    const fits = def && def.path === dstEl.dataset.path && def.offset < dstEl.querySelector('code').textContent.length;
    if (!fits) return removeLink(link);
    if (def.offset !== link.dstOffset) removeLink(link);
    connectSymbol(srcEl, sym, dstEl, def.offset, false);
  }));
  save();
}

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 2500);
}

// Briefly highlights the line containing `offset`.
function flashLine(pre, code, offset) {
  const r = rectAtOffset(code, offset);
  const p = pre.getBoundingClientRect();
  const band = document.createElement('div');
  band.className = 'line-flash';
  const s = getScale();
  band.style.top = (r.top - p.top) / s + pre.scrollTop + 'px';
  band.style.height = r.height / s + 'px';
  band.style.width = pre.scrollWidth + 'px';
  pre.append(band);
  band.addEventListener('animationend', () => band.remove());
}

async function onSymbolClick(sym, srcEl, srcEntry, modifier = false) {
  let res;
  try {
    res = await fetch(`/api/definition?path=${encodeURIComponent(srcEntry.path)}&line=${sym.dataset.line}&col=${sym.dataset.col}`);
  } catch {
    return toast('Definition lookup failed.');
  }
  if (!res.ok) return toast(res.status === 404 ? `Definition of “${sym.textContent}” not found.` : 'Definition lookup failed.');
  const def = await res.json();
  if (modifier && def.path === srcEntry.path) return reframeWindow(srcEl, def);
  // Clicking a declaration resolves to itself: nothing to show (this behavior may change later).
  if (def.path === srcEntry.path && def.offset === Number(sym.dataset.start)) return;
  const symRect = sym.getBoundingClientRect();
  openDefinition(def, srcEl, srcEntry, symRect.top, sym);
}

// Opens (or reuses) the window for a definition, aligned with the clicked symbol (viewport y `symTopViewport`).
function openDefinition(def, srcEl, srcEntry, symTopViewport, sym) {
  const animate = !reduceMotion.matches;
  if (animate) {
    sym.animate(
      [{ boxShadow: '0 0 0 0 rgba(9, 105, 218, .7)', background: '#b6e3ff' }, { boxShadow: '0 0 0 9px rgba(9, 105, 218, 0)', background: 'transparent' }],
      { duration: 500, easing: 'ease-out' },
    );
  }
  const connect = (dstEl) => {
    connectSymbol(srcEl, sym, dstEl, def.offset, animate);
    save();
  };
  const key = `${def.path}#${nextId}`; // always a new window, even if the file is already open
  const srcRight = srcEl.offsetLeft + srcEl.offsetWidth; // world coordinates
  const symTop = clientToWorld(0, symTopViewport).y;
  const entry = { name: def.path.split('/').pop(), path: def.path };
  const el = createWindow(entry, key);
  el.style.visibility = 'hidden';
  el.style.left = computeLeft(srcRight) + 'px';
  el.style.top = srcEl.offsetTop + 'px';
  el.addEventListener('filled', () => {
    frameDeclaration(el, def, symTop, srcRight);
    el.style.visibility = '';
    flashLine(el.querySelector('pre'), el.querySelector('code'), def.offset);
    if (animate) {
      el.style.transformOrigin = 'left center';
      el.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    connect(el);
  }, { once: true });
  mount(el, key, entry);
}

// Draws the link from a symbol span in `srcEl` to the declaration at `dstOffset` in `dstEl`.
function connectSymbol(srcEl, sym, dstEl, dstOffset, animate) {
  const pre = dstEl.querySelector('pre');
  const srcOffset = Number(sym.dataset.start);
  addLink({
    key: `${srcEl.dataset.id}:${srcOffset}>${dstEl.dataset.id}:${dstOffset}`,
    srcEl, dstEl, srcOffset, dstOffset,
    src: symAnchor(srcEl.querySelector('pre'), srcEl.querySelector('code'), sym),
    dst: declAnchor(pre, pre.querySelector('code'), dstOffset),
    srcColor: pathColor(srcEl.dataset.path),
    dstColor: pathColor(dstEl.dataset.path),
    animate,
  });
}

// Sizes and scrolls a freshly filled definition window so it shows exactly the declaration's lines, and positions
// it so the declaration's first line is level with the clicked symbol (`symTop`, canvas coordinates).
// With `symTop`/`srcRight` omitted the window keeps its position (re-framing an open window).
function frameDeclaration(el, def, symTop, srcRight) {
  const pre = el.querySelector('pre');
  const code = pre.querySelector('code');
  const style = getComputedStyle(pre);
  const padTop = parseFloat(style.paddingTop), padRight = parseFloat(style.paddingRight);
  const lineHeight = parseFloat(style.lineHeight);
  const s = getScale(); // measured rects are in screen pixels; layout values are world pixels
  const lines = def.declEndLine - def.declStartLine + 1;
  if (!(lineHeight > 0) || !(lines > 0) || pre.classList.contains('error-body')) return; // keep the default frame
  pre.style.overflow = 'hidden'; // measure the chrome without scrollbars
  // Everything left of the code is chrome: the body's padding plus the line-number gutter (code.offsetLeft, from the
  // positioned <pre>, covers both).
  const chromeWidth = el.offsetWidth - pre.clientWidth + code.offsetLeft + padRight;
  const chromeHeight = el.offsetHeight - pre.clientHeight;
  const contentWidth = Math.max(0, rightEdgeOfRange(code, def.declStart, def.declEnd) - code.getBoundingClientRect().left) / s;
  const text = code.textContent;
  const totalLines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  const fileWidth = Math.max(0, rightEdgeOfRange(code, 0, text.length) - code.getBoundingClientRect().left) / s;
  const contentHeight = lines * lineHeight;
  const size = computeSize({
    contentWidth, contentHeight, chromeWidth, chromeHeight,
    moreX: fileWidth > contentWidth + 0.5, // other lines are wider than the declaration
    moreY: totalLines > lines, // other lines exist above/below it
    maxHeight: canvas.clientHeight / s - 2 * GAP,
  });
  el.style.width = size.width + 'px';
  el.style.height = size.height + 'px';
  el.style.minWidth = Math.min(MIN_W, size.width) + 'px'; // small declarations may be smaller than a normal window
  el.style.minHeight = Math.min(MIN_H, size.height) + 'px';
  pre.style.overflow = '';
  // Classic scrollbars take room from the text: grow the window by what they actually occupy (none when overlaid).
  const barW = pre.offsetWidth - pre.clientWidth, barH = pre.offsetHeight - pre.clientHeight;
  if (barH > 0 || barW > 0) {
    el.style.width = Math.min(MAX_WIDTH, size.width + barW) + 'px';
    el.style.height = Math.min(canvas.clientHeight / s - 2 * GAP, size.height + barH) + 'px';
  }
  pre.scrollLeft = 0;
  pre.scrollTop = padTop + (def.declStartLine - 1) * lineHeight; // first declaration line at the top edge of the body
  const lineOffset = (rectAtOffset(code, def.declStart).top - el.getBoundingClientRect().top) / s;
  if (symTop === undefined) return;
  el.style.left = computeLeft(srcRight) + 'px';
  el.style.top = computeTop(symTop, lineOffset) + 'px';
}

// Re-frames an open window on a declaration in its own file, like a new definition window but keeping its position,
// with at least CONTEXT_ABOVE lines above and CONTEXT_BELOW below the symbol's line.
function reframeWindow(el, def) {
  const code = el.querySelector('code');
  const text = code.textContent;
  const lineStarts = [0];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) lineStarts.push(i + 1);
  const totalLines = text.endsWith('\n') ? lineStarts.length - 1 : lineStarts.length;
  const symLine = lineStarts.findLastIndex((o) => o <= def.offset) + 1;
  const { startLine, endLine } = contextRange({ declStartLine: def.declStartLine, declEndLine: def.declEndLine, symLine, totalLines });
  const endOffset = endLine < lineStarts.length ? lineStarts[endLine] - 1 : text.length;
  frameDeclaration(el, { declStartLine: startLine, declEndLine: endLine, declStart: lineStarts[startLine - 1], declEnd: endOffset });
  flashLine(el.querySelector('pre'), code, def.offset);
  notifyMoved(el);
  save();
}

let ascentCache = null;
// Distance from the top of a text rect to the font baseline (the rect spans the font's ascent + descent).
function baselineOffset(code) {
  const font = getComputedStyle(code).font;
  if (ascentCache?.font !== font) {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = font;
    ascentCache = { font, ascent: ctx.measureText('M').fontBoundingBoxAscent };
  }
  return ascentCache.ascent;
}

// Right edge of the text from `from` to the end of its line (trailing whitespace ignored), capped at `limit` when given.
function endOfLine(code, from, limit) {
  const text = code.textContent;
  const nl = text.indexOf('\n', from);
  let end = from + text.slice(from, nl < 0 ? text.length : nl).trimEnd().length;
  if (limit && limit <= end) end = limit;
  return end;
}

// x0/x1/y in the body's scroll-content coordinates (independent of window position and scroll); y is the text baseline.
function anchor(pre, code, left, right, top) {
  const p = pre.getBoundingClientRect();
  const s = getScale(); // rects are screen pixels, the font ascent is a layout (world) size
  return { x0: (left - p.left) / s + pre.scrollLeft, x1: (right - p.left) / s + pre.scrollLeft, y: (top - p.top) / s + baselineOffset(code) + pre.scrollTop };
}

// Clicked symbol: when it is being called, the line leaves after the closing parenthesis (but stays on the symbol's
// line, ending at the line's last character for calls spanning several lines).
function symAnchor(pre, code, sym) {
  const r = sym.getBoundingClientRect();
  const symEnd = Number(sym.dataset.start) + sym.textContent.length;
  const callEnd = Number(sym.dataset.callEnd) || symEnd;
  const lineEnd = endOfLine(code, symEnd);
  const end = Math.max(symEnd, Math.min(callEnd, lineEnd));
  const right = end > symEnd ? rectAtOffset(code, end - 1).right : r.right;
  return anchor(pre, code, r.left, right, r.top);
}

// Declaration: from the first character of its line (so `export function name` is entered before `export`, not
// through it) to the end of that line.
function declAnchor(pre, code, offset) {
  const text = code.textContent;
  let start = text.lastIndexOf('\n', offset - 1) + 1;
  while (start < offset && /[ \t]/.test(text[start])) start++;
  const a = rectAtOffset(code, start);
  const end = endOfLine(code, offset);
  const right = end > start ? rectAtOffset(code, end - 1).right : a.right;
  return anchor(pre, code, a.left, right, rectAtOffset(code, offset).top);
}

function createWindow(entry, key) {
  const el = document.createElement('div');
  el.className = 'window';
  el.dataset.id = nextId++;
  el.dataset.path = entry.path;
  el._entry = entry;
  el.style.setProperty('--window-color', pathColor(entry.path));

  const title = document.createElement('div');
  title.className = 'titlebar';
  const name = document.createElement('span');
  name.className = 'title';
  name.textContent = entry.name;
  name.title = entry.path;
  const close = document.createElement('button');
  close.className = 'close';
  close.type = 'button';
  close.setAttribute('aria-label', 'Close ' + entry.name);
  close.textContent = '×';
  close.addEventListener('click', () => {
    closeWindow(key, el);
    syncWatch();
    save();
  });
  const warn = document.createElement('div');
  warn.className = 'warn';
  warn.hidden = true;
  title.append(name, close);

  const pre = document.createElement('pre');
  pre.className = 'body hljs';
  const code = document.createElement('code');
  code.textContent = 'Loading…';
  const gutter = document.createElement('span');
  gutter.className = 'gutter';
  gutter.setAttribute('aria-hidden', 'true');
  pre.append(gutter, code);
  pre.addEventListener('scroll', save, { passive: true });
  pre.addEventListener('click', (e) => {
    const sym = e.target.closest?.('.sym');
    if (!sym || window.getSelection().toString()) return; // ignore clicks that end a text selection
    onSymbolClick(sym, el, entry, e.metaKey || e.ctrlKey || e.altKey);
  });

  el.append(title, pre, warn);
  el.style.minWidth = MIN_W + 'px';
  el.style.minHeight = MIN_H + 'px';
  el.addEventListener('pointerdown', () => raise(el));
  makeDraggable(el, title);
  let observed = false;
  new ResizeObserver(() => {
    if (observed) save(); // the first callback is the initial size, not a user resize
    observed = true;
  }).observe(el);
  return el;
}

function mount(el, key, entry) {
  raise(el);
  world.append(el);
  windows.set(key, el);
  el.addEventListener('filled', save, { once: true }); // registered after placement listeners, so it sees final geometry
  syncWatch();
  const filled = fill(el, entry);
  filled.finally(() => el.dispatchEvent(new Event('filled')));
  return filled;
}

export function openFile(entry) {
  const existing = windows.get(entry.path);
  if (existing) return raise(existing);
  const el = createWindow(entry, entry.path);
  const offset = (opened++ % 10) * 30 + 20;
  const r = canvas.getBoundingClientRect();
  const origin = clientToWorld(r.left + offset, r.top + offset); // top-left of what is currently visible
  el.style.left = Math.round(origin.x) + 'px';
  el.style.top = Math.round(origin.y) + 'px';
  mount(el, entry.path, entry);
}

// Opens a new window for a search-result symbol: scrolled to the declaration at `symbol.offset` and flashed. The
// symbol ({ name, kind, line, offset }) is kept on the window definition as `searchSymbol`.
export function openFileAt(entry, symbol) {
  const withSymbol = { ...entry, searchSymbol: { name: symbol.name, kind: symbol.kind, line: symbol.line, offset: symbol.offset } };
  const key = `${entry.path}#${nextId}`;
  const el = createWindow(withSymbol, key);
  const offset = (opened++ % 10) * 30 + 20;
  const r = canvas.getBoundingClientRect();
  const origin = clientToWorld(r.left + offset, r.top + offset);
  el.style.left = Math.round(origin.x) + 'px';
  el.style.top = Math.round(origin.y) + 'px';
  el.addEventListener('filled', () => {
    const pre = el.querySelector('pre');
    const code = el.querySelector('code');
    if (!(symbol.offset >= 0 && symbol.offset < code.textContent.length)) return;
    pre.scrollTop += (rectAtOffset(code, symbol.offset).top - pre.getBoundingClientRect().top) / getScale() - 40;
    flashLine(pre, code, symbol.offset);
    save();
  }, { once: true });
  mount(el, key, withSymbol);
}

// Bounding box of all visible windows in world coordinates, or null when there are none.
export function windowBounds() {
  let b = null;
  for (const el of windows.values()) {
    if (el.style.visibility === 'hidden') continue;
    const r = { left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight };
    b = b ? { left: Math.min(b.left, r.left), top: Math.min(b.top, r.top), right: Math.max(b.right, r.right), bottom: Math.max(b.bottom, r.bottom) } : r;
  }
  return b;
}

// Reopens windows saved in the workspace at their saved geometry. Files that no longer exist are dropped.
export async function restoreWindows(saved) {
  const restored = new Map(); // saved window id -> element
  await Promise.all(saved.windows.map(async (w) => {
    const entry = { name: w.path.split('/').pop(), path: w.path };
    const ss = w.searchSymbol;
    if (ss && typeof ss === 'object' && typeof ss.name === 'string') entry.searchSymbol = ss; // malformed values are ignored
    const key = windows.has(w.path) ? `${w.path}#${nextId}` : w.path;
    const el = createWindow(entry, key);
    const g = clampGeometry(w, MIN_W, MIN_H);
    Object.assign(el.style, { left: g.x + 'px', top: g.y + 'px', width: g.width + 'px', height: g.height + 'px' });
    el.dataset.scrollTop = w.scrollTop ?? 0;
    el.dataset.scrollLeft = w.scrollLeft ?? 0;
    el.style.visibility = 'hidden'; // keeps the canvas free of missing files until we know
    if ((await mount(el, key, entry)) === 'missing') {
      windows.delete(key);
      el.remove();
      syncWatch();
    } else {
      const pre = el.querySelector('pre');
      pre.scrollTop = Number(el.dataset.scrollTop);
      pre.scrollLeft = Number(el.dataset.scrollLeft);
      el.style.visibility = '';
      if (Number.isFinite(w.id)) restored.set(w.id, el);
    }
  }));
  // Rebuild saved links from their offsets; any that no longer fit the restored windows are dropped (and pruned on save).
  for (const l of saved.links ?? []) {
    const srcEl = restored.get(l.src), dstEl = restored.get(l.dst);
    const sym = srcEl?.querySelector(`.sym[data-start="${l.srcOffset}"]`);
    if (!sym || !dstEl || !(l.dstOffset >= 0 && l.dstOffset < dstEl.querySelector('code').textContent.length)) continue;
    connectSymbol(srcEl, sym, dstEl, l.dstOffset, false);
  }
}

const reload = (el) => fill(el, el._entry);
initWatch({
  paths: () => [...windows.values()].map((el) => el.dataset.path),
  onChange: (path) => {
    for (const el of windows.values()) if (el.dataset.path === path) reload(el);
  },
  onReconnect: () => windows.forEach(reload),
});

// While a modifier key is held, symbols look like links (modifier-click re-frames the window on the symbol).
const syncModifier = (e) => document.body.classList.toggle('mod-held', e.metaKey || e.ctrlKey || e.altKey);
document.addEventListener('keydown', syncModifier);
document.addEventListener('keyup', syncModifier);
window.addEventListener('blur', () => document.body.classList.remove('mod-held'));

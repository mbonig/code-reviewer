import { highlight } from './highlight.js';
import { wrapSymbols, rectAtOffset, rightEdgeOfRange } from './symbols.js';
import { computeLeft, computeTop, computeSize, GAP, MAX_WIDTH } from './placement.js';
import { pathColor } from './path-color.js';
import { clampGeometry } from './geometry.js';
import { scheduleSave } from './workspace.js';

const canvas = document.getElementById('canvas');
const MIN_W = 200;
const MIN_H = 120;
const windows = new Map(); // key -> element (key is the path, or path#<source window id> for same-file symbol windows)
let nextId = 1;
let zCounter = 1;
let opened = 0;

// Current layout of all windows, back to front.
export function serializeWindows() {
  return [...windows.values()]
    .filter((el) => el.style.visibility !== 'hidden') // definition windows are saved once placed
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex))
    .map((el) => ({ path: el.dataset.path, x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight, scrollTop: Math.round(el.querySelector('pre').scrollTop), scrollLeft: Math.round(el.querySelector('pre').scrollLeft) }));
}

function save() {
  scheduleSave(serializeWindows);
}

function raise(el) {
  el.style.zIndex = ++zCounter;
}

function makeDraggable(el, handle) {
  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    const startX = e.clientX, startY = e.clientY;
    const startLeft = el.offsetLeft, startTop = el.offsetTop;
    handle.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const maxLeft = Math.max(0, canvas.clientWidth - el.offsetWidth);
      const maxTop = Math.max(0, canvas.clientHeight - el.offsetHeight);
      el.style.left = Math.min(maxLeft, Math.max(0, startLeft + ev.clientX - startX)) + 'px';
      el.style.top = Math.min(maxTop, Math.max(0, startTop + ev.clientY - startY)) + 'px';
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

function showError(code, message) {
  code.textContent = message;
  code.parentElement.classList.add('error-body');
}

async function fill(code, entry) {
  let file;
  try {
    const res = await fetch('/api/file?path=' + encodeURIComponent(entry.path));
    if (!res.ok) {
      const reasons = { 413: 'File is too large to display.', 415: 'Binary file cannot be displayed.' };
      showError(code, reasons[res.status] ?? `Cannot load file (${res.status}).`);
      return res.status === 404 ? 'missing' : 'error';
    }
    file = await res.json();
  } catch {
    showError(code, 'Cannot load file.');
    return 'error';
  }
  code.textContent = file.content; // plain text first, never interpreted as HTML
  const symbols = fetch('/api/symbols?path=' + encodeURIComponent(entry.path)).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  try {
    const html = await highlight(file.content, entry.name);
    if (html !== null) code.innerHTML = html; // escaped by highlight.js
  } catch {
    // keep plain text if the highlighter fails to load
  }
  const list = await symbols;
  if (code.textContent === file.content) wrapSymbols(code, list); // ranges are offsets into the original text
  return 'ok';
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
  band.style.top = r.top - p.top + pre.scrollTop + 'px';
  band.style.height = r.height + 'px';
  band.style.width = pre.scrollWidth + 'px';
  pre.append(band);
  band.addEventListener('animationend', () => band.remove());
}

async function onSymbolClick(sym, srcEl, srcEntry) {
  let res;
  try {
    res = await fetch(`/api/definition?path=${encodeURIComponent(srcEntry.path)}&line=${sym.dataset.line}&col=${sym.dataset.col}`);
  } catch {
    return toast('Definition lookup failed.');
  }
  if (!res.ok) return toast(res.status === 404 ? `Definition of “${sym.textContent}” not found.` : 'Definition lookup failed.');
  const def = await res.json();
  // Clicking a declaration resolves to itself: nothing to show (this behavior may change later).
  if (def.path === srcEntry.path && def.offset === Number(sym.dataset.start)) return;
  const symRect = sym.getBoundingClientRect();
  openDefinition(def, srcEl, srcEntry, symRect.top);
}

// Opens (or reuses) the window for a definition, aligned with the clicked symbol (viewport y `symTopViewport`).
function openDefinition(def, srcEl, srcEntry, symTopViewport) {
  const sameFile = def.path === srcEntry.path;
  const key = sameFile ? `${def.path}#${srcEl.dataset.id}` : def.path;
  const existing = windows.get(key);
  if (existing) {
    raise(existing);
    scrollTo(existing, def.offset);
    return;
  }
  const canvasRect = canvas.getBoundingClientRect();
  const srcRect = srcEl.getBoundingClientRect();
  const entry = { name: def.path.split('/').pop(), path: def.path };
  const el = createWindow(entry, key);
  el.style.visibility = 'hidden';
  el.style.left = computeLeft(srcRect.right - canvasRect.left) + 'px';
  el.style.top = srcRect.top - canvasRect.top + 'px';
  el.addEventListener('filled', () => {
    frameDeclaration(el, def, symTopViewport - canvasRect.top, srcRect.right - canvasRect.left);
    el.style.visibility = '';
    flashLine(el.querySelector('pre'), el.querySelector('code'), def.offset);
  }, { once: true });
  mount(el, key, entry);
}

// Sizes and scrolls a freshly filled definition window so it shows exactly the declaration's lines, and positions
// it so the declaration's first line is level with the clicked symbol (`symTop`, canvas coordinates).
function frameDeclaration(el, def, symTop, srcRight) {
  const pre = el.querySelector('pre');
  const code = pre.querySelector('code');
  const style = getComputedStyle(pre);
  const padTop = parseFloat(style.paddingTop), padLeft = parseFloat(style.paddingLeft), padRight = parseFloat(style.paddingRight);
  const lineHeight = parseFloat(style.lineHeight);
  const lines = def.declEndLine - def.declStartLine + 1;
  if (!(lineHeight > 0) || !(lines > 0) || pre.classList.contains('error-body')) return; // keep the default frame
  pre.style.overflow = 'hidden'; // measure the chrome without scrollbars
  const chromeWidth = el.offsetWidth - pre.clientWidth + padLeft + padRight;
  const chromeHeight = el.offsetHeight - pre.clientHeight;
  const contentWidth = Math.max(0, rightEdgeOfRange(code, def.declStart, def.declEnd) - code.getBoundingClientRect().left);
  const text = code.textContent;
  const totalLines = text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
  const fileWidth = Math.max(0, rightEdgeOfRange(code, 0, text.length) - code.getBoundingClientRect().left);
  const contentHeight = lines * lineHeight;
  const size = computeSize({
    contentWidth, contentHeight, chromeWidth, chromeHeight,
    moreX: fileWidth > contentWidth + 0.5, // other lines are wider than the declaration
    moreY: totalLines > lines, // other lines exist above/below it
    maxHeight: canvas.clientHeight - 2 * GAP,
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
    el.style.height = Math.min(canvas.clientHeight - 2 * GAP, size.height + barH) + 'px';
  }
  pre.scrollLeft = 0;
  pre.scrollTop = padTop + (def.declStartLine - 1) * lineHeight; // first declaration line at the top edge of the body
  const lineOffset = rectAtOffset(code, def.declStart).top - el.getBoundingClientRect().top;
  el.style.left = computeLeft(srcRight) + 'px';
  el.style.top = computeTop(symTop, lineOffset) + 'px';
}

function scrollTo(el, offset) {
  const pre = el.querySelector('pre');
  const code = pre.querySelector('code');
  const r = rectAtOffset(code, offset);
  const p = pre.getBoundingClientRect();
  pre.scrollTop += r.top - p.top - pre.clientHeight / 3;
  flashLine(pre, code, offset);
}

function createWindow(entry, key) {
  const el = document.createElement('div');
  el.className = 'window';
  el.dataset.id = nextId++;
  el.dataset.path = entry.path;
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
    windows.delete(key);
    el.remove();
    save();
  });
  title.append(name, close);

  const pre = document.createElement('pre');
  pre.className = 'body hljs';
  const code = document.createElement('code');
  code.textContent = 'Loading…';
  pre.append(code);
  pre.addEventListener('scroll', save, { passive: true });
  pre.addEventListener('click', (e) => {
    const sym = e.target.closest?.('.sym');
    if (!sym || window.getSelection().toString()) return; // ignore clicks that end a text selection
    onSymbolClick(sym, el, entry);
  });

  el.append(title, pre);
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
  canvas.append(el);
  windows.set(key, el);
  el.addEventListener('filled', save, { once: true }); // registered after placement listeners, so it sees final geometry
  const filled = fill(el.querySelector('code'), entry);
  filled.finally(() => el.dispatchEvent(new Event('filled')));
  return filled;
}

export function openFile(entry) {
  const existing = windows.get(entry.path);
  if (existing) return raise(existing);
  const el = createWindow(entry, entry.path);
  const offset = (opened++ % 10) * 30 + 20;
  el.style.left = offset + 'px';
  el.style.top = offset + 'px';
  mount(el, entry.path, entry);
}

// Reopens windows saved in the workspace at their saved geometry. Files that no longer exist are dropped.
export async function restoreWindows(saved) {
  const canvasW = canvas.clientWidth, canvasH = canvas.clientHeight;
  await Promise.all(saved.windows.map(async (w) => {
    const entry = { name: w.path.split('/').pop(), path: w.path };
    const key = windows.has(w.path) ? `${w.path}#r${nextId}` : w.path;
    const el = createWindow(entry, key);
    const g = clampGeometry(w, canvasW, canvasH, MIN_W, MIN_H);
    Object.assign(el.style, { left: g.x + 'px', top: g.y + 'px', width: g.width + 'px', height: g.height + 'px' });
    el.dataset.scrollTop = w.scrollTop ?? 0;
    el.dataset.scrollLeft = w.scrollLeft ?? 0;
    el.style.visibility = 'hidden'; // keeps the canvas free of missing files until we know
    if ((await mount(el, key, entry)) === 'missing') {
      windows.delete(key);
      el.remove();
    } else {
      const pre = el.querySelector('pre');
      pre.scrollTop = Number(el.dataset.scrollTop);
      pre.scrollLeft = Number(el.dataset.scrollLeft);
      el.style.visibility = '';
    }
  }));
}

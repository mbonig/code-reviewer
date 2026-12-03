import { highlight } from './highlight.js';
import { wrapSymbols, rectAtOffset } from './symbols.js';
import { computePlacement } from './placement.js';
import { pathColor } from './path-color.js';

const canvas = document.getElementById('canvas');
const MIN_W = 200;
const MIN_H = 120;
const windows = new Map(); // key -> element (key is the path, or path#<source window id> for same-file symbol windows)
let nextId = 1;
let zCounter = 1;
let opened = 0;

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
      return showError(code, reasons[res.status] ?? `Cannot load file (${res.status}).`);
    }
    file = await res.json();
  } catch {
    return showError(code, 'Cannot load file.');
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
  el.style.left = srcRect.right - canvasRect.left + 25 + 'px';
  el.style.top = srcRect.top - canvasRect.top + 'px';
  el.addEventListener('filled', () => {
    const pre = el.querySelector('pre');
    const code = pre.querySelector('code');
    const winRect = el.getBoundingClientRect();
    const bodyRect = pre.getBoundingClientRect();
    const declTop = rectAtOffset(code, def.offset).top - bodyRect.top + pre.scrollTop;
    const { left, top, scrollTop, extraBottom } = computePlacement({
      srcRight: srcRect.right - canvasRect.left,
      srcTop: srcRect.top - canvasRect.top,
      symTop: symTopViewport - canvasRect.top,
      bodyOffset: bodyRect.top - winRect.top,
      declTop,
      maxScroll: pre.scrollHeight - pre.clientHeight,
    });
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    if (extraBottom > 0) pre.style.paddingBottom = `calc(10px + ${Math.ceil(extraBottom)}px)`; // scroll past the end
    pre.scrollTop = scrollTop;
    // Scroll positions are rounded by the browser: close any remaining sub-pixel gap with the window position.
    const residual = symTopViewport - rectAtOffset(code, def.offset).top;
    if (Math.abs(residual) > 0.01 && top + residual >= 0) el.style.top = top + residual + 'px';
    el.style.visibility = '';
    flashLine(pre, code, def.offset);
  }, { once: true });
  mount(el, key, entry);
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
  });
  title.append(name, close);

  const pre = document.createElement('pre');
  pre.className = 'body hljs';
  const code = document.createElement('code');
  code.textContent = 'Loading…';
  pre.append(code);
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
  return el;
}

function mount(el, key, entry) {
  raise(el);
  canvas.append(el);
  windows.set(key, el);
  fill(el.querySelector('code'), entry).finally(() => el.dispatchEvent(new Event('filled')));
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

import { highlight } from './highlight.js';

const canvas = document.getElementById('canvas');
const MIN_W = 200;
const MIN_H = 120;
const windows = new Map(); // path -> element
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
  try {
    const html = await highlight(file.content, entry.name);
    if (html !== null) code.innerHTML = html; // escaped by highlight.js
  } catch {
    // keep plain text if the highlighter fails to load
  }
}

export function openFile(entry) {
  const existing = windows.get(entry.path);
  if (existing) return raise(existing);

  const el = document.createElement('div');
  el.className = 'window';
  const offset = (opened++ % 10) * 30 + 20;
  el.style.left = offset + 'px';
  el.style.top = offset + 'px';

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
    windows.delete(entry.path);
    el.remove();
  });
  title.append(name, close);

  const pre = document.createElement('pre');
  pre.className = 'body hljs';
  const code = document.createElement('code');
  code.textContent = 'Loading…';
  pre.append(code);

  el.append(title, pre);
  el.style.minWidth = MIN_W + 'px';
  el.style.minHeight = MIN_H + 'px';
  el.addEventListener('pointerdown', () => raise(el));
  makeDraggable(el, title);
  raise(el);
  canvas.append(el);
  windows.set(entry.path, el);
  fill(code, entry);
}

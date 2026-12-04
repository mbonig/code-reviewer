// "Search anywhere" palette: Ctrl/Cmd-P or the panel button; picks a file or symbol and adds it to the canvas.
import { openFile, openFileAt } from './windows.js';

let overlay, input, list, results = [], active = 0, seq = 0, timer, retry;

const entryOf = (path) => ({ name: path.split('/').pop(), path });

function choose(r) {
  close();
  if (r.type === 'file') openFile(entryOf(r.path));
  else openFileAt(entryOf(r.path), r);
}

function render(message) {
  list.replaceChildren();
  if (message || !results.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = message ?? (input.value.trim() ? 'No results' : '');
    if (li.textContent) list.append(li);
    return;
  }
  results.forEach((r, i) => {
    const li = document.createElement('li');
    li.className = i === active ? 'active' : '';
    li.setAttribute('role', 'option');
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = r.type === 'file' ? 'file' : r.kind;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = r.name;
    const where = document.createElement('span');
    where.className = 'where';
    where.textContent = r.path;
    li.append(badge, name, where);
    li.addEventListener('mousedown', (e) => e.preventDefault());
    li.addEventListener('click', () => choose(r));
    list.append(li);
  });
}

async function query() {
  clearTimeout(retry);
  const q = input.value.trim();
  const mine = ++seq;
  if (!q) {
    results = [];
    return render();
  }
  let data;
  try {
    const res = await fetch('/api/search?q=' + encodeURIComponent(q));
    if (!res.ok) throw new Error();
    data = await res.json();
  } catch {
    if (mine === seq) {
      results = [];
      render('Search failed');
    }
    return;
  }
  if (mine !== seq) return; // outdated response
  results = [...data.files.map((f) => ({ type: 'file', ...f })), ...data.symbols.map((s) => ({ type: 'symbol', ...s }))];
  active = 0;
  render();
  if (data.indexing) retry = setTimeout(query, 500); // symbols are still being indexed
}

function move(d) {
  if (!results.length) return;
  active = (active + d + results.length) % results.length;
  render();
  list.children[active]?.scrollIntoView({ block: 'nearest' });
}

function close() {
  if (!overlay) return;
  clearTimeout(timer);
  clearTimeout(retry);
  seq++;
  overlay.remove();
  overlay = null;
}

function open() {
  if (overlay) return input.focus();
  overlay = document.createElement('div');
  overlay.id = 'search-overlay';
  const palette = document.createElement('div');
  palette.id = 'search-palette';
  input = document.createElement('input');
  input.id = 'search-input';
  input.type = 'text';
  input.placeholder = 'Search files and symbols…';
  input.setAttribute('aria-label', 'Search files and symbols');
  input.autocomplete = 'off';
  input.spellcheck = false;
  list = document.createElement('ul');
  list.id = 'search-results';
  list.setAttribute('role', 'listbox');
  palette.append(input, list);
  overlay.append(palette);
  overlay.addEventListener('mousedown', (e) => e.target === overlay && close());
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(query, 100);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), move(1));
    else if (e.key === 'ArrowUp') (e.preventDefault(), move(-1));
    else if (e.key === 'Enter') (e.preventDefault(), results[active] && choose(results[active]));
    else if (e.key === 'Escape') (e.preventDefault(), close());
  });
  results = [];
  document.body.append(overlay);
  input.focus();
}

export function initSearch(button) {
  button.addEventListener('click', open);
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'p') {
      e.preventDefault();
      open();
    }
  });
}

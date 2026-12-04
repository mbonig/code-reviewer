// Recipe creation: draw an adjustable rectangle around windows, name the group, and save it to .code-reviewer/recipes.
import { recipeWindows, highlightWindows } from './windows.js';
import { serializeLinks } from './connections.js';
import { clientToWorld, getScale, onViewChange } from './viewport.js';
import { normalizeRect, resizeCorner, moveRect, membersIn, relativeTo, MIN_SIZE } from './recipe-geometry.js';
import { defaultName, suggestName, sanitizeName, isTaken, MAX_NAME } from './recipe-naming.js';

const canvas = document.getElementById('canvas');
const world = document.getElementById('world');
const CORNERS = ['nw', 'ne', 'sw', 'se'];

let active = false; // selection mode
let busy = false; // name dialog open
let rect = null;
let drag = null;

// ---- UI ----
const button = document.createElement('button');
button.type = 'button';
button.id = 'recipe-button';
button.textContent = 'Create recipe';
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
button.title = `Create recipe (${isMac ? '⌘' : 'Ctrl+'}G)`;
button.addEventListener('click', start);
button.addEventListener('pointerdown', (e) => e.stopPropagation());
canvas.append(button);

const box = document.createElement('div');
box.id = 'recipe-rect';
box.hidden = true;
for (const c of CORNERS) {
  const h = document.createElement('div');
  h.className = 'recipe-handle';
  h.dataset.corner = c;
  box.append(h);
}
world.append(box);

const bar = document.createElement('div');
bar.id = 'recipe-bar';
bar.hidden = true;
const hint = document.createElement('span');
const ok = document.createElement('button');
ok.type = 'button';
ok.textContent = 'Create';
const cancel = document.createElement('button');
cancel.type = 'button';
cancel.textContent = 'Cancel';
bar.append(hint, ok, cancel);
bar.addEventListener('pointerdown', (e) => e.stopPropagation());
canvas.append(bar);
ok.addEventListener('click', confirm);
cancel.addEventListener('click', stop);

function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 2500);
}

// ---- selection mode ----
function members() {
  return rect ? membersIn(rect, recipeWindows()) : [];
}

function render() {
  box.hidden = !rect;
  if (rect) {
    Object.assign(box.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.right - rect.left + 'px', height: rect.bottom - rect.top + 'px' });
    box.style.setProperty('--handle', 12 / getScale() + 'px');
    box.style.setProperty('--line', 2 / getScale() + 'px');
  }
  const m = members();
  highlightWindows(new Set(m.map((w) => w.id)));
  hint.textContent = !rect ? 'Drag on the canvas to select windows' : `${m.length} window${m.length === 1 ? '' : 's'} selected`;
}
onViewChange(() => active && render());

function start() {
  if (active || busy) return;
  active = true;
  rect = null;
  canvas.classList.add('selecting');
  bar.hidden = false;
  render();
}

function stop() {
  active = false;
  busy = false;
  rect = null;
  drag = null;
  canvas.classList.remove('selecting');
  bar.hidden = true;
  render();
}

const worldPoint = (e) => clientToWorld(e.clientX, e.clientY);

canvas.addEventListener('pointerdown', (e) => {
  if (!active || busy) return;
  if (e.target.closest('#recipe-bar, #viewport-controls, #recipe-button, #recipe-dialog')) return;
  if (e.button !== 0) return;
  e.preventDefault();
  e.stopImmediatePropagation(); // no panning, window dragging or symbol clicks while selecting
  canvas.focus({ preventScroll: true });
  const p = worldPoint(e);
  const corner = e.target.dataset?.corner;
  if (corner && rect) drag = { kind: 'resize', corner };
  else if (rect && p.x >= rect.left && p.x <= rect.right && p.y >= rect.top && p.y <= rect.bottom) drag = { kind: 'move', last: p };
  else {
    drag = { kind: 'draw', origin: p };
    rect = normalizeRect(p.x, p.y, p.x, p.y);
  }
  canvas.setPointerCapture(e.pointerId);
  render();
}, true);

canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const p = worldPoint(e);
  if (drag.kind === 'draw') rect = normalizeRect(drag.origin.x, drag.origin.y, p.x, p.y);
  else if (drag.kind === 'resize') rect = resizeCorner(rect, drag.corner, p.x, p.y);
  else {
    rect = moveRect(rect, p.x - drag.last.x, p.y - drag.last.y);
    drag.last = p;
  }
  render();
});

const endDrag = () => {
  if (!drag) return;
  drag = null;
  if (rect && (rect.right - rect.left < MIN_SIZE || rect.bottom - rect.top < MIN_SIZE)) rect = null; // a click, not a selection
  render();
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// ---- keyboard ----
document.addEventListener('keydown', (e) => {
  const mod = isMac ? e.metaKey : e.ctrlKey;
  if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'g') {
    e.preventDefault(); // otherwise the browser's find-next runs
    start();
    return;
  }
  if (!active || busy) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    stop();
  } else if (e.key === 'Enter' && !e.target.closest?.('button')) {
    e.preventDefault();
    confirm();
  }
});

// ---- naming and saving ----
async function existingNames() {
  const res = await fetch('/api/recipes');
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()).names;
}

function buildRecipe(name, chosen) {
  const ids = new Set(chosen.map((w) => w.id));
  return {
    version: 1,
    name,
    createdAt: new Date().toISOString(),
    windows: chosen.map((w) => ({
      id: w.id, path: w.path, origin: w.origin, symbol: w.symbol ?? null,
      ...relativeTo(rect, w.x, w.y), width: w.width, height: w.height, scrollTop: w.scrollTop, scrollLeft: w.scrollLeft,
    })),
    links: serializeLinks().filter((l) => ids.has(l.src) && ids.has(l.dst)),
  };
}

async function confirm() {
  const chosen = members();
  if (!chosen.length) {
    hint.textContent = 'No windows are fully inside the selection. Resize it to surround them.';
    return;
  }
  let names;
  try {
    names = await existingNames();
  } catch {
    return toast('Could not load existing recipes.');
  }
  busy = true;
  const name = await askName(suggestName(defaultName(chosen), names), names);
  if (name === null) {
    busy = false; // back to adjusting the rectangle
    return;
  }
  const recipe = buildRecipe(name, chosen);
  const res = await fetch(`/api/recipes/${encodeURIComponent(name)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(recipe) }).catch(() => null);
  if (res?.status === 204) {
    stop();
    return toast(`Saved recipe “${name}”.`);
  }
  busy = false;
  if (res?.status === 409) {
    // Taken since we looked: propose another name.
    try {
      names = await existingNames();
    } catch {
      names = [name];
    }
    toast(`“${name}” was just taken; try ${suggestName(name, [...names, name])}.`);
    return confirm();
  }
  toast('Could not save recipe.');
}

// Modal name prompt. Resolves with a valid, unused name, or null when cancelled.
function askName(initial, names) {
  return new Promise((resolve) => {
    const dlg = document.createElement('form');
    dlg.id = 'recipe-dialog';
    const label = document.createElement('label');
    label.textContent = 'Recipe name';
    const input = document.createElement('input');
    input.type = 'text';
    input.value = initial;
    input.maxLength = MAX_NAME;
    input.spellcheck = false;
    label.append(input);
    const msg = document.createElement('div');
    msg.className = 'msg';
    msg.setAttribute('role', 'status');
    const save = document.createElement('button');
    save.type = 'submit';
    save.textContent = 'Save';
    const no = document.createElement('button');
    no.type = 'button';
    no.textContent = 'Back';
    const row = document.createElement('div');
    row.className = 'row';
    row.append(no, save);
    dlg.append(label, msg, row);
    for (const type of ['pointerdown', 'keydown', 'wheel']) dlg.addEventListener(type, (e) => e.stopPropagation());
    const done = (v) => {
      dlg.remove();
      resolve(v);
    };
    no.addEventListener('click', () => done(null));
    dlg.addEventListener('keydown', (e) => e.key === 'Escape' && done(null));
    dlg.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = sanitizeName(input.value.trim()); // characters that are not valid in a filename are replaced, not rejected
      if (isTaken(value, names)) {
        input.value = suggestName(value, names);
        msg.textContent = `“${value}” is already used. How about “${input.value}”? Save again to accept, or edit it.`;
        input.select();
        return;
      }
      done(value);
    });
    canvas.append(dlg);
    input.focus();
    input.select();
  });
}

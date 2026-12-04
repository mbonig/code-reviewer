// Pan/zoom of the canvas. Windows and connection lines live in #world, which is transformed by the current view.
import { DEFAULT_VIEW, ZOOM_STEP, zoomAt, zoomTo, panBy, fitView, centerView, sanitizeView, screenToWorld } from './viewport-geometry.js';

const canvas = document.getElementById('canvas');
const world = document.getElementById('world');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const KEY_STEP = 50;
const KEY_STEP_BIG = 200;

let view = { ...DEFAULT_VIEW };
let boundsProvider = () => null;
const listeners = new Set();
let animTimer = 0;

export const getView = () => view;
export const getScale = () => view.scale;
export function onViewChange(fn) {
  listeners.add(fn);
}
// Provider returns { left, top, right, bottom } in world coordinates, or null when there is nothing on the canvas.
export function setBoundsProvider(fn) {
  boundsProvider = fn;
}

// Client (viewport) coordinates -> world coordinates.
export function clientToWorld(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return screenToWorld(view, cx - r.left, cy - r.top);
}

function apply(animated = false) {
  if (animated && !reduceMotion.matches) {
    canvas.classList.add('animating');
    clearTimeout(animTimer);
    animTimer = setTimeout(() => canvas.classList.remove('animating'), 200);
  }
  world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  const s = view.scale;
  canvas.style.backgroundSize = `${50 * s}px ${50 * s}px`;
  canvas.style.backgroundPosition = `${view.x - 25 * s}px ${view.y - 25 * s}px`; // dots stay on the 50px world grid
  readout.textContent = Math.round(s * 100) + '%';
  for (const fn of listeners) fn(view);
}

// Sets the view from stored data (ignored when invalid). Does not animate.
export function restoreView(v) {
  view = sanitizeView(v) ?? { ...DEFAULT_VIEW };
  apply();
}

function set(next, animated = false) {
  view = { x: Math.round(next.x * 100) / 100, y: Math.round(next.y * 100) / 100, scale: Math.round(next.scale * 10000) / 10000 };
  apply(animated);
}

const size = () => ({ w: canvas.clientWidth, h: canvas.clientHeight });
const centerPoint = () => ({ x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 });

export function zoomBy(factor, px, py, animated = false) {
  const c = centerPoint();
  set(zoomAt(view, factor, px ?? c.x, py ?? c.y), animated);
}
export function fit() {
  const { w, h } = size();
  set(fitView(boundsProvider(), w, h), true);
}
export function center() {
  const { w, h } = size();
  set(centerView(boundsProvider(), view, w, h), true);
}
export function resetZoom() {
  const c = centerPoint();
  set(zoomTo(view, 1, c.x, c.y), true);
}

// ---- controls ----
const toolbar = document.createElement('div');
toolbar.id = 'viewport-controls';
toolbar.setAttribute('role', 'toolbar');
toolbar.setAttribute('aria-label', 'Canvas view');
const readout = document.createElement('button');
readout.type = 'button';
readout.className = 'zoom-readout';
function button(label, text, title, handler, cls = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = text;
  b.title = title;
  b.setAttribute('aria-label', label);
  b.addEventListener('click', handler);
  return b;
}
readout.title = 'Reset zoom to 100%';
readout.setAttribute('aria-label', 'Reset zoom to 100%');
readout.addEventListener('click', resetZoom);
toolbar.append(
  button('Zoom out', '−', 'Zoom out (-)', () => zoomBy(1 / ZOOM_STEP, undefined, undefined, true)),
  readout,
  button('Zoom in', '+', 'Zoom in (+)', () => zoomBy(ZOOM_STEP, undefined, undefined, true)),
  button('Fit all windows', 'Fit', 'Fit all windows (0)', fit, 'wide'),
  button('Center on windows', 'Center', 'Center on all windows', center, 'wide'),
);
// Lets other modules add toolbar buttons without viewport.js importing them.
export function addToolbarButton(label, text, title, handler, cls = '') {
  toolbar.append(button(label, text, title, handler, cls));
}
canvas.append(toolbar);
toolbar.addEventListener('pointerdown', (e) => e.stopPropagation());

// ---- pointer: drag-pan and pinch ----
const pointers = new Map(); // pointerId -> { x, y } for pointers that belong to a viewport gesture
let pinch = null;

const isBackground = (t) => t === canvas || t === world;

function pinchState() {
  const [a, b] = [...pointers.values()];
  return { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
}

canvas.addEventListener('pointerdown', (e) => {
  const onBg = isBackground(e.target);
  const touchOnWindow = e.pointerType === 'touch' && !onBg && e.target.closest('.window') && !e.target.closest('#viewport-controls');
  if (!onBg && !touchOnWindow) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  // A touch on a window only joins a gesture as the second finger; the first finger belongs to the window.
  if (onBg) {
    canvas.focus({ preventScroll: true });
    e.preventDefault();
  }
  if (touchOnWindow && pointers.size === 0) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, passive: true }); // may become a pinch
    return;
  }
  const r = canvas.getBoundingClientRect();
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (onBg) canvas.setPointerCapture(e.pointerId);
  if (pointers.size === 2) {
    const s = pinchState();
    pinch = { dist: s.dist, mx: s.mx - r.left, my: s.my - r.top };
  }
  canvas.classList.toggle('panning', pointers.size >= 1 && onBg);
});

canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX;
  p.y = e.clientY;
  if (pointers.size >= 2 && pinch) {
    const r = canvas.getBoundingClientRect();
    const s = pinchState();
    const mx = s.mx - r.left, my = s.my - r.top;
    let next = panBy(view, mx - pinch.mx, my - pinch.my);
    next = zoomAt(next, s.dist / pinch.dist, mx, my);
    pinch = { dist: s.dist, mx, my };
    set(next);
  } else if (pointers.size === 1 && !p.passive) {
    set(panBy(view, dx, dy));
  }
});

function endPointer(e) {
  if (!pointers.delete(e.pointerId)) return;
  pinch = null;
  if (pointers.size === 2) {
    const r = canvas.getBoundingClientRect();
    const s = pinchState();
    pinch = { dist: s.dist, mx: s.mx - r.left, my: s.my - r.top };
  }
  if (pointers.size === 0) canvas.classList.remove('panning');
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', endPointer);

// ---- wheel ----
canvas.addEventListener('wheel', (e) => {
  if (e.target.closest('#viewport-controls')) return;
  const overWindow = e.target.closest('.window');
  const zoomGesture = e.ctrlKey || e.metaKey; // trackpad pinch arrives as ctrl+wheel
  if (overWindow && !zoomGesture) return; // let the code body scroll
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  if (zoomGesture) return set(zoomAt(view, Math.exp(-Math.max(-30, Math.min(30, e.deltaY * (e.deltaMode === 1 ? 16 : 1))) * 0.01), px, py));
  const mouseNotch = e.deltaMode === 1 || (Number.isInteger(e.deltaY) && Math.abs(e.deltaY) >= 50 && e.deltaX === 0);
  if (mouseNotch) return set(zoomAt(view, e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP, px, py));
  set(panBy(view, -e.deltaX, -e.deltaY)); // trackpad two-finger scroll pans
}, { passive: false });

// ---- keyboard ----
document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target !== canvas && e.target !== document.body) return; // never steal keys from windows, buttons or inputs
  const step = e.shiftKey ? KEY_STEP_BIG : KEY_STEP;
  const pan = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
  if (pan) set(panBy(view, pan[0], pan[1]));
  else if (e.key === '+' || e.key === '=') zoomBy(ZOOM_STEP, undefined, undefined, true);
  else if (e.key === '-' || e.key === '_') zoomBy(1 / ZOOM_STEP, undefined, undefined, true);
  else if (e.key === '0') fit();
  else return;
  e.preventDefault();
});

canvas.tabIndex = 0;
apply();

// Connection lines between clicked symbols and their declarations, drawn in one SVG overlay on the canvas.
//
// Performance: anchors are measured once in the *scroll content* coordinates of their window body (these do not
// change when a window moves, scrolls or resizes). Each frame only needs window offsets, scroll positions and
// cached body sizes, so redraws are plain arithmetic. Changes mark a window dirty and a single requestAnimationFrame
// redraws only the links touching dirty windows (reads first, then writes).
import { linkEndpoints, linkPath } from './connections-geometry.js';

const NS = 'http://www.w3.org/2000/svg';
const world = document.getElementById('world');
const svg = document.createElementNS(NS, 'svg');
svg.id = 'connections';
const defs = document.createElementNS(NS, 'defs');
svg.append(defs);
world.append(svg);

const views = new Map(); // window el -> { pre, bx, by, w, h } cached body geometry relative to the window
const byWindow = new Map(); // window el -> Set(link)
const byKey = new Map(); // dedupe key -> link
const dirty = new Set();
let raf = 0;
let nextGradient = 1;

const resizeObserver = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const v = views.get(target);
    if (!v) continue;
    measureView(target, v);
    markDirty(target);
  }
});

function measureView(el, v) {
  v.bx = el.clientLeft + v.pre.offsetLeft;
  v.by = el.clientTop + v.pre.offsetTop;
  v.w = v.pre.clientWidth;
  v.h = v.pre.clientHeight;
}

function register(el) {
  if (views.has(el)) return;
  const pre = el.querySelector('pre');
  const v = { pre, bx: 0, by: 0, w: 0, h: 0 };
  views.set(el, v);
  byWindow.set(el, new Set());
  measureView(el, v);
  pre.addEventListener('scroll', () => markDirty(el), { passive: true });
  resizeObserver.observe(el);
}

function viewOf(el) {
  const v = views.get(el);
  return { left: el.offsetLeft + v.bx, top: el.offsetTop + v.by, w: v.w, h: v.h, scrollLeft: v.pre.scrollLeft, scrollTop: v.pre.scrollTop };
}

function compute(link) {
  return linkEndpoints({ ...link.src, view: viewOf(link.srcEl) }, { ...link.dst, view: viewOf(link.dstEl) });
}

function write(link, e) {
  link.path.setAttribute('d', linkPath(e));
  const g = link.gradient;
  g.setAttribute('x1', e.x1);
  g.setAttribute('y1', e.y1);
  g.setAttribute('x2', e.x2);
  g.setAttribute('y2', e.y2);
}

function flush() {
  raf = 0;
  const todo = new Set();
  for (const el of dirty) for (const l of byWindow.get(el) ?? []) todo.add(l);
  dirty.clear();
  const computed = [];
  for (const l of todo) computed.push([l, compute(l)]); // read phase
  for (const [l, e] of computed) write(l, e); // write phase
}

function markDirty(el) {
  dirty.add(el);
  if (!raf) raf = requestAnimationFrame(flush);
}

// Call when a window moved (or otherwise changed in a way the observers cannot see).
export function notifyMoved(el) {
  if (byWindow.get(el)?.size) markDirty(el);
}

// Adds (or reuses) a link. `src`/`dst` are { x0, x1, y } in body scroll-content coordinates.
export function addLink({ key, srcEl, dstEl, src, dst, srcColor, dstColor, animate, srcOffset, dstOffset }) {
  register(srcEl);
  register(dstEl);
  let link = byKey.get(key);
  if (link) {
    link.src = src;
    link.dst = dst;
  } else {
    const id = 'cl' + nextGradient++;
    const gradient = document.createElementNS(NS, 'linearGradient');
    gradient.id = id;
    gradient.setAttribute('gradientUnits', 'userSpaceOnUse');
    for (const [offset, color] of [[0, srcColor], [1, dstColor]]) {
      const stop = document.createElementNS(NS, 'stop');
      stop.setAttribute('offset', offset);
      stop.setAttribute('stop-color', color);
      gradient.append(stop);
    }
    defs.append(gradient);
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('stroke', `url(#${id})`);
    path.setAttribute('pathLength', '1');
    svg.append(path);
    link = { key, srcEl, dstEl, src, dst, path, gradient, srcOffset, dstOffset };
    byKey.set(key, link);
    byWindow.get(srcEl).add(link);
    byWindow.get(dstEl).add(link);
  }
  write(link, compute(link));
  if (animate) {
    link.path.animate(
      [{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }],
      { duration: 450, easing: 'ease-out' },
    );
  }
}

// Logical records ({ src, srcOffset, dst, dstOffset }, windows by id) of all links; geometry is not stored.
export function serializeLinks() {
  return [...byKey.values()].map((l) => ({
    src: Number(l.srcEl.dataset.id), srcOffset: l.srcOffset, dst: Number(l.dstEl.dataset.id), dstOffset: l.dstOffset,
  }));
}

// Removes every link into or out of a closed window.
export function removeLinksFor(el) {
  for (const link of [...(byWindow.get(el) ?? [])]) {
    link.path.remove();
    link.gradient.remove();
    byKey.delete(link.key);
    byWindow.get(link.srcEl)?.delete(link);
    byWindow.get(link.dstEl)?.delete(link);
  }
  resizeObserver.unobserve(el);
  views.delete(el);
  byWindow.delete(el);
  dirty.delete(el);
}

## Context

Windows are absolutely positioned `div.window` elements in `#canvas` (3px colored border, `--window-color` from `pathColor(path)`). Definitions open via `openDefinition` in `public/windows.js`, aligned to the clicked symbol. Dragging sets `el.style.left/top` on pointermove. Nothing currently links a source symbol to its target.

## Goals / Non-Goals

**Goals:**
- Gradient line source-symbol → declaration, clamped to window body edges, always in sync while windows move/scroll/resize.
- Dragging stays smooth (target 60fps+ with dozens of links).

**Non-Goals:**
- Lines for already-open windows reached by a repeated click are not new links beyond one per (symbol, declaration) pair; no line routing/avoidance; no persistence across reloads.

## Decisions

- **One SVG overlay, not per-line DOM in windows.** A single `<svg id="connections">` inside `#canvas`, `position:absolute; inset:0; pointer-events:none`, above the canvas background. Each link is one `<path>` (cubic Bézier with horizontal tangents) stroked with a `<linearGradient>` (`gradientUnits="userSpaceOnUse"`, x1/y1/x2/y2 = endpoints, stops = source and target colors). z-order: the SVG sits above windows' z-index range is not possible with per-window z-index, so it is placed in a layer above all windows with `pointer-events:none`; lines are thin and translucent so they don't obscure code. (Alternative: canvas 2D redraw — rejected: gradients and per-link animation are simpler with SVG and the link count is small.)
- **Link record:** `{ srcEl, srcSym (the .sym span), dstEl, dstOffset, path, gradient }`. Each anchor's X is chosen by which side the other window is on, so the line never crosses its own symbol. Source: if the destination window is to the right (dst center X > src center X), anchor at the symbol's right edge (end); otherwise at its left edge (start). Destination: if the source window is to the left, anchor at the declaration's left edge (start); otherwise at its right edge (end), using the declaration identifier's full rect (start offset to end offset). Vertical anchor is the line's vertical middle. The side is re-evaluated on every redraw, so dragging a window across the other flips the anchors; the content-relative cache stores both left and right X offsets for each anchor.
- **Clamping:** For each end, take the window body's rect (`pre`), inset by the border (the body is inside the border already; the clamp range is body top to body bottom). `y = clamp(anchorY, bodyTop, bodyBottom)`; X stays at the anchor X (source symbol end / declaration start) when visible; when clamped, the X is kept so the line meets the window edge consistently. The spec requires start Y to equal the window edge when the symbol is out of view.
- **Performance:**
  - Never compute on pointermove directly; `scheduleRedraw()` sets a dirty flag and requests one `requestAnimationFrame`. Multiple moves per frame coalesce.
  - Dragging moves the window with `transform: translate` is not adopted (keeps current left/top); instead during a drag we cache, per link touching the dragged window, the *static* offsets of the anchors relative to the window origin (measured once at drag start and on scroll/resize). Each frame then only reads `el.offsetLeft/Top` (cheap, no layout thrash) and adds cached offsets for moving ends; the non-moving end's absolute position is cached too. No `getBoundingClientRect` or Range measurements per frame during a drag.
  - Only links touching the dragged window are updated; others are untouched. Writes are batched (attribute sets for `d` and gradient coordinates) after all reads.
  - Scroll events on a body (passive) mark that window's links' anchors stale → re-measure once on the next frame. Resize observed via `ResizeObserver`.
  - Anchor measurement uses the `.sym` span (source) and a stored `Range`-free offset lookup for the declaration; the declaration's rect is cached as offset within the scroll content (`declTop/declLeft` relative to body content) so scrolling is a pure arithmetic update (`y = bodyTop + declTop - scrollTop`). The same applies to the source symbol (content-relative position measured once). This makes scroll redraw read-only arithmetic as well.
- **Colors:** `pathColor(path)` for each end (the same value as `--window-color`), so the gradient matches borders. Same-file definitions get the same color on both ends (solid look).
- **Flare:** CSS only plus the stroke draw: new windows get class `window-enter` (keyframes: scale .96→1, opacity 0→1, ~220ms, `transform-origin` at the side facing the source); clicked `.sym` gets a short `sym-pulse` outline/background keyframe; the path gets `stroke-dasharray = length`, animating `stroke-dashoffset` to 0 (~350ms) once, then dash is cleared so geometry updates do not look broken. All animations are skipped under `prefers-reduced-motion`. The existing `flashLine` stays.
- **Lifecycle:** closing a window removes all links where it is source or destination (and the target of a closed source keeps its window). Links are deduped by (srcSym start + srcPath, dst path + offset) so repeated clicks reuse the existing path. Reused existing windows (click on an already open definition window) still get a link drawn to the scrolled declaration.
- **Pure helper:** `public/connections-geometry.js` exports `clampY(y, top, bottom)`, `anchorSide(srcRect, dstRect)` and `linkEndpoints(...)` for unit testing without DOM, mirroring `placement.js`.

## Risks / Trade-offs

- Lines overlay windows' text since windows have independent z-order → lines are 2px with ~0.85 opacity and no pointer events. Mitigation if needed later: per-window clip. Accepted.
- Many links with continuous scroll → per-frame cost is O(links of that window) with arithmetic only; acceptable.
- Stale cached offsets if highlighting rewrites the DOM after a link is created → links are created in the window `filled` handler, after highlighting and symbol wrapping, and re-measured on ResizeObserver.

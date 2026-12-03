## Context

`#canvas` is `position: relative; overflow: hidden` and holds absolutely positioned `.window` elements plus the `#connections` SVG overlay. Window positions are `offsetLeft/offsetTop` (layout coordinates), and dragging and restore clamp windows inside the canvas size. Connection lines already work purely from offsets and scroll positions, so they are unaffected by an ancestor transform. Code that uses `getBoundingClientRect()` (symbol-opened window placement, `frameDeclaration`, anchor measurement, `flashLine`) mixes screen and layout coordinates and assumes scale 1.

## Goals / Non-Goals

**Goals:**
- Pan and zoom by mouse, touch and keyboard, with on-screen buttons (zoom in/out, fit, center).
- Everything on the canvas (windows, lines) stays visually consistent at any zoom.
- Viewport survives reload.

**Non-Goals:**
- Minimap, zoom-to-window shortcuts, animated zoom of arbitrary targets beyond a short transition for buttons.
- Changing the directory panel or window resize behavior.
- Smooth inertial panning.

## Decisions

**1. One CSS-transformed world layer.** Add `<div id="world">` inside `#canvas` with `transform: translate(tx, ty) scale(s)`, `transform-origin: 0 0`. Windows and the SVG overlay become children of it. Alternative: scale each window's geometry manually — rejected, it breaks text layout and multiplies code. The transform keeps layout coordinates ("world coordinates") stable, so persisted window geometry and connection math need no change. The canvas keeps the dotted background; its `background-size`/`position` are updated from the viewport so the grid pans and zooms too.

**2. Pure viewport math in `viewport-geometry.js`.** Functions: `clampZoom`, `zoomAt(view, factor, px, py)` (keeps the world point under the pointer fixed), `panBy`, `fitView(bounds, w, h, padding)`, `centerView(bounds, view, w, h)`, `screenToWorld`. Unit-tested without DOM. Zoom range 0.1–4, step factor 1.2 for buttons/keys, wheel uses `exp(-deltaY * k)`.

**3. Input handling in `viewport.js` using Pointer Events.**
- Drag-pan: `pointerdown` on `#canvas`/`#world` background (target not inside a window or control) starts a pan with pointer capture; `touch-action: none` on the canvas.
- Pinch: track active pointers in a Map; with two pointers, compute distance/midpoint change each move → `zoomAt` + pan. Windows' titlebars already use `touch-action: none` so a single-finger drag moves a window; code bodies keep native touch scrolling (`touch-action: pan-x pan-y`), pinch on a window body still zooms via the two-pointer path on the canvas (listener on `#canvas` in capture phase for multi-touch).
- Wheel: `ctrl`/`meta` + wheel (which includes trackpad pinch) zooms at cursor everywhere; plain wheel zooms when over empty canvas and scrolls the code when over a window body. Listener is non-passive to `preventDefault`.
- Keyboard: arrow keys pan by 50 screen px (shift = 200) when focus is not in an input/button/window body; `+`/`=`, `-`, `0` (fit) zoom. `#canvas` gets `tabindex="0"` and is focused on background pointerdown so arrows work without ambiguity with the tree panel (tree has no arrow handling today).

**4. Make window code scale-aware.** Drag handler divides pointer deltas by the scale and drops the max clamp (keeps `>= 0`-free: negative world coordinates are allowed, since the world is unbounded). `clampGeometry` stops clamping x/y to the canvas on restore (only minimum size kept; max size cap still applies to avoid absurd values). For `getBoundingClientRect`-based code, add helper `worldRect(el)` / use `scale` to convert screen deltas to layout pixels (`delta / scale`); in `openDefinition` the source rect and symbol top are converted via `screenToWorld`. `frameDeclaration` measurements via `getBoundingClientRect` are divided by scale; `computeLeft/Top` clamp-to-0 on top is removed so windows near the top of the world are not pushed down.

**5. Fit and center.** Bounds come from visible windows' `offsetLeft/Top/Width/Height`. Fit: scale so bounds plus 40px padding fit the canvas, clamped to the zoom range (also caps at 1× so a single small window is not blown up). Center: keep scale, translate so bounds center is at canvas center. With no windows: fit/center reset to scale 1 and origin at top-left. Buttons animate with a 150ms transform transition unless `prefers-reduced-motion`; drag/wheel apply immediately.

**6. Controls UI.** A fixed toolbar at the bottom-right of the canvas (outside the world layer, so unaffected by zoom): `−`, zoom % readout (click resets to 100%), `+`, `Fit`, `Center`. Real `<button>`s with `aria-label`s and title tooltips including shortcuts; ≥ 36px tap targets. Pointer events on it do not start a pan.

**7. Persistence.** The viewport `{ x, y, scale }` is saved as a top-level `viewport` key in `workspace.json` through the existing debounced save. `validateWorkspace` accepts an optional `viewport` with finite numbers and `scale > 0`. The server already preserves unknown top-level keys. Restore applies the viewport before windows are shown; if absent, default is `{0,0,1}`.

**8. Transform interactions to verify.** CSS `resize: both` under a scaled ancestor resizes in local coordinates in Chromium/Firefox; Safari to be checked. `ResizeObserver` and `offset*` are layout-based and unaffected. Connection overlay moves into `#world` (`position:absolute`, `overflow: visible`) with `inset: 0` becoming a 0×0 origin box.

## Risks / Trade-offs

- [Blurry text at fractional zoom / large scale on some browsers] → Use `transform` only (no `will-change` hint while idle); accept minor blur while zooming.
- [Sub-pixel measurement drift in anchors at zoom ≠ 1] → Anchors are measured in scroll-content coordinates; divide rect deltas by scale and round to 0.1px; verify manually at 0.5× and 2×.
- [Arrow keys conflict with scrolling code in a focused window] → Only pan when focus is on the canvas/body, never when inside a window body or input.
- [Plain wheel zooming over the canvas may surprise trackpad users who expect two-finger scroll to pan] → Plain wheel on empty canvas pans instead if the event has horizontal delta or looks like trackpad (`deltaMode === 0` and non-integer); ctrl/meta wheel always zooms. Revisit after trying it; kept as an open question.
- [Windows lost off-screen after unbounded drag] → Fit/Center buttons and persisted viewport recover them.

## Migration Plan

Existing `workspace.json` files have no `viewport` and load at the default. Saved window coordinates are unchanged world coordinates. Rollback is reverting the change; the extra `viewport` key is ignored by older versions (preserved by the server).

## Open Questions

- Should plain wheel on empty canvas zoom (mouse-style) or pan (trackpad-style)? Current plan: heuristic above.

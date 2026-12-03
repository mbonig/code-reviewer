## 1. Viewport math

- [x] 1.1 Add `public/viewport-geometry.js` with `clampZoom`, `zoomAt`, `panBy`, `fitView`, `centerView`, `screenToWorld` (zoom range 0.1–4)
- [x] 1.2 Add `test/viewport-geometry.test.js` covering cursor-anchored zoom, limits, fit (incl. cap at 1×, empty bounds) and center

## 2. World layer and controls

- [x] 2.1 Add `#world` inside `#canvas` in `index.html`; mount windows and the connections SVG in it; style (`transform-origin: 0 0`, canvas `touch-action: none`, `tabindex=0`)
- [x] 2.2 Create `public/viewport.js`: state, apply transform + update grid background, `onChange` hook, optional short transition for button actions (respect reduced motion)
- [x] 2.3 Add fixed toolbar (zoom out, % readout, zoom in, Fit, Center) with labels/tooltips, ≥36px targets, styles in `styles.css`

## 3. Input handling

- [x] 3.1 Drag-pan on empty canvas via pointer events with capture and grabbing cursor; ignore windows and controls
- [x] 3.2 Two-pointer pinch zoom + pan for touch
- [x] 3.3 Wheel handling: ctrl/meta wheel zooms at cursor; plain wheel over empty canvas per design heuristic; plain wheel over window bodies untouched
- [x] 3.4 Keyboard: arrows pan (shift = larger step), `+`/`-`/`0`; ignored in window bodies and inputs; focus canvas on background press

## 4. Scale-aware windows and connections

- [x] 4.1 `makeDraggable`: divide pointer deltas by scale, remove canvas clamping; update `clampGeometry` (+ its tests) to stop clamping x/y
- [x] 4.2 Convert `getBoundingClientRect` use in `openDefinition`, `frameDeclaration`, `flashLine`, anchor measurement to world units; remove top clamp in `computeTop` (+ tests)
- [ ] 4.3 Verify connection lines, window resize handle and symbol-open placement at 0.5×, 1×, 2× and with a panned view

## 5. Fit / center

- [x] 5.1 Export a window-bounds helper from `windows.js`; wire Fit and Center buttons to it (empty case resets to 100%)

## 6. Persistence

- [x] 6.1 Validate optional `viewport` in `src/workspace.js` and add cases to `test/workspace.test.js`
- [x] 6.2 Load/save `viewport` in `public/workspace.js` and `app.js`; restore before windows are shown; clamp restored scale

## 7. Verification

- [x] 7.1 Run `npm test`
- [ ] 7.2 Manually check mouse, touch (devtools emulation), and keyboard flows and the four buttons; update README controls section

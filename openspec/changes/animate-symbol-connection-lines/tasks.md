## 1. Geometry and overlay

- [x] 1.1 Add `public/connections-geometry.js` with `clampY`, `anchorSide` and `linkEndpoints` (pure, including left/right flip) plus unit tests
- [x] 1.2 Add `<svg id="connections">` overlay in the canvas with styles (`pointer-events:none`, above windows)
- [x] 1.3 Add `public/connections.js`: link registry, gradient/path creation, dedupe, `removeLinksFor(el)`

## 2. Live redraw

- [x] 2.1 Cache anchor offsets (content-relative) per link; recompute on fill, resize (`ResizeObserver`), and window content change
- [x] 2.2 Single rAF-coalesced `scheduleRedraw`; read phase then write phase; only links touching the changed window
- [x] 2.3 Hook drag move (`makeDraggable`), body scroll (passive), and window resize into the scheduler
- [x] 2.4 Remove links when a window is closed

## 3. Integration

- [x] 3.1 Create links in `openDefinition` (new window `filled` handler and existing-window reuse path) using `pathColor` for both ends
- [x] 3.2 Pick anchor side (symbol start/end, declaration start/end) from relative window position on every redraw
- [x] 3.3 Clamp endpoints to body edges inside the border

## 4. Visual flare

- [x] 4.1 `window-enter` animation on new windows, `sym-pulse` on the clicked symbol, stroke draw-in for the line
- [x] 4.2 Disable animations under `prefers-reduced-motion`

## 5. Verification

- [x] 5.1 Manually verify gradient colors, clamping while scrolling, drag with several links, close cleanup
- [x] 5.2 Profile dragging (Performance panel) to confirm no per-frame layout/forced reflow

## Why

The canvas is a fixed, clipped viewport: windows cannot be dragged outside it and there is no way to see more than one screenful of related code. As definition windows pile up to the right of their callers, users need to zoom out for an overview, zoom in to read, and pan to follow a chain of definitions, on desktop and on touch devices.

## What Changes

- Add a transformable viewport (pan + zoom) to the canvas; windows and connection lines live in one "world" layer that moves and scales together.
- Pan by dragging empty canvas (mouse/pen/touch) and with the four arrow keys.
- Zoom with the mouse wheel / trackpad pinch (cursor-anchored), two-finger pinch on touch, and `+` / `-` keys.
- Add on-screen controls: zoom in, zoom out, fit (zoom to show all windows), center (center the view on all windows at the current zoom), with a zoom-level readout.
- Remove the "stay inside the canvas" clamp on window dragging and restored geometry; the canvas becomes effectively unbounded.
- Make window dragging, symbol-opened window placement and framing, and connection lines correct under zoom.
- Persist the viewport (pan and zoom) in `.code-reviewer/workspace.json`.

## Capabilities

### New Capabilities
- `canvas-viewport`: pan and zoom of the canvas via mouse, touch and keyboard, plus on-screen center/fit/zoom controls.
- `viewport-persistence`: saving and restoring the pan/zoom state in the workspace file.

### Modified Capabilities
<!-- None: no baseline specs exist in openspec/specs/ yet. -->

## Impact

- `public/index.html`, `public/styles.css`: world layer, controls toolbar.
- `public/windows.js`: drag math, placement/framing and anchor measurement made scale-aware; no canvas clamping.
- `public/connections.js`: SVG overlay moves into the world layer.
- `public/app.js`, `public/workspace.js`, `src/workspace.js`: viewport save/restore and validation.
- New `public/viewport.js` and a pure `public/viewport-geometry.js` with unit tests in `test/`.
- No new dependencies.

## Why

Clicking a symbol opens its declaration in a new window, but nothing visually ties the two together: once windows are dragged around, it is hard to see which symbol led to which declaration. Connection lines and a bit of visual flare make the relationship explicit and make opening a window feel responsive.

## What Changes

- Draw a connection line (SVG overlay on the canvas) from the clicked symbol in the source window to the declaration in the target window, with a gradient from the source file's color to the declaration file's color.
- The line leaves the clicked symbol from the side facing the declaration window and enters the declaration from the side facing the source window, so it never crosses over the symbol text (normally: end of the symbol on the left window, start of the declaration on the right window; flipped if windows are repositioned the other way round). When the symbol or declaration is scrolled out of its window's visible body, its endpoint's Y is clamped to the body's top/bottom edge (inside the border) while X stays at the symbol side.
- Lines follow windows: moving, scrolling or resizing a window redraws every line into or out of it, batched with one `requestAnimationFrame` per frame and using cached geometry so dragging stays at high FPS.
- Closing a window removes its lines.
- Visual flare: when a symbol is clicked and a window appears, the new window animates in (scale/fade), the clicked symbol pulses, and the line draws itself from source to declaration.

## Capabilities

### New Capabilities
- `symbol-connection-lines`: gradient connection lines between clicked symbols and their declarations, edge clamping, live redraw on window move/scroll/resize/close, performance constraints, and the open animation.

### Modified Capabilities
<!-- None: existing click-to-open placement behavior is unchanged. -->

## Impact

- `public/windows.js`: record a link per opened definition, hook move/scroll/close, add open animation classes.
- New `public/connections.js` (overlay, link registry, rAF scheduler) and pure geometry helper (testable like `placement.js`).
- `public/styles.css`, `public/index.html`: overlay layer and animations.
- No server/API changes, no new dependencies.

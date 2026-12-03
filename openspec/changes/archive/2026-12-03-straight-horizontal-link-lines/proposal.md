## Why

Connection lines currently bend as a single Bézier from the symbol, so they start curving immediately and sweep across the text of their own window. Keeping the line straight and horizontal inside each window, and curving only in the gap between windows, reads cleaner and never cuts across code.

## What Changes

- The connection line leaves the source symbol travelling straight horizontally until it reaches the border of the source window.
- Between the two window borders the line curves up or down to the destination's height.
- The line then runs straight horizontally from the destination window's border to the declaration anchor.
- Anchors, side selection, clamping, gradient and animation are unchanged.

## Capabilities

### New Capabilities

### Modified Capabilities
- `symbol-connection-lines`: the line's path shape changes (horizontal inside windows, curve only between window borders).

## Impact

- `public/connections-geometry.js` (`linkEndpoints` returns window-border X for each end; `linkPath` builds horizontal–curve–horizontal path)
- `public/connections.js` (passes through unchanged endpoint data)
- `test/connections-geometry.test.js`

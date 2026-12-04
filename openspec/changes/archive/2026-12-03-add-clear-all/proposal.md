## Why

Closing windows one at a time is tedious when starting a fresh review. Users need a single action that resets the canvas to empty.

## What Changes

- Add a "Clear" button to the canvas toolbar that closes every window, removes every link, and leaves the canvas empty.
- Bind the same action to a global shortcut, Ctrl/Cmd-Shift-A (shown in the button tooltip).
- Ask for confirmation before clearing, since the layout is persisted and the action is not undoable.
- The cleared (empty) state is saved to the workspace like any other change.
- The viewport (zoom/pan) is left as-is.

## Capabilities

### New Capabilities
- `clear-canvas`: A toolbar action that removes all windows and links from the canvas.

### Modified Capabilities

## Impact

- `public/windows.js`: new exported `clearAll()` that closes all windows, links and watches, then saves.
- `public/connections.js`: reuses `removeLinksFor`.
- `public/viewport.js` (toolbar) or `public/app.js`: new button wired to `clearAll`.
- `public/styles.css`: minimal styling for the button if needed.
- No server or API changes.

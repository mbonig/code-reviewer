## Why

Clicking a symbol whose definition file is already open currently raises and scrolls the existing window instead of opening a new one. Users expect each symbol click to produce a new bubble next to the one they clicked, so a trail of navigation stays visible on the canvas, aligned to where each click came from.

## What Changes

- Clicking a symbol SHALL always open a new file window (bubble), even when the definition's file is already open in another window, or the same file is the clicked window.
- Remove the "reuse existing window" path in symbol navigation (raise + scroll); window keys no longer dedupe symbol-opened windows.
- Window bookkeeping supports multiple windows for the same path.
- Opening a file from the directory tree is unchanged (still raises an existing window).

## Capabilities

### New Capabilities

### Modified Capabilities
- `symbol-navigation`: the "Already-open files" requirement is replaced by one requiring a new window on every symbol click (defined in the pending `click-symbol-open-aligned-window` change).

## Impact

- `public/windows.js`: `openDefinition`, window key scheme / `windows` map, `restoreWindows` key handling.
- Workspace persistence already stores windows by path list, so duplicate paths must round-trip.
- Tests/README mentioning reuse behavior.

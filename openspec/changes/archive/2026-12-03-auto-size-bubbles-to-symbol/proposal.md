## Why

A window ("bubble") opened by clicking a symbol currently gets the default size and shows the declaration somewhere in the middle of a large view full of unrelated code. The point of following a symbol is to see its definition, so the bubble should be sized to show exactly that code and nothing else.

## What Changes

- The definition endpoint additionally returns the extent of the whole declaration (start/end offsets and lines), e.g. the full `export function someFunc(...) { ... }` including the `export` keyword and closing brace.
- A bubble opened from a symbol click is created with computed geometry: its height covers exactly the declaration's lines (no lines before or after, scroll position set to the declaration's first line), and its width fits the longest declaration line, capped at 600px; longer lines scroll horizontally.
- Very tall declarations are capped to a maximum height and scroll vertically from the declaration's first line.
- Existing alignment behavior is kept: the declaration's first line stays level with the clicked symbol where the canvas allows.
- Computed width, height and scroll are what gets persisted in the workspace, same as any bubble.
- Windows opened from the directory tree, restored windows and already-open windows are unchanged.

## Capabilities

### New Capabilities
- `symbol-window-sizing`: size and scroll a symbol-opened bubble so it frames only the declaration.

### Modified Capabilities
- `symbol-resolution-api`: the `/api/definition` response gains the declaration's extent. This spec is still part of the unarchived change `click-symbol-open-aligned-window`, so the change is expressed as a delta here against that spec.

## Impact

- `src/symbols/index.js` (+ language adapters in `src/symbols/*.js`): compute the enclosing declaration node for a resolved binding.
- `src/server.js`: no routing change; response shape grows.
- `public/windows.js`, `public/placement.js`: size computation and application in `openDefinition`.
- `public/symbols.js`: helper to measure a text range's rect/width.
- No new dependencies.

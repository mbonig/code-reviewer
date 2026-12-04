## Why

A file window opened from the tree shows the whole file at a default size. When the user then decides one symbol (an entry point, a function) is what they care about, the only way to focus on it is to open a separate definition window or resize and scroll by hand. Windows opened by clicking a symbol are already framed tightly around their declaration; the user wants that same framing on demand for an existing window.

## What Changes

- Holding a modifier key (Cmd on macOS, Ctrl elsewhere, or Option/Alt) while clicking a symbol **re-frames the clicked window around that symbol's declaration**: the window is resized and scrolled the same way a newly opened definition window is, instead of opening a new window. Plain click keeps today's behavior.
- The framed region is the declaration's lines, widened so there are **at least 5 lines above and 10 lines below the symbol's line** (clamped to the start/end of the file and to the canvas height). Short declarations (e.g. a one-liner) therefore still get surrounding context; long ones show in full.
- The window keeps its top-left position and file; only its size and scroll change. The declaration line is flashed and the new size/scroll is persisted.
- While a modifier is held, symbols show a link-style hover (pointer cursor, underline) so the gesture is discoverable.
- If the clicked symbol's definition is in a different file, the modifier is ignored and the normal click behavior (new aligned window) applies.

## Capabilities

### New Capabilities
- `symbol-reframe`: modifier+click re-frames the existing window to the clicked symbol's declaration with minimum 5-above/10-below context, plus the hover affordance.

### Modified Capabilities
<!-- None: plain-click behavior is unchanged. -->

## Impact

- `public/windows.js`: modifier detection in the symbol click handler; generalize `frameDeclaration` so it can frame an existing window (no repositioning) with a line range; flash and `save()`.
- `public/placement.js` (or a new pure helper): compute the framed line range from declaration lines, symbol line, and file length; unit tests.
- `public/styles.css`: modifier-held hover style.
- No server/API changes, no new dependencies.

## Why

A definition window shows the declaration but not where it sits in its file. Without line numbers, telling a reviewer "look at line 85 of git.js" or matching a window to an editor means counting or guessing.

## What Changes

- Every window shows a gutter of line numbers to the left of the code.
- The numbers are the file's real line numbers. A definition window loads the whole file and scrolls to the declaration, so its first visible number is the declaration's line, not 1.
- The gutter stays in place when the code scrolls sideways, and is not selected or copied with the code.
- Definition windows are sized to include the gutter, so the declaration is not clipped.

## Capabilities

### New Capabilities
- `line-numbers`: A line-number gutter in every file window.

### Modified Capabilities

## Impact

- `public/line-numbers.js`: new pure `lineNumbers(text)` returning the gutter text.
- `public/windows.js`: a gutter element before `<code>`, filled on load and cleared on error; `frameDeclaration` counts the gutter as chrome when sizing.
- `public/styles.css`: gutter styling.
- No server or API changes.

## Why

File windows currently show code as static, highlighted text. When reviewing code, the reader constantly needs to see where an imported or called symbol is defined. Making symbols clickable and opening their definition beside the current window lets the reader follow code across files on the canvas without hunting through the tree.

## What Changes

- Identifiers in file window text, as determined by the syntax tree, become clickable (imports, function/class/type names, and references).
- Clicking a symbol resolves its definition and opens that file in a new window to the **right** of the clicked window.
- The new window's top is aligned so the definition line sits at the same vertical position as the clicked symbol; the window body is scrolled to achieve this (the whole file stays loaded and scrollable).
- The new window's left edge is exactly 25px from the right edge of the clicked window.
- Parse source with **tree-sitter** (WASM, server-side) so symbols are identified from a real syntax tree rather than regexes or highlighter tokens.
- Add `GET /api/symbols` (identifier occurrences that are clickable) and `GET /api/definition` (resolves a clicked symbol to its definition, scope-aware and following imports/re-exports), supporting TypeScript/JavaScript, Python and Rust at minimum.
- Windows can now be opened at a given position and scroll offset, and show a brief highlight on the target line.

## Capabilities

### New Capabilities
- `symbol-navigation`: Symbols in file windows are clickable and a click opens the symbol's definition in a new window.
- `symbol-window-placement`: Placement of the definition window: 25px to the right, vertically aligned with the clicked symbol, scrolled to the declaration.
- `symbol-resolution-api`: Server endpoints that list clickable identifiers and map a clicked symbol position to its definition file and line, backed by tree-sitter.

### Modified Capabilities

(none — the file window, canvas and tree specs live in the not-yet-archived `add-draggable-file-canvas-windows` change, so this change adds new requirements rather than a delta against them)

## Impact

- `src/server.js` plus new `src/parser.js` and `src/symbols/` (per-language modules): `GET /api/symbols`, `GET /api/definition`, scope analysis, import/module resolution.
- `public/windows.js`, `public/highlight.js`, `public/styles.css`: clickable tokens, placement/scroll logic, `openFile` accepting position options.
- `test/`: tests for resolution and for placement math.
- `package.json`: new runtime dependencies `web-tree-sitter` and a package of prebuilt grammar `.wasm` files (see design); these must ship with the published package. WASM means no native compilation at `npx` time.

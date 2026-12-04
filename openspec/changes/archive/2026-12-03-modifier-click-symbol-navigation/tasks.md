## 1. Framing range helper

- [x] 1.1 Add pure `contextRange({ declStartLine, declEndLine, symLine, totalLines, above = 5, below = 10 })` (in `public/placement.js` or `public/context-range.js`)
- [x] 1.2 Unit tests: one-liner mid-file, long declaration, near file start, near file end, tiny file

## 2. Reusable framing

- [x] 2.1 Refactor `frameDeclaration` in `public/windows.js` to take a line/offset range and make repositioning optional (new definition windows keep exact-declaration framing and repositioning)
- [x] 2.2 Add `reframeWindow(el, def, sym)`: compute the range with `contextRange`, frame without moving the window, flash the declaration, `save()`

## 3. Click handling

- [x] 3.1 In the symbol click handler detect `metaKey || ctrlKey || altKey`; for modifier clicks resolve the definition and, when `def.path` equals the window's path, call `reframeWindow` (bypass the self-declaration early return)
- [x] 3.2 Cross-file result or lookup failure: fall back to plain-click behavior / existing toasts

## 4. Affordance

- [x] 4.1 Toggle `mod-held` on `document.body` via `keydown`/`keyup`/`blur`
- [x] 4.2 Add `.mod-held .sym` link styling in `public/styles.css`

## 5. Verify and document

- [x] 5.1 Run `npm test`
- [x] 5.2 Manually verify: open whole file from tree, Cmd-click an entry point; one-liner, long declaration, near file edges; reload persistence; connection lines follow
- [x] 5.3 Mention the modifier-click gesture in `README.md`

## 1. Server: file content API

- [x] 1.1 Add `readFileContent(root, relPath)` in `src/server.js` reusing the realpath confinement; return `{ name, path, size, content }`
- [x] 1.2 Return 404 (missing), 400 (directory), 413 (over 1 MB, checked via stat before reading), 415 (NUL bytes)
- [x] 1.3 Add the `GET /api/file` route
- [x] 1.4 Add tests in `test/server.test.js`: read, traversal 403, symlink escape 403, missing 404, directory 400, oversized 413, binary 415, foreign Host 403

## 2. Highlighter dependency

- [x] 2.1 Add `@highlightjs/cdn-assets` (browser ES build of highlight.js) to `dependencies` in `package.json` and install it
- [x] 2.2 Add a `/vendor/highlight.js/` route serving only `es/` and `styles/` from the installed package (traversal-safe, path found via `createRequire`)
- [x] 2.3 Add a test that the vendor route serves a file and rejects traversal

## 3. Canvas

- [x] 3.1 Style `#canvas` with `position: relative; overflow: hidden` and the 50px dotted radial-gradient background
- [x] 3.2 Confirm the canvas still fills the area right of the panel

## 4. Windows

- [x] 4.1 In `public/app.js`, add a click handler to file rows calling `openFile(entry)`; leave directory rows unchanged
- [x] 4.2 Implement window creation: 400x400, rounded corners, title bar with filename, close button, scrollable `pre > code` body
- [x] 4.3 Implement title-bar dragging with Pointer Events, clamped to the canvas
- [x] 4.4 Implement resizing with a minimum size
- [x] 4.5 Implement z-order raising on pointerdown, cascading initial positions, and reuse of an already-open window for the same path
- [x] 4.6 Show an error message in the window body when `/api/file` fails (binary, too large, other)

## 5. Syntax highlighting

- [x] 5.1 Load `es/core.min.js` and register TypeScript, JavaScript, Python, Rust and other cheap common languages; add the theme stylesheet from the vendor route
- [x] 5.2 Add extension → language mapping; unknown extensions stay plain text
- [x] 5.3 Render text via `textContent` first, then replace with highlighted output once the module has loaded

## 6. Verification

- [x] 6.1 Run `npm test`
- [x] 6.2 Manually verify in the browser: file click opens a window, directory click still toggles, dot spacing, 400x400 size, drag, clamping, resize, close, reopen, stacking, highlighting for `.ts`, `.py`, `.rs`, binary file error

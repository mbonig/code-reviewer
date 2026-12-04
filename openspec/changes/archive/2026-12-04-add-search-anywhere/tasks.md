## 1. Server: declaration listing and search

- [x] 1.1 Add `listDeclarations(ctx, file)` to `src/symbols/index.js` (module-scope bindings and class/impl members → name, kind, line, offset)
- [x] 1.2 Create `src/search.js`: bounded, confined file walk (skip `node_modules`/dot-dirs, no escaping symlinks) with short-lived cache
- [x] 1.3 Add ranking (exact > prefix > substring > fuzzy) for file and symbol names
- [x] 1.4 Add mtime+size keyed declaration cache with background indexing and `indexing` flag
- [x] 1.5 Add `GET /api/search` route in `src/server.js` with result limit
- [x] 1.6 Add tests in `test/` for ranking, ignore rules, symlink confinement, symbol match, cache invalidation, empty query

## 2. Frontend: palette

- [x] 2.1 Add search button above the tree in `public/index.html` and styles in `public/styles.css` (button and modal palette)
- [x] 2.2 Create `public/search.js`: open/close, debounced fetch with stale-response discard, re-query while `indexing`
- [x] 2.3 Implement ArrowUp/Down/Enter/Esc, click-outside close, click-to-select, "no results" state
- [x] 2.4 Capture Cmd/Ctrl-P with `preventDefault` and wire button and module in `public/app.js`

## 3. Adding results to the canvas

- [x] 3.1 Add `openFileAt(entry, offset)` to `public/windows.js` (open or raise window, scroll to and flash the declaration)
- [x] 3.2 Always open a new window for symbol results; store `searchSymbol` ({name, kind, line, offset}) on the window entry
- [x] 3.3 Write `searchSymbol` in `serializeWindows` and restore it in `restoreWindows`; the server already passes extra window fields through, and `restoreWindows` ignores a malformed value; add tests
- [x] 3.4 Hook file results to `openFile` and symbol results to `openFileAt`

## 4. Verify

- [x] 4.1 Run `npm test`
- [x] 4.2 Manually verify shortcut, button, file and symbol selection in the browser

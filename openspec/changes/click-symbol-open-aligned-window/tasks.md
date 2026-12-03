## 1. Parsing foundation

- [x] 1.1 Add `web-tree-sitter` and a grammar `.wasm` package; verify grammar ABI compatibility for TypeScript, TSX, JavaScript, Python and Rust (try `tree-sitter-wasms`, fall back to `@vscode/tree-sitter-wasm`); pin versions and add them to `files`/`dependencies` so they ship
- [x] 1.2 Create `src/parser.js`: lazy WASM init, per-language grammar loading, parse cache keyed by path + mtime
- [x] 1.3 Add a test that loads every grammar and parses a fixture per language

## 2. Server: identifiers and definitions

- [x] 2.1 Create `src/symbols/index.js` (language dispatch by extension) and per-language modules `typescript.js`, `python.js`, `rust.js`
- [x] 2.2 Implement `identifiers(tree)` per language and `GET /api/symbols` with root confinement
- [x] 2.3 Implement lexical scope analysis and binding lookup per language
- [x] 2.4 Implement module resolution (JS/TS incl. tsconfig `paths`; Python; Rust `crate`/`self`/`super`/`mod`) with root confinement
- [x] 2.5 Implement import following: named, default, namespace, re-exports and `export *`, with cycle/depth guard
- [x] 2.6 Implement member-access resolution (namespace imports, `this`/`self`, same-file members)
- [x] 2.7 Add `GET /api/definition` in `src/server.js` with 404/403 handling
- [x] 2.8 Add fixture-project tests per language: imports, re-exports, shadowing, same-file, not-found, traversal, syntax errors

## 3. Client: clickable symbols

- [x] 3.1 Fetch `/api/symbols` with the file and apply ranges to the highlighted DOM via text-node splitting into `span.sym`; test that `textContent` is unchanged
- [x] 3.2 Add hover/pointer styles in `public/styles.css`
- [x] 3.3 Add a delegated click handler that calls `/api/definition` and shows a transient "definition not found" message on 404

## 4. Client: placement and scrolling

- [x] 4.1 Add `public/placement.js` with the pure `computePlacement` function (25px gap, vertical alignment, scrollTop)
- [x] 4.2 Add unit tests for `computePlacement` including declaration near file start and end
- [x] 4.3 Extend `openFile(entry, opts)` to accept placement and `scrollToLine`; measure after render and apply scroll alignment
- [x] 4.4 Reuse and scroll an already-open window without moving it; allow a second window for same-file definitions
- [x] 4.5 Add the fading target-line highlight

## 5. Verify

- [x] 5.1 Manually verify alignment (equal `top` values) and the 25px gap in the browser for TS, Python and Rust files
- [x] 5.2 Check packed install size (`npm pack`) and `npx`-style startup works without compilation
- [x] 5.3 Run the test suite and update the README

## Context

The server is a plain `node:http` app (`src/server.js`) serving a vanilla-JS ES-module frontend. Tree-sitter adapters in `src/symbols/` already parse TypeScript/JS, Python and Rust and build a per-file scope index (bindings with name, kind, node). Files open via `openFile(entry)` in `public/windows.js`; definitions open framed on a declaration via `openDefinition`/`frameDeclaration`.

## Goals / Non-Goals

**Goals:** fast fuzzy search of file names and declared symbols; Cmd/Ctrl-P and panel button; selecting a result adds a window to the canvas.

**Non-Goals:** full-text content search, references/usages, cross-language semantic ranking, a persistent on-disk index.

## Decisions

- **Server-side search, `GET /api/search?q=&limit=`.** The browser only knows lazily loaded tree levels, and symbols need parsing, so the server walks the root. Returns `{ files: [{name,path}], symbols: [{name,kind,path,line,offset}] }`, capped (default 50 total).
- **File walk** skips `node_modules`, `.git` and other dot-directories, does not follow symlinks leaving the root (same confinement as `listDirectory`), and caps files visited (e.g. 20k) to bound latency. The file list is cached briefly (a few seconds) so keystrokes don't re-walk.
- **Symbols** come from the existing scope index: bindings in the module scope plus class/impl members. Add `listDeclarations(ctx, file)` in `src/symbols/index.js`. Parsing every file per keystroke is too slow, so declarations are cached per file keyed by mtime+size; the first search lazily parses files of supported languages (capped file size), and symbol results are only produced from files indexed so far while indexing continues in the background — the endpoint reports `indexing: true` so the UI can re-query. *Alternative considered:* index only on demand per query — rejected as too slow on large trees.
- **Matching/ranking:** case-insensitive; exact > prefix > substring > subsequence (fuzzy); for files, match against the basename first then the full path. Ties broken by shorter path.
- **UI:** a modal overlay (`public/search.js`) with an input and result list, debounced (~100 ms) fetches, stale-response discarding, ArrowUp/Down/Enter/Esc. Cmd/Ctrl-P is captured on `window` with `preventDefault` to suppress the browser print dialog. Button sits in a header row above the tree in `#panel`.
- **Adding to canvas:** a file result calls `openFile` (raising the existing window if open). A symbol result opens the file (new window, or reuse existing) and scrolls/flashes the declaration at `offset` via a new `openFileAt(entry, offset)` export in `windows.js`, reusing `flashLine`.

- **Record the originating search symbol on the window.** A window opened from a symbol result carries `searchSymbol: { name, kind, line, offset }` in its definition: the in-memory window element (`dataset`/`_entry`), and the saved window record in `.code-reviewer/workspace.json` (`serializeWindows` writes it; `restoreWindows` reads it back). It is optional, absent for windows opened from the tree, a file result or a definition click. A symbol result always opens a new window for the file (like definition clicks), so each window has at most one originating symbol. `src/workspace.js` validation accepts the field when it is an object with a string `name`, and ignores/drops malformed values rather than rejecting the document.

## Risks / Trade-offs

- Large repos: first-search indexing cost → caps, background indexing, `indexing` flag, mtime cache.
- Cmd/Ctrl-P may be unpreventable in some browsers/focus states → button is the fallback.
- Symbol list only covers languages with adapters; other files still match by name.

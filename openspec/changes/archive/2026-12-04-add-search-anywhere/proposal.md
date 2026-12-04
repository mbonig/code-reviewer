## Why

Finding a file today means expanding folders in the directory tree, and finding a symbol means opening its file and clicking through. For anything but tiny projects that is slow. A single "search anywhere" command (as in most editors) lets users jump straight to what they want and put it on the canvas.

## What Changes

- Add a search palette opened with Cmd/Ctrl-P or a button at the top of the directory listing panel.
- The palette searches file names and symbol names (functions, classes, etc. declared in supported languages) across the served root, as you type.
- Selecting a result (Enter or click) adds it to the canvas: a file opens as a file window; a symbol opens its file window framed on the declaration.
- Add a server endpoint `GET /api/search?q=` returning ranked file and symbol matches.
- Esc or clicking outside closes the palette; arrow keys move the selection.

## Capabilities

### New Capabilities
- `search-anywhere`: The palette UI — shortcut and panel button, result list, keyboard navigation, and adding the chosen result to the canvas.
- `symbol-search-api`: Server-side `/api/search` that matches file names and declared symbols under the root, confined to the root.

### Modified Capabilities

## Impact

- `src/server.js`: new `/api/search` route; new search module (e.g. `src/search.js`) reusing `src/symbols` to list declarations, with a per-file mtime cache.
- `src/symbols/index.js`: export a function listing a file's declarations (name, kind, offset, line).
- `public/`: new `search.js` module, `index.html` button, `styles.css`, `app.js` wiring; `windows.js` gains an export to open a file at a given offset.
- No new dependencies.

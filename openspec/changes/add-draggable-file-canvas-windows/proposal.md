## Why

The app already shows the root directory's file tree in the left panel, next to an empty canvas placeholder. Files can be browsed but not viewed. Reviewing code needs a workspace where several files can be opened side by side and arranged freely.

## What Changes

- Add a server endpoint that returns the contents of a file under the root.
- Clicking a **file** in the existing left tree panel opens it as a floating window on the canvas (directories keep their expand/collapse behavior).
- Turn the empty canvas into a dotted-grid workspace (a dot at every intersection of a 50px grid).
- Each window starts at 400x400px with rounded corners, a title bar showing the filename, and a close button. It can be dragged by the title bar and resized.
- File contents are syntax-highlighted according to the file type (TypeScript, Python and Rust at minimum) using a third-party library (highlight.js).
- Add the project's first runtime dependency (`@highlightjs/cdn-assets`); the server serves its files to the browser so the app still needs no build step.

## Capabilities

### New Capabilities
- `file-content-api`: Server endpoint to read a text file under the root, with the same confinement rules as the tree API.
- `tree-file-open`: Clicking a file entry in the directory tree opens it on the canvas.
- `file-canvas`: The dotted-grid canvas that hosts the floating windows.
- `file-window`: A floating, draggable, resizable, closable window showing one file's contents.
- `syntax-highlighting`: Language detection from the filename and color-coded rendering of file contents.

### Modified Capabilities

(none — the `directory-tree-panel` and `cli-server` specs live in the not-yet-archived `add-directory-tree-panel` change, so this change adds new requirements rather than a delta against them)

## Impact

- `src/server.js`: new `GET /api/file` route and a route serving the highlighter's browser files.
- `public/app.js`, `public/index.html`, `public/styles.css`: file click handling, canvas, window UI, highlighting.
- `package.json`: new `dependencies` entry for `@highlightjs/cdn-assets` (the package currently has none) and `node_modules` must ship with the published package.
- `test/server.test.js`: tests for the new endpoint.

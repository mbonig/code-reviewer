## Context

The app is a CLI that starts a local Node `http` server (no framework) and serves a plain HTML/CSS/JS UI from `public/` with no bundler (see `add-directory-tree-panel`). The left panel renders a lazily loaded directory tree from `GET /api/tree`. `#canvas` is an empty element filling the area to the right of the fixed panel. Directory and file rows both exist in the tree, but file rows have no click behavior.

## Goals / Non-Goals

**Goals:**
- Click a file in the tree → floating window on the canvas with its contents.
- Dotted grid canvas, 50px spacing, dots at the intersections.
- Window: 400x400 initial, rounded corners, filename title bar, close button, drag by title bar, resize.
- Syntax highlighting for TypeScript, Python and Rust, others where the library supports it.
- Keep the zero-build, plain-JS approach.

**Non-Goals:**
- Editing or saving files, file watching, search.
- Persisting window layout across reloads.
- Canvas pan/zoom, snapping, minimize/maximize.
- Rendering binary files or very large files.

## Decisions

- **Highlighting library: highlight.js.** The `@highlightjs/cdn-assets` package ships real browser-loadable ES modules (`es/core.min.js`, `es/languages/*.min.js`, `styles/*.css`), so it works without a bundler (the main `highlight.js` npm package is CommonJS and not usable in a browser as-is). Alternatives: Shiki (more accurate TextMate grammars, but its ESM bundles and WASM/grammar loading are awkward without a bundler); Prism (similar to highlight.js, but language components load via many separate scripts). We use `es/core.min.js` and register only the languages we map (TypeScript, JavaScript, Python, Rust, plus JSON/CSS/HTML/Markdown/etc. if cheap), with one theme CSS file (dark or light matching the UI).
- **Serving the library:** the server adds a read-only route `/vendor/highlight.js/*` mapped to the installed package directory (located with `createRequire(...).resolve('@highlightjs/cdn-assets/package.json')` so it works when hoisted under `npx`). Only the needed subpaths (`es/`, `styles/`) are served, with the same traversal check as `public/`. Alternative: copy files into `public/` at install time — adds a build/postinstall step.
- **File content API: `GET /api/file?path=<relative>`** returns JSON `{ name, path, size, content }` (UTF-8 text). It reuses the existing root-confinement logic (`realpath` containment, 403 outside root, 404 missing, 400 for directories). Rejects files over a size limit (default 1 MB, HTTP 413) and binary files (contains NUL bytes, HTTP 415). The Host-header and method checks already apply to all routes. Alternative: serve raw bytes — JSON keeps name/size handy and errors uniform.
- **Opening files:** in `public/app.js`, file rows get a click handler that calls `openFile(entry)`. Opening an already-open path raises and focuses its window instead of duplicating it. Directory click behavior is unchanged.
- **Windows without a library:** each window is a `div.window` absolutely positioned in `#canvas` (`position: relative; overflow: hidden`). Dragging uses Pointer Events on the title bar (`setPointerCapture`), updating `left/top`, clamped so the window stays within the canvas. Resizing uses the CSS `resize: both` on the window, or corner/edge handles with the same Pointer Events logic, with a minimum size (e.g. 200x120). Clicking or dragging a window sets a higher `z-index`. A library such as interact.js was considered and rejected: the behavior is small and a zero-dependency implementation keeps the page lean. New windows cascade from the top-left by ~30px so they don't stack exactly.
- **Dotted background: CSS only.** `background-image: radial-gradient(circle, <dot color> 1px, transparent 1px); background-size: 50px 50px` on `#canvas`. Background positioning is anchored at the canvas's top-left corner, so dots land on the 50px grid intersections. Windows are not snapped to the grid.
- **Window body:** `<pre><code>` with `overflow: auto`. The text is inserted first via `textContent`; then `hljs.highlight(text, { language })` output replaces it once the module has loaded. Unknown extensions (no registered language) stay as plain text. Content is always set via `textContent` or highlight.js's escaped output, never raw HTML from the file.

## Risks / Trade-offs

- [First runtime dependency breaks the "no dependencies" baseline] → It is a single, widely used package with no transitive dependencies; it is listed in `dependencies` so `npx` installs it.
- [Arbitrary file read via the new endpoint] → Same localhost-only binding, Host header check, `realpath` confinement and GET-only rules as `/api/tree`; add tests for traversal and symlink escape on `/api/file`.
- [Large or binary files freeze the browser] → Server-side size limit and binary detection with clear error shown in the window body.
- [XSS from file contents] → Never use `innerHTML` with raw content; only highlight.js's escaped output.
- [Hand-rolled drag/resize has edge cases (touch, leaving the window while dragging)] → Pointer capture handles pointer leaving the element; `touch-action: none` on the title bar.
- [Highlighting very long files is slow] → Acceptable at the 1 MB cap; revisit if needed.

## Open Questions

- Dark or light theme for the code windows? Default: match the current light UI.

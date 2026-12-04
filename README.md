## Screenshots

![code-reviewer showing main.ts with two symbols followed: NAME opens constants.ts and greet opens greet.ts, each joined to main.ts by a connection line](docs/screenshots/overview.png)

The `samples/` module opened with `main.ts`, after clicking `NAME` and `greet` to open their definitions.


## Usage

```sh
npx @matthewbonig/code-reviewer [directory] [--port N] [--no-open] [--version]
# or
npm i -g code-reviewer && code-reviewer [directory]
```

Serves a local web UI (127.0.0.1 only, default port 3000) showing the directory tree of `directory` (default: current directory). `--version` (or `-v`) prints the installed version and exits.

### Following symbols

In an open file window, identifiers (found by parsing the file with tree-sitter) are clickable. Clicking one opens the file that defines it in a new window 25px to the right, scrolled so the declaration sits at the same height as the symbol you clicked. Definitions are resolved with scope rules and by following imports and re-exports for TypeScript/JavaScript, Python and Rust. Symbols from outside the opened directory (packages, the standard library) are not resolved, and for method calls the receiver's type is only inferred from annotations, constructor calls and `Type::new()`-style functions returning `Self`.

Hold **Cmd, Ctrl or Option** while clicking a symbol to re-frame that same window on the symbol's declaration instead (resized and scrolled like a new definition window, with at least 5 lines above and 10 below the symbol). It only applies when the definition is in the same file; otherwise the click opens a new window as usual.

### Zooming and panning

The canvas is unbounded. Pan by dragging empty canvas (or one finger on touch), with the arrow keys (Shift for bigger steps), or with a trackpad two-finger scroll. Zoom (10%–400%) with Ctrl/Cmd + wheel or trackpad pinch, a mouse wheel over empty canvas, two-finger pinch on touch, or `+` / `-`; `0` fits everything. Arrow and zoom keys work while the canvas has focus (click empty canvas), not inside a code window. The buttons at the bottom right zoom in/out, **Fit** all windows (never beyond 100%), **Center** on them at the current zoom, and the percentage resets zoom to 100%. The view is saved in the workspace file.

### Recipes

Press **Cmd/Ctrl-G** (or click **Create recipe**) and drag a rectangle around the windows you want; drag its corners to adjust, then press Enter or **Create**. The default name is the first symbol-search symbol in the group, otherwise the path of the first window opened. If the name is already used you are offered a suffixed one (e.g. `auth-Warty`). Recipes are saved as `.code-reviewer/recipes/<name>.json`.

### Workspace config

Canvas state is stored in `.code-reviewer/workspace.json` at the root of the served project. For now it records each open file window's path, position, and size, and the windows are restored when the page reloads. The file is pretty-printed JSON with a `version`, and unknown top-level keys are preserved, so future state (notes, lines, annotations) can live alongside the windows.

The `.code-reviewer/` directory is meant to be committed and shared with the project, so it is not git-ignored. If you later keep per-user or ephemeral files there, ignore them by pattern, e.g. `.code-reviewer/*.local.*` in your `.gitignore`.

## Releasing

Pushes to `main` run `.github/workflows/publish.yml`, which installs, tests and publishes
`@matthewbonig/code-reviewer` to npmjs. To cut a release, bump `version` in `package.json`
in your PR; if that version is already on npm the publish step is skipped. Publishing uses
npm trusted publishing (GitHub OIDC), so no npm token is stored in the repo; the package's
Trusted Publisher on npmjs must point at `mbonig/code-reviewer` and `publish.yml`.

## Why

Window positions and sizes are lost on every reload, and there is nowhere to keep other canvas state (notes, lines, annotations) that is planned. A project-local `.code-reviewer/` directory gives the tool a durable, shareable home for this state, so a review layout can be restored and committed alongside the code.

## What Changes

- Introduce a `.code-reviewer/` directory at the served project root for local config and state.
- Add `.code-reviewer/workspace.json`, a versioned JSON file holding canvas state. Its first content is each open file window's identity, position, and size; it is structured so future canvas state (notes, lines, annotations) can be added as new top-level sections without breaking old files.
- Add server API to read and write `workspace.json` (`GET`/`PUT /api/workspace`), with atomic writes and validation. The server currently allows only `GET`/`HEAD`; `PUT` is added for this endpoint only.
- The client saves window layout (debounced) on open, close, move, and resize, and restores windows from the workspace on load.
- Files in `.code-reviewer/` are intended to be shared (committed) by default. Ephemeral, per-user config is expected later; those files are meant to be excluded via `.gitignore`, so `workspace.json` itself is not ignored.

## Capabilities

### New Capabilities
- `workspace-config`: The `.code-reviewer/` directory and the versioned `workspace.json` file format, including sharing and gitignore intent.
- `workspace-api`: Server endpoints to load and save the workspace file safely (validation, atomic write, same-origin/loopback protection).
- `window-layout-persistence`: Client saving of window position/size and restoring of windows on load.

### Modified Capabilities

## Impact

- `src/server.js`: new `/api/workspace` handlers, `PUT` support, body size limit, atomic write helper.
- `public/windows.js`, `public/app.js`: serialize/restore window state; debounced save hooks. A new small module (e.g. `public/workspace.js`) for load/save.
- New runtime-created directory `.code-reviewer/` in the user's project (not in this repo's tracked files).
- Tests in `test/` for the server endpoints and workspace validation.
- No new dependencies.

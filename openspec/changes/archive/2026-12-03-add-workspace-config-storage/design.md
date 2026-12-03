## Context

The app is a small Node HTTP server (`src/server.js`, GET/HEAD only, loopback-only) serving a vanilla-JS canvas. Windows are created in `public/windows.js`, keyed by path (or `path#id` for same-file symbol windows). Windows are positioned with `left`/`top` and resized via CSS `resize: both`; nothing is persisted. The user wants a shared, project-local `.code-reviewer/` directory whose first file, `workspace.json`, stores window geometry and later other canvas state.

## Goals / Non-Goals

**Goals:**
- Durable, human-readable, diff-friendly `workspace.json` under `<root>/.code-reviewer/`.
- Forward-compatible format: versioned, unknown keys preserved.
- Save/restore window position and size with minimal client changes.

**Non-Goals:**
- Notes, lines, annotations (format leaves room for them only).
- Tree expansion state and any z-order information beyond array order.
- Multi-user merge/conflict handling beyond atomic writes.
- Creating ephemeral config files or `.gitignore` management (only the intent is documented).

## Decisions

- **Format**: `{ "version": 1, "windows": [{ "path", "x", "y", "width", "height" }] }`. Array order = z-order (back to front), which restores stacking cheaply. Future state adds sibling top-level keys. Alternative considered: object keyed by path — rejected because same-file symbol windows can duplicate a path, and arrays diff cleanly.
- **Duplicate-path windows**: same-file symbol windows have a key `path#id`; the id is session-local and not stored. On restore each entry opens as an independent window; the duplicate path is permitted by the restore code path (which bypasses the `windows` map's single-key dedupe by generating new keys).
- **Server API**: `GET /api/workspace` and `PUT /api/workspace`. Full-document replace keeps things simple: the client sends the document it loaded with an updated `windows`, and the server additionally preserves any existing top-level keys the body omits. Rejected: PATCH endpoints, premature.
- **Atomic write**: write `workspace.json.<pid>.tmp` in the same directory then `fs.rename`. Creates `.code-reviewer/` with `mkdir -p`. Output is `JSON.stringify(doc, null, 2) + "\n"`.
- **Safety**: the server's existing posture is read-only + loopback. Adding PUT introduces CSRF/DNS-rebinding risk, so: path-restricted to `/api/workspace`, loopback Host check retained, require `Content-Type: application/json` (forces a CORS preflight for cross-site pages) and reject mismatched `Origin`, cap body at 1 MiB, validate shape and finite numbers. Confinement: `realpath` the `.code-reviewer` dir if present and require it to be inside the root.
- **Corrupt file**: GET returns an empty workspace rather than failing so the app stays usable; the bad file is only overwritten by the next save.
- **Client module** `public/workspace.js`: `loadWorkspace()`, `scheduleSave(getLayout)` with a ~300 ms debounce, and a `flush` on `pagehide` using `fetch(..., {keepalive: true})`. `windows.js` exposes `serializeWindows()` (reads `offsetLeft/Top/Width/Height` from each element in z-order) and calls `scheduleSave` on open/close/drag-end. Resize is detected with a `ResizeObserver` on each window, ignoring the initial observation and hidden-during-placement states.
- **Restore**: after the tree loads, `app.js` calls `restoreWindows(ws)`, which creates windows via the same `createWindow`/`mount` path with explicit geometry, skipping definition alignment and flash. Geometry is clamped to the canvas and `MIN_W/MIN_H`. Unreadable files (404/413/415 are shown as in-window errors, but 404 is skipped and pruned on next save).
- **No restore-triggered save loop**: saves are suppressed until restore completes; the first save after restore is user-driven.
- **Scroll**: each entry carries `scrollTop`/`scrollLeft` (rounded px, optional on read for older files). A passive `scroll` listener on the window body triggers the debounced save; restore applies the offsets once the content has loaded (the window stays hidden until then). The extra bottom padding that lets definition windows scroll past the end is not persisted, so an offset beyond the natural content height is clamped on restore.
- **Gitignore**: nothing is automatically modified. README documents that `.code-reviewer/` is meant to be committed and that ephemeral files can be ignored by pattern (e.g. `.code-reviewer/*.local.*`).

## Risks / Trade-offs

- [Concurrent tabs overwrite each other] → Last write wins; acceptable for a single-user local tool. Mitigation deferred.
- [New write capability on a local server] → Mitigated by path restriction, Origin/Content-Type checks, size cap, and root confinement.
- [Committed layout churn in diffs] → Stable ordering and formatting limit noise; windows array reorders when z-order changes. Accepted as the cost of restoring stacking.
- [Absolute canvas pixels differ across screens] → Clamping on restore; no scaling.
- [ResizeObserver noise from content loading] → Debounce, and compare against last saved geometry before saving.

## Open Questions

- Should the layout be scoped per git branch or per user later? Out of scope; the ephemeral-file convention can address it.

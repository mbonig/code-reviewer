## 1. Server workspace storage

- [x] 1.1 Add `readWorkspace(root)` returning the parsed document or an empty workspace on missing/corrupt file
- [x] 1.2 Add `validateWorkspace(doc)` (version number, `windows` array, string `path`, finite `x/y/width/height`)
- [x] 1.3 Add `writeWorkspace(root, doc)`: confine `.code-reviewer` to root (reject outside symlinks), `mkdir -p`, merge preserved unknown keys, atomic temp-file + rename, pretty JSON with trailing newline
- [x] 1.4 Add `GET /api/workspace` handler

## 2. Server write endpoint

- [x] 2.1 Allow `PUT` only for `/api/workspace`; keep 405 for all other non-GET/HEAD requests
- [x] 2.2 Enforce `Content-Type: application/json`, `Origin` match, and 1 MiB body limit (413)
- [x] 2.3 Return 204 on success, 400 on invalid JSON/shape, 403 on origin or confinement failure

## 3. Client persistence

- [x] 3.1 Create `public/workspace.js` with `loadWorkspace`, debounced `scheduleSave`, and keepalive flush on `pagehide`
- [x] 3.2 Add `serializeWindows()` in `public/windows.js` (path, x, y, width, height, scroll offsets, z-order)
- [x] 3.3 Trigger saves on window open, close, drag end, resize, and scroll (ResizeObserver, skipping initial/hidden observations)
- [x] 3.4 Implement `restoreWindows(workspace)` using `createWindow`/`mount` with saved geometry, clamping to canvas and min size, skipping unreadable files
- [x] 3.6 Persist and restore scroll offsets (validate optional `scrollTop`/`scrollLeft` on the server)
- [x] 3.5 Call restore from `public/app.js` on load; suppress saves until restore completes

## 4. Tests and docs

- [x] 4.1 Server tests: GET missing/valid/corrupt, PUT valid/invalid/oversized, cross-origin 403, PUT to other path 405, symlinked dir 403, unknown-key preservation, byte-stable output
- [x] 4.2 Unit test for geometry clamping (extract as a pure helper)
- [x] 4.3 Document `.code-reviewer/` and sharing/ignore guidance in `README.md`
- [x] 4.4 Manually verify: move/resize/close, reload restores layout, symbol windows restore

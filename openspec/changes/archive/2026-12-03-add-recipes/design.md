## Context

The canvas (`#world` inside `#canvas`) holds absolutely positioned `.window` elements in world coordinates, with a pan/zoom transform. Windows get a monotonically increasing `data-id` at creation, which gives creation order. Workspace state is saved to `.code-reviewer/workspace.json` via `/api/workspace` (`src/workspace.js`, `src/server.js`), with write-to-temp-then-rename and a check that the config dir stays inside the project root.

## Goals / Non-Goals

**Goals:**
- One-button flow: draw/adjust a rectangle, confirm, name, save.
- Deterministic default names; project-unique, filename-safe names with a fun suffix suggestion on collision.
- Recipes stored as `.code-reviewer/recipes/<name>.json`.

**Non-Goals:**
- Loading/applying recipes (follow-up).
- Implementing cmd-p symbol search (separate branch); only the `origin` field it will set.
- Non-window canvas items (membership logic is written against "items with bounds" so they can be added later).
- Renaming/deleting recipes.

## Decisions

**1. Window provenance fields.** Each window gets `origin: 'file' | 'symbol-search'` and, for symbol search, `symbol: string`, persisted in workspace.json (validated as optional). Tree click and definition click set `file`. Missing `origin` on restore means `file`. Alternative: infer from content — rejected, unreliable. Ids already encode creation order; restored windows keep their saved ids, so ordering survives reload.

**2. Pure logic in testable modules.** `public/recipe-geometry.js` (rect normalization, containment, corner-resize) and `public/recipe-naming.js` (default name, sanitize, suffix suggestion) are DOM-free and unit-tested like the existing `*-geometry` tests. The server re-validates names and uniqueness independently.

**3. Selection UI.** A toolbar button toggles selection mode: an overlay `div` in `#world` (so it zooms/pans with the canvas). Drag on empty canvas draws the rect; four corner handles resize it; the rect can be moved by dragging inside it. A small bar offers Confirm / Cancel (Enter/Escape). A window is a member when its bounds are fully inside the rect (partial overlap excluded — predictable). Confirming with zero members shows an inline message and stays in selection mode. Alternative: shift-click multi-select — rejected, the user asked for the drawn group.

**3b. Shortcut.** A `keydown` listener on `document` handles `Cmd+G` (macOS) / `Ctrl+G` (elsewhere), calling `preventDefault()` to suppress the browser's find-next, and toggles into selection mode (same entry point as the button). It is ignored while already in selection mode or while a name dialog is open, and does not fire for Shift/Alt combinations. Unlike plain-key shortcuts it works while focus is in a text field, since the modifier makes it unambiguous.

**4. Default name.** Among member windows, if any have `origin === 'symbol-search'`, take the one with lowest id and use its `symbol`; else the member with lowest id and use its `path`. Then sanitize: replace characters outside `[A-Za-z0-9._-]` (including `/`) with `_`, collapse repeats, trim leading dots/underscores, cap at 100 chars, and fall back to `recipe` if empty. Sanitizing is a pure display transform so `src/foo/bar.ts` becomes `src_foo_bar.ts`. The same sanitizer is applied to what the user types in the name dialog, so a name is never rejected for filename compatibility; incompatible characters are replaced, and uniqueness is checked on the sanitized result. The server remains strict (400 on an invalid name) as a safety net.

**5. Uniqueness and suffix.** `GET /api/recipes` lists names. The client checks the entered name case-insensitively (case-insensitive filesystems) against the list. On collision it proposes `<name>-<Word>` using the first unused word from an ordered list of Ubuntu-style adjective-animal one-word codenames (Warty, Hoary, Breezy, Dapper, Edgy, Feisty, Gutsy, Hardy, Intrepid, Jaunty, Karmic, Lucid, Maverick, Natty, Oneiric, Precise, Quantal, Raring, Saucy, Trusty, Utopic, Vivid, Wily, Xenial, Yakkety, Zesty, Artful, Bionic, Cosmic, Disco, Eoan, Focal, Groovy, Hirsute, Impish, Jammy, Kinetic, Lunar, Mantic, Noble). If all are used, append a number to the last word. The suggestion is a prefilled, editable name; the user confirms.

**6. Storage and API.** `src/recipes.js`: `GET /api/recipes` → `{ names: [...] }`; `PUT /api/recipes/<name>` with the recipe body, creating `.code-reviewer/recipes/` on demand. The PUT is create-only: it returns 409 if the file exists (checked with `wx` flag, so races are safe), 400 for invalid names/body. Same realpath/inside-root check as workspace writes, and the name regex makes traversal impossible. File format:

```json
{ "version": 1, "name": "getPlayersHandler", "createdAt": "ISO-8601",
  "windows": [{ "id": 3, "path": "src/a.ts", "origin": "file", "symbol": null,
                "x": 0, "y": 0, "width": 400, "height": 300, "scrollTop": 0, "scrollLeft": 0 }],
  "links": [{ "src": 3, "srcOffset": 12, "dst": 4, "dstOffset": 0 }] }
```

Window positions are stored relative to the rect's top-left so a future load can place the group anywhere. Links whose both ends are members are included. The file name is `<name>.json` and `name` inside the file equals the filename stem.

## Risks / Trade-offs

- [Symbol-search branch lands with a different field shape] → The field is small and documented in the `window-origin` spec; adjust on merge.
- [Case-insensitive collisions on some filesystems] → Compare names case-insensitively on both client and server.
- [Partial-overlap windows silently excluded] → Highlight member windows live while the rect is adjusted.
- [Sanitized name differs from what was typed or from the raw path] → The default is shown in an editable field before saving, and the success toast shows the final saved name.

## Open Questions

- Should `.code-reviewer/recipes/` be committed to VCS? Left to the user (no .gitignore change).

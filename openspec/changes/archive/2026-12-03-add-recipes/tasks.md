## 1. Window origin

- [x] 1.1 Add `origin`/`symbol` to windows in `public/windows.js` (tree click and definition click → `file`), include in `serializeWindows`, restore with `file` default
- [x] 1.2 Validate optional `origin` (`file`|`symbol-search`) and `symbol` (string) in `validateWorkspace`; add tests in `test/workspace.test.js`

## 2. Recipe storage (server)

- [x] 2.1 Add `src/recipes.js`: name validation, case-insensitive list, create-only write (`wx`) with root-containment check
- [x] 2.2 Wire `GET /api/recipes` and `PUT /api/recipes/<name>` in `src/server.js` (400/409 handling)
- [x] 2.3 Server tests: first save creates dir, invalid names, traversal, duplicate (incl. case) → 409, listing

## 3. Pure client logic

- [x] 3.1 `public/recipe-geometry.js`: normalize rect, corner resize, containment, relative positions; unit tests
- [x] 3.2 `public/recipe-naming.js`: default name (symbol-search first, else path; lowest id), sanitize, validate, suffix suggestion with codename list; unit tests

## 4. Selection UI

- [x] 4.1 Add "Create recipe" button and selection overlay (draw, corner handles, move) in `public/recipe.js`, scale-aware via the viewport helpers
- [x] 4.2 Live-highlight member windows; Confirm/Cancel bar, Enter/Escape
- [x] 4.3 Name dialog with default name, collision suggestion, validation messages, empty-selection message
- [x] 4.4 Build recipe body (relative window positions, internal links) and PUT it; handle 409 by re-suggesting
- [x] 4.5 Add Cmd/Ctrl-G shortcut (`preventDefault`, ignored while selecting or dialog open) sharing the button's entry point; show the shortcut in the button tooltip
- [x] 4.6 Styles in `public/styles.css`

## 5. Wrap-up

- [x] 5.1 Manually verify the flow in the running app; run `npm test`
- [x] 5.2 Document recipes briefly in README

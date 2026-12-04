## Context

Windows live in a `windows` Map in `public/windows.js`; each close button deletes the entry, calls `removeLinksFor(el)`, removes the element, calls `syncWatch()` and `save()`. Links are owned by `connections.js` and are removed per window. Persistence goes through `scheduleSave(serializeState)`. The toolbar (`#viewport-controls`) is built in `viewport.js`.

## Goals / Non-Goals

**Goals:** one-click reset of windows, links and persisted layout; reuse the existing close path.

**Non-Goals:** undo, clearing recipes, resetting zoom/pan, closing the directory tree.

## Decisions

- **`clearAll()` in `windows.js`**: iterate a snapshot of the windows, doing what the close handler does (delete from map, `removeLinksFor`, `el.remove()`), then a single `syncWatch()` and `save()`. Extracting a shared `closeWindow(key, el)` helper keeps one code path, with the close button calling it too.
- **Button placement**: add a "Clear" button to the existing canvas toolbar. `viewport.js` must not import `windows.js` (windows imports viewport), so the toolbar accepts the handler via a small exported `addToolbarButton(...)`, and `app.js` registers Clear with `clearAll`. Alternative (importing windows in viewport) was rejected as a circular dependency.
- **Confirmation**: `window.confirm` before clearing, skipped when no windows are open (then the click is a no-op). Simple and accessible; a custom dialog is unnecessary.
- **Shortcut: Ctrl/Cmd-Shift-A**, registered as a window-level `keydown` listener like Ctrl-P search. Plain Ctrl/Cmd-A was rejected: it is the native select-all, and users select and copy code inside windows. The handler calls `preventDefault()` and runs the same confirm-then-`clearAll()` flow as the button; it works regardless of focus (including inside windows) but not while the search overlay or a text input is focused.
- **Pending recipe selection**: if recipe selection mode is active, windows vanishing is harmless since selection is recomputed from `recipeWindows()`; no special handling.

## Risks / Trade-offs

- Irreversible loss of layout → mitigated by the confirmation.
- Windows still mounting (async `fill`) when cleared → `fill` already checks the window was closed meanwhile (`linksFor`/seq guards); verify during implementation that late responses do not re-add elements.

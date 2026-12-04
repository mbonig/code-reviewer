## Why

Reviewers build up a useful arrangement of file windows on the canvas (e.g. a handler and everything it calls) and have no way to keep it. A saved, named "recipe" lets them capture a group of windows once and bring it back later.

## What Changes

- Add a "Create recipe" toolbar button. Clicking it enters a selection mode where the user draws a resizable rectangle (drag to draw, drag corners to adjust) around the windows they want, then confirms.
- Cmd/Ctrl-G starts the same flow without using the button.
- Windows whose bounds fall inside the rectangle (and, later, other canvas items of the same kind) become the recipe's members.
- After confirming, a name prompt opens with a default name:
  - If any member window was opened via symbol search, the symbol of the earliest such window (by original creation order).
  - Otherwise, the file path of the earliest-created member window.
- Recipe names are unique per project and valid filenames. The default is sanitized for filename safety. If the name is already used, the UI suggests the name with a one-word fun suffix (Ubuntu-release style, e.g. `Jammy`) that makes it unique.
- Recipes are stored one per file at `.code-reviewer/recipes/<name>.json`.
- Windows record how they were opened (`origin`: `file` or `symbol-search`, plus `symbol` when applicable) so default naming can work. Windows opened by tree click or definition click are `file`; the upcoming symbol-search work will set `symbol-search`. Existing workspace files without `origin` are treated as `file`.
- Loading recipes is out of scope (follow-up change).

## Capabilities

### New Capabilities
- `recipe-creation`: selecting a group of canvas windows with a drawn, adjustable rectangle and naming it, including default-name and unique-name rules.
- `recipe-storage`: server API and on-disk format for recipes in `.code-reviewer/recipes/`, including filename validity and uniqueness checks.
- `window-origin`: windows record and persist how they were opened (`origin`, optional `symbol`) so creation provenance survives reload.

### Modified Capabilities
<!-- none: the persisted window fields are additive and the base window-layout spec is not in openspec/specs -->

## Impact

- `src/workspace.js` (or a new `src/recipes.js`) and `src/server.js`: new `/api/recipes` endpoints.
- `public/`: new recipe selection UI module, toolbar button, small changes in `windows.js` to record `origin` and expose window geometry/creation order.
- Workspace schema gains optional per-window `origin`/`symbol` fields (backward compatible).
- Depends on the in-progress cmd-p symbol search only for setting `origin: 'symbol-search'`; this change defines the field and works without it.

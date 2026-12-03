## Context

`openDefinition` in `public/windows.js` looks up `windows` by key (the path, or `path#<srcId>` for same-file) and, if found, raises and scrolls that window. Only the placement path creates a new window.

## Goals / Non-Goals

**Goals:**
- Every resolved symbol click creates a new, aligned window.

**Non-Goals:**
- Changing directory-tree open behavior (still reuses).
- Changing declaration-click (no-op) or unresolved-symbol behavior.
- Cascading/avoiding overlap of repeated windows.

## Decisions

- **Unique keys per window**: key the `windows` map by the window's unique id (`el.dataset.id`) for symbol-opened windows instead of path. Alternative: keep path keys with a counter suffix; rejected as equivalent but noisier. The tree's `openFile` needs path-based lookup, so it searches `windows` for an element whose `dataset.path` matches and which is a tree-opened window, or simply the first one with that path.
- **Remove the reuse branch** (`existing` → raise/scroll) and the now-unused `scrollTo` helper if nothing else uses it.
- **Restore**: `restoreWindows` already de-duplicates keys with `#r<id>`; use the same unique-key helper so duplicate paths are restored.

## Risks / Trade-offs

- [Repeated clicks stack identical windows on top of each other at the same position] → Accepted per requirement; user can drag/close. Placement is deterministic so duplicates overlap exactly.
- [`openFile` semantics with multiple same-path windows] → raise the first match.

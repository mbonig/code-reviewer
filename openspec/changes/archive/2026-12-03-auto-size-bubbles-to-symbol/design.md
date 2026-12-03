## Context

`openDefinition` (public/windows.js) creates a default-sized hidden window, waits for the file to load and highlight, then uses `computePlacement` to align the declaration's first line with the clicked symbol. `/api/definition` returns only the identifier's position (`offset`, `line`, `column`), via `findDefinition` in src/symbols/index.js, which holds the resolved tree-sitter node (`r.node`) for the binding identifier.

## Goals / Non-Goals

**Goals:**
- Bubble body shows precisely the declaration's lines; width fits content up to 600px.
- Keep existing vertical alignment with the clicked symbol.

**Non-Goals:**
- Resizing already-open windows, tree-opened windows, or restored windows.
- Re-fitting when the user later resizes; the user remains free to resize afterwards.
- Including leading comments/doc blocks (see Decisions).

## Decisions

1. **Server computes the declaration extent.** The client has only highlighted text, not the syntax tree. In `findDefinition`, climb from the binding identifier to the nearest enclosing declaration-level node and return `declStart`, `declEnd` (offsets) and `declStartLine`/`declEndLine`. Climbing rule: walk up parents while the parent is still "part of the same declaration" — e.g. `function_declaration` → `export_statement`; `variable_declarator` → `lexical_declaration` → `export_statement`; `method_definition`, class/interface/enum/type alias, Python `function_definition`/`class_definition` (including a wrapping `decorated_definition`), Rust `function_item`/`struct_item`/etc. (including preceding attributes where they are siblings are not included). Stop at the statement level (a direct child of the program/body/class body). Parameters and other non-statement bindings (function parameters, imports, catch variables) have no declaration statement: the extent falls back to the line of the identifier. Module results (whole file target, `kind: 'module'`) return the extent of the whole file.
   - Alternative: adapter-by-adapter node-type lists. Rejected as the primary mechanism: a generic "ancestor that is a direct child of a body/program node" rule plus small per-language wrapper handling is far less code and covers more node types.
2. **Doc comments excluded.** Request says "nothing before or after"; the first line is the declaration's first line, last line is its closing line.
3. **Client sizing via measurement, not estimation.** After fill, measure with a DOM Range over `[declStart, declEnd)`: top of first line and bottom of last line give height (`lineHeight × lines` taken from rects); the widest line's right edge (range client rects, minus the first line's left, i.e. the left of the body content) gives content width. Window outer size = body padding + scrollbar allowances + title bar. Measuring avoids hardcoding font metrics and handles tabs/wide glyphs.
4. **Pure sizing function.** Add `computeSize({ contentWidth, contentHeight, chromeWidth, chromeHeight, maxWidth = 600, maxHeight, minWidth, minHeight })` to public/placement.js, returning `{ width, height, hScroll, vScroll }`. When content exceeds the width cap, add the horizontal scrollbar height to the window height so the last declaration line is not covered; likewise a vertical scrollbar adds to width. Body `scrollTop` is set so the first declaration line is the first visible line (top padding retained out of view by scrolling past it), `scrollLeft` is 0. Because the body has top/bottom padding of 10px, the scroll position places the first line flush with the body's top edge and the height is exactly the lines, so the padding does not show lines before/after.
5. **Height cap.** `maxHeight` = canvas height minus 2× the 25px gap-ish margin (practical: canvas clientHeight − 40). Larger declarations show from their first line and scroll.
6. **Minimum size.** The existing MIN_W/MIN_H (200×120) are a user-resize limit. For tiny declarations (a single-line `const x = 1`) the computed size may be below those minimums; the window's CSS `min-width` and the JS minimum are relaxed for the initial computed size only to a smaller floor (width 120px, height one line + chrome). The user-resize minimums remain 200×120 and are re-applied once the user resizes.
   - Simpler alternative: clamp to the existing minimums, showing blank space or following lines. Rejected: contradicts "nothing before or after" when the following lines would be visible.
   - Hence the CSS `min-width` inline style is set per window and the resize clamp uses `Math.min(MIN_W, current)` — to be verified against how resizing is implemented during apply.
7. **Alignment retained.** The declaration's first line top is placed at the clicked symbol's top: `top = symTop − bodyOffset(first line offset)`. If that would be negative, clamp to 0 and accept a small misalignment (previous behavior already moved the window rather than scrolling; with exact sizing there is no scroll slack to use). The sub-pixel residual correction stays.
8. **Persistence unchanged.** Computed `width`, `height`, `scrollTop`, `scrollLeft` are read from the element by `serializeWindows`, so restore reproduces the exact frame. Restore uses saved values and does not recompute.

## Risks / Trade-offs

- [Highlighting changes text node layout] → measure after `highlight`/`wrapSymbols` finish (already awaited before the `filled` event).
- [Fonts load late and change metrics] → measurement runs after fill with the monospace stack already in CSS; acceptable, and the user can resize.
- [Per-language declaration rules miss a node type] → fall back to the identifier's line, which is still a sane, tight frame; covered by tests per language.
- [Overlapping windows when aligned at same top] → unchanged from current behavior.

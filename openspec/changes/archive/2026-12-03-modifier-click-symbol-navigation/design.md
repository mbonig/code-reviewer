## Context

`openDefinition` creates a window and calls `frameDeclaration(el, def, symTop, srcRight)`, which measures the window chrome, sizes the window to the declaration's lines/width via `computeSize`, scrolls the body so the first declaration line is at the top edge, then positions the window beside the source. `/api/definition` returns `declStartLine`, `declEndLine`, `declStart`, `declEnd` and `offset` for a symbol. Nothing re-frames an already-open window.

## Goals / Non-Goals

**Goals:**
- Modifier+click re-frames the clicked window around the symbol like a fresh definition window, with ≥5 lines above and ≥10 below the symbol's line.

**Non-Goals:**
- Cross-file navigation within a window, history, find-usages, configurable modifier, API changes.

## Decisions

- **Modifier = Cmd/Ctrl or Alt/Option** (`metaKey || ctrlKey || altKey`): Cmd on macOS, Ctrl on Windows/Linux, Option as requested; no OS detection. Ctrl+click on macOS may open a context menu; Cmd/Option are the primary gestures there.
- **Reuse `frameDeclaration`**, split into a measuring/sizing part that takes `{ startLine, endLine, startOffset, endOffset }` and a placement part. `openDefinition` keeps passing the exact declaration range and still repositions; reframe skips placement so the window's `left`/`top` stay put. This guarantees the result matches new-window framing.
- **Framed line range** in a pure helper `contextRange({ declStartLine, declEndLine, symLine, totalLines, above = 5, below = 10 })`: `start = max(1, min(declStartLine, symLine - above))`, `end = min(totalLines, max(declEndLine, symLine + below))`. Declarations longer than the minimum are shown whole (like a new window); short ones gain context. `symLine` is the declaration's name line (`def.line` of `def.offset`). New definition windows are unchanged (no min context) so plain-click behavior doesn't regress.
- **Size cap:** existing `computeSize` `maxHeight` (canvas height) bounds growth; the window may shrink or grow since the user asked to redo the sizing "like a new window".
- **Same-file only:** reframe applies when `def.path === window path`. Otherwise fall back to plain-click behavior (new window), avoiding in-place file swapping.
- **Clicking a declaration is the main case**, so the existing "resolves to itself → do nothing" early return is bypassed for modifier clicks. Clicking a usage reframes to that usage's declaration if it is in the same file.
- **Affordance:** `mod-held` class on `body` toggled by `keydown`/`keyup`/`blur`; CSS styles `.sym` as a link.
- **Links:** connection lines use cached anchors relative to scroll content, so after reframing, links touching the window get recomputed via the existing scroll/resize hooks; no link is removed.

## Risks / Trade-offs

- [Shrinking hides content] The window may get smaller than before → intended; scroll bars and manual resize remain available.
- [Declaration range unavailable/error body] `frameDeclaration` already bails for error bodies or missing line height → reframe does nothing then.
- [Overlap with neighbours when growing] Same as a manual resize; accepted.

## Open Questions

- Should the modifier-click on a cross-file symbol eventually navigate in place? Deferred.

## Context

Each window is a `<pre class="body">` holding one `<code>` with the whole file's text. Code never wraps (`white-space: pre`), so line N of the text is at a fixed offset from the top. `frameDeclaration` sizes a definition window from the body's padding plus the measured width of the declaration.

## Goals / Non-Goals

**Goals:** real file line numbers in every window, aligned with the code at any zoom, visible during horizontal scroll.

**Non-Goals:** clickable line numbers, highlighting the current line, numbering in error windows.

## Decisions

- **One gutter element per window, not one per line**: a `<span class="gutter">` before `<code>` in the same `<pre>`, holding the numbers joined by newlines. It shares the `<pre>`'s line height, so lines align without per-line elements or measurement, and highlighting and symbol wrapping inside `<code>` are untouched. `<code>` becomes `inline-block` so the two sit side by side.
- **Gutter text from a pure function** (`public/line-numbers.js`) so the counting is unit-tested: a trailing newline does not add a line, an empty file has none.
- **Font**: the gutter uses `font-family: monospace`, the same as `<code>`'s browser default. Inheriting the body's font stack instead puts the numbers 1px off the code.
- **Sticky**: `position: sticky; left: -12px` with `margin-left: -12px`. Sticky insets count from the scroll container's padding edge, so both cancel the body's 12px left padding; with `left: 0` the gutter drifts 12px when scrolled.
- **Sizing definition windows**: `frameDeclaration` measured chrome as the body's left and right padding. With a gutter, that made each definition window narrower than its declaration by the gutter width. It now uses `code.offsetLeft` (padding plus gutter) for the left side.
- **Not copied**: `user-select: none` and `aria-hidden` on the gutter, so selecting code copies only code.

## Risks / Trade-offs

- Connection lines into a definition window cross the gutter on their way to the declaration's first character. Reads fine in practice; left as is.
- Very long files put a long string in the gutter. It is plain text in one element, the same cost as the code itself.

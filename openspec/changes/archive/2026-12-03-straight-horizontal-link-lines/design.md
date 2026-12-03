## Context

`linkEndpoints` computes anchor points and exit directions; `linkPath` draws one cubic Bézier with horizontal tangents, so the curve begins right at the symbol. The visible body rectangle of each window (`view`) is already available.

## Goals / Non-Goals

**Goals:** straight horizontal segments inside each window up to its border; curve only between borders.
**Non-Goals:** changing anchors, gradient, animation, persistence.

## Decisions

- `linkEndpoints` additionally returns `bx1`/`bx2`: the X of the window border on the exit side of each end (`view.left + view.w` when direction is +1, `view.left` when -1). The body edge is used as the border since it sits directly inside it.
- `linkPath` emits `M x1 y1 H bx1 C … bx2 y2 H x2`. The curve is a cubic with horizontal tangents at both ends, control offset `max(20, |bx2 - bx1| / 2)`, so it joins the straight segments smoothly.
- If an anchor is already at/after the border (clamped sideways), the horizontal segment has zero length and is omitted naturally.
- Gradient vector stays endpoint-to-endpoint; no change to `connections.js` beyond passing the new fields.

## Risks / Trade-offs

- Overlapping windows can put `bx2` behind `bx1`; the curve then S-bends across the overlap. Acceptable; side selection already minimizes this.

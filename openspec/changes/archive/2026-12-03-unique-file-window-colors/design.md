## Context

File windows are created in `public/windows.js` (`openFile`), keyed by `entry.path` (the relative path). Styling lives in `public/styles.css`.

## Goals / Non-Goals

**Goals:** stable, visually distinct color per relative path; 3px border.
**Non-Goals:** user-configurable colors, persistence, guaranteeing absolute uniqueness (impossible with finite colors).

## Decisions

- **Hash path to hue**: compute a 32-bit string hash (e.g. FNV-1a) of the relative path, `hue = hash % 360`, color `hsl(hue 70% 50%)`. Fixed saturation/lightness keep colors vivid and readable in a light UI. Alternative: random color per open — rejected, not stable.
- **Apply via CSS variable**: set `--window-color` on the element; `.window { border: 3px solid var(--window-color) }`. Keeps styling in CSS.
- **Hash function in a small exported helper** in `windows.js` (or its own module) so it can be unit tested.

## Risks / Trade-offs

- Hue collisions between different paths (~1/360) → accepted; saturation/lightness fixed. Could widen by varying lightness using other hash bits if needed.
- Border adds 3px to layout → ensure `box-sizing: border-box` so the 400x400 size holds.

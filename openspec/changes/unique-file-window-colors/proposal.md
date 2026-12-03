## Why

With many file windows open on the canvas, they look alike and are hard to tell apart. A distinct, stable color per file gives each window a quick visual identity.

## What Changes

- Each file window gets a 3px border colored by a hue derived deterministically from the file's relative path.
- The same path always yields the same color, across reloads and re-opens.

## Capabilities

### New Capabilities
- `file-window-color`: Deterministic per-file border color for file windows, derived from the relative path.

### Modified Capabilities

## Impact

- `public/windows.js`: compute color from `entry.path` and apply it to the window element.
- `public/styles.css`: 3px solid border using a CSS custom property.
- No server, API, or dependency changes.

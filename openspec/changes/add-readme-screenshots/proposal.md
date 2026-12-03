## Why

The README describes the UI (windows, symbol following, connection lines, zoom/pan) only in prose. A reader can't see what the app looks like without installing and running it. Screenshots of a realistic session make the tool's purpose clear at a glance.

## What Changes

- Capture screenshots of the running app with the `samples/` TypeScript module opened and two symbols followed (so three windows are open, joined by connection lines).
- Store the images in the repo (`docs/screenshots/`), outside the published package (`files` in `package.json` is unchanged).
- Add a "Screenshots" section near the top of `README.md` embedding the images with alt text and short captions.

## Capabilities

### New Capabilities
- `readme-screenshots`: README shows screenshots of the app in a representative state (sample project, two symbols followed) with images versioned in the repo.

### Modified Capabilities

## Impact

- `README.md` (new section), new `docs/screenshots/*.png`.
- No runtime code, dependencies, or published package contents change.

## Why

There is no small, predictable TypeScript source to open in the app while developing the UI (symbol clicking, declaration windows, connection lines). A minimal sample module gives a stable fixture to exercise those features from the local REPL.

## What Changes

- Add a top-level `samples/` directory.
- Add a tiny TypeScript module split across files: an exported constant, an exported function, and an entry file that imports both and calls the function with the constant.

## Capabilities

### New Capabilities
- `sample-typescript-module`: A minimal multi-file TypeScript sample (imported const, imported function, a call passing the const) for manual UI testing.

### Modified Capabilities

## Impact

- New files only under `samples/`. No changes to the app, dependencies, or published package (`files` in package.json excludes `samples`).

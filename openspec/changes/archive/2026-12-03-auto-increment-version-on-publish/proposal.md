## Why

The publish workflow runs on every push to `main` but only publishes if the `package.json` version isn't already on npm. Unless someone remembers to bump the version by hand, merges silently skip publishing. Each publish should automatically get a new version number.

## What Changes

- The publish workflow computes the next version on every push to `main` (patch increment over the highest of the `package.json` version and the latest version on npm), sets it in the working tree before publishing, and publishes it.
- The "already published; skip" check is replaced by this auto-increment.
- After a successful publish, the workflow pushes a `v<version>` git tag so published versions map to commits.
- The version bump is not committed back to `main`; `package.json` in the repo is the base for manual minor/major bumps.

## Capabilities

### New Capabilities
- `publish-versioning`: How the CI publish workflow chooses the version number for each publish.

### Modified Capabilities

## Impact

- `.github/workflows/publish.yml` (needs `contents: write` to push tags).
- No runtime/CLI code changes. `--version` reports the version inside the published package, which is the bumped one.

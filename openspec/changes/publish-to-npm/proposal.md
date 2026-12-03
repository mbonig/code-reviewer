## Why

The code reviewer is only usable by cloning the repo. Publishing it to npmjs lets users run it with `npx @matthewbonig/code-reviewer`, and automating the release on merge to `main` removes a manual step.

## What Changes

- Add a GitHub Actions workflow that runs on every push to `main`, installs dependencies, runs the tests (the project has no compile step, so "build" is `npm ci` plus `npm test` and a pack check), and publishes the package to npmjs.
- Skip publishing (without failing the run) when the version in `package.json` is already on npm, so pushes that don't bump the version are harmless.
- Publish with npm provenance, authenticated via an `NPM_TOKEN` repository secret.
- Rename the package to `@matthewbonig/code-reviewer` (the unscoped `code-reviewer` is already taken on npm) and add `publishConfig` (public access) and repository metadata to `package.json`.

## Capabilities

### New Capabilities
- `npm-publishing`: Automated build, test and publish of the package to npmjs on push to `main`.

### Modified Capabilities

## Impact

- New file `.github/workflows/publish.yml`.
- `package.json` metadata changes (`publishConfig`, `repository`, etc.); no runtime code changes.
- Requires the maintainer to create an `NPM_TOKEN` secret in the GitHub repo.

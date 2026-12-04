## Why

The Publish workflow fails on every push to `main`: `npm install -g npm@latest` aborts with `EBADENGINE` because npm 12 requires Node `^22.22.2 || ^24.15.0 || >=26`, and the workflow runs Node 20 (npm 10.8.2). Nothing gets published.

## What Changes

- Run the publish job on Node 24 instead of Node 20.
- Replace `npm install -g npm@latest` with a pinned lower bound: `npm install -g npm@^11.5.1` (trusted publishing needs >= 11.5.1), so a future npm major cannot break the job again.

## Capabilities

### New Capabilities

### Modified Capabilities
- `npm-publish-workflow`: the workflow must run on a Node/npm version that supports trusted publishing and must not upgrade npm to a version incompatible with its Node runtime.

## Impact

- `.github/workflows/publish.yml` only. The package's `engines` field (`>=18`) is unchanged.

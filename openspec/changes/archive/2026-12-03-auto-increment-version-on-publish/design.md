## Context

`.github/workflows/publish.yml` publishes via npm trusted publishing (OIDC) on each push to `main`, skipping if `name@version` already exists on the registry. Branch protection on `main` may block bot commits, and a commit-back would re-trigger the workflow.

## Goals / Non-Goals

**Goals:**
- Every push to `main` that passes tests publishes a strictly newer version.
- Humans can still raise minor/major by editing `package.json`.

**Non-Goals:**
- Committing the bumped version back to `main`.
- Changelog or GitHub Release generation.

## Decisions

- **Compute in CI, don't commit back.** Next version = patch+1 of the greater (semver) of `package.json` version and `npm view <name> version`; applied with `npm version <v> --no-git-tag-version`. Avoids push-to-protected-branch and workflow loops. Alternative (bump commit with `[skip ci]`) rejected for those reasons.
- **Base from package.json when it's ahead.** If `package.json` is greater than the registry latest (e.g. 0.2.0 vs 0.1.7), publish it as-is; otherwise use registry patch+1. This lets a manual minor/major bump take effect exactly.
- **Tag after publish.** Push `v<version>` tag so versions map to commits; requires `contents: write`. Tag failure doesn't undo the publish.
- The existing `concurrency` group serialises runs, preventing two runs computing the same version.

## Risks / Trade-offs

- [`package.json` in repo lags the published version] → Documented; repo version acts as a floor.
- [Docs-only merges also publish] → Accepted per requirement ("each publish increments").
- [Registry lookup fails for a never-published package] → Fall back to `package.json` version.

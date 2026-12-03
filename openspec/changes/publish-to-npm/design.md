## Context

The package (currently `code-reviewer`, to become `@matthewbonig/code-reviewer`, plain ESM JavaScript, `bin/code-reviewer.js`) has no compile step. `package.json` already restricts published files to `bin`, `src`, `public`. There is no CI yet. The repo is `mbonig/code-reviewer` on GitHub.

## Goals / Non-Goals

**Goals:**
- On push to `main`, verify (install, test) and publish to npmjs automatically.
- Make repeated pushes with an unchanged version a no-op rather than a failure.

**Non-Goals:**
- Automatic version bumping, changelogs, or git tagging.
- Pull-request CI or multi-version Node matrices.
- Introducing a bundler/transpile step.

## Decisions

- **"Build" = `npm ci` + `npm test` + `npm pack --dry-run`.** There is nothing to compile; the pack dry-run confirms the tarball contents. Alternative (adding a build script) is unnecessary.
- **Version-gated publish.** Compare `npm view @matthewbonig/code-reviewer@<version> version` against the local version; publish only if absent. Alternative: publish always and let npm reject duplicates (red runs on every non-release push), or trigger on tags (not what was asked).
- **Auth via `NPM_TOKEN` secret** written through `actions/setup-node` with `registry-url`, using `NODE_AUTH_TOKEN`. Alternative: npm trusted publishing (OIDC), which needs the package to exist first and extra npm-side config; can be adopted later.
- **Provenance:** `npm publish --provenance --access public` with `permissions: id-token: write, contents: read`.
- **Node 20 LTS** on `ubuntu-latest`; `concurrency` group so releases don't overlap.

## Risks / Trade-offs

- [Version not bumped → nothing published] → Intended; document in README/tasks that the maintainer bumps `package.json` version in the PR.
- [Unscoped name `code-reviewer` is taken on npm] → Verified; use `@matthewbonig/code-reviewer` (confirmed available). The `bin` command stays `code-reviewer`.
- [Long-lived token leakage] → Use a granular, publish-only automation token scoped to this package.

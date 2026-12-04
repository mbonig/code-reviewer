## 1. Workflow

- [x] 1.1 Replace the "already published" check in `.github/workflows/publish.yml` with a step computing the next version (semver compare of `package.json` vs `npm view`, patch+1 when not ahead, fallback when unpublished)
- [x] 1.2 Apply the version with `npm version <v> --no-git-tag-version` before `npm publish`
- [x] 1.3 Set `contents: write` permission and push tag `v<version>` after publish

## 2. Verification

- [x] 2.1 Extract the version computation into a small script (e.g. `scripts/next-version.js`) with unit tests in `test/` covering the three spec scenarios
- [x] 2.2 Run `npm test` and confirm the workflow YAML is valid

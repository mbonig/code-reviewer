## 1. Package metadata

- [x] 1.1 Rename the package to `@matthewbonig/code-reviewer` in `package.json` and `package-lock.json` (unscoped name is taken); keep the `code-reviewer` bin
- [x] 1.2 Add `publishConfig` (`access: public`), `repository`, `bugs`, `homepage` to `package.json`
- [x] 1.3 Verify `npm pack --dry-run` contains only intended files

## 2. Workflow

- [x] 2.1 Create `.github/workflows/publish.yml` triggered on push to `main`, with `contents: read` and `id-token: write` permissions and a concurrency group
- [x] 2.2 Add steps: checkout, `setup-node` (Node 20, npm registry), `npm ci`, `npm test`, `npm pack --dry-run`
- [x] 2.3 Add version check step against `npm view` and a conditional `npm publish --provenance --access public` using `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`

## 3. Docs and setup

- [x] 3.1 Document in README how releases work (bump version, merge to main) and the required `NPM_TOKEN` secret
- [ ] 3.2 Add the `NPM_TOKEN` secret in GitHub repo settings (manual, maintainer)

## 1. Fix workflow

- [x] 1.1 In `.github/workflows/publish.yml`, set `node-version: 24`
- [x] 1.2 Change the npm upgrade step to `npm install -g npm@^11.5.1`

## 2. Verify

- [x] 2.1 Run `npm test` locally and confirm the workflow YAML is valid
- [ ] 2.2 After merge, confirm the Publish run on `main` succeeds

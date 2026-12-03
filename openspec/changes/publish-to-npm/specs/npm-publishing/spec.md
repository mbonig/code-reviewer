## ADDED Requirements

### Requirement: Publish workflow runs on push to main
The repository SHALL contain a GitHub Actions workflow that triggers on pushes to the `main` branch.

#### Scenario: Push to main
- **WHEN** a commit is pushed to `main`
- **THEN** the publish workflow runs

#### Scenario: Push to another branch
- **WHEN** a commit is pushed to a branch other than `main`
- **THEN** the publish workflow does not run

### Requirement: Verify before publishing
The workflow SHALL install dependencies with `npm ci` and run the test suite before publishing, and MUST NOT publish if either step fails.

#### Scenario: Tests fail
- **WHEN** `npm test` exits non-zero
- **THEN** the workflow fails and nothing is published

### Requirement: Publish only unpublished versions
The workflow SHALL publish to npmjs only when the `package.json` version does not already exist on the registry, and SHALL succeed without publishing otherwise.

#### Scenario: New version
- **WHEN** the `package.json` version is not on npmjs
- **THEN** the package is published with public access and provenance

#### Scenario: Version already published
- **WHEN** the `package.json` version already exists on npmjs
- **THEN** the publish step is skipped and the workflow succeeds

### Requirement: Authenticated publishing
The workflow SHALL authenticate to npmjs using the `NPM_TOKEN` repository secret and MUST NOT expose it in logs or files.

#### Scenario: Token supplied
- **WHEN** the publish step runs
- **THEN** it uses `NPM_TOKEN` as the npm auth token

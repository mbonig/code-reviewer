# publish-versioning Specification

## Purpose
Define how the CI publish workflow chooses the version number for each publish.

## Requirements
### Requirement: Each publish increments the version
The publish workflow SHALL, on every push to `main` that passes tests, publish a version strictly greater than the latest version on the npm registry. If the `package.json` version is greater than the registry's latest, it SHALL publish that version unchanged; otherwise it SHALL publish the registry's latest version with the patch number incremented.

#### Scenario: Package version equals registry latest
- **WHEN** `package.json` is 0.1.0 and npm latest is 0.1.0
- **THEN** the workflow publishes 0.1.1

#### Scenario: Manual bump ahead of registry
- **WHEN** `package.json` is 0.2.0 and npm latest is 0.1.5
- **THEN** the workflow publishes 0.2.0

#### Scenario: Package never published
- **WHEN** the registry has no version of the package
- **THEN** the workflow publishes the `package.json` version

### Requirement: Version bump is not committed
The workflow SHALL NOT push commits to `main` to record the bumped version.

#### Scenario: Successful publish
- **WHEN** a publish completes
- **THEN** no new commit is pushed to `main`

### Requirement: Published versions are tagged
After a successful publish the workflow SHALL push a git tag `v<version>` pointing at the published commit.

#### Scenario: Tag created
- **WHEN** version 0.1.1 is published
- **THEN** tag `v0.1.1` exists on the remote at the triggering commit

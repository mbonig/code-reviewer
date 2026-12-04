## ADDED Requirements

### Requirement: Compatible Node and npm for trusted publishing
The publish workflow SHALL run on a Node version supported by the npm version it uses, and SHALL use npm >= 11.5.1 so OIDC trusted publishing works.

#### Scenario: npm upgrade step
- **WHEN** the workflow upgrades npm
- **THEN** the upgrade succeeds on the configured Node version and yields npm >= 11.5.1

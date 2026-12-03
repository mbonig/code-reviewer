## ADDED Requirements

### Requirement: README shows app screenshots
The README SHALL include a section embedding at least one screenshot of the running app, captured with the `samples/` project opened and two symbols followed so that three file windows and their connection lines are visible.

#### Scenario: Screenshot renders in README
- **WHEN** the README is viewed on GitHub
- **THEN** each embedded image loads from a relative path in the repository and has descriptive alt text

#### Scenario: Screenshot content
- **WHEN** a reader views the main screenshot
- **THEN** it shows the sample's `main.ts` window plus two additional windows opened by following symbols, joined by connection lines

### Requirement: Screenshots are not published
Screenshot files SHALL live outside the paths listed in `package.json` `files`.

#### Scenario: Package contents
- **WHEN** the package is packed
- **THEN** no screenshot image is included

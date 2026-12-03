## ADDED Requirements

### Requirement: Path-derived border color
Each file window SHALL display a 3px solid border whose color is deterministically derived from the file's relative path.

#### Scenario: Border present
- **WHEN** a file window is opened
- **THEN** it has a 3px solid border in a color derived from its relative path

#### Scenario: Stable color
- **WHEN** the same file is closed and reopened, or the page is reloaded
- **THEN** its border color is identical

#### Scenario: Different files differ
- **WHEN** windows for `src/a.js` and `src/b.js` are open
- **THEN** their border colors differ

#### Scenario: Same name, different directory
- **WHEN** windows for `a/index.js` and `b/index.js` are open
- **THEN** colors are derived from the full relative path, not the file name alone

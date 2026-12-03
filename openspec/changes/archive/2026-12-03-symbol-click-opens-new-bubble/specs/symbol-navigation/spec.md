## MODIFIED Requirements

### Requirement: Already-open files
Clicking a symbol whose definition resolves SHALL always open a new file window, even if the definition's file is already open in one or more windows (including the clicked window itself). The system SHALL NOT raise, scroll or reuse an existing window in its place.

#### Scenario: File already open
- **WHEN** the user clicks a symbol whose defining file already has a window
- **THEN** an additional new window for that file opens, aligned to the clicked symbol, and the existing window is unchanged

#### Scenario: Repeated click
- **WHEN** the user clicks the same symbol twice
- **THEN** two separate definition windows exist, each closable independently

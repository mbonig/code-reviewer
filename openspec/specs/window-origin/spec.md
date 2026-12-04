# window-origin Specification

## Purpose
TBD - created by archiving change add-recipes. Update Purpose after archive.
## Requirements
### Requirement: Windows record how they were opened
Each canvas window SHALL have an `origin` of `file` (opened from the directory tree or by following a symbol/definition) or `symbol-search` (opened from symbol search), and a `symbol` name when the origin is `symbol-search`.

#### Scenario: Tree click
- **WHEN** the user opens a file from the directory tree
- **THEN** the window's origin is `file`

#### Scenario: Symbol search
- **WHEN** a window is opened from symbol search for symbol `listPlayers`
- **THEN** its origin is `symbol-search` and its symbol is `listPlayers`

### Requirement: Origin is persisted
The saved workspace SHALL include each window's `origin` and `symbol`, and these SHALL be restored on load. A window saved without `origin` SHALL be treated as `file`. The server SHALL accept workspaces with or without these fields and reject an `origin` that is not one of the known values.

#### Scenario: Reload keeps origin
- **WHEN** a symbol-search window exists and the page is reloaded
- **THEN** the restored window still has origin `symbol-search` and the same symbol

#### Scenario: Legacy workspace
- **WHEN** a workspace.json without `origin` fields is loaded
- **THEN** all windows load with origin `file`

#### Scenario: Invalid origin
- **WHEN** a workspace PUT contains `origin: "bogus"`
- **THEN** the server responds 400

# window-origin Specification

## Purpose
TBD - created by archiving change add-recipes. Update Purpose after archive.
## Requirements
### Requirement: Windows record how they were opened
Each canvas window SHALL be classified as opened from a search symbol (`symbol-search`, with the symbol's name) or otherwise (`file`). The classification SHALL be derived from the `searchSymbol` that symbol search stores on the window, so no additional window field is persisted in the workspace.

#### Scenario: Tree click
- **WHEN** the user opens a file from the directory tree
- **THEN** the window's origin is `file`

#### Scenario: Symbol search
- **WHEN** a window is opened from symbol search for symbol `listPlayers`
- **THEN** its origin is `symbol-search` and its symbol is `listPlayers`

#### Scenario: Reload keeps origin
- **WHEN** a symbol-search window exists and the page is reloaded
- **THEN** the restored window is still classified `symbol-search` with the same symbol

### Requirement: Recipe windows carry their origin
Windows stored in a recipe SHALL include `origin` (`file` or `symbol-search`) and `symbol` (string or null). The server SHALL reject a recipe window whose `origin` is not one of the known values or whose `symbol` is neither a string nor null.

#### Scenario: Invalid origin
- **WHEN** a recipe PUT contains a window with `origin: "bogus"`
- **THEN** the server responds 400

# recipe-storage Specification

## Purpose
TBD - created by archiving change add-recipes. Update Purpose after archive.
## Requirements
### Requirement: Recipes are stored per project as JSON files
Each recipe SHALL be stored at `.code-reviewer/recipes/<name>.json` under the project root, where `<name>` equals the recipe's `name`. The directory SHALL be created on first save.

#### Scenario: First save
- **WHEN** a recipe named `auth-flow` is saved and no recipes directory exists
- **THEN** `.code-reviewer/recipes/auth-flow.json` is created containing the recipe

### Requirement: Recipe names are valid filenames
A recipe name SHALL match `[A-Za-z0-9._-]+`, be at most 100 characters, not start with `.`, and SHALL NOT be `.` or `..`. The server SHALL reject any other name with 400.

#### Scenario: Path traversal
- **WHEN** a save is requested for the name `../workspace`
- **THEN** the server responds 400 and writes nothing

### Requirement: Recipe names are unique per project
The server SHALL NOT overwrite an existing recipe. Names SHALL be compared case-insensitively. A save for a name already in use SHALL respond 409.

#### Scenario: Duplicate name
- **WHEN** `auth-flow` exists and a save for `Auth-Flow` is requested
- **THEN** the server responds 409 and the existing file is unchanged

### Requirement: Recipes can be listed
`GET /api/recipes` SHALL return the names of all saved recipes, and an empty list when none exist.

#### Scenario: Listing
- **WHEN** two recipes exist
- **THEN** the response contains both names

### Requirement: Recipe content
A recipe file SHALL contain `version`, `name`, `createdAt`, the member `windows` (id, path, origin, symbol, size, scroll, and position relative to the selection's top-left), and the `links` whose endpoints are both members.

#### Scenario: Relative positions
- **WHEN** a recipe is saved for a selection whose top-left is at world (100, 50) containing a window at (130, 80)
- **THEN** the stored window position is (30, 30)

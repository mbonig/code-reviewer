## ADDED Requirements

### Requirement: Project config directory
The system SHALL store local project configuration in a `.code-reviewer/` directory at the root of the served project, creating it on first write.

#### Scenario: First save
- **WHEN** the workspace is saved and `.code-reviewer/` does not exist
- **THEN** the directory is created and `workspace.json` is written inside it

### Requirement: Workspace file format
The workspace state SHALL be stored in `.code-reviewer/workspace.json` as a JSON object with a numeric `version` and a `windows` array. Each window entry SHALL contain the file's root-relative `path`, and `x`, `y`, `width`, `height` in canvas pixels, and the content's `scrollTop` and `scrollLeft` in pixels (both optional, default 0). Unknown top-level keys SHALL be preserved on save so future state (notes, lines, annotations) can coexist.

#### Scenario: Saved shape
- **WHEN** one window for `src/server.js` is saved
- **THEN** `workspace.json` contains `version: 1` and a `windows` entry with `path`, `x`, `y`, `width`, `height`, `scrollTop`, and `scrollLeft`

#### Scenario: Unknown keys preserved
- **WHEN** the existing file contains a top-level `notes` key and the layout is saved
- **THEN** the `notes` key is still present in the written file

### Requirement: Human-readable and diff-friendly
The file SHALL be written as pretty-printed JSON (2-space indent, trailing newline) with windows in a stable order, so it is reviewable in version control.

#### Scenario: Stable output
- **WHEN** the same layout is saved twice
- **THEN** the file content is byte-identical

### Requirement: Shared by default
The `.code-reviewer/` directory and `workspace.json` SHALL be intended to be committed with the project. The tool SHALL NOT add them to `.gitignore`; users MAY ignore specific ephemeral files within the directory.

#### Scenario: No automatic ignore
- **WHEN** the workspace is saved
- **THEN** no `.gitignore` entry is added or modified

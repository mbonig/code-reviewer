# search-anywhere Specification

## Purpose
TBD - created by archiving change add-search-anywhere. Update Purpose after archive.
## Requirements
### Requirement: Search palette is openable from keyboard and panel
The system SHALL open a search palette when the user presses Cmd-P (macOS) or Ctrl-P, suppressing the browser's default action, and SHALL provide a button at the top of the directory listing panel that opens the same palette. The palette input SHALL be focused on open.

#### Scenario: Keyboard shortcut
- **WHEN** the user presses Ctrl-P or Cmd-P
- **THEN** the palette opens with the input focused and the browser print dialog does not appear

#### Scenario: Panel button
- **WHEN** the user clicks the search button at the top of the directory panel
- **THEN** the palette opens

### Requirement: Palette shows file and symbol matches as the user types
The palette SHALL query the server as the user types and SHALL list matching files and symbols, distinguishing the two kinds and showing each result's path (and, for symbols, kind). Responses to outdated queries SHALL be ignored. An empty query SHALL show no results.

#### Scenario: Matching results
- **WHEN** the user types a query matching a file name and a function name
- **THEN** both appear in the list, labelled as file and symbol respectively

#### Scenario: No matches
- **WHEN** the query matches nothing
- **THEN** the palette shows a "no results" message

### Requirement: Keyboard navigation and dismissal
The user SHALL be able to move the highlighted result with ArrowUp/ArrowDown, choose it with Enter, and close the palette with Esc or by clicking outside it. The first result SHALL be highlighted by default.

#### Scenario: Choose with keyboard
- **WHEN** the user presses ArrowDown then Enter
- **THEN** the second result is chosen and the palette closes

#### Scenario: Dismiss
- **WHEN** the user presses Esc
- **THEN** the palette closes and nothing is added to the canvas

### Requirement: Selecting a result adds it to the canvas
Choosing a file result SHALL open that file as a window on the canvas (raising the existing window if already open). Choosing a symbol result SHALL open the symbol's file and bring the declaration into view and highlight it.

#### Scenario: Open a file result
- **WHEN** the user chooses a file result not yet on the canvas
- **THEN** a window for that file appears on the canvas

#### Scenario: Open a symbol result
- **WHEN** the user chooses a symbol result
- **THEN** a new window for the declaring file is shown with the declaration scrolled into view and briefly highlighted

### Requirement: Window definition records the searched symbol
A window opened by choosing a symbol result SHALL record that symbol (name, kind, line and offset) as `searchSymbol` in its window definition, and this SHALL be included in the persisted workspace window record and restored with the window. Windows not opened from a symbol result SHALL have no `searchSymbol`. A malformed persisted `searchSymbol` SHALL be ignored without rejecting the workspace.

#### Scenario: Symbol recorded
- **WHEN** the user opens a window by choosing the symbol `handleRequest`
- **THEN** that window's definition has `searchSymbol.name` equal to `handleRequest`, along with its kind, line and offset

#### Scenario: Survives reload
- **WHEN** the workspace is saved and the page reloaded
- **THEN** the restored window still has the same `searchSymbol`

#### Scenario: Other windows unaffected
- **WHEN** a window is opened from the tree or a file result
- **THEN** its definition has no `searchSymbol`


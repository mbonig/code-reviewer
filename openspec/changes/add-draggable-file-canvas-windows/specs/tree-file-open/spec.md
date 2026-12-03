## ADDED Requirements

### Requirement: Click a file to open it
Clicking a file entry in the directory tree SHALL open that file in a window on the canvas.

#### Scenario: Open a file
- **WHEN** the user clicks a file entry in the tree panel
- **THEN** a window for that file appears on the canvas

#### Scenario: Directories unchanged
- **WHEN** the user clicks a directory entry
- **THEN** it expands or collapses as before and no window is opened

### Requirement: No duplicate windows
Opening a file that already has an open window SHALL bring that window to the front instead of creating another.

#### Scenario: Reopen
- **WHEN** the user clicks a file that is already open
- **THEN** the existing window is raised above the others and no second window is created

### Requirement: Load failure feedback
If the file cannot be loaded, the window SHALL display an error message instead of contents.

#### Scenario: Binary file clicked
- **WHEN** the user clicks a binary file
- **THEN** a window opens whose body states the file cannot be displayed

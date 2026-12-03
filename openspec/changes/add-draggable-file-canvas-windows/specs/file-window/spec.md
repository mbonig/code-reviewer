## ADDED Requirements

### Requirement: Initial size and appearance
Each file window SHALL initially be 400px by 400px and have rounded corners.

#### Scenario: New window
- **WHEN** a file window is opened
- **THEN** it measures 400px by 400px and its corners are rounded

### Requirement: Title bar
Each file window SHALL have a title bar showing the file's name.

#### Scenario: Filename shown
- **WHEN** `main.rs` is opened
- **THEN** the window title bar displays `main.rs`

### Requirement: Drag by title bar
The user SHALL be able to move a window by dragging its title bar.

#### Scenario: Move window
- **WHEN** the user drags the title bar to another position on the canvas
- **THEN** the window follows the pointer and stays at the new position on release

### Requirement: Resize
The user SHALL be able to resize a window, down to a minimum size.

#### Scenario: Resize
- **WHEN** the user drags a window's resize handle
- **THEN** the window changes size accordingly and cannot become smaller than the minimum size

### Requirement: Close button
Each window SHALL have a close button in the title bar that removes the window.

#### Scenario: Close
- **WHEN** the user clicks the close button
- **THEN** the window is removed from the canvas and the file can be opened again from the tree

### Requirement: Stacking order
The system SHALL bring a window to the front when the user clicks or drags it.

#### Scenario: Overlapping windows
- **WHEN** two windows overlap and the user clicks the lower one
- **THEN** it is displayed above the other

### Requirement: Scrollable content
The window body SHALL scroll when file contents exceed the window size.

#### Scenario: Long file
- **WHEN** a file is longer than the window height
- **THEN** the body scrolls and the title bar remains visible

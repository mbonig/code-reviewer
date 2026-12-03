## ADDED Requirements

### Requirement: Dotted grid background
The canvas SHALL have a dotted background with a dot at every intersection of a 50px grid.

#### Scenario: Dot spacing
- **WHEN** the canvas is displayed
- **THEN** dots appear every 50px horizontally and vertically, starting from the canvas's top-left corner

### Requirement: Canvas hosts windows
The canvas SHALL be the container in which file windows are positioned, filling the area to the right of the tree panel.

#### Scenario: Window placement
- **WHEN** a window is opened
- **THEN** it is positioned inside the canvas area, not under the tree panel

### Requirement: Windows are confined to the canvas
The system SHALL keep file windows within the canvas bounds while dragging.

#### Scenario: Drag toward the panel
- **WHEN** the user drags a window past the canvas's left edge
- **THEN** the window stops at the canvas edge and does not slide under the tree panel

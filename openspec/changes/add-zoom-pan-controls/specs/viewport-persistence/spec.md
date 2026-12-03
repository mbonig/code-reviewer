## ADDED Requirements

### Requirement: Viewport saved in the workspace
The application SHALL save the viewport (pan offset and zoom scale) in `.code-reviewer/workspace.json` under a `viewport` key whenever it changes, using the existing debounced save, and SHALL restore it on load before windows are shown.

#### Scenario: Reload restores view
- **WHEN** the user pans and zooms, then reloads the page
- **THEN** the canvas shows the same pan and zoom as before

#### Scenario: Missing viewport
- **WHEN** the workspace file has no `viewport`
- **THEN** the canvas loads at 100% with no pan

### Requirement: Viewport validation
The server SHALL accept an optional `viewport` with finite `x`, `y` and a finite `scale` greater than 0, and SHALL reject other values with HTTP 400. The client SHALL clamp a restored scale to the supported zoom range.

#### Scenario: Invalid viewport rejected
- **WHEN** a workspace is saved with `viewport.scale` of 0 or a non-number
- **THEN** the server responds 400 and does not write the file

#### Scenario: Out-of-range scale clamped
- **WHEN** the stored scale is 50
- **THEN** the client applies 4

### Requirement: Windows are not clamped on restore
Restored window positions SHALL NOT be forced inside the visible canvas, since the canvas is unbounded.

#### Scenario: Window saved far from origin
- **WHEN** a window was saved at x = -800, y = 3000
- **THEN** it is restored at that position

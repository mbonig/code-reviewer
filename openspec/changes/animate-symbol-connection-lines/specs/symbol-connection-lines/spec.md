## ADDED Requirements

### Requirement: Connection line between symbol and declaration
When a clicked symbol opens or reveals a declaration in another window, the system SHALL draw a line from the clicked symbol to the declaration. The line SHALL be a gradient starting with the source file's window color and ending with the declaration file's window color.

#### Scenario: Line drawn on click
- **WHEN** the user clicks a symbol and its declaration window appears
- **THEN** a line connects the symbol in the left window to the declaration in the right window, colored from the source window's color to the declaration window's color

#### Scenario: Declaration window already open
- **WHEN** the user clicks a symbol whose declaration window is already open
- **THEN** a line is drawn (or reused) to the declaration in that window

### Requirement: Line anchors and edge clamping
The line SHALL attach to each symbol on the side facing the other window, so it never crosses over the symbol text. When the destination window is to the right of the source window, the line SHALL start at the end (right edge) of the clicked symbol and end at the start (left edge) of the declaration; when the destination window is to the left, the line SHALL start at the start (left edge) of the clicked symbol and end at the end (right edge) of the declaration. The side SHALL be re-evaluated as windows move. If an anchor is outside its window's visible body, that endpoint's Y coordinate SHALL be clamped to the window body's top or bottom edge, inside the window border.

#### Scenario: Anchors visible
- **WHEN** the symbol and declaration are visible and the declaration window is to the right
- **THEN** the line starts at the right end of the symbol and ends at the left start of the declaration, at their vertical centers

#### Scenario: Declaration window to the left
- **WHEN** the declaration window is positioned to the left of the source window
- **THEN** the line starts at the left start of the symbol and ends at the right end of the declaration

#### Scenario: Window dragged across the other
- **WHEN** the user drags a window so it moves from one side of its linked window to the other
- **THEN** the line's attachment sides flip so it still does not cross over either symbol

#### Scenario: Symbol scrolled out of view
- **WHEN** the source symbol is scrolled above or below the visible body
- **THEN** the line's start Y equals the body's top or bottom edge (inside the border) respectively

### Requirement: Anchor details
When the clicked symbol is being called (`name(args)`, `obj.name(args)`), the line SHALL leave after the closing parenthesis of the call rather than after the name; for a call spanning several lines it SHALL leave at the end of the symbol's line. The declaration anchor SHALL be the first non-whitespace character of the declaration's line when entering from the left (so the line does not cross `export function`), and the end of that line when entering from the right. Line Y SHALL be the text baseline, not the vertical middle. Anchors scrolled out of view horizontally SHALL be clamped to the body's left/right edge.

#### Scenario: Call with arguments
- **WHEN** the clicked symbol is `helper` in `helper(one, two);` and the declaration is on the right
- **THEN** the line starts after `)` and before `;`, at the text baseline

### Requirement: Lines follow window changes
Lines into or out of a window SHALL be redrawn whenever that window is moved, scrolled, or resized, and SHALL be removed when either linked window is closed.

#### Scenario: Moving a window
- **WHEN** the user drags a window
- **THEN** every line into or out of it stays attached to its anchors throughout the drag

#### Scenario: Closing a window
- **WHEN** a window is closed
- **THEN** all lines into or out of it are removed

### Requirement: Smooth redraw performance
Redrawing SHALL be coalesced to at most one update per animation frame and SHALL NOT force layout measurement of text on every frame while dragging.

#### Scenario: Dragging with many links
- **WHEN** a window with several links is dragged
- **THEN** lines update once per frame using cached anchor offsets, with no perceptible lag

### Requirement: Open animation
When a symbol click opens a declaration window, the system SHALL animate the window appearing, pulse the clicked symbol, and draw the line progressively from the symbol to the declaration. Animations SHALL be disabled when the user prefers reduced motion.

#### Scenario: Animated open
- **WHEN** a declaration window appears from a symbol click
- **THEN** the window fades/scales in, the symbol pulses, and the line draws from source to declaration

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** the window and line appear without animation

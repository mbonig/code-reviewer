## ADDED Requirements

### Requirement: Zoomable and pannable canvas
The canvas SHALL present its windows and connection lines through a viewport with a pan offset and a zoom scale between 0.1 and 4. Windows and connection lines SHALL move and scale together, and the dotted grid background SHALL move and scale with them.

#### Scenario: Zoom scales windows and lines together
- **WHEN** the user zooms the canvas to 50%
- **THEN** all windows and connection lines appear at half size with their relative positions unchanged

#### Scenario: Zoom limits
- **WHEN** the user keeps zooming in past 400% or out past 10%
- **THEN** the zoom stays at the limit

### Requirement: Mouse pan and zoom
The user SHALL be able to pan by dragging empty canvas with the primary mouse button, and zoom with the mouse wheel or trackpad pinch anchored at the pointer position.

#### Scenario: Drag empty canvas
- **WHEN** the user presses on empty canvas and drags 100px to the right
- **THEN** all content shifts 100px to the right and the cursor shows a grabbing state

#### Scenario: Wheel zoom anchored at cursor
- **WHEN** the user zooms with ctrl+wheel (or trackpad pinch) over a point of the canvas
- **THEN** the content under the cursor stays under the cursor while the scale changes

#### Scenario: Wheel over a window still scrolls code
- **WHEN** the user scrolls the plain wheel over a window body
- **THEN** the body scrolls and the viewport does not change

#### Scenario: Dragging a window does not pan
- **WHEN** the user drags a window's title bar
- **THEN** only that window moves

### Requirement: Touch pan and zoom
On touch devices the user SHALL be able to pan with a one-finger drag on empty canvas and zoom and pan simultaneously with a two-finger pinch.

#### Scenario: One-finger pan
- **WHEN** the user drags one finger across empty canvas
- **THEN** the viewport pans with the finger and the page does not scroll

#### Scenario: Pinch zoom
- **WHEN** the user moves two fingers apart over the canvas
- **THEN** the viewport zooms in around the midpoint between the fingers

### Requirement: Keyboard pan and zoom
When focus is on the canvas, the arrow keys SHALL pan the viewport in the pressed direction (content moves opposite to the key so the view moves that way), `+`/`=` and `-` SHALL zoom in and out around the canvas center, and `0` SHALL fit all windows. Shift SHALL increase the pan step. These keys SHALL NOT act while focus is inside a window body or a text input.

#### Scenario: Arrow key pans
- **WHEN** the canvas has focus and the user presses the Right arrow
- **THEN** the view moves right by one step (content shifts left)

#### Scenario: Keys ignored inside a window
- **WHEN** focus is inside a window's code body and the user presses an arrow key
- **THEN** the body scrolls natively and the viewport does not change

### Requirement: On-screen viewport controls
The canvas SHALL show buttons for zoom in, zoom out, fit and center, and a readout of the current zoom percentage. The controls SHALL stay fixed on screen regardless of zoom, be keyboard-operable with accessible labels, and SHALL NOT start a pan when pressed.

#### Scenario: Zoom buttons
- **WHEN** the user clicks the zoom-in button
- **THEN** the scale increases by one step around the canvas center and the readout updates

#### Scenario: Fit
- **WHEN** the user clicks Fit with several windows spread across the world
- **THEN** the viewport scale and offset change so every window is fully visible with padding, without zooming in beyond 100%

#### Scenario: Center
- **WHEN** the user clicks Center
- **THEN** the zoom is unchanged and the center of the bounding box of all windows moves to the center of the canvas

#### Scenario: No windows
- **WHEN** there are no windows and the user clicks Fit or Center
- **THEN** the viewport resets to 100% at the origin

#### Scenario: Reset zoom
- **WHEN** the user clicks the zoom percentage readout
- **THEN** the zoom becomes 100% around the canvas center

### Requirement: Window interactions remain correct under zoom
Dragging windows, resizing windows, opening definition windows from symbols, and connection lines SHALL behave correctly at any zoom and pan. Windows SHALL NOT be restricted to the visible canvas area.

#### Scenario: Drag at 50% zoom
- **WHEN** the user drags a window 100 screen pixels at 50% zoom
- **THEN** the window follows the pointer exactly (moves 200 world pixels)

#### Scenario: Definition window placement while zoomed and panned
- **WHEN** the user clicks a symbol in a window at 200% zoom with a panned viewport
- **THEN** the new window opens to the right of the source window with its declaration level with the clicked symbol, and the connection line joins the two

#### Scenario: Drag beyond the visible area
- **WHEN** the user drags a window past the edge of the visible canvas
- **THEN** the window moves freely and can be found again with Fit or Center

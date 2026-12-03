## ADDED Requirements

### Requirement: Save layout on change
The client SHALL save the layout of all open file windows (path, position, size, scroll offsets) to the workspace whenever a window is opened, closed, moved, resized, or scrolled. Saves SHALL be debounced so a drag or resize produces one save after it settles.

#### Scenario: Drag a window
- **WHEN** the user drags a window and releases it
- **THEN** a single save is sent containing the window's new position

#### Scenario: Resize a window
- **WHEN** the user resizes a window
- **THEN** a save is sent containing the new width and height

#### Scenario: Scroll a window
- **WHEN** the user scrolls a window's content and stops
- **THEN** a single save is sent containing the window's new `scrollTop` and `scrollLeft`

#### Scenario: Close a window
- **WHEN** the user closes a window
- **THEN** the saved workspace no longer contains that window

### Requirement: Restore layout on load
On page load the client SHALL fetch the workspace and reopen each saved window at its saved position and size, in saved order.

#### Scenario: Reload
- **WHEN** the page is reloaded with two windows previously saved
- **THEN** both windows reappear at their saved positions and sizes

#### Scenario: Missing file
- **WHEN** a saved window's file no longer exists or cannot be read
- **THEN** that window is skipped (shown without error to the user) and pruned from the workspace on the next save

### Requirement: Restore scroll position
After a restored window's file content has loaded, the client SHALL set its scroll offsets to the saved values (clamped by the browser to the content's extent).

#### Scenario: Reload a scrolled window
- **WHEN** the page is reloaded and a window was scrolled to line 200
- **THEN** it reappears showing the same region of the file

### Requirement: Symbol windows persist
Windows opened from symbol navigation SHALL be saved with their position and size and restored as ordinary file windows.

#### Scenario: Restored definition window
- **WHEN** the page reloads after a definition window was open
- **THEN** that file's window appears at its saved position, without placement alignment or flash

### Requirement: Restored geometry is clamped
Restored positions SHALL be clamped so the window lies within the current canvas bounds, and sizes SHALL respect the minimum window size.

#### Scenario: Smaller viewport
- **WHEN** a saved window lies beyond the current canvas right edge
- **THEN** it is placed inside the canvas

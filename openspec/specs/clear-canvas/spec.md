# clear-canvas Specification

## Purpose
One-step reset that removes all windows and links from the canvas.

## Requirements
### Requirement: Clear all windows and links
The canvas toolbar SHALL provide a "Clear" control that, once confirmed by the user, closes every open window, removes every link between windows, and leaves the canvas empty. The viewport zoom and pan SHALL NOT change.

#### Scenario: Clear a populated canvas
- **WHEN** windows and links are present and the user activates Clear and confirms
- **THEN** all windows and all link lines are removed from the canvas

#### Scenario: User cancels
- **WHEN** the user activates Clear and declines the confirmation
- **THEN** all windows and links remain unchanged

#### Scenario: Nothing to clear
- **WHEN** the canvas has no windows and the user activates Clear
- **THEN** nothing happens and no confirmation is shown

### Requirement: Keyboard shortcut
The system SHALL clear the canvas via Ctrl-Shift-A (Cmd-Shift-A on macOS) with the same confirmation as the toolbar control. Plain Ctrl/Cmd-A SHALL keep its native select-all behavior. The shortcut SHALL be ignored while a text input is focused.

#### Scenario: Shortcut clears
- **WHEN** windows are open and the user presses Ctrl/Cmd-Shift-A and confirms
- **THEN** the canvas is cleared

#### Scenario: Select all still works
- **WHEN** the user presses Ctrl/Cmd-A inside a window
- **THEN** the browser's native select-all runs and nothing is cleared

#### Scenario: Typing in an input
- **WHEN** the search input is focused and the user presses Ctrl/Cmd-Shift-A
- **THEN** the canvas is not cleared

### Requirement: Cleared state is persisted
After clearing, the system SHALL save the empty window and link state to the workspace so a reload shows an empty canvas.

#### Scenario: Reload after clear
- **WHEN** the user clears the canvas and reloads the page
- **THEN** no windows or links are restored

### Requirement: Stop watching cleared files
After clearing, the system SHALL stop watching the files of the closed windows.

#### Scenario: File changes after clear
- **WHEN** a file whose window was cleared changes on disk
- **THEN** no window is reloaded or recreated

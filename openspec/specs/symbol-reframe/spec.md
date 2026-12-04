# symbol-reframe Specification

## Purpose
Modifier-click re-frames an open window on the clicked symbol's declaration.

## Requirements
### Requirement: Modifier-click re-frames the window to the clicked symbol
When the user clicks a symbol while holding Cmd, Ctrl or Option/Alt and the symbol's definition is in the clicked window's file, the system SHALL resize and scroll that window to frame the declaration the way a newly opened definition window is framed, instead of opening a new window. The window's position and file SHALL NOT change. Clicking without a modifier SHALL keep opening a new window.

#### Scenario: Focus an entry point
- **WHEN** a whole file is open and the user Cmd-clicks the name of a function declared in it
- **THEN** the same window is resized and scrolled to show that function's declaration, and no new window is created

#### Scenario: Declaration is flashed
- **WHEN** the window has been re-framed
- **THEN** the declaration line is briefly highlighted

#### Scenario: Usage inside the file
- **WHEN** the user Option-clicks a call to a function declared elsewhere in the same file
- **THEN** the window is re-framed to that function's declaration

#### Scenario: Definition in another file
- **WHEN** the user modifier-clicks a symbol whose definition is in a different file
- **THEN** the behavior is the same as a plain click (a new aligned window opens) and the clicked window is unchanged

#### Scenario: Plain click unchanged
- **WHEN** the user clicks a symbol with no modifier held
- **THEN** a new window is opened as before

#### Scenario: Definition not found
- **WHEN** the user modifier-clicks a symbol with no resolvable definition
- **THEN** the "not found" toast is shown and the window is unchanged

### Requirement: Minimum surrounding context
The framed region SHALL include the declaration's full line range and SHALL extend to at least 5 lines above and 10 lines below the symbol's line, limited by the first and last line of the file. The window height SHALL NOT exceed the visible canvas height.

#### Scenario: One-line declaration mid-file
- **WHEN** the symbol is a one-line declaration on line 50 of a 200-line file
- **THEN** the window shows lines 45 through 60

#### Scenario: Long declaration
- **WHEN** the declaration spans 40 lines
- **THEN** all 40 lines are shown, plus 5 lines above its start if they exist

#### Scenario: Near file start
- **WHEN** the symbol is on line 2
- **THEN** the window shows from line 1 and only 1 line above is included

#### Scenario: Near file end
- **WHEN** the symbol is 3 lines from the end of the file
- **THEN** the window shows through the last line

#### Scenario: Canvas too short
- **WHEN** the framed region is taller than the visible canvas
- **THEN** the window height is capped at the canvas height and the body scrolls

### Requirement: Modifier hover affordance
While Cmd, Ctrl or Option/Alt is held, symbols SHALL show link styling (pointer cursor, underline), removed when the key is released or the page loses focus.

#### Scenario: Key held
- **WHEN** the user holds Cmd while hovering a symbol
- **THEN** the symbol is underlined with a pointer cursor

#### Scenario: Key released
- **WHEN** the user releases the modifier or the page blurs
- **THEN** symbols return to normal styling

### Requirement: Re-framing persists
After a re-frame the workspace SHALL persist the window's new size and scroll position, and connection lines touching the window SHALL follow it.

#### Scenario: Reload
- **WHEN** a window is re-framed and the page is reloaded
- **THEN** the window is restored with the re-framed size and scroll

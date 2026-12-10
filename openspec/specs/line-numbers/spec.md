# line-numbers Specification

## Purpose
Real file line numbers in a gutter beside the code in every window.

## Requirements
### Requirement: Line numbers in every window
Every file window SHALL show a gutter of line numbers to the left of the code, one number per line of the file, level with its line.

#### Scenario: Whole file open
- **WHEN** a file with 30 lines is opened in a window
- **THEN** the gutter shows 1 to 30, each level with its line of code

#### Scenario: Trailing newline
- **WHEN** a file ends with a newline
- **THEN** no number is shown for the empty text after it

### Requirement: Real line numbers in definition windows
A window opened on a symbol's definition SHALL number the lines as they are numbered in the file, so the declaration's number is its line in the file.

#### Scenario: Declaration on line 85
- **WHEN** the user clicks a symbol whose declaration is on line 85 of its file
- **THEN** the new window's first visible number is 85

### Requirement: Gutter stays visible
The gutter SHALL stay in place when the code scrolls sideways, and SHALL NOT be included when the user selects and copies code.

#### Scenario: Horizontal scroll
- **WHEN** the user scrolls a window's code to the right
- **THEN** the line numbers stay at the window's left edge

#### Scenario: Copy code
- **WHEN** the user selects lines of code and copies them
- **THEN** the copied text contains no line numbers

### Requirement: Definition windows include the gutter
A definition window SHALL be sized so the whole declaration is visible next to the gutter.

#### Scenario: Wide declaration
- **WHEN** a definition window opens on a declaration
- **THEN** the declaration's widest line is not clipped by the window

### Requirement: No numbers on error
A window that shows an error instead of file content SHALL show no line numbers.

#### Scenario: File cannot be read
- **WHEN** a window's file fails to load
- **THEN** the window shows the error and the gutter is hidden


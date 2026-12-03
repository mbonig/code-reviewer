## ADDED Requirements

### Requirement: Placed to the right with a 25px gap
A window opened from a symbol click SHALL be positioned so its left edge is exactly 25px to the right of the right edge of the clicked window.

#### Scenario: Gap
- **WHEN** the clicked window's right edge is at x=600 on the canvas
- **THEN** the new window's left edge is at x=625

### Requirement: Vertical alignment of symbol and declaration
The new window SHALL be positioned and scrolled so that the declaration of the symbol has the same `top` value (on the page) as the symbol that was clicked.

#### Scenario: Declaration deep in file
- **WHEN** the user clicks a symbol at page top y=300 and the declaration is on line 120 of the target file
- **THEN** the declaration's top is at y=300 within the new window

#### Scenario: Declaration near file start
- **WHEN** the declaration is on line 1 and the clicked symbol is far down its window
- **THEN** the new window is placed so the declaration's top still equals the clicked symbol's top

### Requirement: Entire file loaded and scrollable
The new window SHALL contain the entire target file, scrollable in the normal way, with the initial scroll position set only to achieve the alignment.

#### Scenario: Scroll away
- **WHEN** the user scrolls the new window after it opens
- **THEN** the rest of the file, above and below the declaration, is available

### Requirement: Target visibility
The declaration line SHALL be briefly highlighted when the window opens.

#### Scenario: Highlight
- **WHEN** a definition window opens
- **THEN** the declaration line is visibly highlighted and the highlight fades within a few seconds

### Requirement: Standard window behavior
A window opened from a symbol click SHALL behave as any other file window (400x400 initial size, title bar, close button, drag, resize, stacking).

#### Scenario: Drag after open
- **WHEN** the user drags the new window by its title bar
- **THEN** it moves like any file window

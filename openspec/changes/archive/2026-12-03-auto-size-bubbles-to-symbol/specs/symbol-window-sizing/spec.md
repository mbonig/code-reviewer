## ADDED Requirements

### Requirement: Bubble frames only the declaration
A window opened from a symbol click SHALL be created with a height equal to exactly the lines of the symbol's declaration, from the first line of the declaration (including modifiers such as `export` or decorators that belong to the same statement) through its closing line, and SHALL be scrolled so that the first declaration line is the first visible line. No lines before the first or after the last declaration line SHALL be visible without scrolling.

#### Scenario: Three-line function
- **WHEN** the user clicks a call to `someFunc`, declared as the three lines `export function someFunc(one, two, three) {`, `console.log('doing someFunc');` and `}`
- **THEN** the new window's body shows exactly those three lines, with no line above or below them visible

#### Scenario: Preceding and following code hidden
- **WHEN** the declaration is on lines 40-52 of a 200-line file
- **THEN** the window body is scrolled to line 40 and its height ends after line 52

### Requirement: Width fits the declaration, capped at 600px
The window's width SHALL fit the longest line of the declaration without horizontal scrolling when that fits within 600px (excluding no chrome: the cap applies to the window's outer width). When the declaration is wider, the window width SHALL be 600px and the body SHALL scroll horizontally, starting at scroll position 0. When a horizontal scrollbar is shown, the height SHALL be increased by the scrollbar's height so the last declaration line remains fully visible.

#### Scenario: Short lines
- **WHEN** the longest declaration line needs 260px
- **THEN** the window is wide enough to show it fully with no horizontal scrollbar

#### Scenario: Long line
- **WHEN** a declaration line needs 900px
- **THEN** the window is 600px wide, shows the start of the lines, and scrolls horizontally to reveal the rest

### Requirement: Tall declarations are capped
When the declaration is taller than the canvas allows, the window height SHALL be capped to fit within the canvas, start scrolled at the declaration's first line, and scroll vertically.

#### Scenario: Very long function
- **WHEN** the declaration spans 500 lines
- **THEN** the window fits within the canvas height and its first visible line is the declaration's first line

### Requirement: Small declarations are not padded
A declaration smaller than the default minimum window size SHALL still produce a window sized to its content (down to one line tall and a small minimum width), so that no unrelated lines appear. Manual resizing by the user SHALL remain subject to the normal minimum window size.

#### Scenario: One-line declaration
- **WHEN** the declaration is the single line `const MAX = 10;`
- **THEN** the window body shows only that line

### Requirement: Alignment with the clicked symbol is preserved
The window SHALL be positioned so that the first line of the declaration has the same top (on the page) as the clicked symbol, unless that would place the window above the top of the canvas, in which case the window SHALL be placed at the top of the canvas.

#### Scenario: Aligned
- **WHEN** the clicked symbol's top is at y=300
- **THEN** the declaration's first line top in the new window is at y=300

### Requirement: Computed frame is persisted
The computed width, height and scroll positions SHALL be stored in the workspace like any window geometry and SHALL be restored unchanged on reload without being recomputed.

#### Scenario: Reload
- **WHEN** the page is reloaded after a symbol window was opened
- **THEN** the window reappears with the same size, position and scroll

### Requirement: Other windows unaffected
Windows opened from the directory tree, restored windows, and already-open windows reused for a symbol click SHALL NOT be resized by this behavior.

#### Scenario: Tree open
- **WHEN** a file is opened from the directory tree
- **THEN** it has the default size

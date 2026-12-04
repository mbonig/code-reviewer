# recipe-creation Specification

## Purpose
TBD - created by archiving change add-recipes. Update Purpose after archive.
## Requirements
### Requirement: Recipe selection mode
The canvas SHALL provide a "Create recipe" button. Activating it SHALL enter a mode in which the user can drag on empty canvas to draw a rectangle and adjust it by dragging its corners (and move it by dragging inside it). Escape or Cancel SHALL leave the mode without saving.

#### Scenario: Draw and adjust
- **WHEN** the user activates the button, drags on empty canvas, then drags a corner handle
- **THEN** the rectangle is drawn and resized accordingly

#### Scenario: Cancel
- **WHEN** the user presses Escape in selection mode
- **THEN** the rectangle disappears and nothing is saved

### Requirement: Keyboard shortcut
Pressing Cmd-G (macOS) or Ctrl-G (other platforms) SHALL start recipe selection mode exactly as the button does, and SHALL prevent the browser's default handling of the key. The shortcut SHALL have no effect while selection mode is already active or a recipe name dialog is open.

#### Scenario: Start with shortcut
- **WHEN** the user presses Ctrl-G with the canvas idle
- **THEN** selection mode starts and the browser's find-next does not trigger

#### Scenario: Already selecting
- **WHEN** the user presses Ctrl-G during selection mode
- **THEN** nothing changes

### Requirement: Membership
The recipe's members SHALL be the windows fully contained in the rectangle, highlighted while the rectangle is adjusted. Confirming with no members SHALL be refused with a message.

#### Scenario: Partially overlapped window
- **WHEN** a window is only partly inside the rectangle
- **THEN** it is not a member

#### Scenario: Empty selection
- **WHEN** the user confirms a rectangle containing no windows
- **THEN** no name prompt is shown and a message explains why

### Requirement: Default recipe name
The default name SHALL be the symbol of the earliest-created member window opened by symbol search; if none were, the file path of the earliest-created member window. Creation order SHALL be by window id. The default SHALL be sanitized to a valid filename.

#### Scenario: Symbol search wins
- **WHEN** members are a file window (id 2) and symbol-search windows `listPlayers` (id 5) and `toPlayerDto` (id 4)
- **THEN** the default name is `toPlayerDto`

#### Scenario: Path fallback
- **WHEN** no member came from symbol search and the earliest member is `src/handlers/index.ts`
- **THEN** the default name is `src_handlers_index.ts`

### Requirement: Unique name suggestion
If the entered or default name is already used by a recipe in the project, the UI SHALL propose the name followed by `-` and a one-word, Ubuntu-codename-style suffix not yet producing a collision. The user SHALL be able to accept or edit it. A name the user types SHALL NOT be rejected for filename compatibility: characters that are not valid in a filename SHALL be replaced (using the same rule as for the default name) before the uniqueness check and save.

#### Scenario: Collision
- **WHEN** `auth-flow` exists and the user saves a recipe named `auth-flow`
- **THEN** the name field is prefilled with `auth-flow-Warty`, or the next unused word if that is taken

#### Scenario: Incompatible characters are replaced
- **WHEN** the user types `my recipe/v2`
- **THEN** the recipe is saved (subject to uniqueness) as `my_recipe_v2`

### Requirement: Save result
Confirming a valid, unique name SHALL save the recipe and leave selection mode, showing a confirmation. A 409 from the server (a race) SHALL re-propose a suffixed name.

#### Scenario: Successful save
- **WHEN** the user confirms a valid unique name
- **THEN** the recipe file exists and selection mode ends

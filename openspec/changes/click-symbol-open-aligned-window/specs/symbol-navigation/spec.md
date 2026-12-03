## ADDED Requirements

### Requirement: Symbols are clickable
Identifiers in the text of a file window, as identified by the syntax tree, SHALL be clickable and SHALL indicate this with a pointer cursor and hover style. Keywords, comments, string literals, punctuation and whitespace SHALL NOT be clickable.

#### Scenario: Hover over identifier
- **WHEN** the pointer is over an identifier such as `readFileContent`
- **THEN** the cursor is a pointer and the identifier shows a hover style

#### Scenario: Keyword not clickable
- **WHEN** the pointer is over the keyword `function`
- **THEN** it is not styled as clickable and clicking it does nothing

### Requirement: Click opens definition window
Clicking a symbol SHALL open the file containing that symbol's definition in a new file window. This SHALL apply to imported symbols (resolved through the import to the declaring file), and to symbols declared in the same file.

#### Scenario: Imported symbol
- **WHEN** the user clicks `listDirectory` in `import { listDirectory } from './tree.js'` and `tree.js` declares it
- **THEN** a new window showing `tree.js` opens

#### Scenario: Same-file declaration
- **WHEN** the user clicks a call to a function declared later in the same file
- **THEN** a new window showing the same file opens, positioned at that declaration

### Requirement: Declarations do nothing
Clicking a symbol at its own declaration (where the definition is the clicked position itself) SHALL NOT open or change any window. This is a placeholder and may change in a later change.

#### Scenario: Click on a function declaration
- **WHEN** the user clicks `whatever` in `export function whatever() {}`
- **THEN** no window opens and nothing changes

### Requirement: Unresolvable symbols
When a symbol's definition cannot be found under the root, the system SHALL NOT open a window and SHALL show a brief message that the definition was not found.

#### Scenario: Symbol from outside the project
- **WHEN** the user clicks an identifier imported from a package in `node_modules`
- **THEN** no window opens and a "definition not found" message appears briefly

### Requirement: Already-open files
If the definition's file is already open in a window, the system SHALL raise that window and scroll it to the declaration instead of opening a duplicate, without moving it.

#### Scenario: File already open
- **WHEN** the user clicks a symbol whose defining file already has a window
- **THEN** that window is brought to front, scrolled to the declaration, and keeps its position

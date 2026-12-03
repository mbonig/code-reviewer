## ADDED Requirements

### Requirement: Language detection by extension
The system SHALL choose the highlighting language from the file extension, including `.ts`/`.tsx` as TypeScript, `.py` as Python and `.rs` as Rust.

#### Scenario: Known extension
- **WHEN** a `.py` file is opened
- **THEN** its contents are highlighted using the Python grammar

### Requirement: Color-coded output
The system SHALL render file contents with distinct colors for syntax elements (at least keywords, strings and comments) using a third-party highlighting library.

#### Scenario: Highlighted tokens
- **WHEN** a TypeScript file containing a keyword, a string literal and a comment is shown
- **THEN** each of those is rendered in a different color

### Requirement: Unknown file types
The system SHALL display files with an unrecognized extension as unhighlighted monospace text.

#### Scenario: Unknown extension
- **WHEN** a `.xyz` file is opened
- **THEN** its contents are shown as plain text without error

### Requirement: Safe rendering
File contents SHALL be rendered as text and never interpreted as HTML.

#### Scenario: HTML in a file
- **WHEN** a file contains `<script>alert(1)</script>`
- **THEN** the characters are displayed literally and no script runs

### Requirement: Highlighter served locally
The highlighting library SHALL be served by the local server so the UI works offline with no CDN requests.

#### Scenario: Offline use
- **WHEN** the machine has no internet access
- **THEN** files still open with syntax highlighting

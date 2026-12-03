## ADDED Requirements

### Requirement: Syntax-tree based identification
The server SHALL parse source files with tree-sitter and SHALL provide `GET /api/symbols?path=<file>` returning the position and length of every identifier occurrence in the file that is eligible to be clicked. Keywords, string contents, comments and punctuation SHALL NOT be included. Files in unsupported languages SHALL return an empty list.

#### Scenario: Identifiers only
- **WHEN** `/api/symbols` is requested for a file containing `const x = "x"; // x`
- **THEN** only the declaration `x` is returned, not the string or comment occurrences

#### Scenario: Syntax errors
- **WHEN** the file has a syntax error in one function
- **THEN** identifiers in the rest of the file are still returned

### Requirement: Definition endpoint
The server SHALL provide `GET /api/definition?path=<file>&line=<n>&col=<n>` that resolves the identifier at that 1-based position to a definition and responds with JSON `{ name, path, line, column }` where `path` is relative to the root.

#### Scenario: Resolved
- **WHEN** a request points at an imported identifier whose declaration exists in a project file
- **THEN** the response is 200 with that file's path and the declaration's line

#### Scenario: Not found
- **WHEN** the position is not an identifier or no definition can be found
- **THEN** the response is 404

### Requirement: Scope-aware resolution
The resolver SHALL resolve an identifier to the binding visible at that position, respecting lexical scope, so a local variable, parameter or inner declaration takes precedence over an outer or imported symbol of the same name.

#### Scenario: Shadowing
- **WHEN** a function parameter `config` shadows a top-level `config` and the parameter is clicked inside the function
- **THEN** the definition is the parameter, not the top-level declaration

#### Scenario: Member access on a namespace import
- **WHEN** `ns.helper` is clicked on `helper` and `ns` is `import * as ns from './util'`
- **THEN** the definition is `helper` in `util`

### Requirement: Import resolution
The resolver SHALL follow import statements, including re-exports and `export *`, to the declaring file for JavaScript/TypeScript (relative specifiers, with extension and `index` probing), Python (`import`/`from ... import`, relative and project-root modules) and Rust (`use`, `mod`, `crate::`, `self::`, `super::`).

#### Scenario: TypeScript relative import
- **WHEN** `import { Foo } from './foo'` is clicked and `./foo.ts` declares `Foo`
- **THEN** the definition is `foo.ts` at the line declaring `Foo`

#### Scenario: Re-export
- **WHEN** an imported name is re-exported by an intermediate `index.ts`
- **THEN** the definition is the original declaration, not the re-export line

#### Scenario: Python from-import
- **WHEN** `from pkg.util import helper` is clicked on `helper` and `pkg/util.py` defines `def helper`
- **THEN** the definition is `pkg/util.py` at that line

#### Scenario: Rust use
- **WHEN** `use crate::config::Settings;` is clicked on `Settings` and `src/config.rs` declares `struct Settings`
- **THEN** the definition is `src/config.rs` at that line

### Requirement: Confinement
The endpoint SHALL apply the same root confinement, Host check and method rules as `/api/file`, and SHALL never return a path outside the root.

#### Scenario: Traversal
- **WHEN** the requested path or an import specifier resolves outside the root
- **THEN** the request is rejected (403) or yields no result (404) and no outside file is read

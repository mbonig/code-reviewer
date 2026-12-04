# symbol-search-api Specification

## Purpose
TBD - created by archiving change add-search-anywhere. Update Purpose after archive.
## Requirements
### Requirement: Search endpoint
The server SHALL expose `GET /api/search?q=<query>` returning JSON with matching `files` (name, path) and `symbols` (name, kind, path, line, offset), ranked with exact matches before prefix, substring and fuzzy matches, and limited to a bounded number of results. An empty query SHALL return empty lists.

#### Scenario: File name match
- **WHEN** a client requests `/api/search?q=server`
- **THEN** the response `files` include files whose names match "server", best matches first

#### Scenario: Symbol match
- **WHEN** a client requests a query equal to the name of a function declared in a supported-language file
- **THEN** the response `symbols` include an entry with that name, its kind, file path, line and offset

### Requirement: Search is confined and bounded
Search SHALL only return paths inside the served root, SHALL NOT follow symlinks that leave the root, and SHALL skip `node_modules` and dot-directories. The number of files visited and the size of files parsed SHALL be bounded.

#### Scenario: Ignored directories
- **WHEN** a matching file exists only under `node_modules`
- **THEN** it is not returned

#### Scenario: Symlink escape
- **WHEN** a symlink inside the root points outside it
- **THEN** nothing beneath it is returned

### Requirement: Symbol index is cached
Declarations parsed from a file SHALL be cached keyed by modification time and size, so repeated searches do not reparse unchanged files, and edits invalidate the entry. While symbol indexing is incomplete the response SHALL include `indexing: true`.

#### Scenario: Edited file reindexed
- **WHEN** a file gains a new function and a later search is made for it
- **THEN** the new function is returned


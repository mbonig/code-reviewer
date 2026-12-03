## ADDED Requirements

### Requirement: File content endpoint
The server SHALL provide `GET /api/file?path=<relative>` returning the text content of a file under the root as JSON containing `name`, `path`, `size` and `content`.

#### Scenario: Read a file
- **WHEN** a client requests `/api/file?path=src/x.js` for an existing text file under the root
- **THEN** the response is 200 JSON with that file's name, relative path, size in bytes and UTF-8 content

### Requirement: Root-confined reads
The file endpoint SHALL only return files inside the root directory, following the same rules as the tree endpoint.

#### Scenario: Path traversal
- **WHEN** a client requests `/api/file?path=../secret.txt`
- **THEN** the server responds 403 and returns no content

#### Scenario: Symlink escape
- **WHEN** the requested path is a symlink resolving to a file outside the root
- **THEN** the server responds 403 and returns no content

#### Scenario: Foreign host header
- **WHEN** the request's Host header is not a loopback host
- **THEN** the server responds 403

### Requirement: Error responses
The file endpoint SHALL return distinct error statuses for missing paths, directories, oversized files and binary files.

#### Scenario: Missing file
- **WHEN** the path does not exist
- **THEN** the server responds 404

#### Scenario: Directory path
- **WHEN** the path is a directory
- **THEN** the server responds 400

#### Scenario: Oversized file
- **WHEN** the file is larger than 1 MB
- **THEN** the server responds 413 and does not read the whole file into the response

#### Scenario: Binary file
- **WHEN** the file contains NUL bytes
- **THEN** the server responds 415

## ADDED Requirements

### Requirement: Load workspace
`GET /api/workspace` SHALL return the contents of `.code-reviewer/workspace.json` as JSON. If the file does not exist, it SHALL return an empty workspace (`{"version":1,"windows":[]}`) with status 200.

#### Scenario: File exists
- **WHEN** the file exists and is valid
- **THEN** the response is 200 with its JSON contents

#### Scenario: File missing
- **WHEN** the file does not exist
- **THEN** the response is 200 with an empty workspace

#### Scenario: File corrupt
- **WHEN** the file exists but is not valid JSON or fails validation
- **THEN** the response is 200 with an empty workspace and the file is left untouched until the next save

### Requirement: Save workspace
`PUT /api/workspace` SHALL validate the JSON body and write it to `.code-reviewer/workspace.json`. The write SHALL be atomic (write to a temporary file in the same directory, then rename).

#### Scenario: Valid save
- **WHEN** a valid workspace body is sent
- **THEN** the response is 204 and the file contains the pretty-printed body

#### Scenario: Invalid body
- **WHEN** the body is not valid JSON, lacks a `windows` array, or has an entry with a non-string `path` or non-finite numeric geometry or scroll offsets
- **THEN** the response is 400 and the file is unchanged

#### Scenario: Oversized body
- **WHEN** the body exceeds 1 MiB
- **THEN** the response is 413 and the file is unchanged

### Requirement: Write protection
`PUT` SHALL be accepted only on `/api/workspace`, only with a loopback `Host`, and only when the request has `Content-Type: application/json` and any `Origin` header matches the request host. All other `PUT`/`POST` requests SHALL continue to receive 405.

#### Scenario: Cross-origin write
- **WHEN** a `PUT /api/workspace` arrives with an `Origin` that differs from the server's host
- **THEN** the response is 403 and nothing is written

#### Scenario: Other path
- **WHEN** a `PUT /api/file` is sent
- **THEN** the response is 405

### Requirement: Path confinement
The server SHALL write only to `.code-reviewer/workspace.json` under the served root and SHALL refuse to write if `.code-reviewer` is a symlink resolving outside the root.

#### Scenario: Symlinked config directory
- **WHEN** `.code-reviewer` is a symlink to a directory outside the root
- **THEN** the save fails with 403

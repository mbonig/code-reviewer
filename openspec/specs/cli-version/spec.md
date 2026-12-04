# cli-version Specification

## Purpose
Let users query the installed CLI version via `--version` / `-v`.

## Requirements
### Requirement: CLI reports its version
The CLI SHALL print the installed package version, as recorded in `package.json`, followed by a newline to stdout and exit with code 0 when invoked with `--version` or `-v`. It SHALL NOT start the server, open a browser, or validate the directory argument.

#### Scenario: Long flag
- **WHEN** the user runs `code-reviewer --version`
- **THEN** stdout contains only the package version and the process exits with code 0

#### Scenario: Short flag
- **WHEN** the user runs `code-reviewer -v`
- **THEN** the same output is printed and the process exits with code 0

#### Scenario: Combined with other arguments
- **WHEN** the user runs `code-reviewer /nonexistent --version`
- **THEN** the version is printed, exit code is 0, and no "Directory not found" error occurs

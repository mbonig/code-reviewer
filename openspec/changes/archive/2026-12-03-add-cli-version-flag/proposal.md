## Why

The `code-reviewer` CLI has no way to report which version is installed. Users and bug reports can't tell which release they're running without inspecting `package.json` in `node_modules`. Today `--version` fails with "Unknown option".

## What Changes

- Add `--version` (and `-v`) flag to the CLI that prints the package version from `package.json` and exits with code 0, without starting the server or opening a browser.
- The flag takes effect before directory validation, so it works from any directory and alongside other arguments.

## Capabilities

### New Capabilities
- `cli-version`: CLI reports its installed version via `--version` / `-v`.

### Modified Capabilities

## Impact

- `bin/code-reviewer.js`: argument parsing.
- `test/`: new test spawning the CLI.
- `README.md`: document the flag.
- No new dependencies.

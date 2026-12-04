## Context

`bin/code-reviewer.js` hand-parses `process.argv` in a single loop and rejects unknown dash-prefixed options. The package is ESM, `engines.node >=18`, and ships `bin`, `src`, `public` plus `package.json` (always included by npm).

## Goals / Non-Goals

**Goals:**
- `code-reviewer --version` / `-v` prints the version and exits 0 without side effects.

**Non-Goals:**
- Adding `--help`, an argument-parsing library, or update checks.

## Decisions

- **Read version from `package.json` at runtime** via `fs.readFileSync(new URL('../package.json', import.meta.url))` + `JSON.parse`. Alternative: `import ... with { type: 'json' }` — rejected because JSON import attributes aren't stable on all Node 18 releases.
- **Handle the flag inside the existing arg loop, exiting immediately** on `--version`/`-v`, so it wins over other arguments and runs before directory validation and server start. Output is just the bare version string plus newline (e.g. `0.1.0`), easy to script against.
- **Test by spawning the CLI** with `node bin/code-reviewer.js --version` and comparing stdout to `package.json`'s version.

## Risks / Trade-offs

- [`-v` may be expected by some to mean "verbose"] → No verbose mode exists; `-v` is the common convention for version in small CLIs.
- [Unknown args earlier in the list error before reaching `--version`] → Acceptable; loop order is left-to-right.

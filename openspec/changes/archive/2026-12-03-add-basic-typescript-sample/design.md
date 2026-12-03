## Context

The app is a local web UI for browsing code with tree-sitter symbol navigation. Testing cross-file symbol navigation needs a trivially small TypeScript fixture with imports across files.

## Goals / Non-Goals

**Goals:**
- Three small files showing: an imported const, an imported function, and a call using both.
- Runnable/valid TypeScript with no dependencies or build step.

**Non-Goals:**
- No tsconfig, tests, or build tooling for the samples.
- Not shipped in the npm package.

## Decisions

- **Separate files** (`constants.ts`, `greet.ts`, `main.ts`) rather than one file, so that clicking an imported symbol navigates to a declaration in another file. Alternative: a single file, which wouldn't exercise cross-file imports.
- **Relative imports with `.ts` extensions** (`./constants.ts`), which work with Node's type stripping and keep paths explicit.
- **Plain, explicit types** on the function signature so the file has varied syntax nodes (type annotations, template literal) without added complexity.

## Risks / Trade-offs

- [Extension-suffixed imports require `allowImportingTsExtensions` under `tsc`] → No tsconfig is provided; the sample targets viewing and Node's native TS execution.

# sample-typescript-module Specification

## Requirements

### Requirement: Sample TypeScript module exists
The repository SHALL contain a `samples/` directory holding a minimal TypeScript module that imports an exported constant and an exported function from separate files, and calls the function passing the constant.

#### Scenario: Files present
- **WHEN** a user opens the `samples/` directory
- **THEN** it contains `constants.ts` exporting a const, `greet.ts` exporting a function, and `main.ts` importing both

#### Scenario: Function called with imported constant
- **WHEN** `samples/main.ts` is executed
- **THEN** it calls the imported function with the imported constant as its argument and logs the result

### Requirement: Sample has no dependencies
The sample module SHALL NOT depend on any third-party package or build configuration.

#### Scenario: Run directly
- **WHEN** a user runs `node samples/main.ts` on a Node version supporting TypeScript type stripping
- **THEN** it runs without installing anything else

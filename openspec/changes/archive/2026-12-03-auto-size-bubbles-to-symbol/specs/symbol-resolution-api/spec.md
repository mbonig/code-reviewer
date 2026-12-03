## ADDED Requirements

### Requirement: Declaration extent in definition response
The `/api/definition` response SHALL include `declStart` and `declEnd` (0-based character offsets, end exclusive) and `declStartLine` and `declEndLine` (1-based, inclusive) describing the full declaration that contains the resolved identifier, such as an entire function, class, `const` statement, type alias, or struct, including an enclosing `export` or decorator wrapper but not preceding comments. When the resolved binding has no enclosing declaration statement (for example a function parameter), the extent SHALL be the line containing the identifier. When the definition is a whole module, the extent SHALL cover the whole file.

#### Scenario: Exported function
- **WHEN** the definition resolves to `someFunc` in `export function someFunc(a) {\n  return a;\n}`
- **THEN** `declStartLine` is the line of `export` and `declEndLine` is the line of the closing `}`

#### Scenario: Const declaration
- **WHEN** the definition resolves to `x` in `const x = {\n  a: 1,\n};`
- **THEN** the extent spans from `const` through `;`

#### Scenario: Parameter
- **WHEN** the definition resolves to a function parameter
- **THEN** the extent is that parameter's line only

#### Scenario: Python decorated function
- **WHEN** the definition resolves to a function with a decorator
- **THEN** the extent starts at the decorator line and ends at the function's last line

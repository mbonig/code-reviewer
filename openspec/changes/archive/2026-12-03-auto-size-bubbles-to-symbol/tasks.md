## 1. Server: declaration extent

- [x] 1.1 In `src/symbols/index.js`, add a helper that climbs from a binding identifier to its enclosing declaration statement (including `export_statement`, `decorated_definition` wrappers) and falls back to the identifier's line
- [x] 1.2 Add per-adapter hooks/node-type sets in `typescript.js`, `python.js`, `rust.js` as needed
- [x] 1.3 Return `declStart`, `declEnd`, `declStartLine`, `declEndLine` from `findDefinition` (whole file for module results)
- [x] 1.4 Add server tests for exported function, const, class method, parameter, Python decorated function, Rust struct/fn, module target

## 2. Client: sizing

- [x] 2.1 Add `computeSize` to `public/placement.js` (600px width cap, canvas-based height cap, scrollbar allowances, small-size floors) with unit tests
- [x] 2.2 Add a range-measurement helper in `public/symbols.js` returning first-line top, last-line bottom and widest-line extent for an offset range
- [x] 2.3 Update `openDefinition` in `public/windows.js` to size the window from the measured extent, set `scrollTop` to the declaration's first line and `scrollLeft` to 0, and align the first line with the clicked symbol (clamp at canvas top)
- [x] 2.4 Relax the window's minimum width/height for the initial computed size while keeping the 200×120 minimum for manual resize
- [x] 2.5 Remove the now-unneeded "scroll past the end" padding path from placement if no longer reachable

## 3. Verification

- [x] 3.1 Manually verify a three-line function shows exactly those lines, a long-line declaration is 600px wide with horizontal scroll, a 500-line declaration is capped, and a one-line `const` shows one line
- [x] 3.2 Verify persistence: reload restores size, position and scroll without recompute
- [x] 3.3 Verify tree-opened windows and already-open reuse are unchanged

## 1. Geometry

- [x] 1.1 Make `linkEndpoints` return `bx1`/`bx2` (window border X on each end's exit side)
- [x] 1.2 Rewrite `linkPath` as horizontal run, cubic between borders, horizontal run

## 2. Integration

- [x] 2.1 Confirm `connections.js` `write` passes the full endpoint object to `linkPath`; keep gradient on anchors

## 3. Tests

- [x] 3.1 Update `test/connections-geometry.test.js` for `bx1`/`bx2` and the new path shape (starts `M…H`, ends `H` to the anchor)
- [x] 3.2 Run the test suite and manually check lines in the browser (both directions, dragging)

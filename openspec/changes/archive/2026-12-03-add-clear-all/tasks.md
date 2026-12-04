## 1. Window clearing

- [x] 1.1 Extract a shared `closeWindow(key, el)` helper in `public/windows.js` used by the close button
- [x] 1.2 Add exported `clearAll()` that closes all windows (removing links), then calls `syncWatch()` and `save()` once
- [x] 1.3 Confirm late async fills of cleared windows do not re-add elements

## 2. Toolbar

- [x] 2.1 Export `addToolbarButton` from `public/viewport.js`
- [x] 2.2 Register a "Clear" button in `public/app.js` that confirms (skipped when no windows) and calls `clearAll()`
- [x] 2.3 Add a Ctrl/Cmd-Shift-A `keydown` listener in `public/app.js` (ignored in text inputs, `preventDefault`) running the same confirm-then-clear flow; mention it in the button tooltip
- [x] 2.4 Style the button if needed in `public/styles.css`

## 3. Verify

- [x] 3.1 Manually verify clear, shortcut, native Ctrl/Cmd-A, cancel, empty canvas, and reload persistence
- [x] 3.2 Run `npm test`

## 1. Gutter

- [x] 1.1 Add `public/line-numbers.js` exporting `lineNumbers(text)`, with unit tests in `test/line-numbers.test.js`
- [x] 1.2 Create a `.gutter` span before `<code>` in each window in `public/windows.js`
- [x] 1.3 Fill the gutter when a file loads or reloads, and clear it when the window shows an error
- [x] 1.4 Style the gutter in `public/styles.css`: aligned with the code, sticky on horizontal scroll, not selectable

## 2. Definition windows

- [x] 2.1 Count the gutter as chrome in `frameDeclaration` so definition windows are not clipped

## 3. Verify

- [x] 3.1 Browser check (headless Chrome): numbers level with code lines, gutter fixed during horizontal scroll, definition window starts at the declaration's real line and is not clipped
- [x] 3.2 Run `npm test`

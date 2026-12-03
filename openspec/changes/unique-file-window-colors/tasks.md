## 1. Implementation

- [x] 1.1 Add `pathColor(path)` helper (hash → `hsl(hue 70% 50%)`) in `public/windows.js`
- [x] 1.2 Set `--window-color` on each window element in `openFile`
- [x] 1.3 Add `border: 3px solid var(--window-color)` and `box-sizing: border-box` to `.window` in `public/styles.css`

## 2. Verification

- [x] 2.1 Unit test that `pathColor` is deterministic and differs for different paths
- [x] 2.2 Manually verify borders, reopen stability, and that window size/drag/resize still behave

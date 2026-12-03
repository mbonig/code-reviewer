## 1. Window bookkeeping

- [x] 1.1 Key symbol-opened windows uniquely (per window id) in `public/windows.js`
- [x] 1.2 Make `openFile` (tree) find an existing window by `dataset.path` rather than key
- [x] 1.3 Use the unique-key helper in `restoreWindows` so duplicate paths restore

## 2. Symbol click

- [x] 2.1 Remove the reuse branch in `openDefinition` and the unused `scrollTo`
- [x] 2.2 Verify closing one of several same-file windows removes only that window

## 3. Verify

- [x] 3.1 Update tests/README for new behavior; run `npm test`
- [x] 3.2 Manually confirm repeated clicks open new windows and layout persists across reload

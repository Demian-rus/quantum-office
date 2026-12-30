# INK 01: handwriting and construction workspace

Base: `27fe7f9ee62e3cce90be65a24269b79388cbe804` (PS04). This is an ordinary HTML development candidate, not an installed update or new version. The user-facing installed 0.4.20 and its data must not be used for testing.

## Design and engineering invariants

- The teacher writes on the solution sheet, not on application chrome. The horizontal pen tray is the default after comparing two actual configurations. Selection, favorite pen shortcut, eraser, Undo and Insert remain visible at ordinary and compact widths. Left-hand, pin, drag and hide/restore are view preferences only. The sheet geometry/zoom is not altered to make a panel comparison look better. Wide inspector takes free space outside the paper; compact inspector is explicitly opened/closed.
- Screens and publication use the same document-coordinate model. The first condition is protected. Paper guide display and publication are distinct; existing stored paper/stroke settings must not be silently rewritten when opened. Exports must omit editing handles and UI.
- Formula smoothing is an optional capture-time profile, not a destructive reinterpretation of old strokes; preserve endpoints, sharp vertices, short marks and independent contacts. Default pen pressure modes and non-pen input remain available. Record input samples separately from DOM updates. Measurements of synthetic event-to-preview mutation are not hardware pen latency.
- The insert library has independent keyboard-accessible favorites and direct model insertion. Geometry is editable; its typed construction is not an image pasted onto the sheet. Snap is explicit and applies to construction only. Exact rule-dependent geometry follows its model parameters. Keep Undo/Redo as a single transaction and leave original shapes, illustration, condition and ink independent.
- `QW_SOLIDS` remains the historical 12-model registry for legacy code; `QW_SOLIDS_ALL` adds 4 spatial models without changing the existing IDs. Native Ink keeps a planar placement frame separate from projection and solid parameters. Unsupported operations do not appear as active commands.
- Both standalone `QO_INK_EDITOR_HTML` and `dist-native/ink.html` are built from the same common sources; use real Bank and Studio host entry paths. For native validation changes, test the exact predicates and reject invalid geometry before writing; no claim that browser transport equals installed native WebView2.

## Reproduction

`npm run check` is the established suite; new route harnesses use disposable browser contexts. Tests in `tests/ink01-*` contain synthetic values only. `tests/ink01-fixture.cjs` reconstructs condition №1498 and its original-style polygon without reading the owner's bank. Example `node tests/ink01-demo.cjs <demo.html> <result.json>`. DEMO is a separate namespace and a different artifact from ordinary; its six routes are intentionally absent in the normal build. Review evidence is delivered separately, outside Git.

Physical stylus acceptance remains a manual owner check. This task must not be used to change the installed application, OS input configuration or GitHub.
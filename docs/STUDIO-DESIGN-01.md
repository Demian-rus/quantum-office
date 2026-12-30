# STUDIO DESIGN 01

Local integration branch `codex/studio-design-01`, accepted starting point WORKFLOW 01.1, commit `858879076ed80eeea078baa9323ab6064149c4e7`.

This stage unifies the Studio catalog, the four textual authoring types and handwriting. It does not change the stored QMATERIAL format, installed application version, or release procedure. New controls must satisfy [UI Quality Standard, §16](../UI-QUALITY-STANDARD.md#16-studio-design-01---one-visual-language-actual-command-geometry).

- Content navigation stays left; contextual typing and object commands/properties are available at right; the short top row retains primary commands. Responsive wrapping and explicit width preferences protect the material area. Catalog actions are visible, and the same template sources create thumbnails and editable copies.
- Preserve separation between view-only choices and edits, recovery and confirmed saving, document content and interface typography, and teacher notes and clean published material.
- Tests: `npm test && npm run build`; use the relevant `tests/sd01-*.cjs` scripts with the exact ordinary build and a new evidence directory, and `tests/sd01-demo.cjs` with demo.html, ordinary.html, new evidence directory. The demo is generated only by `node scripts/build-sd01-demo.mjs ordinary.html demo.html`; its namespace and five editable fixtures must never be embedded in the ordinary/native bundle.
- The independent comparison, initial failures and corrections, browser measurements, native fixture records, patch, and limitations are in `VALIDATION/STUDIO-DESIGN-01/DELIVERY/Quantum-Office-SD01-REVIEW.zip` beside `Quantum-Office-SD01-DEMO.html`. This is a local review candidate, not permission to install or publish. System Windows chooser, physical stylus and printer remain distinct from browser/hidden WebView2 tests.

# EXAM-01 — reviewed historical baseline deltas

Historical checkout remains f2d1432c3134b605a549c91acd4950ef959a7f36 (0.4.3).
Evidence: https://github.com/Demian-rus/quantum-office/actions/runs/49162307066/artifacts/16696751128
Current fixture HEAD: 8ca97da23fddb25fc725086adea5f5b8bedfe681.
Independent extraction and 72 dpi pixel comparison using PyMuPDF 1.26.7; the CI currently pins 1.26.6. A renderer mismatch is a failure, not an automatic update.

* Practice sheet p1 and theory notes pp2–4: exact match (words, positions, raster).
* Practice sheet p2: 373 changed pixels, only support hatching. Old qwDiagramSVG ground branch in src/core/work-content.js used literal #777777; current branch uses the object's shared stroke (default #222222), retaining width 1.1 and geometry. This is the darker support hatching, not a global recoloring of other figures. Preserve that existing behavior and pin its small crop. All words and all other pixels must match. This does not constitute a survey of all scientific figures.
* Historical text key pp1–2: six plain bold ordinals gain dots; removing the decorative frame changes vertical placement of following solution blocks. All 309 extracted words agree except the six approved ordinal tokens. The surrounding pixels and word positions match. Pin exact changed crops (60,821 and 12,626 changed pixels); do not substitute a new complete reference.
* Theory notes p1: 2,347 changed pixels in the acceleration/omega block. The word “пружинной” moves to the preceding line; whitespace in the inline formula changes. Non-whitespace text/formula tokens are identical, the surrounding block and page are identical, and the visual crop retains the root and other math content, with no overflow. Treat this observed reflow as acceptable for this fixture only. Exact underlying math spacing change has not been bisected. Pin exact crop, not a general tolerance for formula reflow.
* All 8 pages are visited, with failures collected and nonzero exit; no ignored rectangles, fuzzy tolerance, auto-regeneration or blanket update. Both historical and reviewed crop digests are checked, and unchanged areas compare directly.

The historic text-key scenario in scripts/editor01-export.cjs intentionally prints text answers, solutions and rubrics. It is not the teacher Ink publisher. Existing PRODUCT-QUALITY-01B's real teacher/student preview and exported-document checks now also seed a distinct criteria sentinel alongside the answer and comment sentinels. Any appearance of those text fields remains a failure. No application publisher styles were changed in this commit.

## 0.4.22 synchronization — reviewed theory notes p2

Actual Linux CI artifact 18258466661 (run 52792175380, commit 10bc9b0715e15d6bb874cf7378ae44079e7c6f4d): the only newly changed page is theory-notes.pdf p2, 5,428 pixels, bounds [106,346,524,377). Visual comparison confirms two frequency subscripts (Cyrillic kad) are compact instead of widely separated letter-by-letter. The consecutive prose moves left by the corresponding 16.25 pt, with no change in line breaks, formula tokens or page geometry. The formula is more readable. Strict non-whitespace text equality, word positions outside [93,340,528,380), exact raster outside it, and both crop digests are retained. The other seven pages passed the existing strict checks. This pins one reviewed visual correction rather than broadening tolerance or replacing a baseline. No publisher source changes for this delta.

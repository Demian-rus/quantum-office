# Quantum Design 01: independent acceptance

## Run on a clean profile
Node 22+, repository Playwright, Chromium or installed Edge. From the repository root:

    npm ci
    npx playwright install chromium
    npm run build
    npm test
    node scripts/design-visual.cjs --html=dist/index.html --out=../qd01-before
    node scripts/design-visual.cjs --html=dist/index.html --out=../qd01-after --compare=../qd01-before/report.json --strict

Run the first command on the previously accepted GLOBAL REPAIR checkout with this same harness (copy only the harness; do not use the design artifact for before pictures), and run the second on the design branch. Each evidence directory must be new or empty. On Windows choose installed Edge with --channel=msedge or --chromium=C:\path\to\chrome.exe. This tests browser Chromium/Edge, not the native executable. --smoke runs 1920×1080 at 100% in both themes. --modules=studio,photo,equation,ink selects sensitive flows. --shots=all captures every completed state; representative (default) captures every module in both themes at 1920×1080 100%, while all 40 size/DPI/theme combinations are still measured. --shots=none suppresses pictures.

## What counts as evidence
The harness serves exactly the supplied built HTML on an ephemeral loopback origin. It allows only that document, the empty favicon and embedded data/blob URLs; external resource requests are recorded and rejected. Each module/state has a fresh ephemeral context, no user profile, no account, downloads or native dialogs. The Ink view seeds a synthetic local task, opens the production iframe and waits for its real toolbar. Other views use the launcher or production route/dialog where supported. DeviceScaleFactor AND CSS viewport are set: 3840×2160 physical at 200% is 1920×1080 CSS, DPR=2, not a 3840×2160 layout with denser pixels.

report.json records HTML content hash, time, platform, browser version, module, viewport, DPI, theme, failures and PNG checksums; a screenshot is only registered after actual page.screenshot returns. checkpoint.json is partial, never final. Empty/mismatching comparison matrices, unavailable browser/asset, blocked requests, page failures and launch failures are not passes. Pair pictures by identical state ID; inspect differences at 100% image scale, not just downscaled thumbnails. Use --strict to fail on newly counted findings (or all when no baseline). This is not a perceptual pixel-diff gate. A pass of existing test files does not establish a visual pass.

## Measurements and limitations
Checks rendered controls for off-screen or overlapped centers, clipped labels, small pointer targets, empty/absent icon candidates, initial focus traversal, live Chromium accessibility-tree control names, root overflow, and width drift after resize/restore. Reports actual DOM for embedded frames; root AX summary is not a complete native UIA/iframe tree. The contrast sampler compares opaque solid foreground/background pairs only; gradients, translucent layers, imagery, mathematical glyph appearance, hover/pressed/disabled distinctions and actual readability require inspecting the real screenshots. Some scroll/overlay/intentional compact controls need manual triage. The fixture scans reachable default surfaces, not every dropdown; route initialization may use production programmatic navigation. Keyboard probes use Tab/Shift+Tab; check hotkeys and modal Escape/focus return manually and with existing regression suites. Execute the complete teacher edit/save/reopen, Ink, formula, shortcut, dialog and accessibility workflows on a disposable installed Windows/WebView2 profile; native DPI, narration, printing and UIA are separate claims.

The checked-in baseline manifest contains the names and aggregate normalized-content SHA-256 of every pre-design Node suite. New tests are permitted; deleting or weakening an existing one fails the invariant. Immutable IDs and key-path markers are static tripwires only, not behavioral certification.

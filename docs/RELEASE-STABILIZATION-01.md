# RELEASE-STABILIZATION-01 — candidate 0.4.17

Scope: accepted 3ca4c46c5defbb22f9e999c5967aa165c8e28f4a. STORAGE-SCALE-01B, STORAGE-INTEGRATION-01 and PDF-SCALE-01 CLOSED. Version stays 0.4.16; no setup, release, version bump or owner profile access. No more scale research.

## Exact future delivery contract

The accepted native integration is opt-in: build frontend using npm ci / npm run build, native icon, then cargo build --locked --features tauri/custom-protocol,storage-integration. It is not equivalent to a default Cargo/Tauri build. The overlay deliberately disables bundling and pre-created windows; startup owns the original com.quantumoffice.desktop path before verified migration. Browser candidate uses QO_STORAGE_INTEGRATION_BUILD=1 npm run build and the generated Quantum-Office-Storage-Integration.html, not the ordinary HTML. Keep origin/profile stable; never use Storage Trial as release. Verify feature activation (compactRecovery, binaryInk, archiveEnabled, indexedInkCatalogue all true) and schema 4 / 30 fences. The native overlay title is still 0.4.16 and bundle.active=false intentionally; the future authorized version/packaging change must synchronize metadata and keep deferred window creation, explicitly enable production feature, and verify actual packaged binary configuration. No installer is built in this stage.

## Upgrade and rollback safety gate

Actual released source is 6364f9fc3029cc53d959e3cdc2465296e9571303, distinct from the earlier developmental 0.4.16 fixture. Native candidate smoke builds that source and the accepted candidate, uses a disposable hosted Windows profile and the same executable path, verifies a cold copy of both APPDATA and LOCALAPPDATA trees plus independent SQLite integrity, then simulates binary replacement. This does not claim NSIS upgrade or actual installed release binary checksum equivalence. Prior accepted migration/fence/crash/space/ZIP64 evidence is retained, not repeated. Test checks legacy Ink, Studio materials and directory, draft values and settings, new bank edit, scientific graph, real Ink stroke, pair print handoff and backup. OS print dialog/file chooser not automated; archive uses the runner-only selection capability. Restart checks saved data. No owner profile.

Future installer must close old processes and WebView2, require verified cold copy of both profile trees, replace old executable/shortcuts without side-by-side launches, preserve both paths/identifier, prevent downgrade into live v4, and never auto-start old EXE on failure. Bank v4 fences do not cover Studio or shared drafts. Rollback only by restoring BOTH verified compatible pre-upgrade trees while closed, retaining the new trees separately. Verify actual authorized NSIS update and rollback on a synthetic standard account before release; do not claim installed upgrade already tested. No new workspace migrations. ILLUSTRATION-LIBRARY-01 remains after stabilization.

## Future version changes

- Safe SQLite v4 and IndexedDB v6 transition, independent protective copies, durable migration journals, persistent old-writer fence, compact protected drafts, binary resources, indexed catalogue and ZIP64 archive/restore.
- Accepted bank/editor/publisher integration, preserved historical Ink, normal bold numbering, student and teacher separation, max 500 physical pages, single-pass historical profile selection, one teacher preparation per pair, progress and cancellation.
- Existing Studio, material, shared draft and settings storage retained.

Final smoke and CI evidence pending.

## Concrete defects found in release stabilization

1. The actual released HTML has IndexedDB v4 (not v5). Reuse the normal additive v5 initializer, then the accepted verified v5->v6 migration; reject a v4 root with an existing migration journal. No new schema or workspace migration. Actual released HTML compatibility smoke added.
2. Cold profile backup verification left the last SQLite connection open: the Python Connection context manager commits/rolls back but does not close it. Windows rejected deletion of the disposable verifier with WinError 32 (native CI 49595079447). Use contextlib.closing for deterministic handle release. No change to backup content or live storage.

# ILLUSTRATION-LIBRARY-01 — candidate

Base: accepted stabilization 4d0cf6bbee22500999235d47bd176fa81f6c8367, Issue #167. Version 0.4.16 unchanged; 0.4.17 packaging deferred until architect/owner acceptance. Branch codex/illustration-library-01 isolates the new feature from accepted stabilization. No owner profile, installer, publisher or storage-scale changes.

## Model and storage

Independent scientific illustrations are revisioned `quantum-office-material` v1 documents in the existing Studio document store (native materials SQLite; browser materials IndexedDB). New additive type `illustration` has exactly one canonical scientific graph or diagram, editable using the common scientific editor. Geometry and 3D drawings are diagram models. Original model content, topic, title, tags, source, favorite, deletion flag and SHA-256 identity are persisted. No new database or schema migration; bank SQLite v4 and IndexedDB v6 are unchanged. Studio's own list and snapshot remain scoped to ordinary materials, so illustration count does not consume the existing Studio archive limit.

The deterministic origin hash deduplicates exact validated models across historical primary and gallery figures. Current model hash also reserves equivalent models after a library edit. A new task or existing task receives an independent validated deep copy with a new gallery ID; no live links or edits to historical Ink. On successful task save the current scientific figures are indexed. Opening the catalogue first displays persisted records; a separate asynchronous synchronization scans bank pages without raster hydration and existing Studio material records one at a time. This discovers legacy/imported tasks and Studio graph/diagram models without a new store. Status remains visible while previously saved figures can be used. Insert-only writes never replace a user-edited record. A failed secondary index write does not roll back an already committed task; the catalogue can be refreshed. For equal models the first captured metadata is kept and can be edited. Deletion is a durable tombstone; it prevents old source tasks from reintroducing a deleted entry and does not delete task or Ink resources.

Scope: editable vector science from bank tasks, Studio documents and standalone scientific editors. Studio extraction traverses existing graph/diagram items (including row/carousel members) through the material list/get interface; the copied model is validated and deduplicated, the original document is not written. Generic raster attachments and raster annotation layers are not captured. Studio is not redesigned. The archive uses the existing checked QMCATALOG v2 contract with an additive illustration record type. It contains independent models, metadata and tombstones; restored into a separate profile without the source bank. Existing IDs are never replaced on restore. Existing QMCATALOG limit (2000 records and 128 MiB) applies to every archive. The library menu exports either all records, the selected active records, or one ID-sorted part of up to 100 records (including tombstones). Export every part while the catalogue composition remains unchanged for a complete segmented backup; restore each QMCATALOG using the existing insert-only verifier. Task-bank backups and illustration-library backups are separate operations. Older versions without the additive type cannot open the library archive.

## UI

Separate shell workspace, paged visual catalogue, title/topic/tag search, graph/diagram filter, favorites, checkbox multiselect, create graph/scheme/geometry, double-click editing, metadata editing, logical deletion, create task, library picker inside the existing task editor. New tasks use the normal bank editor; insertion uses the existing illustration transaction and undo history. Returning to the catalogue preserves filters and selection.

## Acceptance

The dedicated Illustration library 01 workflow builds with QO_STORAGE_INTEGRATION_BUILD=1, runs synthetic Chromium acceptance in disposable profiles, tests scoped native material storage, and launches the actual production-integration debug executable with WebView2 IPC on a guarded disposable Windows runner. The browser test checks two saved historical Ink revisions and their layout/strokes before and after library edits/deletion, actual standalone diagram drawing, and the catalogue with deliberately delayed synchronization. No release or installer. The successful browser artifact contains the actual integration HTML and a synthetic QMCATALOG backup; open in a separate disposable browser profile, choose «Банк иллюстраций» → «Резервные копии» → «Восстановить из копии». Do not use the owner's active profile for acceptance. The initial candidate is not an accepted release until these tests and the owner UX review pass.

## Practical acceptance package

Extract the trial artifact into a new directory. On Windows, run from that directory:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-illustration-trial.ps1
```

The script requires Python and Edge, copies only the trial HTML into a new temporary directory, starts loopback HTTP and opens a separate Edge user-data directory. It does not open the normal profile. In the trial, use the library's restore command to choose `evidence/illustration-library01/Quantum-Office-Illustrations.qmcatalog`. Close the trial window, then press Enter in PowerShell to stop the server. The disposable browser profile is retained. The bank is initially empty; create tasks from the restored sample figures. Do not start the native CI script on a personal computer.

The archived synthetic library includes real editable models. No installer/version change or merge is permitted before the owner's acceptance.

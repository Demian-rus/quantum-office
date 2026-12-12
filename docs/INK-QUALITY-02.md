# INK-QUALITY-02 — proposal for architect review

Status: PROPOSED / storage implementation NOT APPROVED. Base: 72f042315df1fcf3b47eab6a8075f93a79dd4dea. No release/version change.

## Existing contracts and risk

* Ink model v1 pen/marker; v2 adds shape in the ordered page.strokes sequence. InkContract attachment v2 binds generation, task identity, revision, source and publisher layout to SHA-256.
* Browser BankRepository v4 uses assets (PNG/JPEG/WebP, mime:sha256, size, bytes); saveInk currently transacts tasks/meta only. assetDiagnostics traverses task references, not the ink:* historical revisions. SQLite bank.rs has assets and task_assets; its diagnostics deletes assets without task_assets links. A naive image reference would therefore be vulnerable to cleanup.
* Native ink_save currently sets PRAGMA user_version=2. Native and browser validators/backup readers only accept existing versions; extending one side alone is unsafe.
* Verified QWBANK v3 schema 3 includes meta.ink.versions, and QBACKUP v3 embeds the verified bank. Ordinary QWBANK v1/v2/v4 task exchange is not the full solution-history backup. The source/layout witness in existing attachments may itself contain repeated image bytes: preserve legacy bytes/hash exactly; a separate future migration can address historical source duplication.

## Proposed logical model (not yet a persisted schema)

Keep one ordered object sequence and one Notebook history. An image object carries only immutable resource identity and placement:

    { id, tool: "image", resource: { kind: "raster"|"vector", key, sha256, size },
      x, y, width, height, rotation, crop: { left, top, right, bottom } }

x/y are the unrotated visible frame's top-left in mm; width/height positive in mm; rotation degrees about frame center, normalized to [0,360); crop normalized to source [0,1] with left<right and top<bottom. The visible frame aspect equals the cropped source aspect (tolerance specified in validation); scale uniformly about the opposite corner; rotation and crop are non-destructive. An object must intersect its A4 page; clipping/drag bounds are to be explicitly tested and agreed, never silently squash objects. One gesture -> one history entry; copies reference the same immutable resource. Keep paint order including translucent markers. Mixed selection uses conservative bounds + exact rotated-frame intersection; no per-pointer geometry scan.

Proposal: introduce Ink model v3 only on adding an image, retaining v1/v2 readers and exact legacy serialized attachments. Attachment envelope v2 may remain IF all old-reader/native gates and validation paths are proven; otherwise version envelope explicitly and adapt generation checks. No change until review.

## Resources

Raster: reuse the existing assets store/table and MIME+SHA key. Validate PNG/JPEG/WebP bytes, decode safely and check dimensions; preserve original bytes, do not round-trip through Canvas or JPEG. Deduplicate identical bytes across copies, tasks and all solution revisions. No Base64 in persisted image objects. Existing raster input path limits data URL to 6,000,000 chars (~4.5 MB decoded); do not silently raise; expose explicit rejection until screenshot size/decoded pixel budget agreed and load-tested. Staging uses session-local Map of immutable bytes and temporary Blob URLs; release only when unreachable from the active model or Undo/Redo, or on session close. Never fetch remote URLs or execute pasted HTML.

Vector: use immutable validated graph/diagram models, canonical UTF-8 bytes with SHA-256, in a separate typed resource namespace (existing SQLite assets MIME CHECK is raster-only). Do not accept arbitrary SVG files, foreignObject, external URLs, scripts, or stored HTML from imported archives. Reuse Office's graph/diagram renderers, record renderer contract version and source viewBox/aspect. Require a compatible renderer or explicit user-visible incompatibility; do not silently change a frozen diagram under handwriting. Consider validated self-contained vector snapshot with strict allowlist and ID remapping only if renderer replay cannot reproduce layout; architect approval required. Copy the illustration's displayed model, not a live link to task source. For raster copy take displayed rendition; retain original task data untouched. Crop/rotation belong to the copied object only.

## Atomic persistence and GC

* Browser: include tasks/meta/assets and proposed vector store in one readwrite transaction; validate all refs, resource hash/size/decoded metadata, CAS task revision + previous attachment hash, then commit bytes + revision + head together. No orphan on failure. Read/hydrate only referenced bytes, verify before rendering. Keep unchanged resources out of IPC/write payloads when safe, but verify existence under transaction.
* SQLite: propose user_version=3 with explicit older-reader gate and transactional migration; reuse assets, add typed vector table and historical ink resource-reference relation keyed by generation/revision/asset key (NOT cascading from task deletion). Verify foreign keys/checksum and CAS; commit resources and revision together. Confirm IPC limits and avoid re-sending unchanged assets; do not invent large limits. No native migration code in this stage.
* Browser GC must traverse all retained ink revisions (including deleted tasks and detached history); native GC must consult historical reference relation, not task_assets only. Scan/mark/sweep and writes share transactions. Missing/corrupt resource blocks cleanup and restore. Delete an image or task must not delete assets referenced in past revisions; explicit history purge is a separate policy.
* Browser proposed DB version 5 or equivalent fail-closed compatibility gate, verified against old build. No migration of old hashes; do not create empty fallback database on version mismatch.

## Backup / restore

Propose QWBANK v3 schema 4 for archives with image resources, retaining schemas 1–3 exactly. A unique resource manifest/table contains each referenced asset once across all ink revisions; payload bytes encoded once per unique key in portable JSON. Existing portable task records remain compatible (a task may still carry its own raster representation). Future streaming archive work is separate. QBACKUP v3 embeds the new verified bank; old readers must reject schema 4 before any destructive operation. Validate every referenced resource hash, MIME, length, model, identity and history; reject missing, extra/conflicting assets as defined in the final contract. Restore is atomic after complete verification, preserves legacy revisions/hash and historic resources. Standard task-only exchange remains unchanged; do not advertise solution transfer via task-only export. Full backup must contain all retained revisions, even for deleted tasks. Native snapshots and installed rollback must be tested separately.

## UX and publication

Use existing right properties panel (image insert, width/height, rotation, crop, duplicate, front/back; mixed selection controls remain generic). Ctrl+V only image clipboard items, file picker, drag/drop only supported files, copy illustration via explicit context command on condition (primary figure or gallery item id). Drawing tools remain above image hit target; selection tool chooses image frame. No separate editor. Image and ink history is unified. Teacher PDF embeds original raster or vector SVG at physical size and correct layer order. Student PDF must not receive image resources, markup or solution metadata. Preserve marker multiply blending; crop via SVG clip and rotation about center; verify PDF placement and answer layout against transformed extents.

## Acceptance gates

Before persistence changes: architect approves model semantics, resource namespace, schema/compatibility, limits, and rollback plan. Before owner HTML: real integrated browser tests for insert/copy/paste/drop, mixed selection and 400%, resize/rotation/crop, z-order, Undo/Redo, save/reopen, resource dedup, corruption/transaction race, historical GC, QWBANK/QBACKUP roundtrip, teacher/student PDF and before/after performance. Native SQLite migration/restore/GC/old reader and WebView2 tests reported separately; no installer or version change. No owner data used.

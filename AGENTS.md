**REQUIRED FIRST READ: `docs/PROJECT_CONTEXT.md` — product decisions, owner UX feedback, current limitations, future plan and handoff.**

**For local Codex, also read `docs/LOCAL_CODEX_HANDOFF.md` before edits. Use disposable browser profiles and an isolated Windows account/VM for native tests. Do not touch the owner's live databases, integrate lecture PR #158, or start TASK168 without a separate task.**

# Quantum Office engineering rules

Apply [Product Standard 01](docs/PRODUCT_STANDARD_01.md) to every Quantum Office task. For each affected workflow, verify the teacher's full path through editing, saving, returning and reopening, including cancellation and repeated actions. Report technical checks, usability findings, Windows coverage and remaining issues separately.

1. One app, common shell, separate *editor workspaces*; first priority Quantum Sheets. Preserve the launcher and top-level switching.
2. Zero proprietary activation, mandatory cloud accounts or subscriptions. Offline editing is a core requirement.
3. Preserve data and document schema across iterations. Every change touching saving/importing needs round-trip and corruption tests.
4. Do not claim features are implemented before they are proven in actual runtime tests. Do not claim desktop builds are ready merely because Tauri scaffold exists.
5. `npm test` and `npm run build` are the minimum for every change; include Chromium smoke for UI changes.
6. Stop unbounded refactors; one task, one reviewable change, and evidence. Keep GitHub project isolated from Quantum Board and Quantum Portal.
7. Never tell the user their data is safe solely because browser localStorage has an autosave. Recommend explicit file and backup exports until native durable saving passes tests.
8. Never store signing private keys, user documents or credentials in git.

Use the synthetic installed-upgrade workflow for 0.4.8. Keep owner inventories, review sheets, exports, backups and screenshots outside Git and CI artifacts. See [release and recovery](docs/RELEASE-0.4.8.md).

Apply [UI Accessibility Standard 01](docs/UI_ACCESSIBILITY_STANDARD_01.md) to all interface changes. Preserve AutomationIds and verify focus, keyboard, dialogs and editor-specific save/reopen behavior on isolated data.

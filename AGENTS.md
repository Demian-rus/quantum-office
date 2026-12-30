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

Apply [UI Quality Standard](UI-QUALITY-STANDARD.md) to every interface change. Run the applicable real-browser visual checks, inspect actual frames, record evidence, and never approve new screenshot baselines automatically.

Professional design is a separate acceptance criterion. Apply the Design Integration principles in section 4 of UI-QUALITY-STANDARD.md: scenario-first command hierarchy, functional grouping, a dominant work surface, independent visual criticism and a documented refinement iteration. Do not equate passing tests with aesthetic acceptance.
For inspector changes, apply section 5 (DI02 component gate): measure visible control borders on the actual selected object in both Bank and Studio. A computed CSS gap or an unselected scene is not evidence.

Apply section 6 of UI-QUALITY-STANDARD.md when changing command paint. Keep six opt-in command roles on real triggers; preserve route, keyboard and disabled semantics. Scope any exception in its source-owned component. Check the original eleven Creative actions by behaviour **and** visible paint on the real parent surface; hiding them or opening a module without operating its tools is not acceptance.

**Обязательное правило для разработки интерфейса:** перед добавлением любой функции найди в Office существующий аналог её кнопки, поля, иконки, панели и состояния. Примени общие компоненты, семантические токены темы, плотность и правила движения сразу, включая вложенные редакторы. Новый паттерн допустим только с переиспользуемым компонентом, рабочим примером, доступным именем, проверкой состояний и тестом в общей проверке. См. [UI-QUALITY-STANDARD.md, раздел 8](UI-QUALITY-STANDARD.md#di05-component-contract). Для изменённого экрана воспроизведи маршрут на обычном Office, проверь состояние до и после действия; открытый урок не заменяет открытый каталог. Запусти `npm run check` (включает контроль исходников и живого DOM) и соответствующий сценарий. Не переснимай эталон автоматически.

**Independent artistic review for new editor workspaces and panels:** apply UI-QUALITY-STANDARD.md §9. A reviewer who did not implement the evaluated interface must inspect actual baseline, alternative working arrangements when a panel is disputed, and the final ordinary application at full screen and 1:1. Record each returned concern and its recheck. Do not equate passing tests with an artistic verdict, and do not call a substantially rejected or unreviewed interface accepted.

**PS03 component/catalog/preview gate:** apply UI-QUALITY-STANDARD.md §10. Keep icon geometry inside ribbon, measure real caption visibility with Range including motion wrappers, verify nested back state and independent non-mutating font preview; reviewer judges both interface and artwork on exact ordinary independently of owner approval.

**PS04 first-screen and panel-return contract:** apply UI-QUALITY-STANDARD.md §11. Use one service UI family, restore closed panels in one click with full context, verify final sheet fit and actual reference-aligned first screen. A separately accepted ordinary build is not proof of safe Windows update; require isolated native evidence or mark candidate do not install.

**INK 02 workspace, dialog, and pen-profile contract:** apply UI-QUALITY-STANDARD.md §12. Keep workspace panels independent of document zoom; measure fixed dialog transitions and pen-slot isolation against actual old and exact final ordinary/browser/native-ink routes. Never treat a successful build or browser as installed-app or physical-pen verification.

**INK 03 direct shelf and nested editor exit:** apply UI-QUALITY-STANDARD.md section 13. Preserve independent pen profiles, one-level scoped close, parent draft protection and acceptance before closing the editor.

**WORKFLOW 01 return, save and safe-publication contract:** apply UI-QUALITY-STANDARD.md section 14. Verify real same-identity return, distinguish actual write destinations, protect conflict versions and student output, and measure complete ordinary workflows.

**WORKFLOW 01.1 direct Ink Atlas, isolated DEMO and cold Writer return:** apply UI-QUALITY-STANDARD.md §15. Verify actual model insertion, protected identity and no view-only document mutation on real runtime; keep native and hardware limits explicit.

For every new or modified Studio control, panel, route or nested editor follow [UI Quality Standard, §16](UI-QUALITY-STANDARD.md#16-studio-design-01---one-visual-language-actual-command-geometry). Measure actual visible text, edges, targets, spacing, focus and hover at real browser and Office magnification; preserve document typography and semantic behavior. Independently validate the real normal build and record every returned defect and retest. No hidden or inaccessible commands and no claim of completeness based on a single PASS.

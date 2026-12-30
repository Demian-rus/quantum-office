# Инструкция Codex — Quantum Design 01

## Интеграция (не main)
1. Сохранить текущие рабочие изменения и проверить `git status`. Не перезаписывать рабочую ветку и не выполнять force-push.
2. Найти **принятую** GLOBAL REPAIR ревизию `986a06020d9254d0a82522e0965a0a702fdf8d9f`; сверить `git rev-parse HEAD^{tree}` с `1f2bfad2254c65e7c7ec93289c270da4a4b70104`. Если ревизии нет локально/на GitHub, сначала перенести ранее переданный GLOBAL REPAIR пакет патчей на его собственную исходную ревизию по прежней инструкции, либо восстановить его точное дерево из исправленной копии. Не начинать Design от старой ветки GitHub.
3. `git switch -c codex/quantum-design-01` из проверенного дерева. Если ветка уже существует, проверить её исходную ревизию и создать временную acceptance-ветку вместо перезаписи.
4. Распаковать DESIGN patch archive в отдельный каталог. Применить в числовом порядке `git am path/to/patches/*.patch` (в PowerShell передать список через Get-ChildItem/foreach). При конфликте остановиться, проверить дерево/базу и разрешить по смыслу. Контрольная сумма итогового Git-дерева в Build-Manifest.json, SHA коммитов могут различаться при переносе на оригинальный родитель.
5. npm ci; npm test (856/856 ожидается: 828 прежних + 28 новых); npm run build; node scripts/verify-standalone.mjs. Не удалять старые тесты; git diff --check. Файл dist/index.html и Quantum-Office.html должны совпадать. Не переименовывать 0.4.17 в стабильный релиз без согласования.

## Windows и браузер
- Перед переключением ветки снять оригинальный build с принятой GLOBAL REPAIR ревизии и сохранить отдельно. Использовать **один и тот же** актуальный harness `scripts/design-visual.cjs` для обоих HTML.
- npm ci; npx playwright install chromium; при установленном Edge можно добавить --channel=msedge.
- node scripts/design-visual.cjs --html=PATH_TO_BASELINE_HTML --out=../qd01-before --shots=all
- node scripts/design-visual.cjs --html=dist/index.html --out=../qd01-after --shots=all --compare=../qd01-before/report.json --strict
- Дополнительно: node tests/design_studio_browser.cjs; node tests/design05-shell-matrix.cjs; npm run test:stability; npm run test:studio; npm run test:design-system; npm run test:photo-tools; npm run test:creative-tools. Проверить документацию каждого сценария и реальные логи. Не считать пустой отчёт или failedToRun успехом.
- Проверить вручную Windows DPI 100/125/150/200, пять разрешений, светлую/тёмную темы, фокус, hover/pressed/disabled, UI Automation, клавиатуру, рендер STIX, подключение принтера, диалоги сохранения, native WebView2. Проверить обратную совместимость на копиях документов (.qdoc/.qbook/.qstudio/других существующих форматов), полный export/import, восстановление, печать и PNG Studio. Не работать на оригиналах пользовательских файлов.
- Для Windows MSI/NSIS — пользоваться штатным Tauri-процессом и действующими инструкциями репозитория (Rust/MSVC/WebView2). Сначала собрать и локально принять, не публиковать stable. Этот пакет не является установленным Windows-релизом.

## Приёмка
См. VISUAL_DEFECT_REGISTER.md, docs/DESIGN-01-VISUAL-ACCEPTANCE.md, docs/QUANTUM-DESIGN-STUDIO-DEMO.md. Фактические скриншоты до/после и JSON должны привязываться к SHA артефакта. При недоступном движке отметить BLOCKED. Не использовать генерацию изображений, макеты или пустые снимки как доказательства.

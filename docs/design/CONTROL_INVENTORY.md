# Инвентаризация интерактивных поверхностей

Воспроизведение: node scripts/design-icon-inventory.mjs. Это инвентаризация статических шаблонов, а не утверждение, что каждый экземпляр проверен в браузере. Строки в фабриках/циклах создают несколько экземпляров; кнопки, генерируемые JS, и составные атрибуты не всегда разрешимы статически. Числа включают кандидаты в исходниках встроенного Ink. Нативные системные диалоги вне таблицы.

| Исходник | button-теги | createElement(button) | input/select/textarea | summary/a | вызовы центральной SVG |
| --- | ---: | ---: | ---: | ---: | ---: |
| demos/ink-bank/app.js | 1 | 3 | 0 | 0 | 0 |
| demos/ink-bank/index.html | 28 | 0 | 20 | 1 | 0 |
| demos/ink-bank/professional.js | 10 | 2 | 7 | 2 | 0 |
| demos/ink-bank/tools.js | 0 | 4 | 0 | 0 | 0 |
| demos/ink/demo.js | 0 | 1 | 0 | 0 | 0 |
| demos/ink/index.html | 10 | 0 | 6 | 1 | 0 |
| src/core/bank-zip64.js | 0 | 0 | 0 | 1 | 0 |
| src/core/diagnostic-media.js | 15 | 0 | 5 | 1 | 2 |
| src/core/diagnostic-question-bank.js | 7 | 0 | 6 | 1 | 0 |
| src/core/diagnostic-workbench.js | 13 | 0 | 0 | 3 | 0 |
| src/core/diagnostics.js | 107 | 0 | 72 | 14 | 10 |
| src/core/formulas.js | 0 | 0 | 1 | 0 | 0 |
| src/core/illustration-library.js | 20 | 0 | 10 | 1 | 7 |
| src/core/ink/creative.js | 2 | 0 | 3 | 0 | 0 |
| src/core/ink/paper-editor.js | 12 | 1 | 10 | 0 | 0 |
| src/core/material-annotations.js | 0 | 5 | 0 | 1 | 2 |
| src/core/material-archive.js | 0 | 0 | 1 | 0 | 0 |
| src/core/material-directory.js | 1 | 1 | 1 | 0 | 4 |
| src/core/material-export.js | 1 | 0 | 2 | 1 | 0 |
| src/core/material-illustration.js | 16 | 0 | 1 | 1 | 6 |
| src/core/material-ink.js | 1 | 0 | 4 | 0 | 0 |
| src/core/material-objects.js | 7 | 7 | 4 | 1 | 1 |
| src/core/material-science.js | 5 | 0 | 4 | 1 | 0 |
| src/core/material-sections.js | 2 | 3 | 5 | 2 | 0 |
| src/core/material-studio.js | 6 | 4 | 21 | 2 | 3 |
| src/core/native-drafts-bootstrap.js | 0 | 2 | 0 | 0 | 0 |
| src/core/sheet-mini-toolbar.js | 1 | 0 | 4 | 0 | 0 |
| src/core/student-hub.js | 15 | 0 | 2 | 2 | 2 |
| src/core/studio-model.js | 0 | 0 | 0 | 1 | 0 |
| src/core/work-author-controls.js | 1 | 0 | 3 | 1 | 0 |
| src/core/work-builder.js | 104 | 6 | 150 | 30 | 28 |
| src/core/work-classification-controls.js | 0 | 2 | 3 | 0 | 0 |
| src/core/work-equation.js | 15 | 1 | 8 | 1 | 4 |
| src/core/work-illustrations.js | 2 | 0 | 5 | 0 | 0 |
| src/core/work-matching.js | 7 | 0 | 7 | 0 | 4 |
| src/core/work-model.js | 0 | 0 | 0 | 1 | 0 |
| src/core/workbook.js | 0 | 0 | 0 | 4 | 0 |
| src/core/workspace-icons.js | 0 | 0 | 0 | 0 | 5 |
| src/core/writer-docx.js | 0 | 0 | 0 | 11 | 0 |
| src/core/writer-navigation.js | 9 | 1 | 2 | 0 | 3 |
| src/core/writer-symbols.js | 1 | 2 | 0 | 0 | 1 |
| src/core/xlsx-charts.js | 0 | 0 | 0 | 17 | 0 |
| src/main.js | 185 | 4 | 127 | 9 | 75 |

## Как трактовать пробелы

«—» указывает на отсутствие буквального атрибута в наблюдаемом фрагменте. Имя может поступать из видимого текста, label или data-модели. Это не заключение об отсутствии accessibility name. Превью формул, операторы, греческие и математические знаки, маркеры текста и примеры начертаний не заменяются декоративной иконкой. UI автономного Ink выполняется в отдельном документе; его собственные иконки и остаточные глифы, произвольные шаблоны, произношение screen reader и реальные состояния при DPI остаются отдельной контрольной поверхностью. Для принятия: Chrome и Windows/WebView2, Tab/Enter, forced colors, 100/125/150/200%, наведение/фокус/нажатие/блокировка.

| Шаблон | Ключ управления | Графика | Наблюдаемое aria-label | Наблюдаемое title |
| --- | --- | --- | --- | --- |
| demos/ink-bank/app.js:220 | edit-equation | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:9 | student | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:9 | teacher | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:10 | back | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:11 | recover-current | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:11 | open-ink | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:11 | reset-ink | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:12 | add | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:12 | remove-page | Текст / составная кнопка | Удалить дополнительный лист | Удалить дополнительный лист |
| demos/ink-bank/index.html:14 | full | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:15 | update-condition | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:15 | confirm-condition | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:15 | reset-current | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:15 | save | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:16 | print | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:22 | grip | Динамический / проверить | Переместить панель | Перетащите панель |
| demos/ink-bank/index.html:23 | collapse | Динамический / проверить | Свернуть панель | Свернуть панель |
| demos/ink-bank/index.html:25 | grip-right | Динамический / проверить | Переместить свойства | — |
| demos/ink-bank/index.html:25 | dismiss | Динамический / проверить | Свернуть свойства | — |
| demos/ink-bank/index.html:26 | image-file | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:26 | image-copy | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:27 | crop-apply | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:27 | crop-reset | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:27 | data-layer | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:27 | data-layer | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:27 | data-layer | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:27 | data-layer | Текст / составная кнопка | — | — |
| demos/ink-bank/index.html:32 | duplicate | Динамический / проверить | — | Дублировать |
| demos/ink-bank/index.html:32 | remove | Динамический / проверить | — | Удалить |
| demos/ink-bank/professional.js:42 | mode-label | Динамический / проверить | — | — |
| demos/ink-bank/professional.js:42 | style-add | Проверить: символьное управление | — | Запомнить стиль |
| demos/ink-bank/professional.js:44 | favorite | Динамический / проверить | — | — |
| demos/ink-bank/professional.js:48 | group | Текст / составная кнопка | — | — |
| demos/ink-bank/professional.js:48 | ungroup | Текст / составная кнопка | — | — |
| demos/ink-bank/professional.js:48 | copy-ink | Текст / составная кнопка | — | — |
| demos/ink-bank/professional.js:48 | paste-ink | Текст / составная кнопка | — | — |
| demos/ink-bank/professional.js:48 | turn | Текст / составная кнопка | — | — |
| demos/ink-bank/professional.js:52 | vertex-add | Текст / составная кнопка | — | Добавить узел на самом длинном отрезке |
| demos/ink-bank/professional.js:52 | vertex-drop | Текст / составная кнопка | — | Удалить последний узел |
| demos/ink/index.html:8 | snapshot | Текст / составная кнопка | — | — |
| demos/ink/index.html:8 | restore | Текст / составная кнопка | — | — |
| demos/ink/index.html:9 | svg-export | Текст / составная кнопка | — | — |
| demos/ink/index.html:9 | pdf | Текст / составная кнопка | — | — |
| demos/ink/index.html:11 | data-tool | Текст / составная кнопка | — | — |
| demos/ink/index.html:12 | data-tool | Текст / составная кнопка | — | — |
| demos/ink/index.html:12 | data-tool | Текст / составная кнопка | — | — |
| demos/ink/index.html:15 | undo | Проверить: символьное управление | Отменить | Отменить (Ctrl+Z) |
| demos/ink/index.html:15 | redo | Проверить: символьное управление | Повторить | Повторить (Ctrl+Y) |
| demos/ink/index.html:17 | add | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:68 | data-qd-media-action=view | Текст / составная кнопка | — | Открыть изображение крупно |
| src/core/diagnostic-media.js:77 | data-qd-media-action=paste | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:79 | data-qd-media-action=upload | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:81 | data-qd-media-action=draw | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:83 | data-qd-media-action=remove | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:91 | data-qd-media-action=view | Динамический / проверить | — | Открыть иллюстрацию крупно |
| src/core/diagnostic-media.js:139 | data-qd-media-action=help | Текст / составная кнопка | — | Изображения к вопросам и ответам |
| src/core/diagnostic-media.js:254 | шаблон | SVG: x | — | — |
| src/core/diagnostic-media.js:266 | шаблон | SVG: x | — | — |
| src/core/diagnostic-media.js:268 | data-draw-tool | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:269 | data-draw-tool | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:272 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:273 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:275 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostic-media.js:276 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostic-question-bank.js:123 | data-qd-action=bank-add | Текст / составная кнопка | — | Уже в диагностике |
| src/core/diagnostic-question-bank.js:125 | data-qd-action=bank-remove | Текст / составная кнопка | — | — |
| src/core/diagnostic-question-bank.js:128 | data-qd-action=bank-page-prev | Текст / составная кнопка | — | — |
| src/core/diagnostic-question-bank.js:130 | data-qd-action=bank-page-next | Текст / составная кнопка | — | — |
| src/core/diagnostic-question-bank.js:138 | data-qd-action=bank-toggle | Текст / составная кнопка | — | — |
| src/core/diagnostic-question-bank.js:145 | data-qd-action=bank-export | Текст / составная кнопка | — | — |
| src/core/diagnostic-question-bank.js:146 | data-qd-action=bank-import | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:9 | data-qd-action=panels | Текст / составная кнопка | — | Показать или скрыть вспомогательные панели |
| src/core/diagnostic-workbench.js:10 | data-qd-action=quick-question | Текст / составная кнопка | — | Добавить вопрос · Ctrl+Enter |
| src/core/diagnostic-workbench.js:15 | data-qd-action=close-panel | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:15 | data-qd-action=add-section | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:15 | data-qd-action=quick-question | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:15 | data-qd-action=toggle-all-sections | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:16 | data-qd-action=sidebar-topic | Динамический / проверить | — | — |
| src/core/diagnostic-workbench.js:17 | data-qd-action=editor-select | Текст / составная кнопка | — | '+qdEsc(q.prompt\|\|'Новый вопрос')+' |
| src/core/diagnostic-workbench.js:22 | data-qd-action=close-panel | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:23 | data-qd-action=properties | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:95 | data-qd-action=hint | Текст / составная кнопка | — | — |
| src/core/diagnostic-workbench.js:133 | data-qd-action | Динамический / проверить | — | — |
| src/core/diagnostic-workbench.js:158 | data-qd-action=library-recovery | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:320 | data-qd-action=quick-add | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:376 | data-qd-action=mode | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:378 | data-qd-action=mode | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:379 | data-qd-action=mode | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:380 | data-qd-action=navigation | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:380 | data-qd-action=inspector | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:488 | data-qd-action=audit-jump | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:499 | data-qd-action=bulk-commit | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:731 | data-qd-action=variant-download | Текст / составная кнопка | — | Открывается в конструкторе Quantum Writer |
| src/core/diagnostics.js:733 | data-qd-action=variant-print | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:735 | data-qd-action=variant-print | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:786 | data-qd-action=select-visible | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:787 | data-qd-action=selection-clear | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:793 | data-qd-action=batch-apply | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:855 | data-qd-action=builder-template-restore | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:856 | data-qd-action=builder-template-update | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:857 | data-qd-action=builder-template-export | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:874 | data-qd-action=builder-quick-save | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:875 | data-qd-action=save-copy | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:876 | data-qd-action=blank | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:877 | data-qd-action=preview | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:877 | data-qd-action=bank-open | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:877 | data-qd-action=compact-mode | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:894 | data-qd-action=use-template | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:895 | data-qd-action=sample | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:896 | data-qd-action=sample-auto | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:900 | data-qd-action=add-section | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:911 | data-qd-action=section-up | SVG: arrow-up | Раздел выше | Раздел выше |
| src/core/diagnostics.js:912 | data-qd-action=section-down | SVG: arrow-down | Раздел ниже | Раздел ниже |
| src/core/diagnostics.js:913 | data-qd-action=section-collapse | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:915 | data-qd-action=duplicate-section | Текст / составная кнопка | — | Копировать раздел вместе с заданиями |
| src/core/diagnostics.js:916 | data-qd-action=delete-section | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:925 | data-qd-action=editor-select | Текст / составная кнопка | — | Параметры этого вопроса |
| src/core/diagnostics.js:927 | data-qd-action=card-expand | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:935 | data-qd-action=question-up | SVG: arrow-up | Поднять вопрос | Поднять вопрос |
| src/core/diagnostics.js:936 | data-qd-action=question-down | SVG: arrow-down | Опустить вопрос | Опустить вопрос |
| src/core/diagnostics.js:937 | data-qd-action=duplicate-question | Текст / составная кнопка | — | Создать копию |
| src/core/diagnostics.js:938 | data-qd-action=delete-question | SVG: trash-2 | Удалить вопрос | Удалить вопрос |
| src/core/diagnostics.js:942 | data-qd-action=rich-edit | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:943 | data-qd-action=rich-edit | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:955 | data-qd-action=remove-choice | SVG: trash-2 | Удалить вариант ${i+1} | — |
| src/core/diagnostics.js:958 | data-qd-action=add-choice | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:972 | data-qd-action=bank-save-question | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:982 | data-qd-action=add-question | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:986 | data-qd-action=add-student | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:990 | data-qd-action=remove-student | Текст / составная кнопка | Удалить ученика | — |
| src/core/diagnostics.js:995 | data-qd-action=add-section | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:996 | data-qd-action=preview-chat | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:997 | data-qd-action=mode | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1057 | data-qd-action=mark | Динамический / проверить | — | Заполните вопрос в конструкторе |
| src/core/diagnostics.js:1072 | data-qd-action=reveal | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1074 | data-qd-action=auto-check | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1093 | data-qd-action=mode | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1111 | data-qd-action=nav-prev | SVG: arrow-left | — | — |
| src/core/diagnostics.js:1112 | data-qd-action=nav-next | SVG: arrow-right | — | — |
| src/core/diagnostics.js:1114 | data-qd-action=nav-unrated | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1123 | data-qd-action=nav-index | Динамический / проверить | Вопрос ${i+1}: ${qdEsc(item.section)} | ${qdEsc(item.section)} |
| src/core/diagnostics.js:1131 | data-qd-action=save-result | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1150 | data-qd-action=remember-student | Текст / составная кнопка | — | Создать профиль из введённого имени |
| src/core/diagnostics.js:1153 | data-qd-action=reset | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1154 | data-qd-action=save-result | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1159 | data-qd-action=view | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1161 | data-qd-action=view | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1193 | data-qd-action=review-jump | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1197 | data-qd-action=report-current | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1201 | data-qd-action=csv | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1217 | data-qd-action=report-saved | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1278 | data-qd-action=progress-export | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1355 | data-qd-action=group-topics-export | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1357 | data-qd-action=group-topic | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1363 | data-qd-action=group-topics-expand | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1409 | data-qd-action=group-export | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1418 | data-qd-action=group-filter | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1420 | data-qd-action=group-filter | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1439 | data-qd-action=group-open-student | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1658 | data-qd-action=library-edit-cancel | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1670 | data-qd-action=library-edit-save | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1671 | data-qd-action=library-edit-cancel | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1816 | data-qd-action=library-preview-close | SVG: x | Закрыть предпросмотр | — |
| src/core/diagnostics.js:1818 | data-qd-action=library-preview-all | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1819 | data-qd-action=library-preview-none | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1836 | data-qd-action=library-open | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1837 | data-qd-action=library-preview-add | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1879 | data-qd-action=blank | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1879 | data-qd-action=library-import | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1879 | data-qd-action=library-export | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1891 | data-qd-action=library-save | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1896 | data-qd-action=library-clear-filters | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:1897 | data-qd-action | Динамический / проверить | — | — |
| src/core/diagnostics.js:2142 | data-qd-action=close-panel | Текст / составная кнопка | Закрыть навигацию | — |
| src/core/diagnostics.js:2142 | data-qd-action=toggle-all-sections | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:2146 | data-qd-action=sidebar-topic | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:2168 | data-qd-action=sidebar-question | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:2191 | data-qd-action=sidebar-issue | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:2204 | data-qd-action=close-panel | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:2215 | data-qd-action=close-panel | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3170 | data-qd-action=run-start | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3171 | data-qd-action=run-checkpoint | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3232 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3252 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3255 | data-rich-command | Динамический / проверить | — | — |
| src/core/diagnostics.js:3256 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3256 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3260 | data-rich-symbol | Динамический / проверить | — | — |
| src/core/diagnostics.js:3260 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3261 | шаблон | Текст / составная кнопка | — | — |
| src/core/diagnostics.js:3262 | data-rich-save | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:134 | шаблон | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:134 | шаблон | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=graph | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=diagram | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=geometry | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=refresh | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=backup | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=backup-selected | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=backup-part | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:217 | data-il-action=restore | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:219 | data-il-action=select-filtered | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:219 | data-il-action=clear | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:219 | data-il-action=use | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:219 | data-il-action=cancel | Текст / составная кнопка | — | — |
| src/core/illustration-library.js:344 | data-il-card | Текст / составная кнопка | '+qwEsc(row.title)+' | '+(picker?'Выбрать':'Нажатие — выбрать, двойное — редактировать')+' |
| src/core/illustration-library.js:347 | data-il-card | SVG: star | Избранное | '+(row.library.favorite?'Убрать из избранного':'В избранное')+' |
| src/core/illustration-library.js:348 | data-il-card | SVG: ellipsis | Действия с иллюстрацией | Дополнительные действия |
| src/core/illustration-library.js:350 | data-il-card | SVG: pencil | — | — |
| src/core/illustration-library.js:351 | data-il-card | SVG: settings | — | — |
| src/core/illustration-library.js:352 | data-il-card | SVG: trash | — | Удалить из библиотеки |
| src/core/ink/creative.js:130 | ink-title | Динамический / проверить | — | Название, тема и теги |
| src/core/ink/creative.js:142 | edit-model | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:14 | sheet-settings | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:14 | paper-mode | Текст / составная кнопка | — | Редактировать фоновые области |
| src/core/ink/paper-editor.js:16 | region-new | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:16 | region-style | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:16 | region-copy | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:16 | region-delete | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:16 | region-undo | Проверить: символьное управление | — | Отменить |
| src/core/ink/paper-editor.js:16 | region-redo | Проверить: символьное управление | — | Повторить |
| src/core/ink/paper-editor.js:16 | region-close | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:22 | paper-cancel | Проверить: символьное управление | Закрыть | — |
| src/core/ink/paper-editor.js:35 | paper-dismiss | Текст / составная кнопка | — | — |
| src/core/ink/paper-editor.js:35 | paper-apply | Текст / составная кнопка | — | — |
| src/core/material-directory.js:55 | шаблон | Текст / составная кнопка | — | — |
| src/core/material-export.js:95 | шаблон | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-ie=tools | Текст / составная кнопка | — | Показать или свернуть инструменты |
| src/core/material-illustration.js:47 | data-ie=properties | Текст / составная кнопка | — | Показать или свернуть свойства и слои |
| src/core/material-illustration.js:47 | data-ie=undo | SVG: undo | Отменить | Отменить (Ctrl+Z) |
| src/core/material-illustration.js:47 | data-ie=redo | SVG: redo | Повторить | Повторить (Ctrl+Y) |
| src/core/material-illustration.js:47 | data-ie=zoom-out | SVG: zoom-out | Уменьшить | Уменьшить |
| src/core/material-illustration.js:47 | data-ie=zoom-in | SVG: zoom-in | Увеличить | Увеличить |
| src/core/material-illustration.js:47 | data-save | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-save | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-save | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-save | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-save | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-ie=cancel | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:47 | data-ie=apply | Текст / составная кнопка | — | — |
| src/core/material-illustration.js:48 | data-ie=crop | SVG: crop | Обрезка | Обрезка |
| src/core/material-illustration.js:48 | data-ie=preview | SVG: eye | Предпросмотр | Предпросмотр |
| src/core/material-illustration.js:50 | data-ie=reset | Текст / составная кнопка | — | — |
| src/core/material-ink.js:45 | шаблон | Текст / составная кнопка | — | — |
| src/core/material-objects.js:289 | data-align | Текст / составная кнопка | Слева | — |
| src/core/material-objects.js:289 | data-align | Текст / составная кнопка | По центру | — |
| src/core/material-objects.js:289 | data-align | Текст / составная кнопка | Справа | — |
| src/core/material-objects.js:289 | data-img | Текст / составная кнопка | — | — |
| src/core/material-objects.js:289 | data-img | Текст / составная кнопка | — | — |
| src/core/material-objects.js:289 | data-img | Текст / составная кнопка | — | — |
| src/core/material-objects.js:319 | data-insert-here | Динамический / проверить | — | — |
| src/core/material-science.js:58 | data-science | Текст / составная кнопка | — | — |
| src/core/material-science.js:61 | data-align | Текст / составная кнопка | Слева | — |
| src/core/material-science.js:61 | data-align | Текст / составная кнопка | По центру | — |
| src/core/material-science.js:61 | data-align | Текст / составная кнопка | Справа | — |
| src/core/material-science.js:79 | data-science | Текст / составная кнопка | — | — |
| src/core/material-sections.js:25 | data-block | Динамический / проверить | '+(block.collapsed?'Раскрыть раздел':'Свернуть раздел')+' | '+(block.collapsed?'Раскрыть раздел':'Свернуть раздел')+' |
| src/core/material-sections.js:27 | data-block | Динамический / проверить | — | — |
| src/core/material-studio.js:21 | data-ms | Динамический / проверить | — | — |
| src/core/material-studio.js:116 | '+esc(row.id)+' | Динамический / проверить | — | — |
| src/core/material-studio.js:116 | data-row-action=favorite | Динамический / проверить | Избранное | — |
| src/core/material-studio.js:116 | data-row-action | Динамический / проверить | — | — |
| src/core/material-studio.js:215 | data-ms=create | Текст / составная кнопка | — | — |
| src/core/material-studio.js:295 | data-ms=close-properties | SVG: x | Закрыть панель свойств | Закрыть |
| src/core/sheet-mini-toolbar.js:71 | data-mini-style | Динамический / проверить | '+title+' | '+title+' |
| src/core/student-hub.js:123 | data-hub-action=export-csv | Текст / составная кнопка | — | — |
| src/core/student-hub.js:140 | data-hub-action=open-diagnostic | Текст / составная кнопка | — | — |
| src/core/student-hub.js:254 | data-hub-action=project-export | Текст / составная кнопка | — | — |
| src/core/student-hub.js:256 | data-hub-action=project-import | Текст / составная кнопка | — | — |
| src/core/student-hub.js:278 | data-hub-action=toggle | Текст / составная кнопка | — | Ученики и журнал диагностик |
| src/core/student-hub.js:293 | data-hub-action=close | SVG: x | Закрыть панель | Закрыть панель |
| src/core/student-hub.js:297 | data-hub-action=connect | Текст / составная кнопка | — | — |
| src/core/student-hub.js:300 | data-hub-action=export-all | Текст / составная кнопка | — | — |
| src/core/student-hub.js:301 | data-hub-action=unlink | Текст / составная кнопка | — | — |
| src/core/student-hub.js:314 | data-hub-action=open-card | SVG: student-card | Открыть историю диагностик: '+count+' | Диагностики: '+count+' |
| src/core/student-hub.js:324 | data-hub-action=roster-toggle | Текст / составная кнопка | — | — |
| src/core/student-hub.js:328 | data-hub-action=add-all | Текст / составная кнопка | — | — |
| src/core/student-hub.js:332 | data-hub-action=select | Текст / составная кнопка | — | Дублирующее имя |
| src/core/student-hub.js:334 | data-hub-action=import-history | Текст / составная кнопка | — | — |
| src/core/student-hub.js:335 | data-hub-action=export-all | Текст / составная кнопка | — | — |
| src/core/work-author-controls.js:53 | data-author-operation | Динамический / проверить | — | '+label+' |
| src/core/work-builder.js:101 | data-qw-action | Динамический / проверить | — | — |
| src/core/work-builder.js:124 | '+qwEsc(t.id)+' | Динамический / проверить | Перетащить задание '+(i+1)+' | Перетащите для изменения порядка |
| src/core/work-builder.js:124 | data-qw-action=select | Динамический / проверить | — | '+qwEsc(qwTaskLabel(t))+' |
| src/core/work-builder.js:142 | qw-layout-figure-reset | Текст / составная кнопка | — | — |
| src/core/work-builder.js:188 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:250 | data-zoom-step | SVG: zoom-out | Уменьшить масштаб | Уменьшить масштаб |
| src/core/work-builder.js:252 | data-zoom-step | SVG: zoom-in | Увеличить масштаб | Увеличить масштаб |
| src/core/work-builder.js:253 | data-publish-fit | Текст / составная кнопка | — | — |
| src/core/work-builder.js:254 | data-publish-fit | Текст / составная кнопка | — | — |
| src/core/work-builder.js:449 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:475 | data-qw-close | SVG: x | Закрыть | — |
| src/core/work-builder.js:602 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:772 | data-publication-mode | Текст / составная кнопка | — | — |
| src/core/work-builder.js:772 | data-publication-mode | Текст / составная кнопка | — | — |
| src/core/work-builder.js:773 | data-preview-step=-1 | SVG: chevron-left | Предыдущая страница | Предыдущая страница |
| src/core/work-builder.js:773 | data-preview-step=1 | SVG: chevron-right | Следующая страница | Следующая страница |
| src/core/work-builder.js:1199 | data-bank-format | Динамический / проверить | '+title+' | '+title+' |
| src/core/work-builder.js:1334 | data-editor-context | Динамический / проверить | '+title+' | '+title+' |
| src/core/work-builder.js:1384 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1387 | qw-bank-tab-'+key+' | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1411 | data-bank-visual | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1412 | data-bank-visual | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1413 | data-bank-visual | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1413 | data-bank-visual | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1430 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1441 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1442 | data-exam-year-quick | Динамический / проверить | — | — |
| src/core/work-builder.js:1442 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1456 | data-bank-preview-toggle | SVG: eye | — | — |
| src/core/work-builder.js:1457 | data-bank-source | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1471 | data-ink-recovery-export | Текст / составная кнопка | — | — |
| src/core/work-builder.js:1828 | data-exam-year-remove | Динамический / проверить | Удалить год '+y+' | — |
| src/core/work-builder.js:2595 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2597 | data-bank-subject | Динамический / проверить | — | — |
| src/core/work-builder.js:2610 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2610 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2610 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2612 | data-bank-page | SVG: arrow-left | Назад | — |
| src/core/work-builder.js:2612 | data-bank-page | SVG: arrow-right | Вперёд | — |
| src/core/work-builder.js:2617 | qw-native-folder | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2617 | qw-native-snapshot | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2639 | data-recovery-open | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2639 | data-recovery-export | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2639 | data-recovery-discard | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2670 | qw-bank-backup-current | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2672 | qw-bank-restore-confirm | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2673 | qw-bank-restore-dismiss | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2674 | data-bank-year-apply | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2674 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2710 | data-star | Динамический / проверить | Избранное | — |
| src/core/work-builder.js:2717 | data-scope | Динамический / проверить | — | — |
| src/core/work-builder.js:2718 | data-org | Динамический / проверить | — | — |
| src/core/work-builder.js:2719 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2720 | data-org=new | SVG: plus | Создать подборку | Создать подборку |
| src/core/work-builder.js:2722 | data-scope | Динамический / проверить | — | — |
| src/core/work-builder.js:2722 | data-org=menu | SVG: ellipsis | Меню подборки '+qwEsc(c.name)+' | Меню подборки '+qwEsc(c.name)+' |
| src/core/work-builder.js:2819 | data-drill | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2820 | data-drill | Динамический / проверить | — | — |
| src/core/work-builder.js:2828 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2829 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2911 | data-bank-add | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2913 | data-bank-ink | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2914 | data-bank-edit | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2915 | data-bank-paper | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2916 | data-bank-enlarge | Текст / составная кнопка | — | — |
| src/core/work-builder.js:2918 | data-bank-delete | SVG: trash-2 | Удалить из банка | Удалить из банка |
| src/core/work-builder.js:2990 | data-bank-view | Динамический / проверить | — | '+qwEsc(label)+' |
| src/core/work-builder.js:3004 | data-diag-bank | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3021 | data-copies-close | SVG: x | Закрыть | Закрыть |
| src/core/work-builder.js:3026 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3048 | qw-bank-zip-confirm | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3048 | qw-bank-zip-close | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3448 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3448 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3717 | data-tool | Текст / составная кнопка | '+qwEsc(title)+' | '+qwEsc(title)+' |
| src/core/work-builder.js:3718 | qw-finish-polyline | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3723 | data-tool | Динамический / проверить | '+title+' | '+title+' |
| src/core/work-builder.js:3724 | qw-finish-polyline | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3726 | qw-add-point | Текст / составная кнопка | Добавить точку шаблона | — |
| src/core/work-builder.js:3735 | data-visual-panel | Динамический / проверить | — | — |
| src/core/work-builder.js:3742 | qw-visual-undo | Текст / составная кнопка | Отменить | Отменить последнее изменение |
| src/core/work-builder.js:3742 | qw-visual-redo | Текст / составная кнопка | Повторить | Повторить отменённое |
| src/core/work-builder.js:3742 | qw-visual-copy | Текст / составная кнопка | Копировать выбранное | Дублировать выделение |
| src/core/work-builder.js:3742 | qw-visual-delete | Текст / составная кнопка | Удалить выбранное | Удалить выбранный объект |
| src/core/work-builder.js:3781 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3781 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3781 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3834 | qw-label-reset | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3851 | data-graph-object | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3862 | data-style-key | Динамический / проверить | '+title+' '+color+' | '+title+' '+color+' |
| src/core/work-builder.js:3862 | data-style-key | SVG: x | Без заливки | Без заливки |
| src/core/work-builder.js:3866 | data-rotate | Динамический / проверить | — | — |
| src/core/work-builder.js:3866 | qw-align-block | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3872 | data-arrange | Динамический / проверить | — | — |
| src/core/work-builder.js:3933 | qw-unlink-wire | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3951 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3954 | data-construction | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3954 | data-construction | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3955 | data-layer | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3955 | data-layer | Текст / составная кнопка | — | — |
| src/core/work-builder.js:3956 | data-object-select | Динамический / проверить | — | — |
| src/core/work-builder.js:4098 | data-point-up | Динамический / проверить | Переместить точку '+(i+1)+' раньше | Раньше в ломаной |
| src/core/work-builder.js:4098 | data-point-delete | Динамический / проверить | Удалить точку '+(i+1)+' | Удалить точку '+(i+1)+' |
| src/core/work-builder.js:4103 | data-axis-equation | Динамический / проверить | — | Формула в подписи оси |
| src/core/work-equation.js:76 | data-position | Текст / составная кнопка | — | — |
| src/core/work-equation.js:76 | data-position | Текст / составная кнопка | — | — |
| src/core/work-equation.js:79 | data-eq-side | Динамический / проверить | '+title+' | '+title+' |
| src/core/work-equation.js:81 | data-step | SVG: zoom-out | Уменьшить формулу | Уменьшить формулу |
| src/core/work-equation.js:84 | data-step | SVG: zoom-in | Увеличить формулу | Увеличить формулу |
| src/core/work-equation.js:86 | data-eq-png | Динамический / проверить | — | Скачать формулу на прозрачном фоне |
| src/core/work-equation.js:153 | data-eq-tool | Динамический / проверить | '+title+' | '+title+' |
| src/core/work-equation.js:158 | data-eq-group | Динамический / проверить | — | — |
| src/core/work-equation.js:160 | data-eq-star | Текст / составная кнопка | — | Включите, затем выберите команду |
| src/core/work-equation.js:160 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-equation.js:160 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-equation.js:160 | data-eq-undo | SVG: undo | Отменить действие | Отменить действие |
| src/core/work-equation.js:160 | data-eq-redo | SVG: redo | Повторить действие | Повторить действие |
| src/core/work-equation.js:160 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-equation.js:160 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-illustrations.js:54 | data-ill-action | Динамический / проверить | — | — |
| src/core/work-illustrations.js:160 | шаблон | Текст / составная кнопка | — | — |
| src/core/work-matching.js:46 | data-match-action=preview | Текст / составная кнопка | — | — |
| src/core/work-matching.js:47 | data-match-action | Динамический / проверить | — | — |
| src/core/work-matching.js:53 | data-match-action=source | SVG: pencil | Редактировать текст и исходный код | Редактировать текст и исходный код |
| src/core/work-matching.js:53 | data-match-action=formula | Динамический / проверить | — | Изменить формулу или вставить новую |
| src/core/work-matching.js:53 | data-match-action=up | SVG: arrow-up | Выше | Выше |
| src/core/work-matching.js:53 | data-match-action=down | SVG: arrow-down | Ниже | Ниже |
| src/core/work-matching.js:53 | data-match-action=remove | SVG: trash | Удалить элемент | Удалить элемент |
| src/core/writer-navigation.js:21 | data-qwn-close | SVG: x | Закрыть навигацию | Закрыть |
| src/core/writer-navigation.js:23 | data-qwn-mode | Текст / составная кнопка | — | — |
| src/core/writer-navigation.js:24 | data-qwn-mode | Текст / составная кнопка | — | — |
| src/core/writer-navigation.js:25 | data-qwn-mode | Текст / составная кнопка | — | — |
| src/core/writer-navigation.js:33 | data-qwn-prev | SVG: arrow-up | Предыдущее совпадение | Предыдущее совпадение |
| src/core/writer-navigation.js:33 | data-qwn-next | SVG: arrow-down | Следующее совпадение | Следующее совпадение |
| src/core/writer-navigation.js:36 | шаблон | Текст / составная кнопка | — | — |
| src/core/writer-navigation.js:36 | шаблон | Текст / составная кнопка | — | — |
| src/core/writer-navigation.js:37 | qo-writer-nav-undo-replace | Текст / составная кнопка | — | — |
| src/core/writer-symbols.js:15 | data-symbol-close | SVG: x | Закрыть каталог символов | Закрыть |
| src/main.js:67 | data-action=font-pick | Динамический / проверить | — | '+esc(name)+' |
| src/main.js:70 | data-action=font-menu-close | SVG: x | Закрыть список шрифтов | Закрыть список шрифтов |
| src/main.js:721 | data-action=palette-pick | Динамический / проверить | '+(label\|\|normalized)+' | '+(label\|\|normalized)+' |
| src/main.js:726 | data-action=popup-close | SVG: x | Закрыть | Закрыть |
| src/main.js:727 | data-action=palette-clear | Текст / составная кнопка | — | — |
| src/main.js:731 | data-action=palette-more | Текст / составная кнопка | — | — |
| src/main.js:735 | data-action=palette-custom-apply | Текст / составная кнопка | — | — |
| src/main.js:739 | data-action=popup-close | SVG: x | Закрыть | Закрыть |
| src/main.js:739 | data-action=border-mode | SVG / динамический | — | — |
| src/main.js:824 | data-qws-close | SVG: x | Закрыть | Закрыть |
| src/main.js:872 | data-qbr-close | SVG: x | Закрыть | Закрыть |
| src/main.js:877 | шаблон | Текст / составная кнопка | — | — |
| src/main.js:878 | шаблон | Текст / составная кнопка | — | — |
| src/main.js:981 | data-sheet-op | Динамический / проверить | — | — |
| src/main.js:1042 | data-nav-close | SVG: x | Закрыть | Закрыть |
| src/main.js:1212 | data-action=route | Текст / составная кнопка | Обзор | Обзор |
| src/main.js:1212 | data-action=route | SVG: sheet | Таблицы | Таблицы |
| src/main.js:1212 | data-action=route | SVG: writer | Тексты | Тексты |
| src/main.js:1212 | data-action=route | SVG: slides | Презентации | Презентации |
| src/main.js:1212 | data-action=route | SVG: photo | Фото — Quantum Studio | Фото — Quantum Studio |
| src/main.js:1212 | data-action=route | Динамический / проверить | ${name} | ${name} |
| src/main.js:1214 | data-action=route | Динамический / проверить | Quantum Office: на главную | На главную |
| src/main.js:1217 | data-action=release-about | SVG: info | О программе: Quantum Office ${esc(QO_RELEASE_VERSION)} | О программе |
| src/main.js:1217 | data-action=theme-toggle | Динамический / проверить | Выбрать тему оформления | Оформление |
| src/main.js:1217 | data-action=import | SVG: open | Открыть файл | Открыть файл |
| src/main.js:1217 | data-action=save | SVG: save | Сохранить документ | Сохранить документ |
| src/main.js:1217 | data-action=backup | SVG: backup | Резервная копия Office и банка | ${officeBackupScope} |
| src/main.js:1218 | data-action=focus-workspace | Текст / составная кнопка | — | — |
| src/main.js:1242 | data-action=template-create | Текст / составная кнопка | — | — |
| src/main.js:1243 | data-action=route | Текст / составная кнопка | — | — |
| src/main.js:1246 | data-action=open | Текст / составная кнопка | — | — |
| src/main.js:1246 | data-action=rename-book | Текст / составная кнопка | Переименовать книгу ${esc(b.name)} | — |
| src/main.js:1246 | data-action=clone | Текст / составная кнопка | — | — |
| src/main.js:1246 | data-action=delete | Текст / составная кнопка | — | — |
| src/main.js:1247 | data-action=reset-education-view | Текст / составная кнопка | — | — |
| src/main.js:1249 | data-action=new | Текст / составная кнопка | — | — |
| src/main.js:1251 | data-action=template-create | SVG: sheet | — | — |
| src/main.js:1252 | data-action=example | SVG: sheet | — | — |
| src/main.js:1254 | data-action=templates | Текст / составная кнопка | — | — |
| src/main.js:1257 | data-action=route | Текст / составная кнопка | Тексты | — |
| src/main.js:1259 | data-action=template-create | SVG: writer | — | — |
| src/main.js:1260 | data-action=launcher-writer-open | SVG: open | — | — |
| src/main.js:1262 | data-action=templates | Текст / составная кнопка | — | — |
| src/main.js:1265 | data-action=route | Текст / составная кнопка | Презентации | — |
| src/main.js:1267 | data-action=template-create | SVG: slides | — | — |
| src/main.js:1268 | data-action=template-create | SVG: slides | — | — |
| src/main.js:1270 | data-action=templates | Текст / составная кнопка | — | — |
| src/main.js:1273 | data-action=route | SVG: photo | Фото — Quantum Studio | — |
| src/main.js:1275 | data-action=route | SVG: photo | — | — |
| src/main.js:1276 | data-action=launcher-photo-open | SVG: photo | — | — |
| src/main.js:1281 | data-action | Динамический / проверить | — | — |
| src/main.js:1282 | data-action=example | Текст / составная кнопка | — | — |
| src/main.js:1282 | data-action=import | Текст / составная кнопка | — | — |
| src/main.js:1282 | data-action=open-disk | Текст / составная кнопка | — | — |
| src/main.js:1283 | data-action=backup | Текст / составная кнопка | — | ${officeBackupScope} |
| src/main.js:1417 | data-action | SVG / динамический | ${esc(label)} | ${esc(label)} |
| src/main.js:1422 | data-action=workspace-tab | Динамический / проверить | — | — |
| src/main.js:1458 | data-action=writer-cmd | Текст / составная кнопка | Жирный | Жирный (Ctrl+B) |
| src/main.js:1459 | data-action=writer-cmd | Текст / составная кнопка | Курсив | Курсив (Ctrl+I) |
| src/main.js:1460 | data-action=writer-cmd | Текст / составная кнопка | Подчёркивание | Подчёркивание |
| src/main.js:1461 | data-action=writer-cmd | Текст / составная кнопка | Зачёркивание | Зачёркивание |
| src/main.js:1467 | data-action=writer-cmd | Динамический / проверить | Надстрочный текст | Надстрочный знак (степень) |
| src/main.js:1468 | data-action=writer-cmd | Динамический / проверить | Подстрочный текст | Подстрочный знак (индекс) |
| src/main.js:1469 | data-action=writer-cmd | SVG: eraser | Очистить форматирование | Очистить форматирование выделенного текста |
| src/main.js:1475 | data-action=writer-cmd | SVG: bullet | — | Маркированный список |
| src/main.js:1476 | data-action=writer-cmd | SVG: numbered | — | Нумерованный список |
| src/main.js:1478 | data-action=writer-cmd | SVG: align-left | — | По левому краю |
| src/main.js:1479 | data-action=writer-cmd | SVG: align-center | — | По центру |
| src/main.js:1480 | data-action=writer-cmd | SVG: align-right | — | По правому краю |
| src/main.js:1481 | data-action=writer-cmd | SVG: align-full | — | По ширине |
| src/main.js:1482 | data-action=writer-indent-less | SVG: indent-less | Уменьшить отступ | Уменьшить отступ слева на 5 мм |
| src/main.js:1482 | data-action=writer-indent-more | SVG: indent-more | Увеличить отступ | Увеличить отступ слева на 5 мм |
| src/main.js:1493 | data-action=writer-para-reset | SVG: undo | Сбросить настройки абзаца | Сбросить отступы и интервалы выбранных абзацев |
| src/main.js:1689 | data-action=slides-step-object | SVG: chevron-right | ${text} | ${text} |
| src/main.js:1701 | data-action=slides-add | SVG: plus | Добавить слайд | Добавить слайд |
| src/main.js:1701 | data-action=slides-select | Динамический / проверить | Слайд ${i+1} | — |
| src/main.js:1702 | data-action=slides-toggle-inspector | SVG: list | — | Показать или скрыть свойства объектов |
| src/main.js:1708 | data-action=slides-delete-object | Текст / составная кнопка | — | — |
| src/main.js:1709 | data-action=slides-delete-object | Текст / составная кнопка | — | — |
| src/main.js:1713 | data-action=slides-delete-object | Текст / составная кнопка | — | — |
| src/main.js:1754 | data-action=slides-exit | Текст / составная кнопка | — | — |
| src/main.js:1754 | data-action=slides-prev | SVG: arrow-left | Предыдущий слайд | Предыдущий слайд |
| src/main.js:1754 | data-action=slides-next | SVG: arrow-right | Следующий слайд | Следующий слайд |
| src/main.js:1773 | data-appearance-theme | Динамический / проверить | — | — |
| src/main.js:1773 | data-appearance-accent | Динамический / проверить | ${label} | ${label} |
| src/main.js:1792 | data-action | SVG / динамический | ${esc(label)} | ${esc(label)} |
| src/main.js:1793 | data-action=photo-panel | SVG / динамический | — | ${name} |
| src/main.js:1794 | data-action=photo-add | SVG / динамический | ${esc(label)} | ${esc(label)} |
| src/main.js:1807 | data-action=photo-insert-image | Текст / составная кнопка | — | — |
| src/main.js:1807 | data-action=photo-show-properties | Текст / составная кнопка | — | — |
| src/main.js:1807 | data-action=photo-show-properties | Текст / составная кнопка | — | — |
| src/main.js:1808 | data-action=photo-preset | Динамический / проверить | — | — |
| src/main.js:1808 | data-action=photo-template | Текст / составная кнопка | — | — |
| src/main.js:1808 | data-action=photo-template | Текст / составная кнопка | — | — |
| src/main.js:1812 | data-action=photo-add-text | Текст / составная кнопка | — | — |
| src/main.js:1812 | data-action=photo-add-text | Текст / составная кнопка | — | — |
| src/main.js:1812 | data-action=photo-add-text | Текст / составная кнопка | — | — |
| src/main.js:1814 | data-action=photo-insert-image | SVG: upload | — | — |
| src/main.js:1814 | data-action=photo-load | Текст / составная кнопка | — | — |
| src/main.js:1816 | шаблон | SVG / динамический | — | — |
| src/main.js:1816 | data-action=photo-layer-visibility | SVG / динамический | — | ${o.hidden?'Показать':'Скрыть'} |
| src/main.js:1816 | data-action=photo-layer-lock | SVG / динамический | — | ${o.locked?'Разблокировать':'Заблокировать'} |
| src/main.js:1819 | data-action=photo-bg-color | Динамический / проверить | — | ${c} |
| src/main.js:1819 | data-action=photo-resize | Текст / составная кнопка | — | — |
| src/main.js:1821 | data-action=photo-toggle-left | SVG: panel-left | Закрыть панель инструментов | Закрыть панель |
| src/main.js:1873 | data-action=photo-screen-grid | SVG: grid-2x2 | Сетка холста, 25 пикселей | Сетка 25 пикселей. Только на экране. |
| src/main.js:1873 | data-action=photo-zoom-out | SVG: zoom-out | Уменьшить масштаб | Уменьшить |
| src/main.js:1873 | data-action=photo-zoom-in | SVG: zoom-in | Увеличить масштаб | Увеличить |
| src/main.js:1873 | data-action=photo-fit | Текст / составная кнопка | — | — |
| src/main.js:2003 | data-action=photo-adjust-reset | SVG: rotate-ccw | Сбросить: ${label} | Сбросить: ${label} |
| src/main.js:2021 | data-action=photo-color-use | Динамический / проверить | ${c.hex}, непрозрачность ${Math.round(c.alpha*100)}% | ${c.hex} · ${Math.round(c.alpha*100)}% |
| src/main.js:2094 | data-action=route | Текст / составная кнопка | Таблицы | Таблицы |
| src/main.js:2115 | data-action=size-context-mode | Текст / составная кнопка | — | — |
| src/main.js:2116 | data-action=size-context-mode | Текст / составная кнопка | — | — |
| src/main.js:2125 | data-action=context-sort-toggle | Текст / составная кнопка | — | — |
| src/main.js:2136 | data-action=context-sort | Текст / составная кнопка | — | — |
| src/main.js:2137 | data-action=context-sort | Текст / составная кнопка | — | — |
| src/main.js:2142 | data-action=size-context-mode | Текст / составная кнопка | — | — |
| src/main.js:2142 | data-action=size-context-mode | Текст / составная кнопка | — | — |
| src/main.js:2143 | data-action=context-copy | Текст / составная кнопка | — | — |
| src/main.js:2144 | data-action=context-paste | Текст / составная кнопка | — | — |
| src/main.js:2145 | data-action=context-clear | Текст / составная кнопка | — | — |
| src/main.js:2146 | data-action=context-checkbox | Текст / составная кнопка | — | — |
| src/main.js:2146 | data-action=context-link | Текст / составная кнопка | — | — |
| src/main.js:2157 | data-action=size-context-close | Текст / составная кнопка | — | — |
| src/main.js:2158 | data-action=size-context-apply | Текст / составная кнопка | — | — |
| src/main.js:2255 | data-action=filter-close | SVG: x | Закрыть фильтр | Закрыть |
| src/main.js:2257 | data-action=filter-all | Текст / составная кнопка | — | — |
| src/main.js:2257 | data-action=filter-none | Текст / составная кнопка | — | — |
| src/main.js:2257 | data-action=filter-only-found | Текст / составная кнопка | — | — |
| src/main.js:2260 | data-action=filter-apply | Текст / составная кнопка | — | — |
| src/main.js:2263 | data-action=filter-condition-apply | Текст / составная кнопка | — | — |
| src/main.js:2264 | data-action=filter-reset | Текст / составная кнопка | — | — |
| src/main.js:2264 | data-action=filter-reset-all | Текст / составная кнопка | — | — |
| src/main.js:2359 | data-action=font-menu | Динамический / проверить | Выбор шрифта | — |
| src/main.js:2363 | data-action | SVG / динамический | ${esc(label)} | ${esc(label)} |
| src/main.js:2390 | data-action=find-next | Текст / составная кнопка | — | Следующее совпадение |
| src/main.js:2390 | data-action=find-all | Текст / составная кнопка | — | Показать найденные ячейки |
| src/main.js:2390 | data-action=replace-all | Текст / составная кнопка | — | Только текущий лист |
| src/main.js:2390 | data-action=replace-preview | Текст / составная кнопка | — | Проверить ячейки и выбрать замены |
| src/main.js:2390 | data-action=find-close | SVG: x | Закрыть поиск | Закрыть |
| src/main.js:2391 | data-action=ribbon | Динамический / проверить | — | — |
| src/main.js:2391 | data-action=help-open | Текст / составная кнопка | — | — |
| src/main.js:2412 | data-action=validation-delete | SVG: trash | Удалить проверку | Удалить проверку |
| src/main.js:2415 | data-action=validation-close | SVG: x | Закрыть проверку данных | Закрыть проверку данных |
| src/main.js:2421 | data-action=validation-add | Текст / составная кнопка | — | — |
| src/main.js:2445 | data-action=conditional-remove | SVG: trash | Удалить правило | Удалить правило |
| src/main.js:2449 | data-action=conditional-close | SVG: x | Закрыть правила | Закрыть правила |
| src/main.js:2454 | data-action=conditional-add | Текст / составная кнопка | — | — |
| src/main.js:2478 | data-action=chart-open | Динамический / проверить | — | — |
| src/main.js:2514 | data-action=chart-axis-save | Текст / составная кнопка | — | — |
| src/main.js:2518 | data-action=chart-style-reset | Текст / составная кнопка | — | — |
| src/main.js:2521 | data-action=chart-source | Текст / составная кнопка | — | — |
| src/main.js:2521 | data-action=chart-use-selection | Текст / составная кнопка | — | — |
| src/main.js:2523 | data-action=chart-manual-apply | Текст / составная кнопка | — | — |
| src/main.js:2525 | data-action=chart-type | Динамический / проверить | — | — |
| src/main.js:2531 | data-action=chart-close | SVG: x | Закрыть диаграммы | Закрыть диаграммы |
| src/main.js:2534 | data-action=chart-delete | Текст / составная кнопка | — | — |
| src/main.js:2560 | data-action=chart-open | SVG: settings | Настройки диаграммы | Настройки диаграммы |
| src/main.js:2561 | data-action=chart-remove | SVG: trash | Удалить диаграмму | Удалить диаграмму |
| src/main.js:2657 | data-action=print-close | SVG: x | Закрыть печать | Закрыть печать |
| src/main.js:2664 | data-action=print-use-selection | Текст / составная кнопка | — | — |
| src/main.js:2665 | data-action=print-use-used | Текст / составная кнопка | — | — |
| src/main.js:2667 | data-action=print-now | Текст / составная кнопка | — | — |
| src/main.js:2712 | data-action=data-tool-close | SVG: x | Закрыть | Закрыть |
| src/main.js:2717 | data-action=data-tool-close | Текст / составная кнопка | — | — |
| src/main.js:2718 | data-action=data-tool-apply | Текст / составная кнопка | — | — |
| src/main.js:2726 | data-action=link-close | SVG: x | Закрыть | Закрыть |
| src/main.js:2730 | data-action=link-remove | Текст / составная кнопка | — | — |
| src/main.js:2731 | data-action=link-close | Текст / составная кнопка | — | — |
| src/main.js:2731 | data-action=link-save | Текст / составная кнопка | — | — |
| src/main.js:2749 | data-action=help-close | SVG: x | Закрыть справку | Закрыть |
| src/main.js:2762 | data-action=select-all | Динамический / проверить | Выделить весь лист | Выделить весь лист |
| src/main.js:2762 | data-action=sheet-add | SVG: plus | Добавить лист | Добавить лист |
| src/main.js:2762 | data-action=sheet-navigator | SVG: sheet-list | Найти и открыть лист | Найти и открыть лист |
| src/main.js:2762 | data-action=sheet-select | Динамический / проверить | — | Двойной щелчок — переименовать лист; правый клик — меню |
| src/main.js:2762 | data-action=sheet-more | SVG: ellipsis | Действия с листом | Действия с листом |
| src/main.js:2762 | data-action=sheet-delete | SVG: trash | Удалить лист | Удалить лист |
| src/main.js:2942 | шаблон | SVG: chevron-down | Параметры автозаполнения | Выбрать режим автозаполнения |
| src/main.js:2944 | data-fill-mode | Текст / составная кнопка | — | — |
| src/main.js:2945 | data-fill-mode | Текст / составная кнопка | — | — |
| src/main.js:2946 | data-fill-mode | Текст / составная кнопка | — | — |
| src/main.js:2947 | data-fill-mode | Текст / составная кнопка | — | — |
| src/main.js:3023 | data-action=filter-menu | SVG: chevron-down | Фильтр столбца ${esc(cellName(0,c).replace(/\d+$/,''))} | Фильтр столбца ${esc(cellName(0,c).replace(/\d+$/,''))} |
| src/main.js:3026 | data-action=checkbox-toggle | Динамический / проверить | Отметка ${ref} | ${val==='☑'?'Отмечено':'Отметить'} |

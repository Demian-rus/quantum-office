# STABILITY-01 · Quantum Office 0.4.15

## A. Исходная проверка

11 декабря 2026 года. Ветка local/editor-02-development и открытый черновик PR №166 имели общий HEAD `589bf044a5bf0ee277fbfc5866cedff707e50e9c`. Рабочее дерево содержало только прежние изменения evidence/bank-06/bank.png и collection.png.

На этом SHA прошли Verify и Windows desktop SQLite. Chromium завершился ошибкой на push и PR. Сравнение с предыдущей вершиной d2d5e6d показало, что расхождение растра practice-sheet.pdf на странице 2 уже существовало. Текстовая геометрия на этой странице прошла сравнение. Эталон сохранён. [Исходный Chromium](https://github.com/Demian-rus/quantum-office/actions/runs/48743040654) · [Предыдущий Chromium](https://github.com/Demian-rus/quantum-office/actions/runs/47537613530) · [Windows](https://github.com/Demian-rus/quantum-office/actions/runs/48743040583).

Новые остановки затронули TASK144–146, TASK148, TASK149 и TASK152. Логи показывают обращения к свёрнутому списку объектов, ожидания прежнего поведения сетки и построения угла. Отсутствие PDF и QWORK в последующих шагах — следствие прерывания создающих их сценариев. Отдельная задача Windows проверяет свой набор SQLite и сборку. Её зелёный статус не подтверждает установленное обновление 0.4.14 → 0.4.15.

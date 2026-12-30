# Каталог иконок Quantum Office

Графика декоративна: SVG использует currentColor, aria-hidden и focusable=false. Название команды, состояние и русская подсказка принадлежат кнопке. Разрушающие действия используют корзину, закрытие — крестик; лупа меняет масштаб, а плюс добавляет объект. 16 / 20 / 24 CSS-пикселя не задают размер цели. Отключённые элементы наследуют стиль кнопки. Высокий DPI не требует отдельных растров.

Значение ниже — базовое назначение, а не локализованная строка для любой ситуации; например, стрелка «Назад» в презентации называется «Предыдущий слайд». К поименованной кнопке не добавляется второй доступный заголовок от SVG. Математические знаки, функциональные формулы и образцы начертания — содержимое, не пиктограммы.

Архитектура: src/core/workspace-icons.js содержит словари приложения, встроенный ISC-набор Lucide и совместимые резервные формы Sheets. Выбор рисунка и обработчик остаются разными ключами. Использование: qoWorkIcon(key,16), qoHeaderIcon(module). Для нового неизвестного ключа показывается вопрос, не ложная команда «Текст».

| Ключ | Русское назначение / подсказка | Источник формы |
| --- | --- | --- |
| align-center | Выровнять по центру | Office MIT |
| align-full | Выровнять по ширине | Office MIT |
| align-horizontal-justify-center | Центрировать объекты по горизонтали | Office MIT |
| align-left | Выровнять по левому краю | Office MIT |
| align-right | Выровнять по правому краю | Office MIT |
| align-vertical-justify-center | Выровнять по вертикальному центру | Lucide ISC |
| align-vertical-justify-end | Выровнять по нижнему краю | Lucide ISC |
| align-vertical-justify-start | Выровнять по верхнему краю | Lucide ISC |
| alignCenter | Выровнять по центру | Sheets MIT |
| alignLeft | Выровнять влево | Sheets MIT |
| alignRight | Выровнять вправо | Sheets MIT |
| annotation-arrow | Стрелка-указатель | Office MIT |
| annotation-number | Нумерованная метка | Office MIT |
| archive | Резервная копия | Lucide ISC |
| arrow-down | Переместить ниже | Office MIT |
| arrow-down-a-z | Сортировать по возрастанию | Lucide ISC |
| arrow-down-to-line | Переместить к нижней границе | Office MIT; Lucide ISC |
| arrow-left | Назад | Office MIT |
| arrow-left-to-line | Заполнить влево | Lucide ISC |
| arrow-right | Вперёд | Office MIT |
| arrow-right-left | Перенос строки | Lucide ISC |
| arrow-right-to-line | Заполнить вправо | Lucide ISC |
| arrow-up | Переместить выше | Office MIT |
| arrow-up-to-line | Переместить к верхней границе | Office MIT; Lucide ISC |
| arrow-up-z-a | Сортировать по убыванию | Lucide ISC |
| autosum | Автосумма | Sheets MIT |
| back | На задний план | Office MIT |
| backup | Резервная копия | Sheets MIT |
| bank | Банк заданий | Office MIT |
| bold | Полужирный | Sheets MIT |
| borderAll | Все границы | Sheets MIT |
| borderBottom | Нижняя граница | Sheets MIT |
| borderLeft | Левая граница | Sheets MIT |
| borderNone | Без границ | Sheets MIT |
| borderOutline | Внешняя граница | Sheets MIT |
| borderRight | Правая граница | Sheets MIT |
| borderTop | Верхняя граница | Sheets MIT |
| break | Вставить разрыв страницы | Office MIT |
| brush | Рисовать кистью | Office MIT |
| bullet | Маркированный список | Office MIT |
| calendar-clock | Дата и время | Lucide ISC |
| calendar-days | Дата | Lucide ISC |
| chart-column | Столбчатая диаграмма | Lucide ISC |
| chart-column-stacked | Столбцы с накоплением | Lucide ISC |
| chart-line | Линейная диаграмма | Lucide ISC |
| chart-no-axes-combined | Управление диаграммами | Lucide ISC |
| chart-pie | Круговая диаграмма | Lucide ISC |
| chart-scatter | Точечная диаграмма | Lucide ISC |
| chartLine | Линейная диаграмма | Sheets MIT |
| chartPie | Круговая диаграмма | Sheets MIT |
| charts | Диаграммы | Sheets MIT |
| check | Применить | Office MIT |
| chevron-down | Раскрыть список | Office MIT |
| chevron-left | Назад | Office MIT |
| chevron-right | Далее | Office MIT |
| clear | Очистить | Sheets MIT |
| clipboard-paste | Вставить значения | Lucide ISC |
| clock | Недавние документы | Office MIT |
| clock-3 | Время | Lucide ISC |
| columns | Столбцы | Sheets MIT |
| columns-3 | Столбцы | Lucide ISC |
| combine | Объединить ячейки | Lucide ISC |
| conditional | Условное форматирование | Sheets MIT |
| copy | Копировать | Office MIT; Lucide ISC; Sheets MIT |
| crop | Обрезать изображение | Office MIT |
| csv | Экспорт CSV | Sheets MIT |
| currency | Денежный формат | Sheets MIT |
| date | Дата | Sheets MIT |
| datetime | Дата и время | Sheets MIT |
| deleteColumn | Удалить столбец | Sheets MIT |
| deleteRow | Удалить строку | Sheets MIT |
| diagnostics | Диагностики | Office MIT |
| dimension-arrow | Двусторонняя стрелка | Office MIT |
| down | Вниз | Sheets MIT |
| download | Скачать файл | Office MIT; Sheets MIT |
| duplicate | Дублировать | Office MIT |
| duration | Длительность | Sheets MIT |
| edit | Редактировать | Sheets MIT |
| ellipse | Нарисовать эллипс | Office MIT |
| ellipsis | Другие действия | Office MIT |
| eraser | Стереть | Lucide ISC; Sheets MIT |
| eye | Показать или просмотреть | Office MIT |
| eye-off | Скрыть | Office MIT |
| file-spreadsheet | Книга таблиц | Lucide ISC |
| file-text | Текстовый документ | Lucide ISC |
| fileOpen | Открыть файл | Sheets MIT |
| fillPalette | Палитра заливки | Sheets MIT |
| filter | Фильтр | Sheets MIT |
| fit | Вписать в окно | Office MIT |
| flip-horizontal | Отразить по горизонтали | Office MIT |
| flip-vertical | Отразить по вертикали | Office MIT |
| folder | Папка | Office MIT |
| folder-open | Открыть файл | Lucide ISC |
| formula-editor | Вставить формулу | Office MIT |
| fraction-template | Шаблон дроби | Office MIT |
| freeze | Закрепить область | Sheets MIT |
| freezeAt | Закрепить область | Sheets MIT |
| freezeCol | Закрепить столбец | Sheets MIT |
| freezeOff | Снять закрепление | Sheets MIT |
| freezeRow | Закрепить строку | Sheets MIT |
| front | На передний план | Office MIT |
| grid-2x2 | Сетка | Lucide ISC |
| grip-vertical | Перетащить | Office MIT |
| hand | Панорамирование | Office MIT |
| hash | Целое число | Lucide ISC |
| height | Высота строки | Sheets MIT |
| hideCol | Скрыть столбец | Sheets MIT |
| hideRow | Скрыть строку | Sheets MIT |
| highlighter | Маркер | Office MIT |
| home | Обзор | Sheets MIT |
| illustrations | Банк иллюстраций | Office MIT |
| image | Вставить изображение | Office MIT |
| indent-less | Уменьшить отступ | Office MIT |
| indent-more | Увеличить отступ | Office MIT |
| info | О программе | Office MIT |
| insertColumn | Вставить столбец | Sheets MIT |
| insertRow | Вставить строку | Sheets MIT |
| integer | Целое число | Sheets MIT |
| italic | Курсив | Sheets MIT |
| layers | Слои | Office MIT |
| layout-template | Макет | Office MIT |
| line | Нарисовать отрезок | Office MIT |
| link | Добавить ссылку | Office MIT |
| list | Создать оглавление | Office MIT |
| list-filter | Фильтр | Lucide ISC |
| list-minus | Удалить элемент | Lucide ISC |
| list-plus | Добавить элемент | Lucide ISC |
| lock | Заблокировать слой | Office MIT |
| matrix-template | Шаблон матрицы | Office MIT |
| merge | Объединить ячейки | Sheets MIT |
| minus | Уменьшить | Office MIT |
| missing-icon | Нераспознанная команда | Office MIT |
| moon | Тёмная тема | Office MIT |
| mouse-pointer | Выделить объект | Office MIT |
| move | Переместить | Office MIT |
| move-horizontal | Ширина столбца | Lucide ISC |
| move-vertical | Высота строки | Lucide ISC |
| new | Создать | Office MIT |
| num | Общий формат | Sheets MIT |
| numbered | Нумерованный список | Office MIT |
| opaque-cover | Непрозрачная плашка | Office MIT |
| pages | Страницы документа | Office MIT |
| paint-bucket | Цвет заливки | Lucide ISC |
| paintbrush | Форматирование | Lucide ISC |
| palette | Палитра цветов | Office MIT |
| panel-left | Закрепить столбец | Lucide ISC |
| panel-top | Закрепить строку | Lucide ISC |
| panels-top-left | Закрепить область | Lucide ISC |
| pasteValues | Вставить значения | Sheets MIT |
| pencil | Редактировать | Lucide ISC |
| percent | Процентный формат | Lucide ISC; Sheets MIT |
| photo | Фоторедактор | Office MIT |
| pipette | Взять цвет с холста | Office MIT |
| pixelate | Мозаика области | Office MIT |
| play | Начать показ | Office MIT |
| plus | Добавить | Office MIT; Sheets MIT |
| print | Печать | Sheets MIT |
| printer | Печать | Lucide ISC |
| redo | Повторить действие | Office MIT; Sheets MIT |
| redo-2 | Повторить действие | Lucide ISC |
| refresh | Обновить | Sheets MIT |
| refresh-cw | Обновить оглавление | Office MIT |
| right | Вправо | Sheets MIT |
| rotate-ccw | Повернуть против часовой стрелки | Office MIT |
| rows | Строки | Sheets MIT |
| rows-3 | Строки | Lucide ISC |
| russian-ruble | Денежный формат | Lucide ISC |
| save | Сохранить | Office MIT; Lucide ISC; Sheets MIT |
| search | Найти | Lucide ISC; Sheets MIT |
| settings | Настройки | Office MIT |
| shapes | Фигуры | Office MIT |
| sheet-list | Открыть список листов | Office MIT |
| showCols | Показать столбцы | Sheets MIT |
| showRows | Показать строки | Sheets MIT |
| sigma | Автосумма | Lucide ISC |
| sliders-horizontal | Настроить параметры | Office MIT |
| slides | Презентации | Office MIT |
| soft-focus | Размыть область | Office MIT |
| sortAsc | Сортировать по возрастанию | Sheets MIT |
| sortDesc | Сортировать по убыванию | Sheets MIT |
| split | Разделить | Lucide ISC |
| square | Прямоугольник | Office MIT |
| star | Избранное | Office MIT |
| student-card | Карточка ученика | Office MIT |
| studio | Студия | Office MIT |
| sun | Светлая тема | Office MIT |
| subscript | Подстрочный текст | Office MIT |
| superscript | Надстрочный текст | Office MIT |
| symbol-palette | Вставить символ | Office MIT |
| table | Вставить таблицу | Office MIT |
| textPalette | Цвет текста | Sheets MIT |
| time | Время | Sheets MIT |
| timer | Длительность | Lucide ISC |
| trash | Удалить | Office MIT; Lucide ISC |
| trash-2 | Удалить | Office MIT |
| triangle | Нарисовать треугольник | Office MIT |
| type | Текст | Office MIT; Lucide ISC |
| undo | Отменить действие | Office MIT; Sheets MIT |
| undo-2 | Отменить действие | Lucide ISC |
| unlock | Разблокировать слой | Office MIT |
| unmerge | Разъединить ячейки | Sheets MIT |
| upload | Импортировать | Office MIT |
| validation | Проверка данных | Sheets MIT |
| width | Ширина столбца | Sheets MIT |
| work | Конструктор работ | Office MIT |
| wrap | Перенос текста | Sheets MIT |
| x | Закрыть | Office MIT |
| xlsx | Экспорт XLSX | Sheets MIT |
| zoom-in | Увеличить масштаб | Office MIT |
| zoom-out | Уменьшить масштаб | Office MIT |

Лицензии: LICENSE; docs/THIRD_PARTY_NOTICES.md.

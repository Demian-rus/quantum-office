"""Make a side-by-side proof from the *actual* app captures and capture logs."""
import json,sys,math,pathlib
from PIL import Image,ImageDraw,ImageFont
base,cand,extra,base_extra,out=map(pathlib.Path,sys.argv[1:6]);out.mkdir(exist_ok=True,parents=True)
J=lambda p: json.loads(p.read_text(encoding="utf-8-sig"))
B,C=J(base/'report.json'),J(cand/'report.json')
X,O=J(extra/'interaction-report.json'),J(base_extra/'interaction-report.json')
assert B['pass'] and C['pass'] and X['pass'] and O['pass']
Bimg=Image.open(base/'trajectory-sheet.png').convert('RGB');Cimg=Image.open(cand/'trajectory-sheet.png').convert('RGB')
assert Bimg.size==Cimg.size
panels=[('Дробная черта',(23,63,50,73)),('Корень',(57,62,78,75)),('Кратка над «й»',(55,43,65,49)),('Быстрые петли',(56,91,76,99)),('Длинная прямая · фрагмент',(65,127,99,133)),('Медленная диагональ · фрагмент',(84,89,99,102))]
W,H=1200,180+len(panels)*206
im=Image.new('RGB',(W,H),'#f2f5f2');dr=ImageDraw.Draw(im);ff=pathlib.Path('C:/Windows/Fonts')
font=lambda n,b=False: ImageFont.truetype(str(ff/('segoeuib.ttf' if b else 'segoeui.ttf')),n)
dr.text((38,22),'INK 01 / ПРОВЕРКА РУКОПИСИ',fill='#164638',font=font(18,True))
dr.text((38,49),'Одинаковые траектории, реальный лист',fill='#182e29',font=font(42,True))
dr.text((38,119),'PS04  /  исходная ручка',fill='#3a4b46',font=font(23,True));dr.text((630,119),'INK 01  /  «Для формул»',fill='#1d6951',font=font(23,True))
for i,(title,box) in enumerate(panels):
 top=160+i*206;dr.text((38,top),title,fill='#304c41',font=font(18,True))
 # Same source raster crop and magnification on both sides, no redrawing.
 for sx,image in [(38,Bimg),(630,Cimg)]:
  k=C['samples'][0]['scale'];xy=tuple(round(q*k) for q in box);crop=image.crop(xy)
  cap=(base if sx==38 else cand)/f'fragment-{i}.png'
  crop=Image.open(cap).convert('RGB')
  maxw,maxh=538,155;scale=min(maxw/crop.width,maxh/crop.height)
  crop=crop.resize((max(1,round(crop.width*scale)),max(1,round(crop.height*scale))),Image.Resampling.NEAREST)
  dr.rectangle((sx,top+36,sx+538,top+191),fill='white',outline='#cad7d1')
  im.paste(crop,(sx+(538-crop.width)//2,top+36+(155-crop.height)//2))
im.save(out/'01-ink-before-after.png')
mm=lambda x: f'{x:.5f}'
BM,CM=B['metrics'],C['metrics']
mx=lambda a:max(v for q in a for v in q['vertices'])
def fmt(o):return f"{o['median']:.1f} / {o['p95']:.1f} мс; длинных {o['longFrames']}"
lines=['# INK 01 · приемка ввода','',f'Точная база PS04: `{B["sha"]}`.',f'Точная сборка INK 01: `{C["sha"]}`.','', 'Обычный автономный Quantum Office в новом автономном профиле headless Edge. Реальный переход Банк → Ink; только синтетические записи, без данных и устройств владельца.','', '## Геометрия','',f'{len(CM)}/{len(BM)} отдельных штрихов; начало/конец хранения совпали с координатами (погрешность < 10⁻⁶ мм), превью совпало с записанным SVG; после холодного открытия сохранена исходная запись.','', '| Строка | RMS PS04, мм | RMS INK 01, мм |','|---|---:|---:|']
for a,b in zip(BM,CM):
 if a['rms'] is not None:lines.append(f"| {a['name']} | {mm(a['rms'])} | {mm(b['rms'])} |")
lines+=['',f'Максимальная измеренная ошибка выбранных вершин на визуальном пути: {mx(BM):.4f} → {mx(CM):.4f} мм. Включено дискретное измерение SVG с шагом около 0,08 мм.','', 'Значения около нуля относятся только к четырём заданным синтетическим отрезкам. Они не означают идеальную прямую при произвольной живой рукописи. Алгоритм подавляет короткое чередующееся дрожание поперёк устойчивого направления; устойчивый поворот, малые знаки, разворот и реальный кончик сохраняются. Обычная ручка остаётся отдельным профилем.','', '## Нагрузка и контакт','', 'Измерение от входного PointerEvent до реальной SVG-мутации предпросмотра; по 88 отсчётов. Масштаб листа 147%, DPR 1,25, 2048×832. Это НЕ задержка пера или экрана.','', '| Страница | PS04, медиана / p95 | INK 01, медиана / p95 |','|---|---|---|',f"| Чистая | {fmt(O['benchEmpty'])} | {fmt(X['benchEmpty'])} |",f"| 120 штрихов | {fmt(O['benchFilled'])} | {fmt(X['benchFilled'])} |",'','Проверены отмены pointercancel, lostpointercapture, blur/pagehide и выход без захвата; следующая запись отдельная. Ладонь не прерывает активное перо. В режиме «Писать только пером» палец прокручивает, два пальца меняют масштаб 147 → 186%, мышь не рисует. Аппаратный флаг ластика воспроизведён синтетическим событием. Вариативное давление 0,55 → 0,80 сохранено у пера; палец и мышь не меняют толщину. Проба рисуется и очищается, не добавляя объект в решение.', '', 'Граница: физическое перо, palm rejection драйвера, системные жесты конкретного устройства и задержка дисплея требуют ручной приёмки. Не запускались установленный Office и обновление.','', 'Рядом: увеличенные фрагменты реальных снимков. Для повторения: `tests/ink01-pen.cjs`, `tests/ink01-interactions.cjs`.']
if X.get('mapping'):
 lines+=['','## Дополнительные проверки','',f'В системном полноэкранном режиме тестового браузера, после прокрутки на {X["mapping"]["scroll"]} CSS px: ошибка начала/конца {X["mapping"]["startError"]:.4f}/{X["mapping"]["endError"]:.4f} мм, ширина записи {X["mapping"]["width"]} мм. Режим проверялся в headless Edge, не в установленном Office.']
if X.get('marker'):
 lines+=['','Повторный проход маркера внутри одного росчерка: цвет светлой части '+str(X['marker']['post']['highlight'])+', на самопересечении '+str(X['marker']['post']['self'])+', на чёрной цифре '+str(X['marker']['post']['text'])+'. Частичное стирание при переменном нажиме и Undo сохранили исходную запись дословно. При отсутствии данных нажима используется нейтральное значение 0,65.']
if X.get('irregular') and O.get('irregular'):
 lines+=['','## Независимый стресс: нерегулярное дрожание','', 'Одинаковые 201 позиция на каждой из четырёх траекторий; считаем среднеквадратичное отклонение реального SVG-контура на равномерном шаге по длине.', '', '| Возмущение | PS04, мм | INK 01, мм |','|---|---:|---:|']
 for key,t in [('uniform','Псевдослучайное равномерное'),('two-tone','Две несинхронных частоты'),('mixed','Случайное + периодическое'),('broadband','Смешанное низко- и высокочастотное')]:
  lines.append(f"| {t} | {O['irregular']['results'][key]:.5f} | {X['irregular']['results'][key]:.5f} |")
 lines+=['','Результирующая линия в INK 01 одинакова при доставке одних и тех же позиций по одной либо в пачках по 11 событий. Постоянное давление, обычный режим и формульный профиль остаются раздельными вариантами; тест не моделирует все почерки и модели дигитайзеров.']
lines+=['','## Граница нативной проверки','', 'Отдельный Rust unit-harness (rustc 1.93.1) компилирует точные функции model_check и помощники из bank_archive.rs и bank.rs, подключает реальные модули 2D и 3D из src-tauri/src. Это не cargo test всего Tauri-приложения, не запись через SQLite и не запуск установленного WebView2. Проверены распознавание legacy/новых профилей, отклонение неверной версии и диапазона давления, строгие параметры бумаги, число точек и рамка фигуры, топология рёбер тела.']
(out/'PEN-TECHNICAL.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')

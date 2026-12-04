from pathlib import Path
import re,sys
from pdfminer.high_level import extract_text
from pypdf import PdfReader
from PIL import Image,ImageDraw
import pypdfium2

out=Path('evidence/studio-03')
if '--edge' in sys.argv:out=out/'edge'
control=extract_text(out/'margin-control.pdf')
assert 'about:blank' in control and re.search(r'\d{1,2}[./]\d{1,2}[./]\d{2,4}',control)
previews=[]
for label in ['energy-clean','energy-full','lecture-check','post-check']:
    file=out/(label+'.pdf')
    text=extract_text(file)
    compact=re.sub(r'\s+','',text)
    assert not re.search(r'\d{1,2}[./]\d{1,2}[./]\d{2,4}',text) and 'about:blank' not in text and 'file:///' not in text
    assert compact.count('Кудапереходитэнергия?')==1
    assert ('00:00–01:20' in compact)==(label!='energy-clean')
    assert ('выдержитепаузу' in compact)==(label!='energy-clean')
    for word in ('Кудапереходитэнергия?', 'Торможениетележки','Замкнутаяцепь','прямоугольныйтреугольник','Начальнаяэнергия'):
        assert word.casefold() in compact.casefold(),word
    reader=PdfReader(file)
    for page in reader.pages:
        assert abs(float(page.mediabox.width)-595)<1 and abs(float(page.mediabox.height)-842)<1
    print(label,len(reader.pages),'A4 pages, verified text')
    if not label.startswith('energy'):continue
    pdf=pypdfium2.PdfDocument(file)
    for index,page in enumerate(pdf):
        img=page.render(scale=.65).to_pil().convert('RGB')
        previews.append((label+' '+str(index+1),img))
cols=3;sheet=Image.new('RGB',(cols*410,((len(previews)+cols-1)//cols)*580),'#ddd')
draw=ImageDraw.Draw(sheet)
for i,(label,img) in enumerate(previews):
    x=i%cols*410+8;y=i//cols*580+24;sheet.paste(img,(x,y));draw.text((x,y-18),label,fill='black')
sheet.save(out/'print-pages.jpg',quality=90)

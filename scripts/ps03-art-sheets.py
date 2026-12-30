"""Photo Studio 03: contact prints / native pixel crops, from real full-size exported PNG only."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys,json,textwrap
D=Path(sys.argv[1]);report=json.loads((D/'art-results.json').read_text(encoding='utf-8'));fontpath=Path('C:/Windows/Fonts');sans=lambda s:ImageFont.truetype(str(fontpath/'segoeui.ttf'),s);serif=lambda s:ImageFont.truetype(str(fontpath/'georgia.ttf'),s)
files=[(r['id']+('-02' if r['n'] else ''),r) for r in report['stock']]
def sheet(name,ls,cols,width,h):
 rows=(len(ls)+cols-1)//cols;c=Image.new('RGB',(42+cols*(width+12),106+rows*(h+54)),(233,235,224));d=ImageDraw.Draw(c);d.text((20,13),'QUANTUM CREATIVE   /   PHOTO STUDIO 03',font=sans(16),fill='#385646');d.text((20,42),name,font=serif(28),fill='#18352b')
 for i,(stem,r) in enumerate(ls):
  a=Image.open(D/(stem+'.png')).convert('RGB');a.thumbnail((width,h),Image.Resampling.LANCZOS);x=22+(i%cols)*(width+12);y=94+(i//cols)*(h+54);d.rectangle((x,y,x+width,y+h),fill='#d5dacd');c.paste(a,(x+(width-a.width)//2,y+(h-a.height)//2));d.text((x+1,y+h+4),str(i+1).zfill(2)+'  '+stem,font=sans(17),fill='#1d342a');d.text((x+1,y+h+25),' × '.join(map(str,r['size'])),font=sans(12),fill='#40584a')
 c.save(D/('CONTACT-'+('NEW' if cols==4 else 'ALL')+'.jpg'),quality=92,optimize=True)
sheet('36 композиций · 37 страниц',files,6,230,220);sheet('Новая коллекция · 12 композиций',[(s,r) for s,r in files if s.startswith('qx-')],4,310,290)
for stem,box in [('qx-step',(670,120,1208,658)),('qx-fold',(216,186,826,796)),('qx-tension',(293,492,806,1005)),('qx-gothic',(710,705,1478,1473))]:
 im=Image.open(D/(stem+'.png'));im.crop(box).save(D/('DETAIL-1x1-'+stem+'.png'))

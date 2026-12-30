"""Build the four local editorial fixtures. The JS module is committed; no runtime network.
The original calculator still life is drawn here, no proprietary device shape, branding or fonts embedded.
For the three source photos see docs/PS01-ART-CREDITS.md. Python/Pillow/NumPy/scikit-image only for regeneration."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter,ImageFont,ImageOps
import io,base64,json, numpy as np
from skimage import data
root=Path(__file__).resolve().parents[1]
rng=np.random.default_rng(1168)
def imgfont(size,mono=False):
    for name in (['consolab.ttf','DejaVuSansMono-Bold.ttf'] if mono else ['arialbd.ttf','DejaVuSans-Bold.ttf']):
        try:return ImageFont.truetype(name,size=size)
        except OSError:pass
    return ImageFont.load_default()
def calculator():
    W,H=1100,1250
    Y,X=np.mgrid[0:H,0:W]; light=0.22+0.69*np.exp(-((X-180)/1050)**2-((Y-110)/950)**2)
    grain=rng.normal(0,2.4,(H,W))
    # Warm anodized tabletop and raking afternoon light.
    col=np.stack([66+165*light,46+120*light,31+80*light],axis=2)+grain[...,None]
    col-=12*np.exp(-((Y-.39*X-320)/38)**2)[...,None]
    scene=Image.fromarray(col.clip(0,255).astype('uint8'),'RGB').convert('RGBA')
    # Machined graphite case: recessed display, inset bevels and key wells.
    bw,bh=676,940
    dev=Image.new('RGBA',(bw,bh)); d=ImageDraw.Draw(dev)
    d.rounded_rectangle((7,13,bw-5,bh-6),radius=55,fill='#2b2c2a')
    d.rounded_rectangle((7,5,bw-11,bh-21),radius=53,fill='#191e1c',outline='#adb0a7',width=3)
    d.rounded_rectangle((16,12,bw-20,bh-33),radius=45,fill='#393d38',outline='#5a6156',width=2)
    d.rounded_rectangle((45,66,bw-50,240),radius=21,fill='#151d18',outline='#666e5c',width=3)
    d.rounded_rectangle((58,82,bw-62,221),radius=11,fill='#a8b598',outline='#526253',width=3)
    d.text((84,94),'DEG       M',font=imgfont(17,True),fill='#435842')
    d.text((bw-91,147),'0.333333',font=imgfont(68,True),anchor='rm',fill='#243527')
    d.line((66,256,bw-75,256),fill='#919789',width=2)
    d.text((63,275),'QX   /   NUMERICAL INSTRUMENT',font=imgfont(16,True),fill='#d5d9c8')
    keys=[('AC','CE','%','÷'),('7','8','9','×'),('4','5','6','−'),('1','2','3','+'),('±','0','.','=')]
    for j,row in enumerate(keys):
      for i,label in enumerate(row):
       x,y=54+143*i,328+110*j
       d.rounded_rectangle((x-3,y-3,x+130,y+88),radius=16,fill='#191d1a')
       face=('#dc8153' if i==3 else '#959c87' if j==0 else '#e3e3ce')
       d.rounded_rectangle((x,y,x+127,y+83),radius=14,fill='#636758')
       d.rounded_rectangle((x,y,x+127,y+74),radius=13,fill=face,outline='#b8bcaa',width=2)
       d.text((x+63,y+38),label,font=imgfont(37),anchor='mm',fill='#252d26')
    for x in [57,bw-68]:
       d.ellipse((x-5,bh-68,x+5,bh-58),fill='#767c70')
       d.line((x-3,bh-62,x+3,bh-64),fill='#33372d',width=2)
    dev=dev.rotate(-14,expand=True,resample=Image.Resampling.BICUBIC)
    px,py=(W-dev.width)//2,(H-dev.height)//2
    sh=Image.new('L',(W,H));sh.paste(dev.getchannel('A'),(px+28,py+40))
    shadow=Image.new('RGBA',(W,H),(14,20,13));shadow.putalpha(sh.filter(ImageFilter.GaussianBlur(24)).point(lambda v:v*.68))
    scene.alpha_composite(shadow);scene.alpha_composite(dev,(px,py))
    # Fine light grain in objects ties fixture into the paper composition.
    arr=np.array(scene.convert('RGB')).astype('int16');arr+=rng.normal(0,1.9,(H,W,1)).astype('int16')
    return Image.fromarray(arr.clip(0,255).astype('uint8'),'RGB')
def en(im):
    stream=io.BytesIO();im.convert('RGB').save(stream,'JPEG',quality=86,optimize=True,progressive=True,subsampling=0)
    return 'data:image/jpeg;base64,'+base64.b64encode(stream.getvalue()).decode('ascii')
media={k:en(im) for k,im in [('calculator',calculator()),('portrait',Image.fromarray(data.astronaut())),('camera',Image.fromarray(data.camera())),('coffee',Image.fromarray(data.coffee()))]}
out='// Generated offline by tools/ps-art-media.py. Licensing: docs/PS01-ART-CREDITS.md.\nexport const PS_ART_MEDIA='+json.dumps(media,separators=(',',':'))+';\n'
(root/'src/core/ps-art-media.js').write_text(out,encoding='utf-8')
print([(k,len(v)) for k,v in media.items()])

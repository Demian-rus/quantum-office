"""Independent Photo Studio acceptance fixtures and export decoder.
Only synthetic generated content; PNG/JPG/WebP read using Pillow, PDF through
Poppler (pdfinfo + pdftoppm), ZIP checks CRC, ordering and content type.
Usage: python tests/ps01-qa-files.py fixtures OUTPUT; inspect INPUTS OUTPUT_JSON.
"""
import argparse, hashlib, io, json, math, os, re, shutil, subprocess, tempfile, zipfile
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageOps, ImageStat

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def imaging(im):
    im.load()
    orient = im.getexif().get(274)
    display = ImageOps.exif_transpose(im)
    rgba = display.convert("RGBA")
    rgb = rgba.convert("RGB")
    thumb = rgb.resize((9,8), Image.Resampling.LANCZOS).convert("L")
    h = sum((thumb.getpixel((x,y)) > thumb.getpixel((x+1,y))) << (8*y+x) for y in range(8) for x in range(8))
    alpha=rgba.getchannel("A")
    pts = [(0.01,.01),(.99,.01),(.5,.5),(.01,.99),(.99,.99)]
    return dict(format=im.format,mode=im.mode,stored_size=im.size,display_size=display.size,orientation=orient,
                has_icc=bool(im.info.get("icc_profile")),alpha_range=list(alpha.getextrema()),transparent_pixels=alpha.histogram()[0],
                dpi=im.info.get("dpi"),rgb_mean=[round(x,3) for x in ImageStat.Stat(rgb).mean],
                dhash=f"{h:016x}",samples=[list(rgba.getpixel((min(rgba.width-1,round(a*(rgba.width-1))),min(rgba.height-1,round(b*(rgba.height-1)))))) for a,b in pts])

def fixtures(out):
    out.mkdir(parents=True,exist_ok=True)
    im=Image.new("RGB",(4000,3000),"#d8dbd4");d=ImageDraw.Draw(im)
    # Tilted horizon and calibrated contrast patches in each quadrant.
    d.polygon([(0,1660),(4000,1390),(4000,3000),(0,3000)], fill="#64918b")
    for x in range(0,4000,32):
        y=round(1660-270*x/4000)
        d.line((x,y,x+170,3000),fill=('#457a71' if x%64 else '#9cafa2'),width=7)
    for k in range(16):
        d.rectangle((120+k*58,160,169+k*58,290),fill=(k*17,k*17,k*17))
    d.ellipse((1400,600,2300,1500),fill="#d99873",outline="#593c3b",width=18)
    d.arc((1430,360,2340,1210),170,350,fill="#453332",width=140)
    for cx in (1670,2015): d.ellipse((cx-29,945,cx+29,1001),fill="#4e332e")
    d.arc((1660,1050,2020,1340),12,168,fill="#996457",width=30)
    d.polygon([(1420,1420),(2270,1390),(2760,2670),(1160,2750)], fill="#31556e")
    for xy,c in [((36,32),'#dc293d'),((3780,32),'#38b964'),((35,2780),'#3b5fca'),((3780,2780),'#f8cb38')]:
        x,y=xy;d.rectangle((x,y,x+172,y+155),fill=c)
    im.save(out/'chart4000.jpg',quality=95,subsampling=0)
    # 3:2 replacement portrait with circular fiducials (should never become ellipses).
    sample=im.crop((950,260,2660,2825)).resize((600,900),Image.Resampling.LANCZOS)
    d=ImageDraw.Draw(sample);d.ellipse((185,420,415,650),outline='#ff0071',width=10)
    sample.save(out/'portrait-replacement.webp',lossless=True)
    orient=Image.new('RGB',(480,320),'#fafafa');d=ImageDraw.Draw(orient)
    for i,c in enumerate(('#de3030','#12ae4c','#2d54ca','#e5b337')):d.rectangle(((i%2)*240,(i//2)*160,(i%2+1)*240-1,(i//2+1)*160-1),fill=c)
    ex=Image.Exif();ex[274]=6;orient.save(out/'orientation6.jpg',quality=96,exif=ex)
    alpha=Image.new('RGBA',(320,240));d=ImageDraw.Draw(alpha);d.ellipse((38,8,239,209),fill=(32,70,162,200));d.rectangle((100,95,190,126),fill=(247,199,61,255));alpha.save(out/'alpha.png')
    legacy={"name":"Калибровка v1","version":1,"width":640,"height":480,"bg":"#ffffff","transparent":True,"backgroundOpacity":1,"strokes":[{"id":"legacy-a","tool":"rect","points":[[12,12],[220,130]],"color":"#23578e","fill":"#fcce58","size":5,"name":"Слой из v1"},{"id":"legacy-t","tool":"text","points":[[22,245]],"text":"Ёж, Й, № 12, 45°, −3,5 м/с²","size":28,"fontFamily":"Arial","color":"#164e46"}]}
    (out/'legacy-synthetic.qstudio').write_text(json.dumps(legacy,ensure_ascii=False),encoding='utf-8')
    (out/'bad-json.qstudio').write_text('{"kind":"qstudio","version":2,"pages":[',encoding='utf-8')
    files=[f for f in sorted(out.iterdir()) if f.is_file() and f.name!='manifest.json']
    manifest={f.name:dict(bytes=f.stat().st_size,sha256=digest(f),**(imaging(Image.open(f)) if f.suffix not in ['.qstudio','.json'] else {})) for f in files}
    (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8');return manifest

def inspect_file(p):
    info=dict(name=p.name,bytes=p.stat().st_size,sha256=digest(p))
    if p.suffix.lower() in ('.png','.jpg','.jpeg','.webp'):
        with Image.open(p) as i: info['image']=imaging(i)
    elif p.suffix.lower()=='.zip':
        with zipfile.ZipFile(p) as z:
            broken=z.testzip()
            if broken: raise ValueError(f'Bad ZIP entry: {broken}')
            imgs=[]
            for n in z.namelist():
                if Path(n).suffix.lower() not in ('.jpg','.jpeg','.webp','.png'):continue
                with Image.open(io.BytesIO(z.read(n))) as im: imgs.append(dict(name=n,**imaging(im)))
            info.update(names=z.namelist(),images=imgs)
    elif p.suffix.lower()=='.pdf':
        def pop(name,*args):
            tool=shutil.which(name); assert tool,f'{name} missing; cannot verify PDF independently'
            return subprocess.check_output([tool,*map(str,args)],stderr=subprocess.STDOUT).decode('utf-8','replace')
        pi=pop('pdfinfo','-box',p)
        count=int(re.search(r'^Pages:\s+(\d+)',pi,re.M).group(1))
        info.update(pages=count,media=re.findall(r'^(?:Page.*size|MediaBox):.*',pi,re.M),raster=[])
        with tempfile.TemporaryDirectory() as td:
            pre=Path(td)/'p';pop('pdftoppm','-scale-to','320','-png',p,pre)
            for fp in sorted(Path(td).glob('p-*.png'),key=lambda f:int(re.search(r'-(\d+)$',f.stem).group(1))):
                with Image.open(fp) as im: info['raster'].append(imaging(im))
        assert len(info['raster'])==count
    elif p.suffix.lower()=='.qstudio':
        q=json.loads(p.read_text(encoding="utf-8-sig"))
        info['project']={k:q[k] for k in ['version','kind','name','activePageId','width','height'] if k in q}
        info['pageCount']=len(q.get('pages') or [q]);info['resources']=len(q.get('resources') or {})
    return info

if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("command",choices=['fixtures','inspect']);a.add_argument("location",type=Path);a.add_argument("dest",type=Path,nargs='?');v=a.parse_args()
    if v.command=='fixtures':r=fixtures(v.location)
    else:
        inputs=sorted(p for p in (v.location.rglob("*") if v.location.is_dir() else [v.location]) if p.is_file() and p.suffix.lower() in ('.qstudio','.pdf','.zip','.png','.jpeg','.jpg','.webp'));r=[inspect_file(i) for i in inputs]
    if v.dest:v.dest.write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding="utf-8")
    print(f'{v.command}: {len(r)} checked')
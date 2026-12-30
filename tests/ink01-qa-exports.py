"""Independent compatibility comparison, no producer libraries; stdout is JSON.
Rasterizes both actual PDFs with Poppler. PNG is fully decoded by Pillow. No originals modified.
Arguments are two path stems ending in '-export' (both .png and .pdf must exist)."""
import hashlib, io, json, os, re, subprocess, sys
from pathlib import Path
from PIL import Image, ImageChops
def h(b): return hashlib.sha256(b).hexdigest()
def compare(a,b):
    a=a.convert('RGBA'); b=b.convert('RGBA')
    if a.size!=b.size: raise AssertionError(('geometry',a.size,b.size))
    d=ImageChops.difference(a,b); eff=d.getchannel('R')
    for ch in ('G','B','A'): eff=ImageChops.lighter(eff,d.getchannel(ch))
    hist=eff.histogram(); return {'size':a.size,'first':h(a.tobytes()),'second':h(b.tobytes()),'different':sum(hist[1:]),'bounds':eff.getbbox()}
def pdf(p):
    data=subprocess.run(['pdfinfo',str(p)],capture_output=True,check=True).stdout.decode(errors='replace')
    number=int(re.search(r'^Pages:\s*(\d+)',data,re.M).group(1)); assert number==2,number
    pages=[]
    for n in range(1,number+1):
        raw=subprocess.run(['pdftoppm','-f',str(n),'-l',str(n),'-singlefile','-r','96',str(p)],check=True,capture_output=True).stdout
        im=Image.open(io.BytesIO(raw)); im.load(); pages.append(im)
    return pages
a,b=map(Path,sys.argv[1:]); png=compare(Image.open(a.with_suffix('.png')),Image.open(b.with_suffix('.png')))
assert png['size']==(2480,3508); pages=[compare(x,y) for x,y in zip(pdf(a.with_suffix('.pdf')),pdf(b.with_suffix('.pdf')))]
result={'png':png,'pdf':pages,'parser':'Pillow decode + Poppler independent render at 96 dpi','identical':all(x['different']==0 for x in [png,*pages])}
print(json.dumps(result)); sys.exit(0 if result['identical'] else 2)

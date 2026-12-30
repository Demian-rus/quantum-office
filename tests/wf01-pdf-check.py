"""Independent PDF check: run with Python/Pillow/NumPy and Poppler on PATH."""
from pathlib import Path
import shutil, subprocess as sp, sys, json, numpy as np
from pypdf import PdfReader
from PIL import Image
out=Path(sys.argv[1]); pop=Path(shutil.which('pdftoppm')).parent
def exe(n):return str(pop/(n+('.exe' if sys.platform=='win32' else '')))
r={}
for name in ['Student','Teacher-key','Teacher-ink']:
 src=out/(name+'.pdf');t='\n\f\n'.join(page.extract_text() or '' for page in PdfReader(src).pages)
 (out/(name+'.txt')).write_text(t,'utf-8')
 pref=out/(name+'-page')
 sp.run([exe('pdftoppm'),'-png','-r','72',str(src),str(pref)],check=True)
 imgs=sorted(out.glob(name+'-page-*.png'));pixels=[]
 for f in imgs:
  a=np.asarray(Image.open(f).convert('RGB')).astype('int16')
  rgb=lambda c: int((np.abs(a-np.array(c)).max(axis=2)<=9).sum())
  pixels.append(dict(image=f.name,size=list(a.shape[:2]),private_image_magenta=rgb([255,0,255]),private_ink_berry=rgb([240,0,192])))
 r[name]=dict(pages=len(imgs),text=t,rasters=pixels)
s,k,h=(r[n] for n in ('Student','Teacher-key','Teacher-ink'))
assert s['pages']>=2 and 'PUBLIC-HINT-1' in s['text'] and 'PUBLIC-HINT-2' in s['text'],s
assert 'PRIVATE-' not in s['text'] and all(not row['private_image_magenta'] and not row['private_ink_berry'] for row in s['rasters'])
assert all(x in k['text'] for x in ('PRIVATE-ANSWER-1','PRIVATE-CRITERIA-2','PRIVATE-COMMENT-1','PRIVATE-IMAGE-1'))
assert sum(row['private_image_magenta'] for row in k['rasters'])>100
assert sum(row['private_ink_berry'] for row in h['rasters'])>100
(out/'PDF-CONTROL.json').write_text(json.dumps(r,ensure_ascii=False,indent=2),'utf-8')
print([(n,v['pages'],[(z['private_image_magenta'],z['private_ink_berry']) for z in v['rasters']]) for n,v in r.items()])
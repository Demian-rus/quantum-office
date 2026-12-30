"""Independent decode of mixed polygon/cube/stroke SVG-backed output.
Compare two selection states (must not paint handles) and the frozen empty area on the old page."""
import io,json,subprocess,sys
from PIL import Image,ImageChops
from pathlib import Path
src,sel,clear,pdf,oldpdf=map(Path,sys.argv[1:])
def im(p):
    x=Image.open(p);x.load();return x.convert('RGB')
def raster(p):
    b=subprocess.run(['pdftoppm','-f','1','-l','1','-singlefile','-r','120',str(p)],capture_output=True,check=True).stdout
    return im(io.BytesIO(b))
def inkdiff(a,b,region):
    assert a.size==b.size
    x,y=a.size;box=tuple(round(q/d*r) for q,d,r in zip(region,[210,297,210,297],[x,y,x,y]))
    diff=ImageChops.difference(a.crop(box),b.crop(box));d=ImageChops.lighter(diff.getchannel(0),diff.getchannel(1));d=ImageChops.lighter(d,diff.getchannel(2));return sum(d.histogram()[12:])
old,selected,unselected=map(im,[src,sel,clear]);assert selected.size==(2480,3508)
assert selected.tobytes()==unselected.tobytes(),'selection/UI leaked into exported PNG'
p0,p1=raster(oldpdf),raster(pdf);regions={'polygon':[20,170,59,208],'cube':[68,170,111,214],'handwriting':[115,180,142,201]}
data={k:{'png':inkdiff(old,selected,v),'pdf':inkdiff(p0,p1,v)} for k,v in regions.items()}
print(json.dumps({'selectionExact':True,'regions':data,'png':selected.size,'pdfRaster':p1.size}))
assert all(v['png']>60 and v['pdf']>12 for v in data.values()),'missing expected object in independent raster'

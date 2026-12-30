"""Raster-only acceptance. Linux: librsvg / gdk-pixbuf and Pillow; Node reads the local registry.\nThis is not a browser screenshot, CSS clipping, or UIA test. Writes no files.\n"""
import json,sys,ctypes as C,subprocess
from pathlib import Path
from PIL import Image,ImageChops
r=C.CDLL('librsvg-2.so.2');g=C.CDLL('libgdk_pixbuf-2.0.so.0');o=C.CDLL('libgobject-2.0.so.0');a=C.c_void_p
def fn(lib,n,restype,*args):
 f=getattr(lib,n);f.argtypes=args;f.restype=restype;return f
new=fn(r,'rsvg_handle_new_from_data',a,C.c_char_p,C.c_size_t,a);render=fn(r,'rsvg_handle_get_pixbuf',a,a);pix=fn(g,'gdk_pixbuf_get_pixels',a,a);stride=fn(g,'gdk_pixbuf_get_rowstride',C.c_int,a);ch=fn(g,'gdk_pixbuf_get_n_channels',C.c_int,a);free=fn(o,'g_object_unref',None,a)
root=Path(__file__).resolve().parents[1]
registry=subprocess.check_output(['node','-e',"""const fs=require('node:fs'),vm=require('node:vm');console.log(vm.runInNewContext(fs.readFileSync('src/core/workspace-icons.js','utf8')+';JSON.stringify({office:QO_WORKSPACE_ICONS,lucide:QO_LUCIDE,sheets:icons})'))"""],cwd=root)
forms=[(n,k,v) for n,d in json.loads(registry).items() for k,v in d.items()];cols=16;rows=(len(forms)+cols-1)//cols;empty=set();edge=set();dif=0;bleed={}
for dim in [16,20,24]:
 for dpi in [1,1.25,1.5,2]:
  z=round(dim*dpi);pitch=z+10;w,h=pitch*cols,pitch*rows;pair=[]
  for color in ['#173d31','#cee9da']:
   inner=[]
   for ix,(n,k,v) in enumerate(forms):inner.append(f'<svg x="{ix%cols*pitch+5}" y="{ix//cols*pitch+5}" width="{z}" height="{z}" viewBox="0 0 24 24" overflow="visible"><g color="{color}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{v}</g></svg>')
   raw=(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}">'+''.join(inner)+'</svg>').encode();hnd=new(raw,len(raw),None);buf=render(hnd);assert ch(buf)==4
   img=Image.frombytes('RGBA',(w,h),C.string_at(pix(buf),stride(buf)*h),'raw','RGBA',stride(buf));free(buf);free(hnd);mask=img.getchannel('A');pair.append(mask)
   for ix,(n,k,v) in enumerate(forms):
    x=ix%cols*pitch+5;y=ix//cols*pitch+5; inside=mask.crop((x,y,x+z,y+z)); box=inside.getbbox();tile=mask.crop((x-5,y-5,x+z+5,y+z+5));tot=sum(j*c for j,c in enumerate(tile.histogram()));sm=sum(j*c for j,c in enumerate(inside.histogram()));frac=(tot-sm)/max(1,tot);
    if frac>0.005:bleed[n+':'+k]=max(bleed.get(n+':'+k,0),round(frac,4))
    if not box:empty.add(n+':'+k)
    elif 0 in box[:2] or z in box[2:]:edge.add(n+':'+k)
  dif+=bool(ImageChops.difference(pair[0],pair[1]).getbbox())
print(json.dumps({'forms':len(forms),'total':len(forms)*24,'empty':sorted(empty),'color_alpha_mismatch':dif,'external_alpha_mass_above_0.5pct':bleed}))
if empty or dif or bleed: sys.exit(1)

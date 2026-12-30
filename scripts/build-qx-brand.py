#!/usr/bin/env python3
"""Regenerate the original QX identity assets. Build/install does not need these author tools.
Python 3 + Pillow; system librsvg 2, Cairo and GLib. No network or fonts for the actual marks.
"""
from pathlib import Path
import argparse,ctypes as C,ctypes.util,hashlib,html,io,json,struct
from PIL import Image,ImageDraw,ImageFont

def svg(w,h,caption,body):
 return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><title>{html.escape(caption)}</title>'+body+'</svg>\n').encode()
def paint(value,p):
 for k in ('ink','field','accent'):value=value.replace('$'+k,p[k])
 return value
def field(cfg,p):return '<path d="'+cfg['field']+'" fill="'+p['field']+'"/>'
def mark(cfg,p):
 return (f'<path fill-rule="evenodd" d="{cfg["q"]}" fill="{p["ink"]}"/>'
 +f'<path d="{cfg["tail"]}" fill="{p["ink"]}"/><path d="{cfg["x"]}" fill="{p["accent"]}"/>')
def tile(cfg,body,p):
 return field(cfg,p)+(mark(cfg,p) if body=='datum' else paint(body,p))
def lockup(cfg,p,dark):
 # Outlined, hand-constructed letters: no external fonts or machine-dependent text metrics.
 x=44;parts=[field(cfg,p),mark(cfg,p)]
 for word,stroke,sw in [('QUANTUM',('#E4F0EC' if dark else '#1B3532'),1.85),('OFFICE',('#ABC9C2' if dark else '#425D57'),1.45)]:
  for ch in word:
   path,advance=cfg['glyph'][ch]
   parts.append(f'<path transform="translate({x} 8)" d="{path}" fill="none" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="square" stroke-linejoin="round"/>')
   x+=advance+1
  x+=7
 return svg(x-5,32,'Quantum Office', ''.join(parts))
def raster(data,w,h):
 # Rasterize the actual SVG via librsvg, then let Cairo serialize native premultiplied pixels to PNG.
 # Using a memory callback means proof images never need a display, browser, or temporary file.
 global R,V,G
 if 'R' not in globals():
  def lib(name):return C.CDLL(ctypes.util.find_library(name) or name)
  R,V,G=lib('rsvg-2'),lib('cairo'),lib('gobject-2.0')
  ptr=C.c_void_p
  for obj,name,restype,args in [(R,'rsvg_handle_new_from_data',ptr,[ptr,C.c_size_t,ptr]),(R,'rsvg_handle_render_document',C.c_int,[ptr,ptr,ptr,ptr]),(G,'g_object_unref',None,[ptr]),(V,'cairo_image_surface_create',ptr,[C.c_int,C.c_int,C.c_int]),(V,'cairo_create',ptr,[ptr]),(V,'cairo_destroy',None,[ptr]),(V,'cairo_surface_destroy',None,[ptr]),(V,'cairo_surface_write_to_png_stream',C.c_int,[ptr,ptr,ptr])]:
   fn=getattr(obj,name);fn.restype=restype;fn.argtypes=args
 obj=R.rsvg_handle_new_from_data(data,len(data),None);assert obj
 surface=V.cairo_image_surface_create(0,w,h);cr=V.cairo_create(surface)
 try:
  viewport=(C.c_double*4)(0,0,w,h)
  assert R.rsvg_handle_render_document(obj,cr,C.byref(viewport),None)
  out=bytearray()
  @C.CFUNCTYPE(C.c_int,C.c_void_p,C.c_void_p,C.c_uint)
  def write(_,block,n):
   out.extend(C.string_at(block,n));return 0
  assert V.cairo_surface_write_to_png_stream(surface,write,None)==0
  return bytes(out)
 finally:V.cairo_destroy(cr);V.cairo_surface_destroy(surface);G.g_object_unref(obj)
def ico(frames):
 head=struct.pack('<HHH',0,1,len(frames));offset=6+16*len(frames);directory=b'';raw=b''
 for size,payload in frames:
  directory+=struct.pack('<BBBBHHII',size%256,size%256,0,0,1,32,len(payload),offset);raw+=payload;offset+=len(payload)
 return head+directory+raw
def build(cfg):
 files={};p=cfg['palette']['light'];q=cfg['palette']['dark'];names=[]
 for slug,ru,en,why,body in cfg['concepts']:
  files['concepts/'+slug+'.svg']=svg(32,32,'QX · '+ru,tile(cfg,body,p));names.append(slug)
 for fname,pal in [('primary',p),('dark',q)]:
  files[f'masters/qx-{fname}.svg']=svg(32,32,'QX '+fname,tile(cfg,'datum',pal))
 for name,color in [('mono','#161C1C'),('reverse','#FFFFFF')]:
  files['masters/qx-'+name+'.svg']=svg(32,32,'QX '+name,mark(cfg,{'ink':color,'accent':color}))
 for name,pal,dark in [('light',p,False),('dark',q,True)]:
  files[f'masters/quantum-office-horizontal-{name}.svg']=lockup(cfg,pal,dark)
 for slug,(label,meaning,body) in cfg['family'].items():
  files['family/'+slug+'.svg']=svg(32,32,label,tile(cfg,body,p))
  files['family/'+slug+'-64.png']=raster(files['family/'+slug+'.svg'],64,64)
 sizes=(16,20,24,32,48,64,128,256,512,1024)
 for n in sizes:files[f'png/qx-office-{n}.png']=raster(files['masters/qx-primary.svg'],n,n)
 for name in ('dark','mono','reverse'):files['png/qx-'+name+'-128.png']=raster(files['masters/qx-'+name+'.svg'],128,128)
 files['windows/Quantum-Office.ico']=ico([(n,files[f'png/qx-office-{n}.png']) for n in sizes if n<=256])
 # Proof uses the real pixels above, not an enlarged vector described as a 16 px test.
 def actual(key,n):return Image.open(io.BytesIO(raster(files[key],n,n))).convert('RGBA')
 image=Image.new('RGB',(960,446),'#F4F7F5');draw=ImageDraw.Draw(image)
 def font(n):
  try:return ImageFont.truetype('DejaVuSans.ttf',n)
  except OSError:return ImageFont.load_default(size=n)
 def put(im,x,y):image.paste(im,(x,y),im)
 draw.text((22,15),'QX  /  IDENTITY STUDY',font=font(23),fill='#183C38')
 draw.text((22,53),'Six original geometries at identical optical size',font=font(15),fill='#425D57')
 for i,(slug,ru,en,why,body) in enumerate(cfg['concepts']):
  x=24+i*156;put(actual('concepts/'+slug+'.svg',82),x,83)
  draw.text((x,175),f'0{i+1}  {en}',font=font(14),fill='#183C38')
 draw.line((22,211,938,211),fill='#C3D0C9',width=1)
 draw.text((22,230),'DATUM / selected',font=font(20),fill='#183C38');draw.text((22,269),'Native 16 px',font=font(14),fill='#425D57')
 small=actual('masters/qx-primary.svg',16);put(small,24,300);put(small.resize((96,96),Image.Resampling.NEAREST),68,298)
 draw.text((185,330),'6× nearest-neighbour',font=font(14),fill='#425D57')
 for i,slug in enumerate(cfg['family']):
  x=385+(i%3)*169;y=240+(i//3)*72;put(actual('family/'+slug+'.svg',46),x,y)
  draw.text((x+54,y+15),slug.capitalize(),font=font(14),fill='#183C38')
 out=io.BytesIO();image.save(out,format='PNG');files['proof/identity-board.png']=out.getvalue()
 files['SHA256SUMS']=(''.join(hashlib.sha256(v).hexdigest()+'  '+k+'\n' for k,v in sorted(files.items()))).encode()
 return files

if __name__=='__main__':
 root=Path(__file__).resolve().parents[1]/'brand/qx'
 parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
 cfg=json.loads((root/'identity.json').read_text(encoding='utf-8'));files=build(cfg)
 for rel,data in files.items():
  target=root/rel
  if args.check:
   if not target.is_file():raise SystemExit('Missing '+rel)
   # Different valid renderer/font builds can compress PNG differently. Geometry and actual
   # app/native assets are checked in the Node contract, while this flag checks direct reproduction.
   if target.read_bytes()!=data:raise SystemExit('Different '+rel+'; check the rasterizer and proof font versions')
  else:
   target.parent.mkdir(exist_ok=True,parents=True);target.write_bytes(data)
 print(f'{len(files)} QX brand assets '+('verified' if args.check else 'generated'))

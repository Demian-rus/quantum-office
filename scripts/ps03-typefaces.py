"""Build the additional offline PHOTO STUDIO 03 specimens. Resources are data only:
upstream Google Fonts immutable tree or Peter Wiegel's original archives, each with
its own matching OFL and hash. Never runs code or installers from font packages."""
from pathlib import Path
import base64,concurrent.futures,hashlib,io,json,os,re,sys,time,urllib.request,urllib.parse,zipfile
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'src/styles/ps03-typefaces.css'
DOC=ROOT/'docs/licenses/photo-fonts-03'
STAGE=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'.font-build-ps03'
RAW=STAGE/'original'
GF_REV='d50d12f162efc7bde4ce60f64b03949c56c9f317'
GO='https://raw.githubusercontent.com/google/fonts/'+GF_REV+'/ofl/'
# Distinct primary sources. Authoritative coverage is the inspected binary, not a catalog tag.
PICKS=[
('germanica','Germanica','Готические',400),('cathohenzollern','CAT Hohenzollern','Готические',400),
('greatvibes','Great Vibes','Каллиграфический',400),('pacifico','Pacifico','Кисть',400),('pangolin','Pangolin','Рукописный',400),('comforterbrush','Comforter Brush','Кисть',400),('amaticSc'.lower(),'Amatic SC','Рукописный',700),('shantellsans','Shantell Sans','Рукописный',500),('kurale','Kurale','Книжный',400),('alice','Alice','Книжный',400),
('seymourone','Seymour One','Сверхжирный',400),('delagothicone','Dela Gothic One','Сверхжирный',400),('playfairdisplay','Playfair Display','Жирный плакатный',900),('alegreyasanssc','Alegreya Sans SC','Жирный плакатный',900),('geologica','Geologica','Сверхжирный',900),('rampartone','Rampart One','Контурный',400),('rubikdirt','Rubik Dirt','Фактурный плакатный',400),
('kellyslab','Kelly Slab','Декоративный',400),('stick','Stick','Разрезной плакатный',400),('bitter','Bitter','Брусковый',650),('yesevaone','Yeseva One','Ретро',400),('brygada1918','Brygada 1918','Книжный',400),('vollkornsc','Vollkorn SC','Капитель',600),
('badscript','Bad Script','Рукописный',400),('underdog','Underdog','Меловой',400),('didactgothic','Didact Gothic','Гротеск',400),('viaodalibre','Viaoda Libre','Декоративный',400),('podkova','Podkova','Брусковый',400),('elMessiri'.lower(),'El Messiri','Декоративный',600),('oranienbaum','Oranienbaum','Книжный',400),('prostoone','Prosto One','Широкий плакатный',400),('arsenal','Arsenal','Узкий плакатный',700),('gabriela','Gabriela','Антиква',400),('spectralsc','Spectral SC','Капитель',700)]
ALPH=''.join(chr(i) for i in range(0x410,0x450))+'Ёё0123456789'
PUNCT='.,:;!?«»—–№()-%'
KEEP=set(range(0x20,0x250))|set(range(0x300,0x530))|set(range(0x2000,0x2190))|set(range(0x2190,0x2310))|{0x25ca,0xfffd}
def sh(b):return hashlib.sha256(b).hexdigest()
def get(url):
 key=STAGE/('cache-'+sh(url.encode())[:24])
 if key.exists():return key.read_bytes()
 last=None
 for _ in range(2):
  try:
   with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'QuantumOffice-FontAudit/1'}),timeout=23) as r:b=r.read(38_000_001)
   if len(b)>38_000_000:raise ValueError('oversize')
   key.write_bytes(b);return b
  except Exception as e:last=e
 raise last
def gg(s,n,group,weight):
 if s in ['germanica','cathohenzollern']:
  slug='Germanica' if s=='germanica' else 'CATHohenzollern'
  url='https://www.peter-wiegel.de/Fonts/'+slug+'.zip'; z=zipfile.ZipFile(io.BytesIO(get(url)))
  f=next(a for a in z.namelist() if a.endswith('.ttf'));b=z.read(f)
  assert sh(b)=={'Germanica':'34a20233068f080c6749081ebafe0d0a7ef5df8d8ec04fa5ced8e794fc105bbb','CATHohenzollern':'23db7ae1a3de548b06503ab1323f3b07a87ef584e1a08319499ab829884d7c93'}[slug]
  lic=z.read('OFL.txt').decode('cp1252');author='Peter Wiegel';origin='https://www.peter-wiegel.de/'+slug+'.html'
 else:
  root=GO+s+'/';meta=get(root+'METADATA.pb').decode();lic=get(root+'OFL.txt').decode('utf8').lstrip('\ufeff');author=re.search(r'^designer: "([^"]+)',meta,re.M)[1];repo=re.search(r'repository_url: "([^"]+)',meta);origin=repo[1] if repo else 'https://github.com/google/fonts/tree/'+GF_REV+'/ofl/'+s
  fonts=re.findall(r'fonts \{(.*?)\n\}',meta,re.S);normal=[v for v in fonts if 'style: "normal"' in v];obj=min(normal,key=lambda v:0 if '[' in re.search(r'filename: "([^"]+)',v)[1] else abs(int(re.search(r'weight: (\d+)',v)[1])-weight))
  f=re.search(r'filename: "([^"]+)',obj)[1];url=root+urllib.parse.quote(f,safe='');b=get(url)
 assert 'OPEN FONT LICENSE' in lic.upper() and '1.1' in lic
 ft=TTFont(io.BytesIO(b),recalcTimestamp=False);fmap=ft.getBestCmap();missing=''.join(c for c in ALPH if ord(c) not in fmap)
 if missing:raise ValueError('Russian glyphs missing: '+missing)
 version=ft['name'].getDebugName(5) or ('head revision '+str(round(ft['head'].fontRevision,3))); origfamily=ft['name'].getDebugName(16) or ft['name'].getDebugName(1)
 op=RAW/s;op.mkdir(parents=True,exist_ok=True);data=op/f;data.write_bytes(b)
 notices=' '.join((ft['name'].getDebugName(i) or '') for i in [0,13])
 header=(lic.split('PREAMBLE')[0]+' '+notices).split('DEFINITIONS')[0];reserved=bool(re.search(r'reserved (?:font )?name',header,re.I));variable='fvar' in ft
 cut='QC'+sh(b)[:10].upper();subsetname='QX Letterpress '+cut; original_modified=ft['head'].modified
 if ft['OS/2'].fsType & (0x0002|0x0100|0x0200):raise ValueError('conflicting embedding rights in source font')
 if 'fvar' in ft:
  loc={ax.axisTag:max(ax.minValue,min(ax.maxValue,weight if ax.axisTag=='wght' else ax.defaultValue)) for ax in ft['fvar'].axes};ft=instantiateVariableFont(ft,loc,inplace=True)
 opts=subset.Options();opts.name_IDs=['*'];opts.name_languages=['*'];opts.layout_features=['*'];sub=subset.Subsetter(options=opts);sub.populate(unicodes=KEEP);sub.subset(ft)
 # OFL license and upstream rights intact; offline derivative has a new family, full and PS name,
 # distinct from every upstream Reserved Font Name. Only original, unmodified file may be installed.
 for rec in ft['name'].names:
  value={1:subsetname,2:'Regular',3:'Quantum Office PS03 '+s+' '+sh(b)[:10],4:subsetname,6:'QXLetterpress-'+cut,16:subsetname,17:'Regular',21:subsetname,22:'Regular'}.get(rec.nameID)
  if value:
   try:rec.string=value.encode(rec.getEncoding())
   except UnicodeError: rec.string=value.encode('ascii','replace')
 ft['head'].modified=original_modified;ft.flavor='woff';ft.recalcTimestamp=False;out=io.BytesIO();ft.save(out);bb=out.getvalue();ff=TTFont(io.BytesIO(bb));assert set(ord(c) for c in ALPH)<=ff.getBestCmap().keys()
 if reserved:bb=b;subsetname=origfamily
 return {'slug':s,'name':n,'group':group,'reservedName':reserved,'webFormat':'ttf' if reserved else 'woff','variableOriginal':variable,'weight':weight,'author':author,'version':version,'source':url,'upstream':origin,'originalFamily':origfamily,'webFamily':subsetname,'originalEmbeddingFlags':ft['OS/2'].fsType,'originalFile':f,'originalSHA256':sh(b),'webSHA256':sh(bb),'webBytes':len(bb),'license':'SIL OFL 1.1','licenseSHA256':sh(lic.replace('\r\n','\n').encode()),'missingPunctuation':''.join(c for c in PUNCT if ord(c) not in fmap)},lic,bb
def main():
 STAGE.mkdir(parents=True,exist_ok=True);DOC.mkdir(parents=True,exist_ok=True);RAW.mkdir(exist_ok=True)
 have={v['name'] for v in json.loads((ROOT/'docs/licenses/photo-fonts/fontsource-lock.json').read_text('utf8')).values()};args=[p for p in PICKS if p[1] not in have]
 def work(p):
  try:return gg(*p)
  except Exception as e:print(p[0],repr(e),flush=True);return None
 with concurrent.futures.ThreadPoolExecutor(5) as pool:out=list(pool.map(work,args))
 valid=[x for x in out if x];blocks=['/* Generated; open font assets are fetched by the browser only when used in Photo. */'];manifest=[]
 for meta,lic,b in valid:
  manifest.append(meta);(DOC/(meta['slug']+'.txt')).write_text(lic.replace('\r\n','\n'),encoding='utf8',newline='\n')
  fmt=meta['webFormat'];driver='truetype' if fmt=='ttf' else 'woff';axis=('font-variation-settings:"wght" '+str(meta['weight'])+';') if fmt=='ttf' and meta['variableOriginal'] else ''
  blocks.extend(['/*! '+lic.replace('*/','* /')+' */','@font-face{font-family:"QXPS '+meta['name']+'";font-style:normal;font-weight:400;'+axis+'font-display:swap;src:url(data:font/'+fmt+';base64,'+base64.b64encode(b).decode()+') format("'+driver+'");}'])
 assert len(valid)==len(args),'Incomplete family set: '+str([p[1] for p in args if not any(m['name']==p[1] for m,_,_ in valid)])
 (DOC/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n');OUT.write_text('\n'.join(blocks)+'\n',encoding='utf8',newline='\n')
 print([(m['name'],m['missingPunctuation']) for m,_,_ in valid],flush=True)
if __name__=='__main__':main()

"""Rebuild the portable Photo Studio font sheet from reviewed, pinned Fontsource packages.
No package is installed or executed. Only LICENSE, metadata, CSS and WOFF2 are read."""
from pathlib import Path
import base64, hashlib, io, json, re, tarfile, urllib.request, concurrent.futures, sys
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'src/styles/ps01-typefaces.css'
DOC=ROOT/'docs/licenses/photo-fonts'
FAMILIES={'manrope':'Manrope','montserrat':'Montserrat','oswald':'Oswald','pt-serif':'PT Serif','lora':'Lora','ibm-plex-mono':'IBM Plex Mono','caveat':'Caveat','russo-one':'Russo One','unbounded':'Unbounded','prata':'Prata','rubik':'Rubik','literata':'Literata'}
# PS02 independently designed Cyrillic families; variants do not count as families.
FAMILIES.update({"tektur":"Tektur","stalinist-one":"Stalinist One","press-start-2p":"Press Start 2P","poiret-one":"Poiret One","comfortaa":"Comfortaa","cormorant-garamond":"Cormorant Garamond","lobster":"Lobster","marck-script":"Marck Script","bad-script":"Bad Script","neucha":"Neucha","forum":"Forum","old-standard-tt":"Old Standard TT","jura":"Jura","podkova":"Podkova","philosopher":"Philosopher","yanone-kaffeesatz":"Yanone Kaffeesatz","rubik-mono-one":"Rubik Mono One","ruslan-display":"Ruslan Display"})
LOCK=DOC/'fontsource-lock.json'
def read(url): 
    with urllib.request.urlopen(url,timeout=45) as r: return r.read()
def one(args):
    slug,name,old=args
    version=old.get('version','latest')
    meta=json.loads(read('https://registry.npmjs.org/@fontsource/'+slug+'/'+version))
    dist=meta['dist'];url=dist['tarball'];assert url.startswith('https://registry.npmjs.org/@fontsource/'+slug+'/-/')
    raw=read(url); integrity='sha512-'+base64.b64encode(hashlib.sha512(raw).digest()).decode()
    assert integrity==dist['integrity'] and (not old or integrity==old['integrity'])
    tar=tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz')
    names=set(tar.getnames())
    lic=next((x for x in ('package/LICENSE','package/LICENSE.txt','package/LICENSE.md') if x in names),None)
    assert lic,slug
    license=tar.extractfile(lic).read().decode('utf-8-sig')
    if not ('OPEN FONT LICENSE' in license.upper() or 'PT FONTS' in license.upper()): raise RuntimeError(name+': inspect license '+license[:200])
    blocks=[]; manifest=[]; css0=''
    for w in [400,700]:
      for st in ['normal','italic']:
        # fontsource plain css one file per subset; retain exact supplied unicode-range from full css
        cssfile='package/'+str(w)+('-italic' if st=='italic' else '')+'.css'
        if cssfile not in names:continue
        txt=tar.extractfile(cssfile).read().decode()
        for sub in ['cyrillic','latin','latin-ext']:
          match=re.search(r'/\*[^*]*\s'+re.escape(sub)+r'\s*\*/\s*(@font-face\s*\{[^}]+\})',txt,flags=re.I)
          if not match:
            candidates=re.findall(r'@font-face\s*\{[^}]+\}',txt)
            match=next((m for m in candidates if f'-{sub}-{w}-{st}.woff2' in m or f'-{sub}-{w}-{st}.woff' in m),None)
            if not match:continue
            block=match
          else:block=match.group(1)
          source='package/files/'+slug+'-'+sub+'-'+str(w)+'-'+st+'.woff2'
          if source not in names:raise RuntimeError('missing '+source+' / '+repr(list(names)[:10]))
          dat=tar.extractfile(source).read(); assert dat[:4]==b'wOF2'
          ur=re.search('unicode-range:\\s*([^;]+);',block,re.I)
          if not ur:raise RuntimeError('no CSS range '+source)
          manifest.append((source,hashlib.sha256(dat).hexdigest()))
          blocks.append('@font-face{font-family:"QXPS '+name+'";font-style:'+st+';font-weight:'+str(w)+';font-display:block;src:url(data:font/woff2;base64,'+base64.b64encode(dat).decode()+') format("woff2");unicode-range:'+ur.group(1)+';}')
    if not any('cyrillic-400-normal' in s for s,h in manifest): raise RuntimeError('no Cyrillic '+name)
    return slug,license,{ 'name':name,'version':meta['version'],'url':url,'integrity':integrity,'files':dict(manifest)},blocks
def main():
  lock=json.loads(LOCK.read_text(encoding='utf8')) if LOCK.exists() else {}
  DOC.mkdir(parents=True,exist_ok=True)
  with concurrent.futures.ThreadPoolExecutor(4) as executor:
    data=list(executor.map(one,[(k,n,lock.get(k,{})) for k,n in FAMILIES.items()]))
  rules=['/* Generated from immutable, verified Fontsource WOFF2 packages: see docs/licenses/photo-fonts. */']; new={}
  for slug,license,meta,blocks in data:
    (DOC/(slug+'.txt')).write_text(license,encoding='utf8',newline='\n'); new[slug]=meta
    rules.append('/*! '+license.replace('*/','* /')+' */');rules.extend(blocks);print(slug,len(blocks))
  LOCK.write_text(json.dumps(new,ensure_ascii=False,indent=2)+'\n',encoding='utf8',newline='\n')
  OUT.write_text('\n'.join(rules)+'\n',encoding='utf8',newline='\n')
if __name__=='__main__':
  main()
  import runpy
  runpy.run_path(str(ROOT/'scripts/ps02-prata-numero.py'),run_name='__main__')


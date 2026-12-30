"""Independent checks of the photo/cover/lesson deliverables exported by the web UI.
Usage: python tests/ps01-qa-exports.py VARIANT_FOLDER LESSON_FOLDER PHOTO_FOLDER REPORT.json
"""
import importlib.util,json,math,sys
from pathlib import Path
sys.dont_write_bytecode=True
mod=importlib.util.spec_from_file_location('ps01files',Path(__file__).with_name('ps01-qa-files.py'));files=importlib.util.module_from_spec(mod);mod.loader.exec_module(files)
v,l,p,dest=map(Path,sys.argv[1:]);reports={}
for prefix,folder,items in [('variant',v,['01-horizontal.png','02-vertical.png','03-a4.png','03-a4.jpg','03-a4.webp','03-a4.pdf','all.zip','all.pdf']),('lesson',l,['illustration.png','lesson.zip','lesson.pdf']),('photo',p,['photo.jpg','photo-no-split.jpg'])]:
 reports[prefix]={n:files.inspect_file(folder/n) for n in items}
q=json.loads((v/'cover-variants.qstudio').read_text(encoding='utf8'));r=reports['variant'];series=r['all.zip']['images'];assert [tuple(o['stored_size']) for o in series]==[(int(i.get('exportWidth',i['width'])),int(i.get('exportHeight',i['height']))) for i in q['pages']];assert tuple(r['01-horizontal.png']['image']['stored_size'])==(1280,720);assert tuple(r['02-vertical.png']['image']['stored_size'])==(1080,1920)
for ext in ['png','jpg','webp']:
 img=r['03-a4.'+ext]['image'];assert tuple(img['stored_size'])==(2480,3508);assert img['format']=={'png':'PNG','jpg':'JPEG','webp':'WEBP'}[ext];assert ext=='webp' or all(abs(i-300)<.1 for i in img['dpi'])
assert r['03-a4.pdf']['pages']==1 and any('A4' in line for line in r['03-a4.pdf']['media']);assert r['all.pdf']['pages']==len(r['all.pdf']['raster'])==len(series)==3
r=reports['lesson'];a=r['illustration.png']['image'];assert tuple(a['alpha_range'])==(0,255) and 0<a['transparent_pixels']<1000000;assert len(r['lesson.zip']['images'])==2 and tuple(r['lesson.zip']['images'][0]['alpha_range'])==(255,255) and r['lesson.zip']['images'][1]['dhash']==a['dhash'];assert r['lesson.pdf']['pages']==len(r['lesson.pdf']['raster'])==2
r=reports['photo'];a=r['photo.jpg']['image'];assert a['format']=='JPEG' and tuple(a['stored_size'])==(4000,3000);assert r['photo.jpg']['sha256']==r['photo-no-split.jpg']['sha256'];dest.write_text(json.dumps({'pass':True,'reports':reports},ensure_ascii=False,indent=2),encoding='utf8');print('PASS: independently decoded and verified 13 outputs, original-size JPG, full RGBA/ZIP CRC, rasterized PDF, 300 dpi A4 and project-order series.')

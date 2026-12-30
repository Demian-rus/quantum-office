"""Independent decode of built-in Kitchen and the QSTEMPLATE cold profile UI PNG."""
from pathlib import Path
import hashlib, json, sys
from PIL import Image, ImageChops
out=Path(sys.argv[1] if len(sys.argv)>1 else '../../VALIDATION/PHOTO-STUDIO02/library')
refs=[out/'kitchen-reference.png',out/'kitchen-import-export.png']
a,b=(Image.open(p).convert('RGBA') for p in refs)
assert a.size==b.size==(1280,720)
diff=ImageChops.difference(a,b)
channels=[c.getbbox() for c in diff.split()]
assert not any(channels),channels
report={'candidate':json.loads((out/'library-browser.json').read_text('utf-8'))['sha256'],'size':a.size,'compared_pixels':a.width*a.height,'different_pixels':0,'raw_rgba_sha256':hashlib.sha256(a.tobytes()).hexdigest(),'file_sha256':[hashlib.sha256(p.read_bytes()).hexdigest() for p in refs]}
(out/'library-pixels.json').write_text(json.dumps(report,indent=2),'utf-8')
print(report)


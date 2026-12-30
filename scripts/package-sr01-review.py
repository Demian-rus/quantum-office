"""Pack SR01 architect handoff from explicit synthetic evidence roots only.
Usage: python scripts/package-sr01-review.py VALIDATION_ROOT C02 BASELINE_WORKTREE SOURCE_WORKTREE
The output ZIP excludes all test browser profiles, native private DBs, installers, and build caches.
"""
import hashlib, json, os, pathlib, re, shutil, subprocess, sys, zipfile
v=pathlib.Path(sys.argv[1]).resolve(); phase=sys.argv[2]; base=pathlib.Path(sys.argv[3]).resolve(); repo=pathlib.Path(sys.argv[4]).resolve()
assert v.name=='STABILITY-RELIABILITY-01' and re.fullmatch(r'C\d{2}',phase)
candidate=v/'CANDIDATES'/phase
delivery=v/'DELIVERY';delivery.mkdir(exist_ok=True)
report=v/'ROOT'/'FINAL-REPORT.md'; assert report.is_file()
out=delivery/'Quantum-Office-SR01-REVIEW.zip'
demo=delivery/'Quantum-Office-SR01-DEMO.html'; assert demo.is_file()
head=subprocess.check_output(['git','-C',str(repo),'rev-parse','HEAD'],text=True).strip()
base_sha='0c8d4b63d52524f7e0294161f1c1c868a1b32c2e'
patch=subprocess.check_output(['git','-C',str(repo),'diff','--binary',base_sha,head])
patch_path=v/'ROOT'/'SR01.patch';patch_path.write_bytes(patch)
subprocess.run(['git','-C',str(base),'apply','--check',str(patch_path)],check=True)
sha=lambda p: hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
files={}
def add(p,name):
    p=pathlib.Path(p).resolve()
    assert p.is_relative_to(v),str(p)
    assert p.is_file() and not p.is_symlink(),str(p)
    assert not name.startswith('/') and '..' not in pathlib.PurePosixPath(name).parts
    if name in files: raise RuntimeError('Duplicate: '+name)
    files[name]=p
def walk(root, prefix):
    # Only evidence reports, code for tests, screenshots and deliberately
    # authored synthetic Q-format fixtures. Never walk browser-profile trees.
    permitted={'.md','.txt','.json','.png','.pdf','.csv','.cjs','.mjs','.js','.py','.ps1','.rs','.toml','.sql','.lock','.qbackup','.qwbank','.qwork','.qbook','.qdoc','.qslides','.qmaterial','.qdiag','.log'}
    forbidden={'build','build-temp','cargo-target','candidate-assets','transient','profiles','profile','source','target','node_modules','default','cache','gpuCache','code cache','__pycache__','downloads','session storage','local storage','indexeddb','.git','user data'}
    for d,dirs,names in os.walk(root,followlinks=False):
        dirs[:]=[x for x in dirs if x.lower() not in {y.lower() for y in forbidden} and not re.search(r'profile|^synthetic-|^green-\d+|^red-\d+|^origin-\d+|^dest-\d+|^user.?data|^tmp|^cache',x,re.I) and not pathlib.Path(d,x).is_symlink()]
        for n in names:
            p=pathlib.Path(d,n); rel=p.relative_to(root)
            if p.suffix.lower() not in permitted or p.stat().st_size>15*1024*1024:continue
            if re.search(r'^Local State$|^Preferences$|^Secure Preferences$|^History$|^Cookies$|^Login Data$|access.token|secret|credential',n,re.I):continue
            if any(x.lower()=='profiles' for x in rel.parts):continue
            add(p,prefix+'/'+rel.as_posix())
add(report,'REPORT.md')
add(v/'REQUIREMENTS.md','REQUIREMENTS.md')
add(patch_path,'SR01.patch')
add(candidate/'Quantum-Office.html','Quantum-Office.html')
add(v/'BASELINE-NODE.log','baseline/BASELINE-NODE.log')
for a in 'ABCDEF':
    assert (v/a/'PROTOCOL.md').is_file(),f'Missing protocol {a}'
    walk(v/a,'protocols/'+a)
# Candidate files are deliberately enumerated. Root/DEMO and load stores are excluded.
for n in ('build.log','full-check.log','unit.log','education.log','ink-lifecycle.log','ink-receiver.log','appearance.log','ui-contract.log','ps03-contract.log','ps04-contract.log'):
    if (candidate/n).is_file():add(candidate/n,'final/'+n)
for n in ('education','ink-lifecycle','ink-receiver','appearance','demo-test','demo-test-stroke','adjacent','ui-contract','ps03-contract','ps04-contract'):
    if (candidate/n).is_dir():walk(candidate/n,'final/'+n)
if (candidate/'load'/'result.json').is_file():add(candidate/'load'/'result.json','final/browser-load.json')
for n in ('C01','C02'):
    old=v/'CANDIDATES'/n
    for log in ('build.log','unit.log','education.log','ink-lifecycle.log','ink-receiver.log'):
        if (old/log).is_file():add(old/log,'iteration/'+n+'/'+log)
    if (old/'load'/'result.json').is_file():add(old/'load'/'result.json','iteration/'+n+'/browser-load.json')
native={}
for p in sorted((candidate/'native').iterdir()):
    if p.is_file():native[p.name]={'bytes':p.stat().st_size,'sha256':sha(p)}
manifest={'base':base_sha,'HEAD':head,'candidate':phase,'ordinary':{'sha256':sha(candidate/'Quantum-Office.html'),'bytes':(candidate/'Quantum-Office.html').stat().st_size},'demo':{'sha256':sha(demo),'bytes':demo.stat().st_size},'native_bundle_manifest':native,'patch_sha256':sha(patch_path),'archive_entries':{k:{'sha256':sha(p),'bytes':p.stat().st_size} for k,p in sorted(files.items())},'isolation':'Only synthetic evidence files; no profile directories, databases, binaries or installer.'}
manifest_path=v/'ROOT'/'FINAL-MANIFEST.json';manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
with zipfile.ZipFile(out,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=7) as z:
    for name,p in sorted(files.items()):z.write(p,name)
    z.write(manifest_path,'MANIFEST.json')
    z.writestr('SHA256SUMS.txt','\n'.join(f"{info['sha256']}  {name}" for name,info in manifest['archive_entries'].items())+'\n'+sha(manifest_path)+'  MANIFEST.json\n')
with zipfile.ZipFile(out) as z:
    assert z.testzip() is None
    names=z.namelist();assert len(names)==len(set(names))
    assert not any(re.search(r'(^|/)(Default|Local State|Cookies|Login Data|profiles?|node_modules|cargo-target)(/|$)|\.(exe|msi|db|sqlite|sqlite3|wal|shm)$',n,re.I) for n in names),names
    dest=v/'ROOT'/('verify-review-'+phase)
    assert not dest.exists(),dest
    z.extractall(dest)
    for n,info in manifest['archive_entries'].items():assert sha(dest/n)==info['sha256'],n
    subprocess.run(['git','-C',str(base),'apply','--check',str(dest/'SR01.patch')],check=True)
receipt={'head':head,'candidate':phase,'archive_entries':len(names),'zip_bytes':out.stat().st_size,'zip_sha256':sha(out),'demo_bytes':demo.stat().st_size,'demo_sha256':sha(demo),'patch_check':True,'unpack_check':True,'native_manifest':native}
(v/'ROOT'/'DELIVERY-VERIFIED.json').write_text(json.dumps(receipt,indent=2),encoding='utf-8')
print(json.dumps(receipt,indent=2))

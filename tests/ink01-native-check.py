"""Compile only the actual bank validator and its two model modules, never the app.
Usage: python tests/ink01-native-check.py OUT_DIR RUST_DEPS_DIR PS04_SAVED_JSON CANDIDATE_SAVED_JSON
Windows local acceptance: read-only reuse of the existing project's Rust 1.93.1 debug rlibs.
Not a Tauri build, SQLite exchange, or device/installed-app test.
"""
from pathlib import Path
import hashlib,subprocess,sys
out,deps,old,new=map(lambda a:Path(a).resolve(),sys.argv[1:]);src=Path(__file__).resolve().parents[1]/'src-tauri'/'src'
out.mkdir(parents=True,exist_ok=True)
b=(src/'bank.rs').read_text('utf-8');a=(src/'bank_archive.rs').read_text('utf-8')
body='use serde_json::Value; use anyhow::{Context,Result,ensure,bail,anyhow};\n'+b[b.index("fn s<'a>"):b.index('fn exam_years')]+b[b.index('pub(crate) fn ink_ref('):b.index('fn ink_add_ref(')]
body+=a[a.index('fn bounded('):a.index('fn attachment_check(')]
for f in ('bank_ink_solids.rs','bank_ink_geometry2d.rs'):
 body=body.replace('#[path="'+f+'"]','#[path="'+(src/f).as_posix()+'"]')
for name,data in [('ps04',old),('candidate',new)]:
 assert data.name=='saved.json'
 body+='\n#[test] fn actual_'+name+'(){let m:Value=serde_json::from_str(include_str!("'+data.as_posix()+'")).unwrap();model_check(&m).unwrap();assert_eq!(m["pages"][0]["strokes"].as_array().unwrap().len(),17);}\n'
rs=out/'ink01_native.rs';rs.write_text(body,encoding='utf-8')
exe=out/'ink01_native_tests.exe'
args=['rustup','run','1.93.1','rustc','--edition','2021','--test',str(rs)]
for lib in ['serde_json','anyhow']:
 args+=['--extern',lib+'='+str(next(deps.glob('lib'+lib+'*.rlib')))]
args+=['-L','dependency='+str(deps),'-o',str(exe)]
subprocess.run(args,check=True)
res=subprocess.run([str(exe),'--nocapture'],text=True,capture_output=True,check=True)
info='Standalone rustc 1.93.1 --test; native model_check, not cargo test/SQLite/Tauri.\n'
for k,p in [('PS04 model',old),('Candidate model',new),('bank_archive.rs',src/'bank_archive.rs'),('bank_ink_solids.rs',src/'bank_ink_solids.rs'),('bank_ink_geometry2d.rs',src/'bank_ink_geometry2d.rs')]:
 info+=k+' SHA-256 '+hashlib.sha256(p.read_bytes()).hexdigest()+'\n'
(out/'result.txt').write_text(info+res.stdout,encoding='utf-8')
print(res.stdout)

"""INK02 standalone native storage validation from exact production sources.
Uses cached debug rlibs; no Cargo build, network, SQLite, Tauri or user profile.
Usage: python tests/ink02-native-check.py OUT_DIR RUST_DEPS_DIR PS04_MODEL_JSON INK01_MODEL_JSON
Optional fourth fixture: actual persisted Ink02 browser model; otherwise create source-side models.
"""
from pathlib import Path
import hashlib, json,subprocess,sys
out,deps,old,new=map(lambda a:Path(a).resolve(),sys.argv[1:5]);root=Path(__file__).resolve().parents[1];src=root/'src-tauri'/'src'
out.mkdir(parents=True,exist_ok=True)
b=(src/'bank.rs').read_text('utf-8');a=(src/'bank_archive.rs').read_text('utf-8')
body='use serde_json::Value; use anyhow::{Context,Result,ensure,bail,anyhow};\n'+b[b.index("fn s<'a>"):b.index('fn exam_years')]+b[b.index('pub(crate) fn ink_ref('):b.index('fn ink_add_ref(')]
body+=a[a.index('fn bounded('):a.index('fn attachment_check(')]
for f in ('bank_ink_solids.rs','bank_ink_geometry2d.rs'):
 body=body.replace('#[path="'+f+'"]','#[path="'+(src/f).as_posix()+'"]')
for name,data in [('ps04',old),('ink01',new)]:
 body+='\n#[test] fn actual_'+name+'(){let m:Value=serde_json::from_str(include_str!("'+data.as_posix()+'")).unwrap();model_check(&m).unwrap();}\n'
fixture=out/'ink02-source-model.json'
if len(sys.argv)>5:
 fixture=Path(sys.argv[5]).resolve()
else:
 js="""import * as S from './src/core/work-solids.js';
Object.assign(globalThis,S);
for(const name of ['paper','solids','appearance','ink01-geometry2d'])await import('./src/core/ink/'+name+'.js');
const paper={width:210,height:297},A=[35,45],B=[75,85],style={color:'#20323a'};
const G=QuantumInkGeometry2D, I=QuantumInkSolids,plans=['chordPerp','twoTangents','sharedAngles','trapezoidMid','numberInterval'],solids=['solidIcosahedron','solidDodecahedron','sphere-section','cylinder-axis'];
const strokes=[...plans.map(id=>G.make(id,A,B,style,paper)),...solids.map(id=>I.entries().find(x=>x.id===id).make(A,B,style,paper))];
console.log(JSON.stringify({version:3,pages:[{id:'p-test',grid:true,strokes}]}));"""
 result=subprocess.run(['node','--input-type=module','-e',js],cwd=root,text=True,encoding='utf-8',capture_output=True,check=True)
 fixture.write_text(result.stdout,encoding='utf-8')
body+='\nfn ink02_fixture()->Value{serde_json::from_str(include_str!("'+fixture.as_posix()+'")).unwrap()}\n'
body+="""
#[test] fn actual_new_model(){let m=ink02_fixture();model_check(&m).unwrap();}
fn reject(geom:&str,mutator:fn(&mut Value)){let mut m=ink02_fixture();let stroke=m["pages"].as_array_mut().unwrap().iter_mut().flat_map(|p|p["strokes"].as_array_mut().unwrap()).find(|s|s["geom"]["type"]==geom||s["solidKind"]==geom).unwrap();mutator(stroke);assert!(model_check(&m).is_err(),"rejected {geom}");}
#[test] fn changed_planar_points_fail(){reject("chordPerp",|s|{s["points"].as_array_mut().unwrap().pop();});reject("twoTangents",|s|{s["geom"]["angle"]=serde_json::json!(500);});reject("sharedAngles",|s|{s["points"][0][0]=serde_json::json!(999);});reject("trapezoidMid",|s|{s["points"][1][1]=serde_json::json!(62);});reject("numberInterval",|s|{s["points"][1]=s["points"][0].clone();});}
#[test] fn polyhedra_exact_topology_and_round_section_params(){reject("solidIcosahedron",|s|{s["solid"]["side"]=serde_json::json!(0);});reject("solidDodecahedron",|s|{s["solid"]["measureLine"]=serde_json::json!("0:21");});reject("solidSphere",|s|{s["solid"]["sectionTilt"]=serde_json::json!(181);});reject("solidCylinder",|s|{s["solid"]["sectionOffset"]=serde_json::json!(101);});
 let mut m=ink02_fixture();let a=m["pages"].as_array_mut().unwrap().iter_mut().flat_map(|p|p["strokes"].as_array_mut().unwrap()).find(|s|s["solidKind"]=="solidDodecahedron").unwrap();a["solid"]["measureLine"]=serde_json::json!("0:19");model_check(&m).unwrap();
}
"""
rs=out/'ink02_native.rs';rs.write_text(body,encoding='utf-8');exe=out/'ink02_native_tests.exe'
args=['rustup','run','1.93.1','rustc','--edition','2021','--test',str(rs)]
for lib in ['serde_json','anyhow']:args+=['--extern',lib+'='+str(next(deps.glob('lib'+lib+'*.rlib')))]
args+=['-L','dependency='+str(deps),'-o',str(exe)]
subprocess.run(args,check=True)
res=subprocess.run([str(exe),'--nocapture'],text=True,capture_output=True,check=True)
info='Standalone rustc 1.93.1, exact native archive model_check and model modules. No installed application or SQLite.\n'
for k,p in [('PS04 model',old),('INK01 model',new),('INK02 fixture',fixture),('bank_archive.rs',src/'bank_archive.rs'),('bank_ink_solids.rs',src/'bank_ink_solids.rs'),('bank_ink_geometry2d.rs',src/'bank_ink_geometry2d.rs')]:
 info+=k+' SHA-256 '+hashlib.sha256(p.read_bytes()).hexdigest()+'\n'
(out/'result.txt').write_text(info+res.stdout,encoding='utf-8')
print(res.stdout)

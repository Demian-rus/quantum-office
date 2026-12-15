#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod bank;
#[cfg(all(feature="storage-integration",feature="storage-trial"))]
compile_error!("Production integration and Storage Trial are mutually exclusive");
#[cfg(feature="storage-integration")]
mod storage_integration;
#[cfg(all(feature="storage-trial",not(windows)))]
compile_error!("Storage Trial is Windows only");
#[cfg(all(feature="storage-trial",windows))]
mod storage_trial;
#[cfg(feature="storage-scale-experiment")]
mod storage_scale;
#[cfg(feature="storage-scale-experiment")]
mod bank_binary;
mod materials;
#[tauri::command]
async fn material_command(app:AppHandle,operation:String,payload:Value)->Result<Value,String>{
 let file=data_root(&app)?.join("materials.sqlite3");
 tauri::async_runtime::spawn_blocking(move||materials::command(&file,&operation,&payload).map_err(|e|e.to_string())).await.map_err(|e|e.to_string())?
}
mod save_file;
mod drafts;
use std::{collections::HashMap,path::PathBuf,sync::{Arc,Mutex,atomic::{AtomicBool,Ordering}}};
use serde_json::Value;
use tauri::{Manager,State,AppHandle,Emitter};
use base64::{Engine,engine::general_purpose::STANDARD};
#[derive(Default)]struct Requests(Mutex<HashMap<String,Arc<AtomicBool>>>);
#[derive(Default)]struct ArchiveSelections(Mutex<HashMap<String,(PathBuf,String)>>);
#[cfg(feature="storage-scale-experiment")]
#[tauri::command]
async fn bank_archive_pick(app:AppHandle,selections:State<'_,ArchiveSelections>,purpose:String,test_name:Option<String>)->Result<Value,String>{
 bank_experiment_allowed().map_err(|e|e.to_string())?;
 if !bank_v4_enabled()||!matches!(purpose.as_str(),"read"|"write"){return Err("ARCHIVE_DISABLED: synthetic v4 required".into());}
 let mode=purpose.clone();
 #[cfg(not(feature="storage-trial"))]
 let root=path(&app)?.parent().ok_or("ARCHIVE_PATH")?.to_owned();
 #[cfg(feature="storage-trial")]
 let exports=storage_trial::exports(&app).map_err(|e|e.to_string())?;
 #[cfg(feature="storage-trial")]
 let picker_exports=exports.clone();
 let selected=tauri::async_runtime::spawn_blocking(move||->Result<Option<PathBuf>,String>{
  // Test-only deterministic path selection; production renderer cannot
  // authorize arbitrary filesystem paths. The actual picker is otherwise used.
  if let Some(name)=test_name{
   if storage_scale::isolated().is_err()||std::env::var("QO_ARCHIVE_PICKER_TEST").as_deref()!=Ok("1")||name.is_empty()||name.len()>100||!name.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'-'|b'_'|b'.'))||!name.ends_with(".qbank.zip")||name.starts_with('.'){return Err("ARCHIVE_PATH: invalid test selection".into());}
   #[cfg(feature="storage-trial")]
   let dir=picker_exports.clone();
   #[cfg(not(feature="storage-trial"))]
   let dir=root.join("archive-picker-test");std::fs::create_dir_all(&dir).map_err(|e|e.to_string())?;return Ok(Some(dir.join(name)));
  }
  let dialog=rfd::FileDialog::new().add_filter("Quantum Office ZIP64",&["zip"]);
  #[cfg(feature="storage-trial")]
  let dialog=dialog.set_directory(&picker_exports);
  Ok(if mode=="read"{dialog.set_title("Quantum Office — открыть резервную копию").pick_file()}else{dialog.set_title("Quantum Office — сохранить резервную копию").set_file_name("QuantumOffice-bank.qbank.zip").save_file()})
 }).await.map_err(|e|e.to_string())??;
 let Some(file)=selected else{return Ok(Value::Null)};
 #[cfg(feature="storage-trial")]
 storage_trial::check_export(&exports,&file).map_err(|e|format!("{e:#}"))?;
 if !file.is_absolute()||!file.file_name().and_then(|x|x.to_str()).is_some_and(|x|x.to_ascii_lowercase().ends_with(".qbank.zip")){return Err("ARCHIVE_PATH: выберите файл .qbank.zip".into());}
 let parent=file.parent().ok_or("ARCHIVE_PATH")?.canonicalize().map_err(|e|e.to_string())?;
 let file=parent.join(file.file_name().ok_or("ARCHIVE_PATH")?);
 let size=if purpose=="read"{let m=std::fs::symlink_metadata(&file).map_err(|e|e.to_string())?;if !m.file_type().is_file(){return Err("ARCHIVE_PATH: обычный файл обязателен".into());}m.len()}else{if file.try_exists().map_err(|e|e.to_string())?{return Err("ARCHIVE_EXISTS: выберите новое имя".into());}0};
 let token=uuid::Uuid::new_v4().to_string();let name=file.file_name().unwrap().to_string_lossy().into_owned();
 let mut map=selections.0.lock().map_err(|_|"ARCHIVE_LOCK")?;if map.len()>=64{return Err("ARCHIVE_BUSY: закройте прежние операции".into());}
 map.insert(token.clone(),(file,purpose));Ok(serde_json::json!({"selection":token,"name":name,"size":size}))
}
#[cfg(feature="storage-scale-experiment")]
#[tauri::command]
fn bank_archive_release(selections:State<'_,ArchiveSelections>,selection:String)->Result<(),String>{bank_experiment_allowed().map_err(|e|e.to_string())?;selections.0.lock().map_err(|_|"ARCHIVE_LOCK")?.remove(&selection);Ok(())}
fn data_root(app:&AppHandle)->Result<PathBuf,String>{
 #[cfg(feature="storage-trial")]
 {return storage_trial::data_root(app).map_err(|e|format!("{e:#}"));}
 #[cfg(feature="storage-integration")]
 {return storage_integration::data_root(app).map_err(|e|format!("{e:#}"));}
 #[cfg(not(any(feature="storage-trial",feature="storage-integration")))]
 {app.path().app_data_dir().map_err(|e|e.to_string())}
}
fn path(app:&AppHandle)->Result<PathBuf,String>{Ok(data_root(app)?.join("bank.sqlite3"))}
#[cfg(feature="storage-scale-experiment")]
fn bank_experiment_allowed()->anyhow::Result<()>{
 #[cfg(feature="storage-trial")]
 {return storage_trial::active();}
 #[cfg(feature="storage-integration")]
 {return storage_integration::active();}
 #[cfg(not(any(feature="storage-trial",feature="storage-integration")))]
 {storage_scale::isolated()}
}
#[cfg(feature="storage-scale-experiment")]
fn bank_v4_enabled()->bool{
 #[cfg(feature="storage-trial")]
 {return storage_trial::active().is_ok();}
 #[cfg(feature="storage-integration")]
 {return storage_integration::active().is_ok();}
 #[cfg(not(any(feature="storage-trial",feature="storage-integration")))]
 {std::env::var("QO_BANK_SCHEMA_V4").as_deref()==Ok("1")&&storage_scale::isolated().is_ok()}
}
#[tauri::command]
async fn bank_command(app:AppHandle,requests:State<'_,Requests>,selections:State<'_,ArchiveSelections>,operation:String,payload:Value,request_id:String)->Result<Value,String>{
 if request_id.len()>100{return Err("INVALID_REQUEST: id".into());}
 let file=path(&app)?;let flag=Arc::new(AtomicBool::new(false));
 let selected=if let Some(token)=payload.get("archiveSelection"){
  let token=token.as_str().ok_or("ARCHIVE_PATH: selection")?;
  let mut map=selections.0.lock().map_err(|_|"ARCHIVE_LOCK")?;
  let (file,purpose)=map.get(token).cloned().ok_or("ARCHIVE_PATH: selection expired")?;
  let expected=match operation.as_str(){"zip_export"|"zip_protect_export"=>"write","zip_verify"|"zip_restore"=>"read",_=>return Err("ARCHIVE_PATH: invalid operation".into())};
  if purpose!=expected{return Err("ARCHIVE_PATH: selection purpose".into());}
  if purpose=="write"{map.remove(token);}
  Some(file)
 }else{None};
 #[cfg(feature="storage-integration")]
 if matches!(operation.as_str(),"zip_export"|"zip_verify"|"zip_restore"|"zip_protect_export")&&selected.is_none(){return Err("ARCHIVE_PATH: выберите файл через диалог".into());}
 #[cfg(feature="storage-trial")]
 if matches!(operation.as_str(),"zip_export"|"zip_verify"|"zip_restore"|"zip_protect_export"){
  let selected=selected.as_ref().ok_or("TRIAL_PATH: choose an archive with the file dialog")?;
  storage_trial::check_export(&storage_trial::exports(&app).map_err(|e|e.to_string())?,selected).map_err(|e|format!("{e:#}"))?;
 }
 let progress_app=app.clone();let progress_id=request_id.clone();
 {let mut map=requests.0.lock().map_err(|_|"SQLITE: lock")?;if map.len()>=128||map.contains_key(&request_id){return Err("BUSY: too many requests".into());}map.insert(request_id.clone(),flag.clone());}
 let result=tauri::async_runtime::spawn_blocking(move||{
  // No renderer can request a migration directly. Hosted CI retains its
  // original gate; the standalone trial initializes only fresh marked stores
  // before the window is created.
  if operation=="migrate_v4"{return Err("MIGRATION: direct request forbidden".into());}
  if operation.starts_with("zip_"){
   #[cfg(not(feature="storage-scale-experiment"))]
   return Err("ARCHIVE_DISABLED: experimental only".into());
   #[cfg(feature="storage-scale-experiment")]
   {bank_experiment_allowed().map_err(|e|e.to_string())?;if !bank_v4_enabled(){return Err("ARCHIVE_DISABLED: synthetic v4 required".into());}
    return bank::run_archive_selected(&file,&operation,&payload,&flag,selected.as_deref(),move|stage,done,total|{let _=progress_app.emit("qo-archive-progress",serde_json::json!({"requestId":progress_id,"stage":stage,"done":done,"total":total}));}).map_err(|e|format!("{e:#}"));
   }
  }
  #[cfg(all(feature="storage-scale-experiment",not(any(feature="storage-trial",feature="storage-integration"))))]
  if operation=="open"&&bank_v4_enabled(){
   bank::run(&file,"open",&payload,&flag).map_err(|e|format!("{e:#}"))?;
   bank::run(&file,"migrate_v4",&serde_json::json!({}),&flag).map_err(|e|format!("{e:#}"))?;
  }
  bank::run(&file,&operation,&payload,&flag).map_err(|e|format!("{e:#}"))
 }).await;
 if let Ok(mut map)=requests.0.lock(){map.remove(&request_id);}
 let mut value=result.map_err(|e|e.to_string())??;
 #[cfg(feature="storage-scale-experiment")]
 if value.get("storage").and_then(Value::as_str)==Some("SQLite")&&bank_experiment_allowed().is_ok(){value["binaryInk"]=Value::Bool(true);if bank_v4_enabled()&&value["compactRecovery"]==true{value["archiveEnabled"]=Value::Bool(true);}}
 Ok(value)
}
#[cfg(feature="storage-scale-experiment")]
#[tauri::command]
async fn bank_binary_command(app:AppHandle,requests:State<'_,Requests>,state:State<'_,bank_binary::BinaryState>,operation:String,payload:Value,request_id:String,tokens:Vec<Value>)->Result<Value,String>{
 bank_experiment_allowed().map_err(|e|e.to_string())?;
 if !matches!(operation.as_str(),"ink_save"|"create"|"update"|"ink_read_refs"|"ink_recovery_read_parts"|"ink_recovery_write_compact")||request_id.len()>100||tokens.len()>128{return Err("BINARY_OPERATION".into());}
 let file=path(&app)?;let flag=Arc::new(AtomicBool::new(false));
 let mut inputs=bank_binary::take_inputs(&app,&state,&tokens)?;
 {let mut map=requests.0.lock().map_err(|_|"SQLITE: lock")?;if map.len()>=128||map.contains_key(&request_id){return Err("BUSY: too many requests".into());}map.insert(request_id.clone(),flag.clone());}
 let result=tauri::async_runtime::spawn_blocking(move||bank::run_with_binary(&file,&operation,&payload,&flag,Some(&mut inputs)).map_err(|e|format!("{e:#}"))).await;
 if let Ok(mut map)=requests.0.lock(){map.remove(&request_id);}result.map_err(|e|e.to_string())?
}
#[tauri::command]fn bank_cancel(requests:State<'_,Requests>,request_id:String)->Result<(),String>{if let Some(flag)=requests.0.lock().map_err(|_|"SQLITE: lock")?.get(&request_id){flag.store(true,Ordering::SeqCst);}Ok(())}
#[tauri::command]async fn open_data_folder(app:AppHandle)->Result<(),String>{
 let file=path(&app)?;let dir=file.parent().ok_or("Data directory")?.to_owned();
 tauri::async_runtime::spawn_blocking(move||{std::fs::create_dir_all(&dir).map_err(|e|e.to_string())?;std::process::Command::new("explorer.exe").arg(dir).spawn().map_err(|e|e.to_string())?;Ok(())}).await.map_err(|e|e.to_string())?
}
#[tauri::command]async fn save_export(app:AppHandle,name:String,data:String)->Result<bool,String>{
 let root=data_root(&app)?;
 #[cfg(feature="storage-trial")]
 let exports=storage_trial::exports(&app).map_err(|e|e.to_string())?;
 tauri::async_runtime::spawn_blocking(move||{
  if name.is_empty()||name.len()>250||name.chars().any(|c|matches!(c,'\\'|'/'|':'|'\0'))||data.len()>440_000_000{return Err("INVALID_EXPORT: filename or size".into());}
  let bytes=STANDARD.decode(data).map_err(|e|e.to_string())?;
  let dialog=rfd::FileDialog::new().set_file_name(&name);
  #[cfg(feature="storage-trial")]
  let dialog=dialog.set_directory(&exports);
  let dest=dialog.save_file();
  #[cfg(feature="storage-trial")]
  if let Some(file)=dest.as_deref(){storage_trial::check_export(&exports,file).map_err(|e|format!("{e:#}"))?;}
  save_file::save_selected(&root,dest.as_deref(),&bytes).map_err(|e|format!("{e:#}"))
 }).await.map_err(|e|e.to_string())?
}
fn draft_path(app:&AppHandle)->Result<PathBuf,String>{Ok(data_root(app)?.join("drafts.sqlite3"))}
#[tauri::command]async fn draft_load(app:AppHandle)->Result<Value,String>{
 let path=draft_path(&app)?;tauri::async_runtime::spawn_blocking(move||drafts::load(&path).map_err(|e|format!("{e:#}"))).await.map_err(|e|e.to_string())?
}
#[tauri::command]async fn draft_write(app:AppHandle,changes:Value)->Result<Value,String>{
 let path=draft_path(&app)?;tauri::async_runtime::spawn_blocking(move||drafts::write(&path,&changes).map_err(|e|format!("{e:#}"))).await.map_err(|e|e.to_string())?
}
#[tauri::command]async fn draft_close(window:tauri::WebviewWindow)->Result<(),String>{
 if window.label()!="main"{return Err("DRAFT_CLOSE: invalid window".into());}window.destroy().map_err(|e|e.to_string())
}
fn main(){let builder=tauri::Builder::default().manage(Requests::default()).manage(ArchiveSelections::default());
 #[cfg(feature="storage-scale-experiment")]
 let builder=builder.manage(storage_scale::ExperimentState::default()).manage(bank_binary::BinaryState::default());
 #[cfg(feature="storage-trial")]
 let builder=builder.setup(|app|{storage_trial::prepare(app)?;Ok(())});
 #[cfg(feature="storage-integration")]
 let builder=builder.setup(|app|{if let Err(e)=storage_integration::prepare(app){eprintln!("Storage transition blocked: {e:#}");if storage_scale::isolated().is_err(){rfd::MessageDialog::new().set_title("Quantum Office — переход хранилища").set_description(format!("Банк не открыт. Исходные данные не заменены.\n{e:#}")).set_level(rfd::MessageLevel::Error).show();}return Err(e.into());}Ok(())});
 let builder=builder
 .on_window_event(|window,event|{if window.label()=="main"{if let tauri::WindowEvent::CloseRequested{api,..}=event{api.prevent_close();let _=window.emit("qo-draft-close",());}}})
 ;
 #[cfg(not(feature="storage-scale-experiment"))]
 let builder=builder.invoke_handler(tauri::generate_handler![material_command,bank_command,bank_cancel,open_data_folder,save_export,draft_load,draft_write,draft_close]);
 #[cfg(feature="storage-scale-experiment")]
 let builder=builder.invoke_handler(tauri::generate_handler![material_command,bank_command,bank_cancel,open_data_folder,save_export,draft_load,draft_write,draft_close,storage_scale::scale_transport,storage_scale::scale_chunk,storage_scale::scale_read_chunk,bank_binary::bank_binary_stage,bank_binary::bank_binary_chunk,bank_binary::bank_binary_read,bank_binary_command,bank_archive_pick,bank_archive_release]);
 let context=tauri::generate_context!();
 #[cfg(feature="storage-trial")]
 storage_trial::check_config(context.config()).expect("Storage Trial: invalid configuration; no storage opened");
 #[cfg(feature="storage-integration")]
 storage_integration::check_config(context.config()).expect("Invalid production migration configuration");
 builder.run(context).expect("Quantum Office desktop startup failed");}

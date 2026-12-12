// Compiled in a disposable crate by release0411_upgrade.cjs.
#![allow(dead_code)]
mod old { pub mod bank; pub mod materials; pub mod drafts; }
mod new { pub mod bank; pub mod materials; pub mod drafts; }
use anyhow::Result;
use serde_json::{json,Value};
use std::{fs,sync::atomic::AtomicBool};

// Test IPC accepts no paths. All three native repositories live in a fresh temp directory.
fn ink_ipc()->Result<()>{
    use std::io::{self,BufRead,Write};
    let dir=tempfile::tempdir()?;
    for line in io::stdin().lock().lines(){
        let req:Value=serde_json::from_str(&line?)?;
        let args=&req["args"];
        let result=match req["command"].as_str(){
            Some("bank_command")=>new::bank::run(&dir.path().join("bank.db"),args["operation"].as_str().unwrap_or(""),&args["payload"],&AtomicBool::new(false)),
            Some("old_bank_open")=>old::bank::run(&dir.path().join("bank.db"),"open",&json!({}),&AtomicBool::new(false)),
            Some("draft_load")=>new::drafts::load(&dir.path().join("drafts.db")),
            Some("draft_write")=>new::drafts::write(&dir.path().join("drafts.db"),&args["changes"]),
            Some("material_command")=>new::materials::command(&dir.path().join("studio.db"),args["operation"].as_str().unwrap_or(""),&args["payload"]),
            _=>Err(anyhow::anyhow!("Unsupported acceptance command")),
        };
        println!("{}",match result{Ok(value)=>json!({"id":req["id"],"value":value}),Err(e)=>json!({"id":req["id"],"error":e.to_string()})});
        io::stdout().flush()?;
    }
    Ok(())
}
fn main()->Result<()>{
    if std::env::args().nth(1).as_deref()==Some("--ink-ipc"){return ink_ipc();}
    let dir=tempfile::tempdir()?;
    let b=dir.path().join("bank.sqlite3");
    let m=dir.path().join("materials.sqlite3");
    let d=dir.path().join("drafts.sqlite3");
    let flag=AtomicBool::new(false);
    let old=|op:&str,p:Value|old::bank::run(&b,op,&p,&flag);
    let new=|op:&str,p:Value|new::bank::run(&b,op,&p,&flag);
    let seed:Value=serde_json::from_slice(&fs::read("seed.json")?)?;
    old("open",json!({}))?;
    let mut record=json!({"id":"legacy","subject":"physics","grade":"9","exam":"general","year":"","part":"","slot":"","difficulty":"","type":"diagram","topic":"Оптика","subtopic":"Линзы","origin":"original","task":seed["work"]["tasks"][0]});
    old("create",json!({"record":record,"now":"2026-12-01"}))?;
    let original=old("get",json!({"id":"legacy"}))?;
    assert_eq!(original["bankNumber"],1);
    assert_eq!(original["task"]["image"],record["task"]["image"]);
    let organization=json!({"favorites":["legacy"],"recent":["legacy"],"collections":[{"id":"optics","name":"Оптика","ids":["legacy"]}]});
    if seed["previous"]!="0.4.10" {
        let empty=json!({"favorites":[],"recent":[],"collections":[]});
        old("save_organization",json!({"before":empty,"value":organization}))?;
        assert_eq!(original["task"]["illustrations"],record["task"]["illustrations"]);
    }
    let mut doc=seed["doc"].clone();
    let mut meta=doc.clone();meta.as_object_mut().unwrap().remove("blocks");
    old::materials::command(&m,"put",&json!({"id":doc["id"],"revision":0,"doc":doc,"meta":meta}))?;
    old::materials::command(&m,"organize",&json!({"change":{"revision":0,"data":{
        "folders":[{"id":"f","name":"Оптика","parent":null}],
        "links":[{"id":doc["id"],"folder":"f","favorite":true}]}}}))?;
    let opts=json!({"withDirectory":true});
    let studio=old::materials::command(&m,"snapshot",&opts)?;
    old::drafts::write(&d,&json!([
        {"key":"quantum-office.work-builder.v1","revision":0,"value":seed["work"].to_string()},
        {"key":"quantum-office-theme-v1","revision":0,"value":"light"},
        {"key":"quantum-office.author-styles.v1","revision":0,"value":"[]"}
    ]))?;
    let drafts=old::drafts::load(&d)?;
    new("open",json!({}))?;
    assert_eq!(new("get",json!({"id":"legacy"}))?,original);
    if seed["previous"]!="0.4.10" {
        assert_eq!(new("organization",json!({}))?,organization);
        println!("PASS saved collections, favorites and recent IDs");
    }
    assert_eq!(new::materials::command(&m,"snapshot",&opts)?,studio);
    assert_eq!(new::drafts::load(&d)?,drafts);
    println!("PASS bank row, images, classification, Studio directory and script, drafts and settings");

    record["id"]=json!("solids");
    record["task"]=seed["task"].clone();
    new("create",json!({"record":record,"now":"2026-12-03"}))?;
    let saved=new("get",json!({"id":"solids"}))?;
    assert_eq!(saved["bankNumber"],2);
    assert_eq!(saved["task"],seed["task"]);
    doc["blocks"][0]["items"].as_array_mut().unwrap().push(seed["item"].clone());
    new::materials::command(&m,"put",&json!({"id":doc["id"],"revision":1,"doc":doc,"meta":meta}))?;
    let after=new::materials::command(&m,"snapshot",&opts)?;
    assert_eq!(after["directory"],studio["directory"]);
    assert_eq!(after["documents"],json!([doc]));
    assert_eq!(new("get",json!({"id":"legacy"}))?,original);
    for path in [&b,&m,&d]{
        let db=rusqlite::Connection::open(path)?;
        let result:String=db.query_row("PRAGMA integrity_check",[],|r|r.get(0))?;
        assert_eq!(result,"ok");
        assert!(!db.prepare("PRAGMA foreign_key_check")?.exists([])?);
    }
    if seed["previous"]=="0.4.15" {
        use sha2::{Sha256,Digest};
        let body=json!({"kind":"quantum-ink-attachment","version":2,"taskId":"legacy","bankId":"test-bank","born":original["createdAt"],"generation":"test-generation","revision":1}).to_string();
        let hash=format!("{:x}",Sha256::digest(body.as_bytes()));
        new("ink_save",json!({"canonical":body,"sha256":hash,"revision":original["revision"],"now":"2026-12-12"}))?;
        assert!(old("open",json!({})).unwrap_err().to_string().contains("SCHEMA"));
        assert!(old("get",json!({"id":"legacy"})).is_err());
        let fresh=new("ink_read",json!({"id":"legacy"}))?;
        assert_eq!(fresh["ink"]["sha256"],hash);
        assert_eq!(fresh["entry"]["task"],original["task"]);
        assert_eq!(new("organization",json!({}))?,organization);
    }
    fs::write("readback.json",serde_json::to_vec(&json!({"old":original["task"],"task":saved["task"],"doc":after["documents"][0],"draft":drafts["quantum-office.work-builder.v1"]["value"]}))?)?;
    println!("PASS new number, all supplied solids in bank and Studio, integrity and foreign keys in three temporary databases");
    Ok(())
}

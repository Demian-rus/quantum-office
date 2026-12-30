use anyhow::{bail, ensure, Context, Result};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};
use std::{path::Path, time::Duration};

fn directory(db: &Connection) -> Result<Value> {
    let row = db.query_row("SELECT revision,body FROM studio_directory WHERE slot=1", [],
        |r| Ok((r.get::<_,i64>(0)?, r.get::<_,String>(1)?))).optional()?;
    match row {
        Some((revision,raw)) => Ok(json!({"revision":revision,"data":serde_json::from_str::<Value>(&raw)?})),
        None => Ok(json!({"revision":0,"data":{"folders":[],"links":[]}}))
    }
}
fn update_directory(db: &Connection, change: &Value) -> Result<()> {
    if change.is_null() { return Ok(()); }
    let current=directory(db)?;
    let rev=current["revision"].as_i64().unwrap();
    ensure!(change["revision"].as_i64()==Some(rev),"Каталог изменён в другом окне. Повторите операцию.");
    let data=&change["data"];
    let folders=data["folders"].as_array().context("Нет дерева папок")?;
    let links=data["links"].as_array().context("Нет расположения материалов")?;
    let mut parents=std::collections::HashMap::new();
    for f in folders {
        let id=f["id"].as_str().context("Нет ID папки")?;
        ensure!(!id.is_empty() && f["name"].as_str().is_some_and(|s| !s.trim().is_empty() && s.chars().count()<=120)
            && (f["parent"].is_string() || f["parent"].is_null()) && parents.insert(id,f["parent"].as_str()).is_none(),"Повреждена папка");
    }
    let mut done=std::collections::HashSet::new();
    for id in parents.keys() {
        let mut path=std::collections::HashSet::new();
        let mut next=Some(*id);
        while let Some(node)=next {
            if done.contains(node) { break; }
            ensure!(path.insert(node),"Недопустимая вложенность папок");
            next=*parents.get(node).context("Не найдена родительская папка")?;
        }
        done.extend(path);
    }
    let mut members=std::collections::HashSet::new();
    let mut exists=db.prepare("SELECT 1 FROM materials WHERE id=?1")?;
    for l in links {
        let id=l["id"].as_str().context("Нет ID материала")?;
        ensure!(members.insert(id) && l["favorite"].is_boolean() &&
            (l["folder"].is_null() || l["folder"].as_str().is_some_and(|f| parents.contains_key(f))) &&
            exists.exists([id])?,"Некорректная связь материала с каталогом");
    }
    db.execute("INSERT INTO studio_directory VALUES(1,?1,?2) ON CONFLICT(slot) DO UPDATE SET revision=excluded.revision,body=excluded.body",
        params![rev.checked_add(1).context("Исчерпаны ревизии каталога")?,data.to_string()])?;
    Ok(())
}

// Scope is a fixed predicate, not caller-provided SQL. Legacy commands keep all rows.
fn material_scope(p: &Value) -> Result<&'static str> {
    match p["scope"].as_str().unwrap_or("all") {
        "all" => Ok("1=1"),
        "studio" => Ok("json_extract(meta,'$.type') IS NOT 'illustration'"),
        "illustrations" => Ok("json_extract(meta,'$.type') = 'illustration'"),
        _ => bail!("Неизвестная область каталога"),
    }
}
fn illustration_meta(doc: &Value) -> Result<Value> {
    let item=&doc["blocks"][0]["items"][0];
    let hash=|v:&Value| v.as_str().is_some_and(|s|s.len()==64&&s.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)));
    let m=&doc["library"];
    ensure!(doc["type"]=="illustration" && doc["topic"].is_string() && doc["title"].is_string()
        && doc["tags"].is_array() && doc["updatedAt"].is_string()
        && doc["blocks"].as_array().is_some_and(|b|b.len()==1)
        && doc["blocks"][0]["items"].as_array().is_some_and(|i|i.len()==1)
        && ((item["kind"]=="graph"&&item["model"].is_object())||(item["kind"]=="diagram"&&item["model"].is_array()))
        && hash(&m["originHash"]) && hash(&m["modelHash"])
        && doc["id"].as_str()==m["originHash"].as_str().map(|h|format!("il-{h}")).as_deref()
        && matches!(m["source"].as_str(),Some("bank"|"studio"|"manual"))
        && m["favorite"].is_boolean() && m["deleted"].is_boolean(),
        "Повреждена запись банка иллюстраций");
    let mut meta=json!({"id":doc["id"],"type":doc["type"],"title":doc["title"],"tags":doc["tags"],
        "updatedAt":doc["updatedAt"],"topic":doc["topic"],"kind":item["kind"],"library":doc["library"]});
    if let Some(date)=doc.get("createdAt"){meta["createdAt"]=date.clone();}
    Ok(meta)
}
pub fn command(path: &Path, op: &str, p: &Value) -> Result<Value> {
    std::fs::create_dir_all(path.parent().context("Каталог Studio недоступен")?)?;
    let mut db = Connection::open(path)?;
    db.busy_timeout(Duration::from_secs(5))?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS materials (
        id TEXT PRIMARY KEY, revision INTEGER NOT NULL, meta TEXT NOT NULL, body TEXT NOT NULL
    ); CREATE TABLE IF NOT EXISTS studio_directory(slot INTEGER PRIMARY KEY CHECK(slot=1), revision INTEGER NOT NULL,body TEXT NOT NULL)")?;
    if op=="directory" { return directory(&db); }
    if op=="organize" {
        let tx=db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        update_directory(&tx,&p["change"])?; tx.commit()?; return Ok(Value::Null);
    }
    if op == "list" {
        let sql=format!("SELECT meta FROM materials WHERE {}",material_scope(p)?);
        let mut query = db.prepare(&sql)?;
        let rows = query.query_map([], |row| row.get::<_, String>(0))?;
        let mut items = Vec::<Value>::new();
        for row in rows { items.push(serde_json::from_str(&row?)?); }
        return Ok(json!(items));
    }
    if op == "snapshot" {
        let tx = db.transaction()?;
        let scope=material_scope(p)?;
        let sql=format!("SELECT count(*), coalesce(sum(length(cast(body as blob))),0) FROM materials WHERE {}",scope);
        let (count, bytes): (i64, i64) = tx.query_row(&sql, [], |r| Ok((r.get(0)?, r.get(1)?)))?;
        ensure!(count <= 2000, "В архиве допускается до 2000 материалов");
        ensure!(bytes <= 128*1024*1024, "QMCATALOG превышает 128 МиБ. Сохраните материалы по отдельности через экспорт QMATERIAL.");
        let mut documents = Vec::with_capacity(count as usize);
        {
            let sql=format!("SELECT body FROM materials WHERE {} ORDER BY id",scope);
            let mut query = tx.prepare(&sql)?;
            for row in query.query_map([], |r| r.get::<_, String>(0))? {
                documents.push(serde_json::from_str::<Value>(&row?)?);
            }
        }
        let result=if p["withDirectory"]==true {
            let mut dir=if p["scope"]=="illustrations" {json!({"revision":0,"data":{"folders":[],"links":[]}})} else {directory(&tx)?};
            if p["scope"]=="studio" {
                let ids:std::collections::HashSet<_>=documents.iter().filter_map(|d|d["id"].as_str()).collect();
                if let Some(links)=dir["data"]["links"].as_array_mut(){links.retain(|l|l["id"].as_str().is_some_and(|id|ids.contains(id)));}
            }
            json!({"documents":documents,"directory":dir})
        } else {Value::Array(documents)};
        tx.commit()?;
        return Ok(result);
    }
    if op == "restore" {
        let documents = p["documents"].as_array().context("Нет списка материалов")?;
        ensure!(documents.len() <= 2000, "Слишком много материалов");
        let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
        let mut seen = std::collections::HashSet::new();
        let (mut added, mut same, mut bytes) = (0, 0, 0usize);
        let mut conflicts = Vec::new();
        for doc in documents {
            let id = doc["id"].as_str().context("Нет ID материала")?;
            ensure!(!id.is_empty() && id.len() <= 100 && seen.insert(id)
                && doc["format"] == "quantum-office-material" && doc["version"] == 1
                && doc["title"].is_string() && doc["blocks"].is_array(), "Повреждён материал архива");
            let body = serde_json::to_string(doc)?;
            bytes += body.len();
            ensure!(body.len() <= 64*1024*1024 && bytes <= 128*1024*1024, "Превышен размер архива");
            let existing: Option<String> = tx.query_row("SELECT body FROM materials WHERE id=?1",
                [id], |r| r.get(0)).optional()?;
            if let Some(raw) = existing {
                if serde_json::from_str::<Value>(&raw)? == *doc { same += 1; }
                else { conflicts.push(&doc["title"]); }
            } else {
                let mut meta = json!({"id":id,"type":doc["type"],"title":doc["title"],
                    "tags":doc["tags"],"updatedAt":doc["updatedAt"]});
                if let Some(date)=doc.get("createdAt"){meta["createdAt"]=date.clone();}
                if doc["type"]=="illustration"{meta=illustration_meta(doc)?;}
                tx.execute("INSERT INTO materials VALUES(?1,1,?2,?3)", params![id, meta.to_string(), body])?;
                added += 1;
            }
        }
        update_directory(&tx,&p["change"])?;
        tx.commit()?;
        return Ok(json!({"added":added,"same":same,"conflicts":conflicts}));
    }
    let id = p["id"].as_str().context("Нет ID материала")?;
    ensure!(!id.is_empty() && id.len() <= 100, "Некорректный ID");
    if op == "get" {
        let row = db.query_row("SELECT body,revision FROM materials WHERE id=?1", [id],
            |r| Ok((r.get::<_,String>(0)?,r.get::<_,i64>(1)?))).optional()?;
        return match row {
            Some((raw,rev)) => Ok(json!({"doc":serde_json::from_str::<Value>(&raw)?,"revision":rev})),
            None => Ok(Value::Null)
        };
    }
    let tx = db.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let previous: Option<i64> = tx.query_row("SELECT revision FROM materials WHERE id=?1", [id], |r| r.get(0)).optional()?;
    let revision = p["revision"].as_i64().context("Нет ревизии")?;
    ensure!(previous.unwrap_or(0) == revision, "Материал изменён в другом окне");
    let next = revision.checked_add(1).context("Исчерпаны ревизии")?;
    match op {
        "put" => {
            let doc = &p["doc"];
            let meta = &p["meta"];
            ensure!(doc["id"] == id && doc["version"] == 1 && doc["format"] == "quantum-office-material"
                && meta["id"] == id && meta["title"] == doc["title"] && meta["type"] == doc["type"], "Некорректный материал");
            if doc["type"]=="illustration"{ensure!(*meta==illustration_meta(doc)?,"Метаданные иллюстрации не совпадают");}
            let body = serde_json::to_string(doc)?;
            ensure!(body.len() <= 64*1024*1024,"Материал больше 64 МБ");
            tx.execute("INSERT INTO materials VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET
                revision=excluded.revision,meta=excluded.meta,body=excluded.body",
                params![id,next,meta.to_string(),body])?;
        }
        "delete" => { ensure!(previous.is_some(),"Материал уже удалён"); tx.execute("DELETE FROM materials WHERE id=?1",[id])?; }
        _ => bail!("Неизвестная операция Studio"),
    }
    update_directory(&tx,&p["change"])?;
    tx.commit()?;
    Ok(json!(next))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn illustration_records_are_scoped_revisioned_and_restorable() -> Result<()> {
        let dir=tempfile::tempdir()?;
        let path=dir.path().join("materials.sqlite3");
        let lecture:Value=serde_json::from_str(include_str!("../../evidence/studio-02/lecture.qmaterial"))?;
        let h="a".repeat(64);let id=format!("il-{h}");
        let mut doc=json!({"format":"quantum-office-material","version":1,"id":id,"type":"illustration",
          "title":"Научная схема","topic":"Механика","tags":["сила"],"createdAt":"2026-12-15T00:00:00Z","updatedAt":"2026-12-15T00:00:00Z",
          "library":{"originHash":h,"modelHash":h,"source":"manual","favorite":true,"deleted":false},
          "blocks":[{"id":"block","title":"","items":[{"id":"figure","kind":"diagram","model":[{"kind":"line","x":10,"y":20,"x2":100,"y2":20,"label":""}]}]}]});
        assert_eq!(command(&path,"restore",&json!({"documents":[lecture,doc]}))?["added"],2);
        let studio=command(&path,"snapshot",&json!({"scope":"studio","withDirectory":true}))?;
        let lib=command(&path,"snapshot",&json!({"scope":"illustrations","withDirectory":true}))?;
        assert_eq!(studio["documents"],json!([lecture]));
        assert_eq!(lib["documents"],json!([doc]));
        assert_eq!(lib["directory"]["data"],json!({"folders":[],"links":[]}));
        assert_eq!(command(&path,"list",&json!({"scope":"illustrations"}))?,json!([illustration_meta(&doc)?]));
        assert_eq!(command(&path,"list",&json!({"scope":"studio"}))?.as_array().unwrap().len(),1);
        let original=doc.clone();
        doc["library"]["deleted"]=json!(true);
        let write=json!({"id":id,"revision":1,"doc":doc,"meta":illustration_meta(&doc)?});
        assert_eq!(command(&path,"put",&write)?,2);
        assert!(command(&path,"put",&write).is_err());
        let report=command(&path,"restore",&json!({"documents":[original]}))?;
        assert_eq!(report["conflicts"].as_array().unwrap().len(),1);
        assert_eq!(command(&path,"get",&json!({"id":id}))?["doc"],doc);
        let fresh=dir.path().join("fresh.sqlite3");
        assert_eq!(command(&fresh,"restore",&json!({"documents":[doc]}))?["added"],1);
        assert_eq!(command(&fresh,"snapshot",&json!({"scope":"illustrations"}))?,json!([doc]));
        assert_eq!(command(&fresh,"snapshot",&json!({"scope":"studio"}))?,json!([]));
        assert_eq!(command(&path,"snapshot",&json!({"scope":"studio","withDirectory":true}))?,studio);
        Ok(())
    }
    #[test]
    fn old_database_directory_roundtrip_and_atomic_conflict() -> Result<()> {
        let dir=tempfile::tempdir()?;
        let path=dir.path().join("old.sqlite3");
        let doc:Value=serde_json::from_str(include_str!("../../evidence/studio-02/lecture.qmaterial"))?;
        let old=Connection::open(&path)?;
        old.execute_batch("CREATE TABLE materials(id TEXT PRIMARY KEY,revision INTEGER NOT NULL,meta TEXT NOT NULL,body TEXT NOT NULL)")?;
        old.execute("INSERT INTO materials VALUES(?1,7,?2,?3)",params![doc["id"].as_str(),doc.to_string(),doc.to_string()])?;
        drop(old);
        let data=json!({"folders":[{"id":"f","parent":null,"name":"Физика"},{"id":"s","parent":"f","name":"Оптика"}],
                        "links":[{"id":doc["id"],"favorite":true,"folder":"s"}]});
        let change=json!({"revision":0,"data":data});
        command(&path,"organize",&json!({"change":change}))?;
        let snapshot=command(&path,"snapshot",&json!({"withDirectory":true}))?;
        assert_eq!(snapshot["directory"]["data"],data);
        assert_eq!(snapshot["documents"],json!([doc]));
        assert_eq!(command(&path,"get",&json!({"id":doc["id"]}))?["revision"],7);
        let fresh=dir.path().join("restore.sqlite3");
        command(&fresh,"restore",&json!({"documents":[doc],"change":change}))?;
        assert_eq!(command(&fresh,"snapshot",&json!({"withDirectory":true}))?,snapshot);
        let mut cycle=data.clone();
        cycle["folders"][0]["parent"]=json!("s");
        assert!(command(&fresh,"organize",&json!({"change":{"revision":1,"data":cycle}})).is_err());
        assert!(command(&fresh,"delete",&json!({"id":doc["id"],"revision":1,"change":change})).is_err());
        assert_eq!(command(&fresh,"snapshot",&json!({"withDirectory":true}))?,snapshot);
        Ok(())
    }
    #[test]
    fn four_portable_documents_reopen_with_all_nested_objects() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("materials.sqlite3");
        let files = [
            include_str!("../../evidence/studio-01/lecture.qmaterial"),
            include_str!("../../evidence/studio-01/mini.qmaterial"),
            include_str!("../../evidence/studio-01/script.qmaterial"),
            include_str!("../../evidence/studio-01/publication.qmaterial"),
        ];
        let mut docs = Vec::new();
        for file in files {
            let doc: Value = serde_json::from_str(file)?;
            let mut meta = doc.clone();
            meta.as_object_mut().unwrap().remove("blocks");
            let row = json!({"id":doc["id"],"revision":0,"doc":doc,"meta":meta});
            assert_eq!(command(&path,"put",&row)?,1);
            docs.push(doc);
        }
        assert_eq!(command(&path,"list",&json!({}))?.as_array().unwrap().len(),4);
        for doc in docs {
            let row = command(&path,"get",&json!({"id":doc["id"]}))?;
            assert_eq!(row["doc"],doc);
        }
        Ok(())
    }
    #[test]
    fn archive_restores_without_replacing_existing_or_leaving_partial_rows() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let file = dir.path().join("materials.sqlite3");
        let lecture: Value = serde_json::from_str(include_str!("../../evidence/studio-01/lecture.qmaterial"))?;
        let mut post: Value = serde_json::from_str(include_str!("../../evidence/studio-01/publication.qmaterial"))?;
        let picture = post["blocks"][0]["items"].as_array_mut().unwrap().iter_mut()
            .find(|i| i["kind"] == "image").unwrap();
        picture["illustration"] = json!({"version":1,"original":picture["data"],
            "crop":{"x":0,"y":0,"w":1,"h":1},"layers":[]});
        let restore = |docs: Value| command(&file, "restore", &json!({"documents":docs}));
        let snapshot = || command(&file, "snapshot", &json!({}));
        assert_eq!(restore(json!([lecture,post]))?["added"], 2);
        let before = snapshot()?;
        assert!(before.as_array().unwrap().contains(&post));
        assert!(before.as_array().unwrap().contains(&lecture));
        let mut conflict = post.clone(); conflict["title"] = json!("Другая редакция");
        let report = restore(json!([lecture,conflict]))?;
        assert_eq!(report, json!({"added":0,"same":1,"conflicts":["Другая редакция"]}));
        let mut extra = lecture.clone(); extra["id"] = json!("extra");
        assert!(restore(json!([extra,extra])).is_err());
        assert_eq!(snapshot()?, before);
        Ok(())
    }
    #[test]
    fn browser_catalog_reopens_in_sqlite_with_the_same_layers_and_models() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("materials.sqlite3");
        let archive: Value = serde_json::from_str(include_str!("../../evidence/studio-02/catalog.qmcatalog"))?;
        let docs = archive["documents"].as_array().unwrap();
        assert_eq!(docs.len(), 4);
        let payload = json!({"documents":docs});
        assert_eq!(command(&path, "restore", &payload)?["added"], 4);
        assert_eq!(command(&path, "snapshot", &json!({}))?, archive["documents"]);
        assert_eq!(command(&path, "restore", &payload)?["same"], 4);
        Ok(())
    }
    #[test]
    fn independent_materials_restart_conflict_and_rollback() -> Result<()> {
        let dir = tempfile::tempdir()?;
        let path = dir.path().join("materials.sqlite3");
        let put = |id: &str, title: &str, revision| json!({"id":id,"revision":revision,
            "meta":{"id":id,"title":title,"type":"lecture"},
            "doc":{"format":"quantum-office-material","version":1,"id":id,"title":title,"type":"lecture","blocks":[{"id":"first","items":[{"id":"text","source":"Текст"}]}]}});
        let a = put("a","Оригинал",0);
        command(&path,"put",&a)?;
        command(&path,"put",&put("b","Копия",0))?;
        command(&path,"put",&put("b","Правка",1))?;
        assert!(command(&path,"put",&put("b","Конфликт",1)).is_err());
        let mut invalid=put("a","Ошибка",1);
        invalid["doc"]["version"]=json!(2);
        assert!(command(&path,"put",&invalid).is_err());
        assert_eq!(command(&path,"get",&json!({"id":"a"}))?["doc"],a["doc"]);
        assert_eq!(command(&path,"get",&json!({"id":"b"}))?["doc"]["title"],"Правка");
        assert_eq!(command(&path,"list",&json!({}))?.as_array().unwrap().len(),2);
        command(&path,"delete",&json!({"id":"b","revision":2}))?;
        assert_eq!(command(&path,"get",&json!({"id":"b"}))?,Value::Null);
        assert_eq!(command(&path,"get",&json!({"id":"a"}))?["revision"],1);
        Ok(())
    }
}

use anyhow::{bail, ensure, Context, Result};
use rusqlite::{params, Connection, OptionalExtension, TransactionBehavior};
use serde_json::{json, Value};
use std::{path::Path, time::Duration};

pub fn command(path: &Path, op: &str, p: &Value) -> Result<Value> {
    std::fs::create_dir_all(path.parent().context("Каталог Studio недоступен")?)?;
    let mut db = Connection::open(path)?;
    db.busy_timeout(Duration::from_secs(5))?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS materials (
        id TEXT PRIMARY KEY, revision INTEGER NOT NULL, meta TEXT NOT NULL, body TEXT NOT NULL
    )")?;
    if op == "list" {
        let mut query = db.prepare("SELECT meta FROM materials")?;
        let rows = query.query_map([], |row| row.get::<_, String>(0))?;
        let mut items = Vec::<Value>::new();
        for row in rows { items.push(serde_json::from_str(&row?)?); }
        return Ok(json!(items));
    }
    if op == "snapshot" {
        let tx = db.transaction()?;
        let (count, bytes): (i64, i64) = tx.query_row(
            "SELECT count(*), coalesce(sum(length(cast(body as blob))),0) FROM materials", [],
            |r| Ok((r.get(0)?, r.get(1)?)))?;
        ensure!(count <= 2000 && bytes <= 128*1024*1024, "Каталог превышает предел архива Studio");
        let mut documents = Vec::with_capacity(count as usize);
        {
            let mut query = tx.prepare("SELECT body FROM materials ORDER BY id")?;
            for row in query.query_map([], |r| r.get::<_, String>(0))? {
                documents.push(serde_json::from_str::<Value>(&row?)?);
            }
        }
        tx.commit()?;
        return Ok(Value::Array(documents));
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
                let meta = json!({"id":id,"type":doc["type"],"title":doc["title"],
                    "tags":doc["tags"],"updatedAt":doc["updatedAt"]});
                tx.execute("INSERT INTO materials VALUES(?1,1,?2,?3)", params![id, meta.to_string(), body])?;
                added += 1;
            }
        }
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
            let body = serde_json::to_string(doc)?;
            ensure!(body.len() <= 64*1024*1024,"Материал больше 64 МБ");
            tx.execute("INSERT INTO materials VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET
                revision=excluded.revision,meta=excluded.meta,body=excluded.body",
                params![id,next,meta.to_string(),body])?;
        }
        "delete" => { ensure!(previous.is_some(),"Материал уже удалён"); tx.execute("DELETE FROM materials WHERE id=?1",[id])?; }
        _ => bail!("Неизвестная операция Studio"),
    }
    tx.commit()?;
    Ok(json!(next))
}

#[cfg(test)]
mod tests {
    use super::*;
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

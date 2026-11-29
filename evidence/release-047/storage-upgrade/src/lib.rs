#[cfg(test)]
#[path = "../../baseline046/src-tauri/src/bank.rs"]
mod old_bank;
#[cfg(test)]
#[path = "../../baseline046/src-tauri/src/drafts.rs"]
mod old_drafts;
#[cfg(test)]
#[path = "../../../../src-tauri/src/bank.rs"]
mod bank;
#[cfg(test)]
#[path = "../../../../src-tauri/src/drafts.rs"]
mod drafts;

#[test]
fn release047_storage_upgrade() -> anyhow::Result<()> {
    use serde_json::{json, Value};
    use std::sync::atomic::AtomicBool;
    let dir = tempfile::tempdir()?;
    let db = dir.path().join("bank.sqlite3");
    let settings = dir.path().join("drafts.sqlite3");
    let flag = AtomicBool::new(false);
    let old = |op: &str, p: Value| old_bank::run(&db, op, &p, &flag);
    let new = |op: &str, p: Value| bank::run(&db, op, &p, &flag);
    old("open", json!({}))?;
    let image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgcGgAAAEEAMGam+LMAAAAAElFTkSuQmCC";
    let record = json!({"id":"item","bankNumber":0,"subject":"physics","grade":"9","exam":"oge","year":"2024","examYears":[2025,2026],"part":"","slot":"","difficulty":"","type":"short","topic":"Оптика","subtopic":"","origin":"original","task":{"id":"item","type":"short","figure":"image","image":image,"prompt":"Два зеркала","answer":"90°","comment":"Два отражения","criteria":"1 балл","tags":["Отражение"],"publishing":{"text":{"version":1,"font":"serif","size":10}}}});
    old("create", json!({"record":record,"now":"2026-11-28"}))?;
    let before = old("snapshot", json!({}))?;
    let work = "quantum-office.work-builder.v1";
    let theme = "quantum-office-theme-v1";
    let styles = "quantum-office.author-styles.v1";
    old_drafts::write(&settings, &json!([{"key":work,"revision":0,"value":json!({"tasks":[record["task"]]}).to_string()},{"key":theme,"revision":0,"value":"light"},{"key":styles,"revision":0,"value":json!({"version":1,"styles":[{"name":"Автор","text":{"version":1,"font":"georgia","size":12}}]}).to_string()}]))?;
    let old_settings = old_drafts::load(&settings)?;
    new("open", json!({}))?;
    assert_eq!(new("snapshot", json!({}))?, before);
    assert_eq!(drafts::load(&settings)?, old_settings);
    for (mode, values) in [("grades",json!([8,9])), ("add",json!(["Симметрия"])), ("olympiad",json!([]))] {
        let targets = new("year_targets", json!({"filters":{}}))?;
        assert_eq!(new("class_update",json!({"targets":targets,"mode":mode,"values":values,"now":"2026-11-29"}))?["changed"],1);
    }
    let mut changed = new("get", json!({"id":"item"}))?;
    let style = json!({"version":1,"font":"georgia","size":11.5,"color":"#20435a"});
    changed["task"]["publishing"]["text"] = style.clone();
    let saved = new("update", json!({"record":changed,"revision":changed["revision"],"now":"2026-11-29"}))?;
    drafts::write(&settings, &json!([{"key":styles,"revision":1,"value":json!({"version":1,"styles":[{"name":"Автор","text":style}]}).to_string()}]))?;
    new("open",json!({}))?;
    assert_eq!(new("get", json!({"id":"item"}))?, saved);
    let mut expected = before["records"][0].clone();
    for key in ["revision","updatedAt"] { expected[key]=saved[key].clone(); }
    expected["grade"]=json!("8,9");
    expected["task"]["olympiad"]=json!(true);
    expected["task"]["tags"]=json!(["Отражение","Симметрия"]);
    expected["task"]["publishing"]["text"]=style;
    if changed["task"].get("grade").is_some() {expected["task"]["grade"]=json!("8,9");}
    assert_eq!(saved,expected);
    let reopened = drafts::load(&settings)?;
    assert_eq!(reopened[work],old_settings[work]);
    assert_eq!(reopened[theme],old_settings[theme]);
    assert_eq!(reopened[styles]["revision"],2);
    Ok(())
}

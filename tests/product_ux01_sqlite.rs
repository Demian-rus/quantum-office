// Local test transport for the native frontend. Both database paths are relative
// to the synthetic fixture directory supplied as the child process working directory.
mod bank;
mod drafts;
use anyhow::{bail, Result};
use serde_json::{json, Value};
use std::{io, path::Path, sync::atomic::AtomicBool};

fn main() -> Result<()> {
    let request: Value = serde_json::from_reader(io::stdin())?;
    let args = &request["args"];
    let bank_path = Path::new("bank.sqlite3");
    let draft_path = Path::new("drafts.sqlite3");
    let reply = match request["command"].as_str() {
        Some("bank_command") => bank::run(bank_path, args["operation"].as_str().unwrap_or(""),
                                          &args["payload"], &AtomicBool::new(false))?,
        Some("draft_load") => drafts::load(draft_path)?,
        Some("draft_write") => drafts::write(draft_path, &args["changes"])?,
        Some("check") => {
            for path in [bank_path, draft_path] {
                let db = rusqlite::Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)?;
                let result: String = db.query_row("PRAGMA integrity_check", [], |row| row.get(0))?;
                if result != "ok" || db.prepare("PRAGMA foreign_key_check")?.exists([])? {
                    bail!("Integrity check failed: {}", path.display());
                }
            }
            json!("ok")
        }
        command => bail!("Unexpected command: {:?}", command),
    };
    println!("{}", reply);
    Ok(())
}

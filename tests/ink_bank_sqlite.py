"""CAS and lifecycle experiment against two disposable SQLite files."""
import json
import sqlite3
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BANK = "synthetic-physics"


def connect(bank, sidecar):
    db = sqlite3.connect(bank, isolation_level=None)
    db.execute("ATTACH DATABASE ? AS ink", (str(sidecar),))
    return db


def save(db, attachment, task_revision, abort=False):
    key = BANK, attachment["taskId"], attachment["born"]
    db.execute("BEGIN IMMEDIATE")
    try:
        row = db.execute("SELECT created_at,revision FROM tasks WHERE id=?", (key[1],)).fetchone()
        head = db.execute("SELECT rev FROM ink.head WHERE bank=? AND id=? AND born=?", key).fetchone()
        revision = attachment["revision"]
        if row != (key[2], task_revision) or (head[0] if head else 0) + 1 != revision:
            raise ValueError("conflict")
        db.execute("INSERT INTO ink.versions VALUES (?,?,?,?,?)",
                   (*key, revision, json.dumps(attachment, ensure_ascii=False)))
        if abort:
            raise InterruptedError("synthetic interruption")
        db.execute("INSERT INTO ink.head VALUES (?,?,?,?) ON CONFLICT(bank,id,born) DO UPDATE SET rev=excluded.rev",
                   (*key, revision))
        db.commit()
    except Exception:
        db.rollback()
        raise


def run(folder):
    bank, sidecar = folder / "test-bank.db", folder / "test-ink.db"
    db = connect(bank, sidecar)
    db.executescript((ROOT / "src-tauri/src/schema.sql").read_text(encoding="utf-8"))
    schema = db.execute("SELECT sql FROM sqlite_master ORDER BY name").fetchall()
    db.executescript("""
      CREATE TABLE ink.versions(bank TEXT,id TEXT,born TEXT,rev INTEGER,payload TEXT NOT NULL,
        PRIMARY KEY(bank,id,born,rev));
      CREATE TABLE ink.head(bank TEXT,id TEXT,born TEXT,rev INTEGER,PRIMARY KEY(bank,id,born));
    """)
    born = "2026-01-01T00:00:00.000Z"
    db.execute("INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?)",
               ("motion",101,1,born,born,'{"task":{"comment":"text"}}',"",""))
    record = {"bankId":BANK,"taskId":"motion","born":born,"revision":1,"ink":{"pages":[{"strokes":[{"points":[[12,15],[40,20]]}]}]}}
    other = connect(bank, sidecar)
    save(db, record, 1)
    try:
        save(other, record, 1)
    except ValueError:
        pass
    else:
        raise AssertionError("stale writer succeeded")
    try:
        save(other, {**record,"revision":2}, 1, abort=True)
    except InterruptedError:
        pass
    assert db.execute("SELECT rev FROM ink.head").fetchone() == (1,)
    assert db.execute("SELECT COUNT(*) FROM ink.versions").fetchone() == (1,)
    # Old client's connection has no attached sidecar and only rewrites its own JSON.
    legacy = sqlite3.connect(bank)
    legacy.execute("UPDATE tasks SET revision=2,body=? WHERE id='motion'", ('{"task":{"comment":"legacy edit"}}',))
    legacy.commit()
    assert json.loads(db.execute("SELECT payload FROM ink.versions").fetchone()[0]) == record
    save(other, {**record,"revision":2}, 2)
    legacy.execute("UPDATE tasks SET created_at='different-creation',revision=1 WHERE id='motion'")
    legacy.commit()
    assert not db.execute("SELECT 1 FROM tasks t JOIN ink.head h ON t.id=h.id AND t.created_at=h.born").fetchall()
    assert db.execute("SELECT COUNT(*) FROM ink.versions").fetchone() == (2,)
    assert db.execute("SELECT sql FROM main.sqlite_master ORDER BY name").fetchall() == schema
    legacy.close()
    other.close()
    db.close()
    reopened = connect(bank, sidecar)
    assert reopened.execute("PRAGMA ink.integrity_check").fetchone() == ("ok",)
    reopened.close()


def generation_witness(folder):
    """Proposed single-file transaction boundary, exclusively in a temporary bank."""
    bank = folder / "witness.db"
    db = sqlite3.connect(bank, isolation_level=None)
    db.executescript((ROOT / "src-tauri/src/schema.sql").read_text(encoding="utf-8"))
    db.executescript("""
      PRAGMA journal_mode=WAL;
      CREATE TABLE generations(gen TEXT PRIMARY KEY,id TEXT,born TEXT,live INTEGER,body TEXT);
      CREATE UNIQUE INDEX current_generation ON generations(id) WHERE live=1;
      CREATE TABLE revisions(gen TEXT,rev INTEGER,payload BLOB,PRIMARY KEY(gen,rev));
      CREATE TRIGGER observe_insert AFTER INSERT ON tasks BEGIN
        UPDATE generations SET live=0 WHERE id=NEW.id AND live=1;
        INSERT INTO generations VALUES(lower(hex(randomblob(16))),NEW.id,NEW.created_at,1,NEW.body);
      END;
      CREATE TRIGGER observe_delete AFTER DELETE ON tasks BEGIN
        UPDATE generations SET live=0,body=OLD.body WHERE id=OLD.id AND live=1;
      END;
      CREATE TRIGGER observe_update AFTER UPDATE ON tasks
        WHEN OLD.id=NEW.id AND OLD.created_at=NEW.created_at BEGIN
        UPDATE generations SET body=NEW.body WHERE id=NEW.id AND live=1;
      END;
      CREATE TRIGGER observe_new_birth AFTER UPDATE ON tasks
        WHEN OLD.id!=NEW.id OR OLD.created_at!=NEW.created_at BEGIN
        UPDATE generations SET live=0 WHERE id=OLD.id AND live=1;
        INSERT INTO generations VALUES(lower(hex(randomblob(16))),NEW.id,NEW.created_at,1,NEW.body);
      END;
    """)
    row = ("motion", 101, 1, "same-birth", "now", '{"task":{}}', "", "")
    db.execute("INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?)", row)
    current = lambda: db.execute("SELECT gen FROM generations WHERE id='motion' AND live=1").fetchone()[0]
    generation = current()
    db.execute("INSERT INTO revisions VALUES (?,1,?)", (generation, b"synthetic vector payload"))
    old = sqlite3.connect(bank, isolation_level=None)
    edited = json.dumps({"task": {"comment": "edited"}})
    old.execute("UPDATE tasks SET revision=2,body=? WHERE id='motion'", (edited,))
    assert current() == generation
    old.execute("PRAGMA recursive_triggers=OFF")
    old.execute("INSERT OR REPLACE INTO tasks VALUES (?,?,?,?,?,?,?,?)", row)
    assert current() != generation
    old.execute("DELETE FROM tasks")
    old.execute("INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?)", row)
    assert current() != generation
    assert not db.execute("SELECT 1 FROM revisions WHERE gen=?", (current(),)).fetchall()
    assert db.execute("SELECT body FROM generations WHERE gen=?", (generation,)).fetchone() == (edited,)
    old.execute("UPDATE tasks SET created_at='different'")
    db.execute("VACUUM INTO ?", (str(folder / "snapshot.db"),))
    backup = sqlite3.connect(folder / "snapshot.db")
    assert backup.execute("PRAGMA integrity_check").fetchone() == ("ok",)
    assert backup.execute("SELECT payload FROM revisions WHERE gen=?", (generation,)).fetchone() == (b"synthetic vector payload",)
    backup.close()
    old.close()
    db.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        run(Path(temp))
        generation_witness(Path(temp))
    print("PASS SQLite: isolated sidecar, two connections, rollback, legacy rewrite, generation on replacement, WAL snapshot and reopen")

-- Derived, disposable index in the same SQLite database. Installed only by v4 migration.
CREATE TABLE ink_catalogue(
 task_id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,
 number INTEGER NOT NULL UNIQUE,
 revision INTEGER NOT NULL,
 born TEXT NOT NULL,
 pin_key TEXT,
 state TEXT NOT NULL CHECK(state IN ('missing','ready','review','unknown')),
 bank_id TEXT,
 condition_hash TEXT,
 attachment_hash TEXT
);
CREATE INDEX ink_catalogue_state_number ON ink_catalogue(state,number);
CREATE INDEX ink_catalogue_pin ON ink_catalogue(pin_key);
INSERT INTO ink_catalogue(task_id,number,revision,born,pin_key,state)
 SELECT id,number,revision,created_at,
 CASE WHEN json_extract(body,'$.inkGeneration') IS NOT NULL THEN printf('ink:%s:%012d',json_extract(body,'$.inkGeneration'),json_extract(body,'$.inkRevision')) END,
 CASE WHEN json_extract(body,'$.inkGeneration') IS NULL THEN 'missing' ELSE 'unknown' END FROM tasks;
CREATE TRIGGER ink_catalogue_task_insert AFTER INSERT ON tasks BEGIN
 INSERT INTO ink_catalogue(task_id,number,revision,born,pin_key,state)
 VALUES(NEW.id,NEW.number,NEW.revision,NEW.created_at,
 CASE WHEN json_extract(NEW.body,'$.inkGeneration') IS NOT NULL THEN printf('ink:%s:%012d',json_extract(NEW.body,'$.inkGeneration'),json_extract(NEW.body,'$.inkRevision')) END,
 CASE WHEN json_extract(NEW.body,'$.inkGeneration') IS NULL THEN 'missing' ELSE 'unknown' END);
END;
CREATE TRIGGER ink_catalogue_task_update AFTER UPDATE ON tasks BEGIN
 INSERT INTO ink_catalogue(task_id,number,revision,born,pin_key,state)
 VALUES(NEW.id,NEW.number,NEW.revision,NEW.created_at,
 CASE WHEN json_extract(NEW.body,'$.inkGeneration') IS NOT NULL THEN printf('ink:%s:%012d',json_extract(NEW.body,'$.inkGeneration'),json_extract(NEW.body,'$.inkRevision')) END,
 CASE WHEN json_extract(NEW.body,'$.inkGeneration') IS NULL THEN 'missing' ELSE 'unknown' END)
 ON CONFLICT(task_id) DO UPDATE SET number=excluded.number,revision=excluded.revision,born=excluded.born,pin_key=excluded.pin_key,state=excluded.state,bank_id=NULL,condition_hash=NULL,attachment_hash=NULL;
END;
CREATE TRIGGER ink_catalogue_meta_insert AFTER INSERT ON meta
 WHEN NEW.key='inkBank' OR substr(NEW.key,1,4)='ink:' BEGIN
 UPDATE ink_catalogue SET state='unknown',bank_id=NULL,condition_hash=NULL,attachment_hash=NULL
 WHERE pin_key=NEW.key OR (NEW.key='inkBank' AND pin_key IS NOT NULL);
END;
CREATE TRIGGER ink_catalogue_meta_update AFTER UPDATE ON meta
 WHEN NEW.key='inkBank' OR OLD.key='inkBank' OR substr(NEW.key,1,4)='ink:' OR substr(OLD.key,1,4)='ink:' BEGIN
 UPDATE ink_catalogue SET state='unknown',bank_id=NULL,condition_hash=NULL,attachment_hash=NULL
 WHERE pin_key IN (NEW.key,OLD.key) OR ((NEW.key='inkBank' OR OLD.key='inkBank') AND pin_key IS NOT NULL);
END;
CREATE TRIGGER ink_catalogue_meta_delete AFTER DELETE ON meta
 WHEN OLD.key='inkBank' OR substr(OLD.key,1,4)='ink:' BEGIN
 UPDATE ink_catalogue SET state='unknown',bank_id=NULL,condition_hash=NULL,attachment_hash=NULL
 WHERE pin_key=OLD.key OR (OLD.key='inkBank' AND pin_key IS NOT NULL);
END;
CREATE TRIGGER ink_catalogue_asset_insert AFTER INSERT ON task_assets BEGIN
 UPDATE ink_catalogue SET state='unknown',bank_id=NULL,condition_hash=NULL,attachment_hash=NULL WHERE task_id=NEW.task_id AND pin_key IS NOT NULL;
END;
CREATE TRIGGER ink_catalogue_asset_delete AFTER DELETE ON task_assets BEGIN
 UPDATE ink_catalogue SET state='unknown',bank_id=NULL,condition_hash=NULL,attachment_hash=NULL WHERE task_id=OLD.task_id AND pin_key IS NOT NULL;
END;
CREATE TRIGGER ink_catalogue_asset_update AFTER UPDATE ON task_assets BEGIN
 UPDATE ink_catalogue SET state='unknown',bank_id=NULL,condition_hash=NULL,attachment_hash=NULL WHERE task_id IN (NEW.task_id,OLD.task_id) AND pin_key IS NOT NULL;
END;

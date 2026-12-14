-- Only synthetic v4 migrations; the caller checks all foreign keys before commit.
CREATE TABLE tasks_v4(id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 1 AND 80),number INTEGER NOT NULL UNIQUE CHECK(number BETWEEN 1 AND 999999999),revision INTEGER NOT NULL CHECK(revision>0),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),search_text TEXT NOT NULL,signature TEXT NOT NULL);
INSERT INTO tasks_v4 SELECT id,number,revision,created_at,updated_at,body,search_text,signature FROM tasks;
DROP TABLE tasks;
ALTER TABLE tasks_v4 RENAME TO tasks;
CREATE INDEX task_signature ON tasks(signature);
CREATE INDEX task_subject ON tasks(json_extract(body,'$.subject'));
CREATE INDEX task_grade ON tasks(json_extract(body,'$.grade'));
CREATE INDEX task_exam ON tasks(json_extract(body,'$.exam'));
CREATE INDEX task_year ON tasks(json_extract(body,'$.year'));
CREATE INDEX task_part ON tasks(json_extract(body,'$.part'));
CREATE INDEX task_slot ON tasks(json_extract(body,'$.slot'));
CREATE INDEX task_difficulty ON tasks(json_extract(body,'$.difficulty'));
CREATE INDEX task_type ON tasks(json_extract(body,'$.type'));
CREATE INDEX task_topic ON tasks(json_extract(body,'$.topic'));
CREATE INDEX task_subtopic ON tasks(json_extract(body,'$.subtopic'));
CREATE INDEX task_origin ON tasks(json_extract(body,'$.origin'));
CREATE INDEX idx_tasks_content_id ON tasks(json_extract(body,'$.task.id'));

"""Synthetic SQLite projection with transactional invalidation; not a migration."""
import hashlib,json,sqlite3,tempfile,time,resource,statistics
from pathlib import Path
N=100000
SCHEMA='''
PRAGMA foreign_keys=ON;
CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT NOT NULL CHECK(json_valid(value)));
CREATE TABLE tasks(id TEXT PRIMARY KEY,number INTEGER NOT NULL UNIQUE CHECK(number BETWEEN 1 AND 999999999),revision INTEGER NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),search_text TEXT NOT NULL,signature TEXT NOT NULL);
CREATE INDEX task_topic ON tasks(json_extract(body,'$.topic'));
CREATE TABLE readiness_projection(id TEXT PRIMARY KEY REFERENCES tasks(id) ON DELETE CASCADE,number INTEGER NOT NULL,revision INTEGER NOT NULL,condition_hash TEXT,attachment_hash TEXT,state TEXT NOT NULL CHECK(state IN ('missing','ready','review','unknown')));
CREATE INDEX readiness_state_number ON readiness_projection(state,number);
CREATE TABLE collection_member(collection_id TEXT,position INTEGER,task_id TEXT REFERENCES tasks(id) ON DELETE CASCADE,PRIMARY KEY(collection_id,position));
CREATE TRIGGER project_insert AFTER INSERT ON tasks BEGIN
 INSERT INTO readiness_projection(id,number,revision,state) VALUES(new.id,new.number,new.revision,'unknown'); END;
CREATE TRIGGER project_update AFTER UPDATE OF body,number,revision,created_at ON tasks BEGIN
 UPDATE readiness_projection SET number=new.number,revision=new.revision,state='unknown',condition_hash=NULL,attachment_hash=NULL WHERE id=new.id; END;
CREATE TRIGGER project_ink_update AFTER UPDATE ON meta WHEN old.key LIKE 'ink:%' BEGIN
 UPDATE readiness_projection SET state='unknown',condition_hash=NULL,attachment_hash=NULL WHERE id=json_extract(old.value,'$.taskId') AND EXISTS(SELECT 1 FROM tasks WHERE tasks.id=readiness_projection.id AND json_extract(tasks.body,'$.inkGeneration')=json_extract(old.value,'$.generation') AND json_extract(tasks.body,'$.inkRevision')=json_extract(old.value,'$.revision')); END;
CREATE TRIGGER project_ink_delete AFTER DELETE ON meta WHEN old.key LIKE 'ink:%' BEGIN
 UPDATE readiness_projection SET state='unknown',condition_hash=NULL,attachment_hash=NULL WHERE id=json_extract(old.value,'$.taskId') AND EXISTS(SELECT 1 FROM tasks WHERE tasks.id=readiness_projection.id AND json_extract(tasks.body,'$.inkGeneration')=json_extract(old.value,'$.generation') AND json_extract(tasks.body,'$.inkRevision')=json_extract(old.value,'$.revision')); END;
CREATE TRIGGER project_ink_insert AFTER INSERT ON meta WHEN new.key LIKE 'ink:%' BEGIN
 UPDATE readiness_projection SET state='unknown',condition_hash=NULL,attachment_hash=NULL WHERE id=json_extract(new.value,'$.taskId') AND EXISTS(SELECT 1 FROM tasks WHERE tasks.id=readiness_projection.id AND json_extract(tasks.body,'$.inkGeneration')=json_extract(new.value,'$.generation') AND json_extract(tasks.body,'$.inkRevision')=json_extract(new.value,'$.revision')); END;
CREATE TRIGGER project_bank_update AFTER UPDATE ON meta WHEN old.key='inkBank' BEGIN UPDATE readiness_projection SET state='unknown',condition_hash=NULL,attachment_hash=NULL; END;
CREATE TRIGGER project_bank_delete AFTER DELETE ON meta WHEN old.key='inkBank' BEGIN UPDATE readiness_projection SET state='unknown',condition_hash=NULL,attachment_hash=NULL; END;
CREATE TRIGGER project_bank_insert AFTER INSERT ON meta WHEN new.key='inkBank' BEGIN UPDATE readiness_projection SET state='unknown',condition_hash=NULL,attachment_hash=NULL; END;
'''
def js(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))
def digest(x):return hashlib.sha256(js(x).encode()).hexdigest()
def refresh(c,id,expected,bank):
    row=c.execute('SELECT number,revision,created_at,body FROM tasks WHERE id=?',(id,)).fetchone()
    if row is None or row[1]!=expected:raise ValueError('CAS')
    number,rev,born,body=row;r=json.loads(body);source_hash=digest(r['task']);attachment_hash=None;state='missing'
    if g:=r.get('inkGeneration'):
        a=c.execute('SELECT value FROM meta WHERE key=?',(f'ink:{g}:{r["inkRevision"]:012}',)).fetchone()
        if a:
            a=json.loads(a[0]);attachment_hash=a['sha256']
            if a['taskId']!=id or a['born']!=born or a['bankId']!=bank or a['generation']!=g or a['revision']!=r['inkRevision']:state='review'
            elif a['hasObjects']:state='ready' if a['sourceHash']==source_hash else 'review'
        else:state='review'
    c.execute('UPDATE readiness_projection SET revision=?,condition_hash=?,attachment_hash=?,state=? WHERE id=?',(rev,source_hash,attachment_hash,state,id))
def state(c,id):return c.execute('SELECT state FROM readiness_projection WHERE id=?',(id,)).fetchone()[0]
def measure(c,sql,args=()):
    values=[];result=None
    for _ in range(7):
        t=time.perf_counter();result=c.execute(sql,args).fetchall();values.append((time.perf_counter()-t)*1000)
    return {'medianMs':round(statistics.median(values),3),'returned':len(result),'plan':[r[3] for r in c.execute('EXPLAIN QUERY PLAN '+sql,args)]}
def run(path):
    c=sqlite3.connect(path);c.executescript(SCHEMA);c.execute('INSERT INTO meta VALUES(?,?)',('inkBank',js('synthetic-bank')));c.commit();t=time.perf_counter();runs=[];start=1
    for limit in [1000,5000,20000,N]:
        with c:
            for i in range(start,limit+1):
                id=f't-{i}';source={'id':id,'prompt':f'Synthetic mechanics example {i}'};body={'id':id,'task':source,'topic':f'topic-{i%20}','subject':'physics' if i%2 else 'math'}
                if i%5<3:body.update(inkGeneration=f'g-{i}',inkRevision=1)
                c.execute('INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?)',(id,i,1,'born','now',js(body),source['prompt'].lower(),'fixture'))
                if 'inkGeneration' in body:
                    a={'taskId':id,'born':'born','bankId':'synthetic-bank','generation':body['inkGeneration'],'revision':1,'hasObjects':i%5!=0,'sourceHash':digest(source) if i%5==1 else '0'*64};a['sha256']=digest(a)
                    c.execute('INSERT INTO meta VALUES(?,?)',(f'ink:g-{i}:000000000001',js(a)))
                refresh(c,id,1,'synthetic-bank')
                if i%10==0:c.execute('INSERT INTO collection_member VALUES(?,?,?)',('fixture',i,id))
        start=limit+1
        results={
          'list':measure(c,'SELECT id FROM tasks ORDER BY number LIMIT 30'),
          'descending':measure(c,'SELECT id FROM tasks ORDER BY number DESC LIMIT 30'),
          'deep':measure(c,'SELECT id FROM tasks ORDER BY number LIMIT 30 OFFSET ?',(max(0,limit-30),)),
          'substring':measure(c,'SELECT id FROM tasks WHERE instr(search_text,?)>0 ORDER BY number LIMIT 30',('example 9',)),
          'topic':measure(c,"SELECT id FROM tasks WHERE json_extract(body,'$.topic')=? ORDER BY number LIMIT 30",('topic-4',)),
          'collection':measure(c,'SELECT t.id FROM collection_member m JOIN tasks t ON t.id=m.task_id WHERE collection_id=? ORDER BY m.position LIMIT 30',('fixture',)),
          'ready':measure(c,"SELECT t.id FROM readiness_projection p JOIN tasks t ON t.id=p.id WHERE p.state='ready' AND p.revision=t.revision ORDER BY p.number LIMIT 30"),
          'readyCount':measure(c,"SELECT count(*) FROM readiness_projection WHERE state='ready'"),
        }
        assert c.execute("SELECT count(*) FROM readiness_projection WHERE state='ready'").fetchone()[0]==limit//5
        runs.append({'count':limit,'queries':results})
    # Old writer cannot leave a falsely-ready row; rollback restores both.
    assert state(c,'t-1')=='ready'
    c.execute('BEGIN');c.execute("UPDATE tasks SET revision=2,body=json_set(body,'$.task.prompt','changed') WHERE id='t-1'");assert state(c,'t-1')=='unknown';c.rollback();assert state(c,'t-1')=='ready'
    with c:
        c.execute("UPDATE tasks SET revision=2,body=json_set(body,'$.task.prompt','changed') WHERE id='t-1'");assert state(c,'t-1')=='unknown';refresh(c,'t-1',2,'synthetic-bank');assert state(c,'t-1')=='review'
    try:refresh(c,'t-1',1,'synthetic-bank');raise AssertionError('stale revision accepted')
    except ValueError:pass
    with c:
        c.execute("UPDATE meta SET value=json_set(value,'$.sourceHash','corrupt') WHERE key='ink:g-6:000000000001'");assert state(c,'t-6')=='unknown'
        refresh(c,'t-6',1,'synthetic-bank');assert state(c,'t-6')=='review'
        c.execute("DELETE FROM tasks WHERE id='t-11'");assert c.execute("SELECT count(*) FROM readiness_projection WHERE id='t-11'").fetchone()[0]==0
    assert c.execute('PRAGMA quick_check').fetchone()[0]=='ok';c.close()
    c=sqlite3.connect(path);assert state(c,'t-1')=='review' and state(c,'t-6')=='review';c.close()
    return {'runs':runs,'seedAndTestsSeconds':round(time.perf_counter()-t,3),'dbBytes':path.stat().st_size,'peakRssBytes':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024,'rollback':True,'oldWriterInvalidation':True,'cas':True,'metaInvalidation':True,'deleteCascade':True,'reopen':True,'syntheticNumberRange':True,'syntheticSourceHash':True}
if __name__=='__main__':
    import sys
    with tempfile.TemporaryDirectory(prefix='qo-projection-') as tmp: result=run(Path(tmp)/'bank.sqlite3')
    Path(sys.argv[1]).write_text(json.dumps(result,indent=2));print(json.dumps(result['runs'][-1],indent=2));print({k:v for k,v in result.items() if k!='runs'})

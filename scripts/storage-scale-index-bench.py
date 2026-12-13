"""Synthetic SQLite catalogue experiment; no Quantum Office database access.
100k is a proposed schema experiment, not the current allocator contract.
"""
import argparse, json, sqlite3, tempfile, time, statistics, hashlib, os
from pathlib import Path

def run():
    report = {'engine': sqlite3.sqlite_version, 'schema': 'isolated experimental metadata projection', 'pageSize': 30, 'checkpoints': []}
    with tempfile.TemporaryDirectory(prefix='qo-scale-catalogue-') as tmp:
        db = Path(tmp) / 'experiment.sqlite3'
        con = sqlite3.connect(db)
        con.executescript('''
        PRAGMA foreign_keys=ON;
        CREATE TABLE tasks(id INTEGER PRIMARY KEY, number INTEGER NOT NULL UNIQUE,
          body TEXT NOT NULL CHECK(json_valid(body)), search_text TEXT NOT NULL,
          condition_hash TEXT NOT NULL);
        CREATE INDEX task_subject ON tasks(json_extract(body,'$.subject'));
        CREATE INDEX task_topic ON tasks(json_extract(body,'$.topic'));
        CREATE TABLE readiness(task_id INTEGER PRIMARY KEY REFERENCES tasks(id),
          state TEXT NOT NULL CHECK(state IN ('ready','review','missing')),
          condition_hash TEXT NOT NULL, number INTEGER NOT NULL);
        CREATE INDEX readiness_state ON readiness(state,task_id);
        CREATE INDEX readiness_state_number ON readiness(state,number);
        CREATE TABLE collection(collection_id INTEGER, position INTEGER,
          task_id INTEGER NOT NULL REFERENCES tasks(id), PRIMARY KEY(collection_id,position), UNIQUE(collection_id,task_id));
        ''')
        def measure(sql, args=(), repeats=7):
            times=[]; result=None
            for _ in range(repeats):
                start=time.perf_counter(); result=con.execute(sql,args).fetchall(); times.append((time.perf_counter()-start)*1000)
            return result, round(statistics.median(times),3), round(max(times),3)
        def page(where='1', args=(), join='', order='t.number ASC', offset=0):
            count, ct, _=measure('SELECT count(*) FROM tasks t '+join+' WHERE '+where,args)
            rows, pt, worst=measure('SELECT t.number FROM tasks t '+join+' WHERE '+where+' ORDER BY '+order+' LIMIT 30 OFFSET ?',(*args,offset))
            return {'count':count[0][0], 'returned':len(rows), 'first':rows[0][0] if rows else None, 'last':rows[-1][0] if rows else None, 'countMsMedian':ct,'pageMsMedian':pt,'pageMsMax':worst}
        prior=0
        for n in (1000,5000,20000,100000):
            start=time.perf_counter()
            for lo in range(prior+1,n+1,1000):
                tasks=[]; ready=[]; collections=[]
                for i in range(lo,min(lo+1000,n+1)):
                    topic='Mechanics' if i%4==0 else 'Other'; subject='physics' if i%3 else 'math'
                    prompt=f'Synthetic task {i:06d}: determine velocity and acceleration.'
                    body=json.dumps({'id':str(i),'subject':subject,'topic':topic,'task':{'prompt':prompt,'answer':str(i%101),'comment':'Apply conservation law. Verify units.','criteria':'Two points.'}},separators=(',',':'))
                    digest=hashlib.sha256(prompt.encode()).hexdigest()
                    tasks.append((i,i,body,f'{i:05d}\n{prompt.lower()}\n{topic.lower()}',digest))
                    state='ready' if i%10<3 else 'review' if i%10==3 else 'missing'
                    ready.append((i,state,digest,i))
                    if i%7==0: collections.append((1,i,i))
                with con:
                    con.executemany('INSERT INTO tasks VALUES(?,?,?,?,?)',tasks)
                    con.executemany('INSERT INTO readiness VALUES(?,?,?,?)',ready)
                    con.executemany('INSERT INTO collection VALUES(?,?,?)',collections)
            seed_ms=round((time.perf_counter()-start)*1000,3)
            allpage=page(); reverse=page(order='t.number DESC'); deep=page(offset=n-30)
            search=page('instr(t.search_text,?)>0',(f'{n:06d}',))
            filtered=page("json_extract(t.body,'$.topic')=?",('Mechanics',))
            grouped=page('c.collection_id=?',(1,),join='JOIN collection c ON c.task_id=t.id',order='c.position')
            indexed=page("r.state='ready' AND r.condition_hash=t.condition_hash",join='JOIN readiness r ON r.task_id=t.id')
            compound=page("r.state='ready' AND r.condition_hash=t.condition_hash",join='JOIN readiness r ON r.task_id=t.id',order='r.number')
            assert compound['count']==indexed['count'] and compound['first']==indexed['first'] and compound['last']==indexed['last']
            # Emulate candidate enumeration only, not the current JS hash/IPC cost.
            start=time.perf_counter(); candidates=0; matching=0; first=[]
            for task_id,state in con.execute('SELECT t.number,r.state FROM tasks t JOIN readiness r ON r.task_id=t.id ORDER BY t.number'):
                candidates+=1
                if state=='ready':
                    matching+=1
                    if len(first)<30:first.append(task_id)
            scan_ms=round((time.perf_counter()-start)*1000,3)
            assert allpage['count']==n and allpage['returned']==30 and reverse['first']==n and deep['first']==n-29
            assert search['count']==1 and filtered['count']==n//4 and grouped['count']==n//7
            assert indexed['count']==matching==n*3//10 and first[0]==indexed['first'] and first[-1]==indexed['last']
            report['checkpoints'].append({'count':n,'seedIncrementMs':seed_ms,'databaseBytes':db.stat().st_size,'list':allpage,'reverse':reverse,'deepOffset':deep,'search':search,'filter':filtered,'collection':grouped,'readiness':indexed,'compoundReadiness':compound,'compoundPlan':[r[3] for r in con.execute("EXPLAIN QUERY PLAN SELECT t.number FROM tasks t JOIN readiness r ON r.task_id=t.id WHERE r.state='ready' AND r.condition_hash=t.condition_hash ORDER BY r.number LIMIT 30")],'candidateScan':{'rows':candidates,'ms':scan_ms},'readinessPlan':[r[3] for r in con.execute("EXPLAIN QUERY PLAN SELECT t.number FROM tasks t JOIN readiness r ON r.task_id=t.id WHERE r.state='ready' AND r.condition_hash=t.condition_hash ORDER BY t.number LIMIT 30")]})
            prior=n
        con.close()
        con=sqlite3.connect(db); assert con.execute('SELECT count(*),max(number) FROM tasks').fetchone()==(100000,100000); assert con.execute('PRAGMA quick_check').fetchone()==('ok',); con.close()
    report['reopenVerified']=True
    try:
        import resource
        report['peakProcessRssBytes']=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*(1 if os.uname().sysname=='Darwin' else 1024)
    except (ImportError,AttributeError): report['peakProcessRssBytes']=None
    return report

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--output',default='evidence/storage-scale01/sqlite-catalogue.json');args=parser.parse_args()
    result=run();output=Path(args.output);output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2),encoding='utf-8');print(json.dumps(result))

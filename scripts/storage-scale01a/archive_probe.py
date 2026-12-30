"""Synthetic QOARCH01 versus uncompressed ZIP64; no application archive migration."""
import argparse, hashlib, json, os, resource, struct, tempfile, time, zipfile
from pathlib import Path
CHUNK=1024*1024
H=struct.Struct('<8sHHI'); F=struct.Struct('<BBHQ32s'); T=struct.Struct('<8sQQ32s')
MAGIC=b'QOARCH01'; END=b'QOEND001'
def sha(b): return hashlib.sha256(b).digest()
def js(x): return json.dumps(x,sort_keys=True,separators=(',',':')).encode()
def exact(f,n):
    b=f.read(n)
    if len(b)!=n: raise ValueError('truncated')
    return b
def fixture(i): return hashlib.shake_256(str(i).encode()).digest(CHUNK)
def frames(f):
    head=exact(f,F.size); kind,flags,res,n,d=F.unpack(head)
    if flags or res or n>CHUNK+40: raise ValueError('frame bounds')
    b=exact(f,n)
    if sha(b)!=d: raise ValueError('frame checksum')
    return kind,head,b

def write_qo(p,count,blocks):
    with p.open('wb') as f:
        f.write(H.pack(MAGIC,1,0,0)); digest=hashlib.sha256(); entries=[]
        def emit(kind,payload,include=True):
            at=f.tell(); hdr=F.pack(kind,0,0,len(payload),sha(payload));f.write(hdr);f.write(payload)
            if include:digest.update(hdr)
            return at
        for i in range(count):
            buf=fixture(i); h=hashlib.sha256()
            for _ in range(blocks):h.update(buf)
            key=h.digest(); info={'key':key.hex(),'sha256':key.hex(),'size':CHUNK*blocks}
            at=emit(2,js(info));entries.append({'offset':at,**info})
            for j in range(blocks):emit(3,key+struct.pack('<Q',j*CHUNK)+buf)
        idx=js(entries);at=emit(4,idx)
        root=js({'family':'synthetic','count':count,'bytes':count*blocks*CHUNK,'indexOffset':at,'indexHash':sha(idx).hex(),'headers':digest.hexdigest()})
        offset=emit(5,root,False);f.write(T.pack(END,offset,len(root),sha(root)));f.flush();os.fsync(f.fileno())

def read_qo(p):
    with p.open('rb') as f:
        f.seek(-T.size,2);end=f.tell();magic,offset,n,d=T.unpack(exact(f,T.size))
        if magic!=END or offset<H.size or offset+F.size+n!=end or n>CHUNK:raise ValueError('trailer')
        f.seek(offset);kind,_,b=frames(f)
        if kind!=5 or sha(b)!=d:raise ValueError('root')
        root=json.loads(b);f.seek(0)
        if H.unpack(exact(f,H.size))!=(MAGIC,1,0,0):raise ValueError('header')
        digest=hashlib.sha256();entries=[];total=0;seen=set();index=None
        while f.tell()<offset:
            pos=f.tell();kind,hdr,b=frames(f);digest.update(hdr)
            if kind==4:
                if index is not None or pos!=root['indexOffset'] or sha(b).hex()!=root['indexHash'] or json.loads(b)!=entries:raise ValueError('index')
                index=True;continue
            if kind!=2 or index:raise ValueError('resource order')
            info=json.loads(b);key=bytes.fromhex(info['sha256']);n=info['size']; h=hashlib.sha256();written=0
            if info['key']!=key.hex() or len(key)!=32 or key in seen or not isinstance(n,int) or not 0<n<=32*CHUNK:raise ValueError('resource header')
            seen.add(key);entries.append({'offset':pos,**info})
            while written<n:
                k,hdr,chunk=frames(f);digest.update(hdr)
                if k!=3 or chunk[:32]!=key or len(chunk)<=40 or struct.unpack('<Q',chunk[32:40])[0]!=written or len(chunk)-40>n-written:raise ValueError('chunk order')
                h.update(chunk[40:]);written+=len(chunk)-40
            if h.digest()!=key:raise ValueError('whole checksum')
            total+=written
        if f.tell()!=offset or not index or total!=root['bytes'] or len(entries)!=root['count'] or digest.hexdigest()!=root['headers']:raise ValueError('root mismatch')
        return total,len(entries)

def write_zip(p,count,blocks):
    entries=[]
    with zipfile.ZipFile(p,'w',compression=zipfile.ZIP_STORED,allowZip64=True) as z:
        for i in range(count):
            b=fixture(i);h=hashlib.sha256()
            for _ in range(blocks):h.update(b)
            key=h.hexdigest();name='resources/'+key
            with z.open(name,'w',force_zip64=True) as out:
                for _ in range(blocks):out.write(b)
            entries.append({'name':name,'sha256':key,'size':blocks*CHUNK})
        z.writestr('manifest.json',js({'count':count,'bytes':count*blocks*CHUNK,'entries':entries}))
    with p.open('r+b') as f:os.fsync(f.fileno())
def read_zip(p):
    with zipfile.ZipFile(p,'r',allowZip64=True) as z:
        names=z.namelist();m=json.loads(z.read('manifest.json'));total=0
        if len(set(names))!=len(names) or set(names)!={'manifest.json',*(e['name'] for e in m['entries'])} or len(m['entries'])!=m['count']:raise ValueError('inventory')
        for e in m['entries']:
            if e['name']!='resources/'+e['sha256'] or not 0<e['size']<=32*CHUNK or z.getinfo(e['name']).file_size!=e['size']:raise ValueError('bounds')
            h=hashlib.sha256();n=0
            with z.open(e['name']) as f:
                while b:=f.read(CHUNK):n+=len(b);h.update(b)
            if n!=e['size'] or h.hexdigest()!=e['sha256']:raise ValueError('checksum')
            total+=n
        if total!=m['bytes']:raise ValueError('total')
        return total,m['count']
def reject(reader,p):
    try:reader(p)
    except (ValueError,EOFError,OSError,zipfile.BadZipFile,struct.error):return True
    raise AssertionError('damaged archive accepted')
def run(kind,root,count,blocks):
    writer,reader=(write_qo,read_qo) if kind=='QOARCH01' else (write_zip,read_zip)
    target=root/(kind+'.archive');tmp=root/(kind+'.partial');t=time.perf_counter();writer(tmp,count,blocks);write=time.perf_counter()-t
    # Verify before atomic publication; target did not previously exist.
    t=time.perf_counter();assert reader(tmp)==(count*blocks*CHUNK,count);read=time.perf_counter()-t;os.replace(tmp,target)
    size=target.stat().st_size
    if kind=='QOARCH01':
        with target.open('rb') as f:f.seek(H.size);_,_,_,n,_=F.unpack(exact(f,F.size));at=H.size+F.size+n+F.size+40
    else:
        with zipfile.ZipFile(target) as z:offset=z.infolist()[0].header_offset
        with target.open('rb') as f:f.seek(offset+26);a,b=struct.unpack('<HH',exact(f,4));at=offset+30+a+b
    with target.open('r+b') as f:f.seek(at);b=exact(f,1);f.seek(at);f.write(bytes([b[0]^1]));f.flush()
    corrupt=reject(reader,target)
    with target.open('r+b') as f:f.seek(at);f.write(b);f.truncate(size-1)
    truncated=reject(reader,target);target.unlink()
    return {'container':kind,'payloadBytes':count*blocks*CHUNK,'archiveBytes':size,'writeSeconds':round(write,3),'readVerifySeconds':round(read,3),'peakRssBytes':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024,'corruptionRejected':corrupt,'truncationRejected':truncated,'zip64Required':kind=='ZIP64' and size>2**32}
if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--kind',choices=['QOARCH01','ZIP64'],required=True);a.add_argument('--count',type=int,default=520);a.add_argument('--blocks',type=int,default=8);a.add_argument('--out',required=True);p=a.parse_args()
    with tempfile.TemporaryDirectory(prefix='qo-archive-probe-') as tmp: result=run(p.kind,Path(tmp),p.count,p.blocks)
    Path(p.out).write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)

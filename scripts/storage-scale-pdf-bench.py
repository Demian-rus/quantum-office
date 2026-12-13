"""Merge-only experiment on synthetic CI PDFs, with an explicit alpha fixture.
Not a test of Quantum Office rendering 1000 unique pages.
"""
import argparse, fitz, hashlib, json, os, resource, tempfile, time
from pathlib import Path

def signature(p):
    paths=p.get_drawings()
    return {'size':list(p.rect), 'text':p.get_text(), 'paths':len(paths),'images':len(p.get_image_info()),'alpha':[(round(x.get('fill_opacity',1) or 0,5),round(x.get('stroke_opacity',1) or 0,5)) for x in paths if any(isinstance(v,(float,int)) and 0<v<1 for v in (x.get('fill_opacity'),x.get('stroke_opacity')))]}
def render_hash(p):
    pix=p.get_pixmap(matrix=fitz.Matrix(1,1),alpha=False);return hashlib.sha256(pix.samples).hexdigest()
def run(input_dir,n):
    inputs=[input_dir/x for x in ['physics-solutions.pdf','math-solutions.pdf','workflow-teacher.pdf','teacher.pdf']]
    docs=[fitz.open(x) for x in inputs]
    alpha=fitz.open();alpha.insert_pdf(docs[0],from_page=0,to_page=0);alpha[0].draw_rect(fitz.Rect(65,720,250,733),color=None,fill=(1,.9,.1),fill_opacity=.3,overlay=True);docs.append(alpha)
    pages=[(d,i) for d in docs for i in range(len(d))];expected=[signature(d[i]) for d,i in pages];hashes=[render_hash(d[i]) for d,i in pages]
    assert any(x['alpha'] for x in expected) and any(x['images'] for x in expected) and all(x['paths']>0 for x in expected)
    t=time.perf_counter(); peak_disk=0
    with tempfile.TemporaryDirectory(prefix='qo-pdf-batch-') as tmp:
        out=Path(tmp)/'out.pdf';merged=fitz.open()
        for start in range(0,n,20):
            batch=fitz.open(); path=Path(tmp)/'batch.pdf'
            for k in range(start,min(n,start+20)):
                d,i=pages[k%len(pages)];batch.insert_pdf(d,from_page=i,to_page=i,final=0)
            batch.save(path,garbage=3,deflate=True);batch.close()
            with fitz.open(path) as src: merged.insert_pdf(src)
            peak_disk=max(peak_disk,path.stat().st_size);path.unlink()
        merged.save(out,garbage=3,deflate=True);merged.close(); elapsed=time.perf_counter()-t
        with fitz.open(out) as d:
            assert len(d)==n
            for i,p in enumerate(d): assert signature(p)==expected[i%len(pages)],f'page {i+1} changed'
            sampled=sorted(set(range(min(20,n)))|{i for i in [19,20,n//2,n-2,n-1] if 0<=i<n})
            for i in sampled: assert render_hash(d[i])==hashes[i%len(pages)],f'render mismatch {i+1}'
        size=out.stat().st_size
    for d in docs:d.close()
    return {'pages':n,'batchPages':20,'sourcePages':len(pages),'seconds':round(elapsed,3),'outputBytes':size,'largestTemporaryBatchBytes':peak_disk,'peakRssBytes':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss*1024,'allPageGeometryTextVectorCountImageCountAlphaVerified':True,'exactPixelSamples':len(sampled),'repeatFixtures':True,'fullDOMPrintNotTested':True,'sourceHashes':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('input_dir',type=Path);p.add_argument('pages',type=int);a=p.parse_args();print(json.dumps(run(a.input_dir,a.pages)))

"""Compare the Ink engines from two real offline Office builds.
Usage: python tests/ink_quality_benchmark.py baseline.html Quantum-Office.html output.json
Synthetic SVG surface only; never opens the owner's bank or uses its data.
"""
import json
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def source(path):
    html = Path(path).read_text(encoding="utf-8")
    match = re.search(r'const QO_INK_EDITOR_HTML=("(?:\\.|[^"\\])*?"\s*);', html)
    editor = json.loads(match[1])
    script = editor.split("<script>")[-1].rsplit("</script>", 1)[0]
    end = script.index("globalThis.QuantumInkSurface")
    return script[:end] + script[end:].split("})();", 1)[0] + "})();"


def percentile(values, p):
    return round(sorted(values)[min(len(values) - 1, int((len(values) - 1) * p))], 2) if values else None


def summary(values):
    return {"median": percentile(values, .5), "p95": percentile(values, .95),
            "max": round(max(values), 2) if values else None, "n": len(values)}


def run(browser, script, n):
    p = browser.new_page(viewport={"width": 1250, "height": 1000}, device_scale_factor=1.25)
    try:
        p.set_content('<style>*{margin:0}svg{display:block;width:210mm;height:297mm}</style><svg viewBox="0 0 210 297"></svg>')
        # An about:blank fixture has no secure-origin UUID implementation.
        p.evaluate('()=>{if(!crypto.randomUUID){let i=0;crypto.randomUUID=()=>"fixture-"+(++i)}}')
        p.add_script_tag(content=script)
        p.evaluate("""n=>{
          const svg=document.querySelector('svg'),book=window.book=new QuantumInk.Notebook(),page=book.model.pages[0];
          const strokes=Array.from({length:n},(_,i)=>{
            const x=10+i%75*2.35,y=12+Math.floor(i/75)*2.65;
            return {id:'word-'+i,tool:'pen',color:'#101010',profile:'adaptive-pen-v1',widthMm:.3,captureScale:3.78,
              points:i%4===0?[[x,y]]:i%4===1?[[x,y],[x+1.5,y]]:[[x,y],[x+.3,y+.65],[x+.7,y-.25],[x+1.4,y+.3]]};
          });
          book.editPage(page.id,p=>({...p,strokes}));book.past=[];
          const stats=window.stats={move:[],up:[],down:[],frames:[]};
          let started=0,last=0,tracking=false;
          const raf=t=>{if(tracking){if(last)stats.frames.push(t-last);last=t;}requestAnimationFrame(raf)};
          requestAnimationFrame(raf);
          for(const type of ['pointermove','pointerup','pointerdown'])svg.addEventListener(type,e=>{
            if(type==='pointerdown'){tracking=true;last=0;}started=performance.now();
          },true);
          window.binding=QuantumInkSurface.bindSurface(svg,{notebook:book,pageId:page.id,settings:()=>({tool:'select'}),onCommit(){},onFocus(){}});
          for(const type of ['pointermove','pointerup','pointerdown'])svg.addEventListener(type,e=>{
            stats[type.slice(7)].push(performance.now()-started);if(type==='pointerup')tracking=false;
          });
          window.reset=()=>{for(const key of Object.keys(stats))stats[key]=[];};
        }""", n)
        def point(x, y):
            return p.evaluate('([x,y])=>{let q=new DOMPoint(x,y).matrixTransform(document.querySelector("svg").getScreenCTM());return [q.x,q.y]}', [x, y])
        def drag(x, y, u, v, steps):
            p.mouse.move(*point(x, y))
            p.evaluate('reset()')
            p.mouse.down()
            p.mouse.move(*point(u, v), steps=steps)
            p.mouse.up()
            p.wait_for_timeout(40)
            return {k: summary(v) for k, v in p.evaluate('stats').items()}
        marquee = drag(5, 5, 190, 193, 40)
        assert p.evaluate('binding.selection.items().length') == n
        old = p.evaluate('book.model.pages[0].strokes.map(s=>s.points)')
        cy = (12 + 12 + (n-1)//75*2.65)/2
        group = drag(70, cy, 72, cy+3, 20)
        new = p.evaluate('book.model.pages[0].strokes.map(s=>s.points)')
        assert all(abs(b[0]-a[0]-2)<.15 and abs(b[1]-a[1]-3)<.15 for aa,bb in zip(old,new) for a,b in zip(aa,bb))
        assert p.evaluate('book.past.length') == 1
        p.evaluate('book.undo()')
        assert p.evaluate('book.model.pages[0].strokes.map(s=>s.points)') == old
        p.evaluate('book.redo()')
        assert p.evaluate('book.model.pages[0].strokes.map(s=>s.points)') == new
        return {"n": n, "selected": n, "marquee": marquee, "group": group}
    finally:
        p.close()


if __name__ == "__main__":
    baseline, candidate, output = sys.argv[1:]
    scripts = {"baseline": source(baseline), "after": source(candidate)}
    with sync_playwright() as pw:
        launch = {"args": ["--disable-dev-shm-usage"]}
        if os.environ.get("CHROMIUM_EXECUTABLE"):
            launch["executable_path"] = os.environ["CHROMIUM_EXECUTABLE"]
        browser = pw.chromium.launch(**launch)
        results = []
        try:
            for n in [100, 400, 1000, 5000]:
                for version, script in scripts.items():
                    result = {**run(browser, script, n), "version": version}
                    results.append(result)
                    print(json.dumps(result), flush=True)
        finally:
            browser.close()
    Path(output).parent.mkdir(parents=True, exist_ok=True)
    Path(output).write_text(json.dumps(results, indent=2), encoding="utf-8")

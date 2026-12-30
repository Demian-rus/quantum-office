"""Inventory every tracked text occurrence of the old five-digit number limit.
No generated files or vendor files are silently omitted from the inventory.
Categorization is triage, not proof of semantic relevance.
"""
import json, pathlib, re, subprocess
root=pathlib.Path(__file__).resolve().parents[1]
rx=re.compile(r"(?<![0-9])99_?999(?![0-9])")
files=subprocess.check_output(["git","ls-files","-z"],cwd=root).decode("utf-8").split("\0")
matches=[];binary=[];scanned=0
for name in filter(None,files):
    p=root/name
    if not p.is_file(): continue
    data=p.read_bytes()
    if b"\0" in data:
        binary.append(name);continue
    try: content=data.decode("utf-8-sig")
    except UnicodeDecodeError:
        binary.append(name);continue
    scanned+=1
    for n,line in enumerate(content.splitlines(),1):
        for m in rx.finditer(line):
            category=("test" if name.startswith("tests/") else "documentation" if name.startswith("docs/") else "vendor" if "/vendor/" in name else "runtime-review" if name.startswith(("src/","src-tauri/")) else "other-review")
            matches.append(dict(path=name,line=n,column=m.start()+1,category=category,context=line[max(0,m.start()-110):m.end()+110]))
report=dict(tracked=len(list(filter(None,files))),textFiles=scanned,nonText=binary,matches=matches)
out=root/"evidence/storage-scale01b/number-limit-audit.json";out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
for hit in matches:
    if hit["category"]=="runtime-review": print(f'{hit["path"]}:{hit["line"]}: {hit["context"]}')
print("NUMBER_LIMIT_AUDIT",json.dumps(dict(textFiles=scanned,nonText=len(binary),occurrences=len(matches)),ensure_ascii=False))

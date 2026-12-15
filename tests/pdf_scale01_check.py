"""Independent PDF page count, exact condition order, vectors and raster evidence."""
import json,re,sys
from pathlib import Path
import fitz
root=Path(sys.argv[1]);report=json.loads((root/'report.json').read_text())
for row in report['measurements']:
    with fitz.open(root/(row['label']+'.pdf')) as doc:
        assert len(doc)==row['pages'],(row['label'],len(doc),row['pages'])
        codes=[];vectors=rasters=0;ink_pages=0
        for page in doc:
            assert abs(page.rect.width-595.28)<2 and abs(page.rect.height-841.89)<2,page.rect
            text=page.get_text();assert 'DO_NOT_PRINT_' not in text
            codes.extend(re.findall(r'QX\d{6}',text))
            paths=page.get_drawings();vectors+=len(paths);rasters+=len(page.get_image_info())
            if any(d.get('color') and all(abs(x-y)<.02 for x,y in zip(d['color'],(23/255,57/255,92/255))) for d in paths):ink_pages+=1
        assert codes==[f'QX{i:06d}' for i in range(1,row['tasks']+1)],(row['label'],len(codes),codes[:5])
        assert vectors>0 and rasters>0
        if row['label']=='teacher-paired':assert ink_pages==row['pages'],(ink_pages,row['pages'])
        row['pdfVerified']={'pages':len(doc),'conditionOrder':True,'vectorPaths':vectors,'rasterImages':rasters,'inkPages':ink_pages}
        for i in sorted({0,len(doc)//2,len(doc)-1}):
            doc[i].get_pixmap(matrix=fitz.Matrix(.8,.8),alpha=False).save(root/f"{row['label']}-sample-{i+1}.png")
(root/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False))
print(json.dumps(report,ensure_ascii=False))

"""Export the annotated and screens-only editions from identical native UI."""
import json,shutil,subprocess,zipfile
from pathlib import Path
import build_journey as b
from pypdf import PdfReader
from PIL import Image
plain=b.PROJECT/'output/pdf/IMULAB-App-Screens.pdf'
plain_dir=b.ROOT/'pages-screens-only';plain_dir.mkdir(exist_ok=True)
plain_zip=b.PROJECT/'output/IMULAB-App-Screens-JPEGs.zip'
b.LINKS_ENABLED=True
for output,annotated in [(b.OUT,True),(plain,False)]:
    b.CHECKS.clear();b.LINK_CHECKS.clear()
    c=b.canvas.Canvas(str(output),pagesize=(b.PW,b.PH),pageCompression=1)
    c.setTitle('IMULAB | App Screens'+(' with Notes' if annotated else ''))
    c.setAuthor('IMULAB');c.setSubject('Product concepts. Fictional data and labelled draft performance examples.')
    for n,info in enumerate(b.PAGES,1):
        if annotated:b.page(c,info,n)
        else:
            b.H=b.PH
            c.bookmarkPage(info['id']);c.addOutlineEntry(f'{n:02d} {info["screen_caption"]}',info['id'],0)
            b.box(c,0,0,b.PW,b.PH,'#0D120F')
            b.device(c,info,standalone=True)
            c.showPage();b.H=780
    c.save()
    prefix=b.TMP/('page' if annotated else 'screen-page')
    subprocess.run([b.POP,'-r','172.8','-jpeg','-jpegopt','quality=96,optimize=y',str(output),str(prefix)],check=True)
    target=b.ROOT/'pages' if annotated else plain_dir
    for n,info in enumerate(b.PAGES,1):shutil.copy2(b.TMP/f'{prefix.name}-{n:02d}.jpg',target/f'{info["id"]}.jpg')
    if annotated:
        (b.ROOT/'source/layout-checks.json').write_text(json.dumps(b.CHECKS,indent=2))
        (b.ROOT/'source/internal-links.json').write_text(json.dumps(b.LINK_CHECKS,indent=2))
    else:
        r=PdfReader(output)
        assert len(r.pages)==22 and len(r.outline)==22
        links=0
        for p,info in zip(r.pages,b.PAGES):
            txt=p.extract_text()
            assert info['intro'] not in txt,'Side copy leaked into screen-only edition'
            for ref in p.get('/Annots',[]):
                a=ref.get_object();x0,y0,x1,y1=map(float,a['/Rect'])
                assert 0<=x0<=x1<=1600 and 0<=y0<=y1<=900
                links+=1
        with zipfile.ZipFile(plain_zip,'w',compression=zipfile.ZIP_STORED) as z:
            z.writestr('START-HERE.txt','IMULAB APP CONCEPT SCREENS\n22 screens, one per page, without side notes.\n3840 x 2160 JPEGs for 16:9 PowerPoint slides.\nAll data and commercial offers are illustrative. Performance ranges are draft examples.\nUse the companion With Notes edition for context.\n')
            for info in b.PAGES:
                f=plain_dir/f'{info["id"]}.jpg'
                with Image.open(f) as im:assert im.size==(3840,2160)
                z.write(f,f.name)
        with zipfile.ZipFile(plain_zip) as z:assert z.testzip() is None
        (b.ROOT/'source/screens-only-checks.json').write_text(json.dumps(dict(pdf=str(output),jpeg_zip=str(plain_zip),pages=22,links=links,one_screen_per_page=True,side_notes=False,dimensions=[3840,2160]),indent=2))
    print(output,flush=True)

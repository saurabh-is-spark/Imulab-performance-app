from pathlib import Path
import json,zipfile,hashlib,datetime
from PIL import Image,ImageChops,ImageDraw
from pypdf import PdfReader
ROOT=Path(__file__).resolve().parents[1]
PROJECT=ROOT.parents[1]
PDF=PROJECT/'output/pdf/IMULAB-App-Screens-With-Notes.pdf'
ZIP=PROJECT/'output/IMULAB-App-Screens-With-Notes-JPEGs.zip'
pages=json.loads((ROOT/'source/pages.json').read_text())
r=PdfReader(PDF)
assert len(r.pages)==len(pages)==22 and len(r.outline)==22
assert datetime.date(2026,10,28).strftime('%A')=='Wednesday'
page_ids={p.indirect_reference.idnum:i+1 for i,p in enumerate(r.pages)}
texts=[];targets=[];external=0
for i,p in enumerate(r.pages):
    assert tuple(float(x) for x in (p.mediabox.width,p.mediabox.height))==(1600,900)
    text=p.extract_text();texts.append(text)
    assert f'{i+1:02d} / 22' in text and len(text)>250
    for ref in p.get('/Annots',[]):
        a=ref.get_object();x0,y0,x1,y1=map(float,a['/Rect'])
        assert 0<=x0<=x1<=1600 and 0<=y0<=y1<=900
        if '/Dest' in a:targets.append((i+1,page_ids[a['/Dest'][0].idnum]))
        elif a.get('/A',{}).get('/S')=='/URI':external+=1
for pair in [(1,2),(1,6),(1,8),(1,9),(1,11),(2,3),(2,4),(2,5),(4,2),(13,17),(17,18),(18,19),(19,20),(20,21),(21,22),(22,2)]:assert pair in targets,pair
for page,terms in {
2:['Standard','Performance*','Ferritin','Vitamin D','Folate','Active B12','clinical review pending'],
3:['65','50-150','90-120','Within standard reference range','Below performance example','clinical review pending'],
4:['24','49','31','30-400','50-150','Lower limits shown'],
5:['6.8','10-20*','MTHFR C677T','not a nutrient measurement'],
7:['RMSSD','No data','50-62'],16:['35','25','Not sent yet'],
20:['£95','09:30-09:50 GMT'],21:['£95 paid'],
}.items():
    for term in terms:assert term in texts[page-1],(page,term)
old=Image.open(PROJECT/'output/app-product-journey-v3/screens/01-home.png').convert('RGB')
new=Image.open(ROOT/'screens/01-home.png').convert('RGB')
assert old.size==new.size and ImageChops.difference(old,new).getbbox() is None,'Approved home changed'
checks=json.loads((ROOT/'source/layout-checks.json').read_text())
assert len(checks)==22 and all(x['within_bounds'] for x in checks)
intro='''IMULAB / REFINED PRODUCT JOURNEY

22 JPEG pages, each 3840 x 2160 pixels (16:9).
Insert a numbered JPEG into a widescreen PowerPoint slide and fill the slide.
Each page contains one app screen and concise practical notes.

01 Home / 02-05 Biology / 06-07 Recovery / 08 Training / 09-10 Nutrition
11-12 Mental fitness with Maya / 13-14 Member plan and progress
15-16 Coach / 17-21 Centre booking / 22 Appointment in the plan

Performance ranges are labelled draft examples pending clinical review:
Vitamin D 90-120 nmol/L; ferritin 50-150 µg/L; folate 10-20 µg/L.
The standard laboratory interval remains a separate comparison.
No performance range is applied to active B12 or homocysteine.
All member data, centre details, prices and availability are illustrative.
Maya collaboration and a Maya-trained centre team are proposals.
The PDF links navigate selected concept pages, not a functioning app.
No app code or live website was changed.
'''
(ROOT/'START-HERE.txt').write_text(intro)
with zipfile.ZipFile(ZIP,'w',compression=zipfile.ZIP_STORED) as z:
    z.writestr('START-HERE.txt',intro)
    for p in pages:
        f=ROOT/'pages'/f'{p["id"]}.jpg'
        with Image.open(f) as im:assert im.size==(3840,2160) and im.mode=='RGB'
        z.write(f,f.name)
with zipfile.ZipFile(ZIP) as z:assert z.testzip() is None and len(z.namelist())==23
# Contact sheets are diagnostic render layouts, not edits to the artwork.
qa=PROJECT/'tmp/pdfs/product-journey-v4/qa';qa.mkdir(exist_ok=True)
for batch in range(6):
    subset=pages[batch*4:batch*4+4]
    sheet=Image.new('RGB',(1600,850),'#E8E8E0');d=ImageDraw.Draw(sheet)
    for j,p in enumerate(subset):
        im=Image.open(ROOT/'screens'/f'{p["id"]}.png').convert('RGB');im.thumbnail((380,780))
        sheet.paste(im,(j*400+(400-im.width)//2,40));d.text((j*400+20,12),p['id'],fill='black')
    sheet.save(qa/f'screens-{batch+1}.jpg',quality=94)
for batch in range(4):
    subset=pages[batch*6:batch*6+6]
    sheet=Image.new('RGB',(1600,1350),'#D0D2C7')
    for j,p in enumerate(subset):
        im=Image.open(ROOT/'pages'/f'{p["id"]}.jpg');im.thumbnail((800,450))
        sheet.paste(im,((j%2)*800,(j//2)*450))
    sheet.save(qa/f'pages-{batch+1}.jpg',quality=94)
result=dict(pdf=str(PDF),jpeg_zip=str(ZIP),pages=22,jpeg_dimensions=[3840,2160],bookmarks=22,
internal_links=len(targets),external_source_links=external,approved_home_pixel_identical=True,
range_distinctions_verified=True,max_notes_bottom=max(x['notes_bottom'] for x in checks),
pdf_mb=round(PDF.stat().st_size/1048576,2),zip_mb=round(ZIP.stat().st_size/1048576,2),
sha256=hashlib.sha256(PDF.read_bytes()).hexdigest(),visual_review='Pending final contact-sheet inspection')
(ROOT/'source/final-checks.json').write_text(json.dumps(result,indent=2))
print(json.dumps(result,indent=2))

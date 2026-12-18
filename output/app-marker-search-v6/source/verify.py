from pathlib import Path
from pypdf import PdfReader
import json,collections
p=Path('output/app-marker-search-v6');pages=json.loads((p/'source/pages.json').read_text());expected={x['id'] for x in pages}
results=[]
for suffix in ['With-Notes','Screens']:
 f=Path(f'output/pdf/IMULAB-Whole-App-Search-{suffix}.pdf');r=PdfReader(f);texts=[];links=0
 assert len(r.pages)==len(pages) and len(r.outline)==len(pages)
 for page in r.pages:
  assert tuple(map(int,page.mediabox[2:]))==(1440,900)
  txt=page.extract_text();texts.append(txt)
  assert len(txt)>80
  for ref in page.get('/Annots',[]):
   a=ref.get_object();x0,y0,x1,y1=map(float,a['/Rect']);assert 0<=x0<x1<=1440 and 0<=y0<y1<=900,(f,a)
   if a.get('/Subtype')=='/Link':links+=1
 joined='\n'.join(texts)
 for token in ['50-150','90-120','30-400','50-150','10-20','95.4','6.8','11.2','4 November','09:30','£95','MTHFR C677T','No personal result found','Genetics report G-1026','Your IMULAB clinical team','ALREADY IN YOUR PLAN']:
  assert token in joined,token
 for token in ['Five ways in','five ways in','£0','original sculpture','Not a screenshot']:
  assert token not in joined,token
 if suffix=='Screens':
  for item,txt in zip(pages,texts):assert item['intro'] not in txt,(item['id'],'side notes leaked')
 results.append(dict(file=str(f.resolve()),pages=len(pages),bookmarks=len(pages),links=links,size_mb=round(f.stat().st_size/1e6,2)))
records=json.loads((p/'source/text-bounds.json').read_text());groups=collections.defaultdict(dict)
for r in records:groups[r['screen']][tuple(r.values())]=r
collisions=[]
for name,g in groups.items():
 a=list(g.values())
 for i,r in enumerate(a):
  for t in a[i+1:]:
   ix=min(r['x']+r['w'],t['x']+t['w'])-max(r['x'],t['x'])
   iy=min(r['y']+r['size']*.9,t['y']+t['size']*.9)-max(r['y'],t['y'])
   if ix>3 and iy>3:collisions.append([name,r['text'],t['text'],round(ix,1),round(iy,1)])
assert not collisions,collisions
result=dict(pdfs=results,text_collisions=collisions)
(p/'source/verification.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))

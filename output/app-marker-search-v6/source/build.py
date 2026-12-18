from pathlib import Path
import json, math, importlib.util, subprocess
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[1]
PROJECT=ROOT.parents[1]
A=ROOT/'assets'; OUT=PROJECT/'output/pdf'; TMP=PROJECT/'tmp/pdfs/marker-search-v6'
POP='/Users/christymarshall/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/override/pdftoppm'
OUT.mkdir(parents=True,exist_ok=True);TMP.mkdir(parents=True,exist_ok=True)
for n in ['Regular','Medium']:pdfmetrics.registerFont(TTFont(n,str(A/f'Manrope-{n}.ttf')))
spec=importlib.util.spec_from_file_location('legacy',PROJECT/'output/app-product-journey-v4/source/build_journey.py');old=importlib.util.module_from_spec(spec);spec.loader.exec_module(old)
old_image=old.image
def compact_legacy_image(c,path,*args,**kwargs):
 new=A/(Path(path).stem+'.jpg')
 return old_image(c,new if new.exists() else path,*args,**kwargs)
old.image=compact_legacy_image
W,H=390,844
PW,PH=1440,900
WHITE='#F6F3EC';MUTED='#DFDAD3';DRAFT='#F2D09E';STANDARD='#AEBEC2';PAPER='#F4F2ED';INK='#171816'
P=json.loads((ROOT/'source/palettes.json').read_text())
for k,p in P.items():
 for key in ['dark','panel','pale','paper','deep','onPaper','line','iconDark']:
  p[key]='#'+''.join(f'{int(v):02x}' for v in p[key].split())
 p['asset']=ImageReader(str(A/f'{k}.jpg'))
P['neutral']=dict(name='Your performance',panel='#1D201F',dark='#0D0F0E',pale='#EAE9DF',line='#7F8883',deep='#202520',asset=ImageReader(str(A/'knit.jpg')))
ACTIVE='neutral';LINKS=False;CHECKS=[];LINK_TARGETS=[];CURRENT='';UI_TEXT=[]

def box(c,x,y,w,h,col,r=0,alpha=1,border=None):
 c.saveState();c.setFillColor(HexColor(col));c.setFillAlpha(alpha)
 if border:c.setStrokeColor(HexColor(border));c.setLineWidth(.65);c.setStrokeAlpha(.5)
 if r:c.roundRect(x,H-y-h,w,h,r,fill=1,stroke=bool(border))
 else:c.rect(x,H-y-h,w,h,fill=1,stroke=bool(border))
 c.restoreState()
def text(c,s,x,y,size=14,col=WHITE,weight='Regular',align='left',maxw=None,spacing=0):
 s=str(s);ww=pdfmetrics.stringWidth(s,weight,size)+max(0,len(s)-1)*spacing
 if maxw is not None and ww>maxw+.5:raise ValueError(f'{CURRENT}: text width {s!r} {ww:.1f} > {maxw}')
 if align=='center':x-=ww/2
 elif align=='right':x-=ww
 t=c.beginText(x,H-y-size*.83);t.setFont(weight,size);t.setFillColor(HexColor(col));t.setCharSpace(spacing);t.textOut(s);c.drawText(t)
 if H in (844,650):
  if x<-.1 or x+ww>W+.5 or y<0 or y+size>H:raise ValueError(f'{CURRENT}: text bounds {s} {x,y,ww}')
  UI_TEXT.append(dict(screen=CURRENT,text=s,x=round(x,2),y=round(y,2),w=round(ww,2),size=size))
def para(c,s,x,y,w,size=14,col=MUTED,leading=None,weight='Regular'):
 lines=[];leading=leading or size*1.5
 for block in s.split('\n'):
  line=''
  for word in block.split():
   nxt=(line+' '+word).strip()
   if line and pdfmetrics.stringWidth(nxt,weight,size)>w:lines.append(line);line=word
   else:line=nxt
  lines.append(line)
 for i,s in enumerate(lines):text(c,s,x,y+i*leading,size,col,weight,maxw=w)
 return y+len(lines)*leading

def line(c,x,y,x2,y2,col=MUTED,lw=.7,alpha=.4):
 c.saveState();c.setStrokeColor(HexColor(col));c.setStrokeAlpha(alpha);c.setLineWidth(lw);c.setLineCap(1);c.line(x,H-y,x2,H-y2);c.restoreState()
def circle(c,x,y,r,col,fill=True,alpha=1):
 c.saveState();c.setFillColor(HexColor(col));c.setStrokeColor(HexColor(col));c.setFillAlpha(alpha);c.setStrokeAlpha(alpha);c.setLineWidth(.7);c.circle(x,H-y,r,fill=fill,stroke=not fill);c.restoreState()
def arrow(c,x,y,back=False,col=WHITE):
 d=-1 if back else 1
 line(c,x-d*3,y-5,x+d*2,y,col,1.4,1);line(c,x+d*2,y+4,x-d*3,y+9,col,1.4,1)
def icon(c,kind,x,y,size=20,col=WHITE):
 if kind=='search':
  circle(c,x+8,y+8,6.5,col,False);line(c,x+13,y+13,x+19,y+19,col,1.5,1)
 elif kind=='routine':
  for i,h in enumerate([8,14,20]):line(c,x+3+i*6,y+20-h,x+3+i*6,y+20,col,1.3,1)
 elif kind=='progress':
  circle(c,x+10,y+10,10,col,False);circle(c,x+10,y+10,4,col,False)
 else:
  old.H=H;old.icon(c,kind,x,y,size,col)
def link(c,target,x,y,w,h):
 if LINKS and target:
  c.linkRect('',target,(x,H-y-h,x+w,H-y),relative=1,thickness=0);LINK_TARGETS.append(target)
def pic(c,path,x,y,w,h,r=0,anchor=.5):
 im=Image.open(path);ratio=max(w/im.width,h/im.height);iw,ih=im.width*ratio,im.height*ratio
 c.saveState();p=c.beginPath();p.roundRect(x,H-y-h,w,h,r);c.clipPath(p,stroke=0);c.drawImage(ImageReader(im),x+(w-iw)/2,H-y-h-(ih-h)*(1-anchor),iw,ih);c.restoreState()
def panel(c,y,h,x=22,w=346):box(c,x,y,w,h,P[ACTIVE]['panel'],26,.96,P[ACTIVE]['line'])
def label(c,s,x,y,col=None,size=10.5):text(c,s.upper(),x,y,size,col or P[ACTIVE]['pale'],spacing=.8)
def action(c,title,sub,y,kind=None,target=None,h=88,value=None):
 panel(c,y,h)
 xx=42
 if kind:
  circle(c,60,y+h/2,20,P[ACTIVE]['line'],False,.6);icon(c,kind,50,y+h/2-10,18,P[ACTIVE]['pale']);xx=92
 text(c,title,xx,y+20,16.5,WHITE,'Medium',maxw=238 if not value else 190)
 if sub:text(c,sub,xx,y+48,12.6,MUTED,maxw=250 if xx==42 else 239)
 if value:text(c,value,338,y+20,17,P[ACTIVE]['pale'],'Medium',align='right')
 else:arrow(c,346,y+h/2-3)
 link(c,target,22,y,346,h)
def cta(c,s,target=None,y=735,secondary=False):
 p=P[ACTIVE];box(c,22,y,346,54,p['panel'] if secondary else p['pale'],17,.99,p['line'] if secondary else None)
 text(c,s,42,y+19,14.7,WHITE if secondary else p['deep'],'Medium',maxw=286);arrow(c,345,y+23,col=WHITE if secondary else p['deep']);link(c,target,22,y,346,54)
def foot(c,s,y=706,col=MUTED):
 box(c,22,y-5,346,23,P[ACTIVE]['dark'],10,.92)
 text(c,s,29,y,10.2,col,maxw=332)
def shell(c,title,sub='',layer='neutral',back='Home',target='home',hub=False,active='Home'):
 global ACTIVE
 ACTIVE=layer;p=P[layer]
 c.drawImage(p['asset'],0,0,W,H)
 box(c,0,0,W,H,p['dark'],alpha=.17)
 box(c,0,0,W,116,p['dark'],alpha=.48)
 text(c,'9:41',27,17,10.5)
 for i in range(4):box(c,305+i*3.4,28-2*(i+1),2,2*(i+1),WHITE,r=.5)
 box(c,328,19,19,9,WHITE,2);box(c,350,22,2,3,WHITE,1)
 text(c,'IMULAB',27,57,14,spacing=3.2)
 text(c,p['name'] if layer!='neutral' else active,363,59,12.4,WHITE,align='right',maxw=174)
 arrow(c,30,105,True);text(c,back,45,99,12,MUTED);link(c,target,20,85,180,40)
 if CURRENT!='search':
  box(c,275,85,93,44,p['panel'],14,.96,p['line']);text(c,'Search',289,100,11.8);icon(c,'search',337,98,18);link(c,'search',275,85,93,44)
 yy=194 if hub else 147
 box(c,22,yy,346,93,p['dark'],19,.88)
 text(c,title,42,yy+21,28,WHITE,'Medium',maxw=310)
 if sub:text(c,sub,42,yy+60,12.6,MUTED,maxw=308)
 box(c,151,829,88,3,WHITE,r=1.5)
def bottom_nav(c,active='Home'):
 panel(c,795,27)
 for i,(n,target) in enumerate([('Home','home'),('Plan','plan'),('You','progress')]):
  x=80+i*116;text(c,n,x,804,10.5,WHITE if n==active else MUTED,align='center');link(c,target,x-40,795,80,27)

def search_field(c,query,y=260,h=54,target='search',clear=False):
 p=P[ACTIVE];box(c,22,y,346,h,p['panel'],17,.98,p['line'])
 icon(c,'search',39,y+(h-20)/2,20,p['pale'])
 text(c,query,72,y+(h-15)/2,15,WHITE,'Medium',maxw=257 if not clear else 239)
 if clear:
  line(c,338,y+h/2-4,346,y+h/2+4,WHITE,1.2,1);line(c,346,y+h/2-4,338,y+h/2+4,WHITE,1.2,1)
 link(c,target,22,y,346,h)

def compact_result(c,title,sub,y,target,kind='search'):
 panel(c,y,62);icon(c,kind,39,y+21,20,P[ACTIVE]['pale'])
 text(c,title,75,y+13,16,WHITE,'Medium',maxw=251)
 text(c,sub,75,y+39,10.8,MUTED,maxw=251);arrow(c,345,y+26)
 link(c,target,22,y,346,62)

def search(c):
 shell(c,'Search','Genes, blood markers and wearable data')
 search_field(c,'Search a name or variant',target='search-genetics')
 for x,w,title,on in [(22,169,'Your results',True),(199,169,'Learn',False)]:
  box(c,x,329,w,44,P[ACTIVE]['pale'] if on else P[ACTIVE]['panel'],14,.98)
  text(c,title,x+w/2,344,13,P[ACTIVE]['deep'] if on else MUTED,'Medium',align='center')
 for x,w,title,on in [(22,51,'All',True),(79,76,'Blood',False),(161,91,'Genetics',False),(258,110,'Wearables',False)]:
  box(c,x,387,w,44,P[ACTIVE]['panel'],13,.97,P[ACTIVE]['line'])
  text(c,title,x+w/2,402,11.6,WHITE if on else MUTED,'Medium' if on else 'Regular',align='center')
  if title=='Genetics':link(c,'search-genetics',x,387,w,44)
  if title=='Blood':link(c,'search-marker',x,387,w,44)
  if title=='Wearables':link(c,'search-wearable',x,387,w,44)
 label(c,'RECENT SEARCHES',29,453)
 for y,t,s,target in [(478,'MTHFR','Gene or variant','search-genetics'),(550,'Vitamin D','Also found as 25-OH vitamin D','search-marker'),(622,'HRV','Heart rate variability','search-wearable'),(694,'Magnesium','Blood marker','search-empty')]:
  compact_result(c,t,s,y,target)
 foot(c,'Your results searches only your linked records.',y=776)

def search_genetics(c):
 shell(c,'Your search','Your results / genetics','biology','Search','search')
 search_field(c,'MTHFR',clear=True)
 label(c,'1 MATCH IN YOUR REPORTS',29,340)
 panel(c,371,206)
 label(c,'GENETIC VARIANT',42,393)
 text(c,'MTHFR C677T',42,427,24,weight='Medium');text(c,'C/T',345,429,23,P[ACTIVE]['pale'],'Medium',align='right')
 text(c,'Genetics report G-1026',42,472,13)
 text(c,'Example Lab / 12 Oct 2026',42,497,11.8,MUTED)
 box(c,41,527,171,28,P[ACTIVE]['dark'],9)
 text(c,'Interpretation pending',52,535,10.5,DRAFT);arrow(c,345,538)
 link(c,'genetic-detail',22,371,346,206)
 panel(c,597,109);label(c,'LEARN / GENERAL INFORMATION',42,616,size=9.8)
 text(c,'Understanding genetic results',42,644,16,weight='Medium')
 text(c,'MedlinePlus / not a personal result',42,675,11.1,MUTED)
 if LINKS:c.linkURL('https://medlineplus.gov/genetics/understanding/testing/interpretingresults/',(22,H-706,368,H-597),relative=1)
 cta(c,'Open my genetic result','genetic-detail')

def genetic_detail(c):
 shell(c,'MTHFR','Variant C677T','biology','Search results','search-genetics')
 panel(c,264,179);label(c,'YOUR REPORTED GENOTYPE',42,285)
 text(c,'C/T',40,315,48,weight='Medium');text(c,'Interpretation pending',345,338,11.5,DRAFT,align='right')
 text(c,'Example Lab / 12 Oct 2026',42,385,12)
 text(c,'Source: genetics report G-1026',42,414,11.6,MUTED)
 panel(c,459,140);text(c,'Before changing anything',42,481,18,weight='Medium')
 para(c,'This variant alone does not establish a nutrient deficiency. Review it alongside your measured results and clinical history.',42,515,301,14,leading=21)
 action(c,'Measured nutrient markers','Folate, active B12 and homocysteine',615,'blood','methylation',h=88)
 cta(c,'Ask about this result','search-review')

def search_marker(c):
 shell(c,'Your search','Your results / blood markers','biology','Search','search')
 search_field(c,'Vitamin D',clear=True)
 panel(c,335,255);label(c,'25-OH VITAMIN D',42,354)
 text(c,'65',40,382,53,weight='Medium');text(c,'nmol/L',121,415,15,MUTED)
 text(c,'Example Lab / 12 Oct 2026',42,452,12)
 text(c,'Source: blood report B-1026',42,476,10.8,MUTED)
 line(c,42,502,347,502)
 text(c,'Standard reference',42,519,12,STANDARD);text(c,'50-150',346,519,13.2,STANDARD,'Medium',align='right')
 text(c,'Performance / draft',42,551,12,DRAFT);text(c,'90-120',346,551,13.2,DRAFT,'Medium',align='right')
 panel(c,606,112);text(c,'What next?',42,626,18,weight='Medium')
 para(c,'Within the lab reference range. The draft performance comparison needs clinical review before use.',42,659,300,13.4,leading=19)
 cta(c,'Open result and range details','marker')

def search_empty(c):
 shell(c,'Your search','Your results / blood markers','biology','Search','search')
 search_field(c,'Magnesium',clear=True)
 label(c,'YOUR LINKED RECORDS',29,341)
 panel(c,375,168);text(c,'No personal result found',42,399,21,weight='Medium')
 para(c,'Magnesium does not appear in the reports you have linked. It may be in a report you have not added yet.',42,440,299,14.5,leading=23)
 action(c,'Check my blood reports','Look for an existing measurement',563,'blood','blood',h=88)
 panel(c,668,52);text(c,'No result does not mean a normal result.',42,687,12.5,MUTED,maxw=306)
 cta(c,'Search another marker','search')

def search_wearable(c):
 shell(c,'Your search','Your results / wearable data','recovery','Search','search')
 search_field(c,'HRV',clear=True)
 panel(c,335,235);label(c,'NIGHTLY HRV / RMSSD',42,356)
 text(c,'48',40,389,53,weight='Medium');text(c,'ms',118,422,16,MUTED)
 text(c,'Your usual band: 50-62 ms',42,460,14)
 text(c,'Previous 28 days / same device',42,490,11.6,MUTED)
 text(c,'Source: connected wearable',42,523,11.6,MUTED)
 text(c,'27-28 Oct 2026 / synced 07:32',42,547,10.8,MUTED)
 panel(c,586,134);label(c,'ALREADY IN YOUR PLAN',42,606)
 text(c,'Evening check-in',42,638,20,weight='Medium')
 text(c,'Energy, soreness and sleep',42,674,13,MUTED)
 text(c,'Agreed with Jordan / 21 Oct 2026',42,700,10.7,MUTED)
 cta(c,'Open my current plan','plan')

def search_review(c):
 shell(c,'Ask your clinical team','You choose what to share','biology','Genetic result','genetic-detail')
 panel(c,264,75);label(c,'TO',42,281);text(c,'Your IMULAB clinical team',42,307,15.7,weight='Medium')
 panel(c,355,177);label(c,'YOUR QUESTION / EDIT',42,375)
 para(c,'Does my MTHFR C677T result change anything in my current plan?',42,409,299,20,leading=30)
 panel(c,548,148);label(c,'ATTACHED FOR THIS REVIEW',42,568,size=9.9)
 text(c,'MTHFR C677T / C/T',42,602,16,weight='Medium')
 text(c,'Genetics report G-1026 / 12 Oct 2026',42,634,11.5,MUTED)
 text(c,'Only this report is selected',42,669,11.6,MUTED)
 foot(c,'The team can review before your plan changes.',y=715)
 cta(c,'Send question')

def home(c):
 global ACTIVE
 ACTIVE='neutral'
 old.H=780
 c.saveState();c.translate(0,32);old.home(c);c.restoreState()
 search_field(c,'Search genes and markers',y=137,h=44)
 for target,y in [('biology-hub',213),('recovery-hub',286),('training-hub',357),('nutrition-hub',429),('mind-hub',503)]:link(c,target,24,y+4,341,72)
 link(c,'plan',25,690,340,56)

def hub(c,layer):
 cfg=P[layer]
 names={'biology':['Your results','Your next steps','Your trends'],'nutrition':['Your plan','Your habits','Your progress'],'mind':['Daily visualisations','Prepare for an event','Meet Maya'],'recovery':['Your recovery','Your routine','Your trends'],'training':['Your session','Your routine','Your progress']}
 subs={'biology':['Blood tests and markers','Review and follow-ups','Changes over time'],'nutrition':['Meals and supplements','Your daily routine','Changes over time'],'mind':['Choose a guided practice','Race-day and performance packs','Her approach and your access'],'recovery':['Sleep and rest','Your evening routine','Sleep and HRV'],'training':["Today's training",'Build consistency','Workload and performance']}
 targets={'biology':['blood','trend','trend'],'nutrition':['nutrition-plan','nutrition-plan','progress'],'mind':['practice','mind-access','maya'],'recovery':['wearables','wearables','hrv'],'training':['session','session','progress']}
 kind={'biology':'blood','nutrition':'nutrition','mind':'mind','recovery':'recovery','training':'training'}[layer]
 title={'biology':'Your biology','nutrition':'Your daily plan','mind':'Your mental fitness','recovery':'Your recovery','training':'Your training'}[layer]
 shell(c,title,'Wednesday, 28 October',layer,hub=True)
 for i in range(3):action(c,names[layer][i],subs[layer][i],310+i*101,(['play','training','mind'] if layer=='mind' else [kind,'routine','progress'])[i],targets[layer][i])
 cta(c,{'biology':'View your results','nutrition':"Open today's plan",'mind':'Explore your practice','recovery':'View your recovery','training':"Open today's session"}[layer],targets[layer][0],y=637)

def bars(c,x,y,w,domain,std,perf,val):
 px=lambda v:x+max(0,min(1,(v-domain[0])/(domain[1]-domain[0])))*w
 for yy in (y,y+14):box(c,x,yy,w,5,'#534C49',2)
 box(c,px(std[0]),y,px(std[1])-px(std[0]),5,STANDARD,2)
 if perf:box(c,px(perf[0]),y+14,px(perf[1])-px(perf[0]),5,DRAFT,2)
 line(c,px(val),y-5,px(val),y+25,WHITE,1.2,1);circle(c,px(val),y-5,2.4,WHITE)

def blood(c):
 shell(c,'Blood results','12 October / 4 markers shown','biology',target='biology-hub',back='Biology')
 box(c,22,248,346,24,P[ACTIVE]['dark'],10,.92)
 text(c,'Standard reference',28,254,11.2,STANDARD);text(c,'Performance*',222,254,11.2,DRAFT)
 data=[('Ferritin','24','µg/L',(0,450),(30,400),(50,150),24,'Below','Below*','trend'),('Vitamin D','65','nmol/L',(0,180),(50,150),(90,120),65,'Within','Below*','marker'),('Folate','6.8','µg/L',(0,25),(3,25),(10,20),6.8,'Within','Below*','methylation')]
 for i,(name,v,u,d,s,p,val,st,pt,t) in enumerate(data):
  y=279+i*105;panel(c,y,95);text(c,name,41,y+16,17,weight='Medium');text(c,v,321,y+12,27,weight='Medium',align='right');text(c,u,321,y+45,10.5,MUTED,align='right');arrow(c,347,y+22)
  bars(c,42,y+49,153,d,s,p,val);text(c,st,208,y+46,10.5,STANDARD);text(c,pt,208,y+62,10.5,DRAFT);link(c,t,22,y,346,95)
 panel(c,594,87);text(c,'Active B12',42,610,16.5,weight='Medium');text(c,'95.4',330,605,26,weight='Medium',align='right');text(c,'pmol/L',330,636,10.5,MUTED,align='right');text(c,'Standard >37.5 / within',42,638,11.1,STANDARD);text(c,'Performance range not applied',42,657,10.5,MUTED)
 foot(c,'*Draft performance ranges. Clinical review pending.',col=DRAFT)
 cta(c,'Explore Vitamin D','marker')

def marker(c):
 shell(c,'Vitamin D','25-OH vitamin D / 12 October','biology','Blood results','blood')
 panel(c,263,395);text(c,'65',40,284,66,weight='Medium');text(c,'nmol/L',133,328,16,MUTED)
 text(c,'Within standard reference range',42,375,12.5,STANDARD)
 px=lambda v:43+v/180*304
 for yy,title,rg,col in [(417,'Standard reference',(50,150),STANDARD),(511,'IMULAB performance*',(90,120),DRAFT)]:
  text(c,title,42,yy,12.2,col);text(c,f'{rg[0]}-{rg[1]}',348,yy,13.5,WHITE,'Medium',align='right')
  box(c,43,yy+34,304,8,'#504443',3);box(c,px(rg[0]),yy+34,px(rg[1])-px(rg[0]),8,col,3)
  line(c,px(65),yy+24,px(65),yy+48,WHITE,1.5,1);circle(c,px(65),yy+24,3,WHITE)
  for v in (0,60,120,180):text(c,v,px(v),yy+55,10.1,MUTED,align='center')
 text(c,'Below the draft performance range',42,605,12,DRAFT);text(c,'*Draft / clinical review pending',42,629,10.7,DRAFT)
 action(c,'Why this range?',None,674,None,'range-evidence',h=53)
 cta(c,'View blood trends','trend')

def range_evidence(c):
 shell(c,'About this range','Vitamin D / performance example','biology','Vitamin D','marker')
 panel(c,266,431);label(c,'IMULAB PERFORMANCE RANGE',42,287,col=DRAFT,size=10)
 text(c,'90-120',40,319,43,weight='Medium');text(c,'nmol/L',217,347,16,MUTED)
 text(c,'Draft / clinical review pending',42,382,12,DRAFT)
 line(c,42,413,347,413)
 text(c,'Evidence and context',42,435,17,weight='Medium')
 para(c,'Vitamin D guideline / Endocrine Society',42,468,301,13.6)
 para(c,'A universal optimal blood level for disease prevention has not been established.',42,516,301,14)
 text(c,'Standard reference: 50-150 nmol/L',42,601,12,STANDARD)
 para(c,'The laboratory interval stays separate from this draft comparison.',42,634,301,12.7)
 cta(c,'Back to Vitamin D','marker')

def trend(c):
 shell(c,'Ferritin over time','Same lab and method / µg/L','biology','Blood results','blood')
 panel(c,265,348);text(c,'24',40,285,58,weight='Medium');text(c,'µg/L',125,325,15,MUTED);text(c,'49 to 24',347,307,18,weight='Medium',align='right')
 x0,x1,y0,y1=62,340,379,543;sy=lambda v:y1-v/60*(y1-y0)
 for v in (0,15,30,45,60):line(c,x0,sy(v),x1,sy(v));text(c,v,51,sy(v)-5,9.8,MUTED,align='right')
 for v,col in [(30,STANDARD),(50,DRAFT)]:
  c.saveState();c.setDash(3,3);line(c,x0,sy(v),x1,sy(v),col,1,1);c.restoreState()
 xs=[70,201,331];vals=[49,31,24]
 for i in range(2):line(c,xs[i],sy(vals[i]),xs[i+1],sy(vals[i+1]),WHITE,1.8,1)
 for x,v,d in zip(xs,vals,['07 Jul','25 Aug','12 Oct']):circle(c,x,sy(v),3.5,WHITE);text(c,d,x,558,10.5,MUTED,align='center')
 text(c,'Lower limits: standard 30 / performance 50*',42,590,10.3,MUTED,maxw=306)
 panel(c,627,74);text(c,'Standard 30-400 µg/L',42,643,12.2,STANDARD);text(c,'Performance 50-150 µg/L*',42,669,12.2,DRAFT)
 foot(c,'*Draft. Clinical review requested.',y=715,col=DRAFT);cta(c,'Add results review to my plan','plan')

def methylation(c):
 shell(c,'Nutrient pathways','Methylation concept / 12 October','biology','Biology','biology-hub')
 for i,(n,v,u,st,perf) in enumerate([('Active B12','95.4','pmol/L','Standard >37.5','Performance not applied'),('Folate','6.8','µg/L','Standard >3.0','Performance 10-20*'),('Homocysteine','11.2','µmol/L','Standard 5-15','Performance not applied')]):
  y=264+i*103;panel(c,y,92);text(c,n,42,y+17,16.5,weight='Medium');text(c,v,345,y+12,25,weight='Medium',align='right');text(c,u,345,y+43,10.5,MUTED,align='right');text(c,st,42,y+44,12,STANDARD);text(c,perf,42,y+66,10.7,DRAFT if i==1 else MUTED)
 link(c,'genetic-detail',22,580,346,111)
 panel(c,580,111);label(c,'GENETIC CONTEXT / EXAMPLE',42,595);text(c,'MTHFR C677T',42,621,17,weight='Medium');text(c,'C/T',346,615,25,weight='Medium',align='right');text(c,'Variant result, not a nutrient measurement',42,660,10.5,MUTED,maxw=304)
 foot(c,'*Draft performance range. Clinical review pending.',col=DRAFT);cta(c,'Review the report','blood')

def wearables(c):
 shell(c,'Last night','27-28 October / synced 07:32','recovery','Recovery','recovery-hub')
 panel(c,265,251);label(c,'SLEEP DURATION',42,283);text(c,'6h 42m',40,310,45,weight='Medium');text(c,'28-day average: 7h 20m',42,368,12.3,MUTED)
 text(c,'Sleep / hours',42,389,9.5,MUTED);text(c,'0-9h scale',346,389,9.5,MUTED,align='right')
 vals=[6.9,7.4,6.6,7.2,7.0,6.8,6.7]
 for i,v in enumerate(vals):
  x=47+i*44;box(c,x,401,24,66,'#283C4C',4);box(c,x,467-v/9*66,24,v/9*66,'#ACC9DF' if i==6 else '#6A8499',4);text(c,22+i,x+12,480,10,MUTED,align='center')
 panel(c,530,116)
 for x,v,u,lab,base in [(42,'55','bpm','Resting heart rate','Usual 52 bpm'),(212,'48','ms','Nightly HRV','Usual 50-62 ms')]:
  text(c,v,x,546,31,weight='Medium');text(c,u,x+49,567,11,MUTED);text(c,lab,x,590,11.1);text(c,base,x,614,10.8,MUTED)
 link(c,'hrv',199,530,169,116)
 action(c,'Connected wearable','View devices and sharing',661,None,'device',h=65)
 cta(c,'Explore wearable trends','hrv')

def hrv(c):
 shell(c,'Your HRV trend','Nightly RMSSD / same wearable','recovery','Recovery','wearables')
 panel(c,265,415);text(c,'48',40,288,62,weight='Medium');text(c,'ms',132,329,18,MUTED);text(c,'Latest night',345,332,12,MUTED,align='right')
 x0,x1,y0,y1=61,340,390,558;sy=lambda v:y1-(v-40)/30*(y1-y0)
 box(c,x0,sy(62),x1-x0,sy(50)-sy(62),'#2D4A60')
 for v in (40,50,60,70):line(c,x0,sy(v),x1,sy(v));text(c,v,50,sy(v)-5,10,MUTED,align='right')
 vs=[54,52,None,49,51,46,48];xs=[x0+i*(x1-x0)/6 for i in range(7)]
 for i,v in enumerate(vs):
  if v is not None:
   circle(c,xs[i],sy(v),3,P[ACTIVE]['pale'])
   if i and vs[i-1] is not None:line(c,xs[i-1],sy(vs[i-1]),xs[i],sy(v),P[ACTIVE]['pale'],1.8,1)
  else:text(c,'No data',xs[i],sy(43),8.5,MUTED,align='center')
  text(c,22+i,xs[i],576,10,MUTED,align='center')
 text(c,'Your usual band: 50-62 ms',42,615,13);text(c,'Previous 28 days / 6 of 7 nights recorded',42,644,10.8,MUTED,maxw=305)
 foot(c,'22-28 October / device measurements');cta(c,'Share in my coach check-in','sharing')

def device(c):
 shell(c,'Your wearable','Connections and permissions','recovery','Recovery','wearables')
 action(c,'Your connected device','Last synced today at 07:32',279,'recovery','wearables',value=None)
 panel(c,383,221);label(c,'DATA YOU HAVE CHOSEN',42,403)
 for i,(n,state) in enumerate([('Sleep summaries','On'),('Resting heart rate','On'),('HRV','On'),('Workout history','Off')]):
  yy=443+i*37;text(c,n,42,yy,14);text(c,state,343,yy,13,P[ACTIVE]['pale'],'Medium',align='right')
 action(c,'Manage this connection','Update data access or disconnect',621,None,'sharing')
 cta(c,'Back to your recovery','wearables')

def session(c):
 shell(c,"Today's session",'Wednesday 28 October / 18:00','training','Training','training-hub')
 panel(c,264,164);label(c,'10K PLAN / EASY RUN',42,286);text(c,'35',40,316,59,weight='Medium');text(c,'min',126,357,18);text(c,'Conversational effort',42,397,13,MUTED)
 for i,(t,s) in enumerate([('Warm up','5 minutes'),('Easy run','25 minutes'),('Cool down','5 minutes')]):action(c,t,s,442+i*89,'training',None,h=77)
 cta(c,'Start session','session-log')

def session_log(c):
 shell(c,'Session complete','Easy run / 35 minutes','training','Your session','session')
 panel(c,268,194);label(c,'HOW DID IT FEEL?',42,291);text(c,'Effort',42,326,19,weight='Medium')
 for i in range(5):
  x=43+i*62;box(c,x,370,54,48,P[ACTIVE]['pale'] if i==2 else P[ACTIVE]['dark'],15);text(c,i+1,x+27,385,18,P[ACTIVE]['deep'] if i==2 else WHITE,align='center')
 text(c,'Very easy',43,434,11,MUTED);text(c,'Very hard',343,434,11,MUTED,align='right')
 panel(c,478,177);label(c,'NOTE FOR YOUR COACH',42,500);para(c,'Felt comfortable once I settled into the run. Energy was a little lower today.',42,538,301,15)
 foot(c,'Your feedback stays with this session.');cta(c,'Save and share with my coach','progress')

def nutrition_plan(c):
 shell(c,'Your nutrition plan','Vegetarian / 10K training','nutrition','Nutrition','nutrition-hub')
 panel(c,264,150);label(c,'AGREED WITH YOUR PRACTITIONER',42,284,size=9.7);text(c,'Fuel for your day',42,316,26,weight='Medium');text(c,'4 meals / training at 18:00',42,368,13,MUTED)
 action(c,"Today's meals",'Recipes, portions and swaps',430,'nutrition','meals')
 action(c,'Why this plan?','Your goal and reviewed results',531,'nutrition','methylation')
 action(c,'Nutrition consultation','Book support at a centre',632,'calendar','centres')
 cta(c,"Open today's meals",'meals')

def meals(c):
 shell(c,"Today's meals",'Easy run at 18:00','nutrition','Your nutrition plan','nutrition-plan')
 for i,(t,n,s) in enumerate([('08:00','Oats, yoghurt and berries','Breakfast'),('12:30','Lentil and roast veg bowl','Lunch'),('16:30','Banana and toast','Before your run'),('19:15','Tofu, rice and vegetables','Dinner')]):
  y=266+i*106;panel(c,y,94);text(c,t,42,y+17,11.7,P[ACTIVE]['pale'],'Medium');text(c,s,345,y+17,10.6,MUTED,align='right');text(c,n,42,y+44,15.4,weight='Medium',maxw=291);text(c,'Recipe and swaps',42,y+69,11.2,MUTED);arrow(c,345,y+49);link(c,'meal',22,y,346,94)
 foot(c,'Ingredients and allergens shown in each recipe.');cta(c,'Open your lunch recipe','meal')

def meal(c):
 shell(c,'Your lunch','Lentil and roast vegetable bowl','nutrition','Meals','meals')
 panel(c,266,320);label(c,'INGREDIENTS / 1 SERVING',42,287)
 for i,(l,r) in enumerate([('Cooked green lentils','150 g'),('Roast vegetables','200 g'),('Mixed leaves','1 handful'),('Olive oil','1 tbsp'),('Lemon juice','To taste')]):
  y=327+i*39;text(c,l,42,y,13.6,maxw=222);text(c,r,345,y,12.3,MUTED,align='right')
 line(c,42,529,345,529);text(c,'Check ingredient labels for allergens.',42,551,11.5,MUTED,maxw=307)
 action(c,'Choose a different meal','Keep your preferences',602,'nutrition','meals')
 cta(c,'Add ingredients to shopping list','meals')

def maya(c):
 shell(c,'Meet Maya','Mental fitness and visualisation','mind','Mental fitness','mind-hub')
 pic(c,A/'maya.jpg',22,265,346,188,26,.14)
 panel(c,466,169);text(c,'Maya Raichoora',42,487,23,weight='Medium');para(c,'Visualisation coach, speaker and author of Visualise. Her work includes individual coaching, live events and team programmes.',42,527,302,13.6,leading=20)
 action(c,'Your current plan includes','An introduction and selected practices',649,'play','practice',h=74)
 cta(c,'Explore access with Maya','mind-access')

def practice(c):
 shell(c,'Find your focus','6-minute guided visualisation','mind','Mental fitness','mind-hub')
 panel(c,266,423);label(c,'WITH MAYA RAICHOORA',42,287)
 for i in range(49):
  hh=9+math.sin(math.pi*i/48)**.8*(18+23*abs(math.sin(i*.71)))
  line(c,47+i*6.1,389-hh/2,47+i*6.1,389+hh/2,WHITE if i<19 else '#85768C',1.8,1)
 line(c,43,459,347,459,MUTED,2,.4);line(c,43,459,159,459,P[ACTIVE]['pale'],2,1);circle(c,159,459,3,WHITE)
 text(c,'02:18',43,479,11.5);text(c,'06:00',347,479,11.5,align='right')
 circle(c,195,564,34,P[ACTIVE]['pale']);box(c,184,553,6,23,P[ACTIVE]['deep'],1);box(c,199,553,6,23,P[ACTIVE]['deep'],1)
 text(c,'-15 sec',91,559,12,align='center');text(c,'+15 sec',299,559,12,align='center')
 text(c,'Read transcript',195,642,14,align='center');cta(c,'Save to my Performance Plan','plan')

def mind_access(c):
 shell(c,'Your access','Mental fitness with Maya','mind','Mental fitness','mind-hub')
 panel(c,266,113);label(c,'YOUR CURRENT PLAN INCLUDES',42,287,size=9.8);text(c,'Introduction + 2 practices',42,316,17.5,weight='Medium');text(c,'Start now and replay any time',42,346,12.3,MUTED)
 action(c,'Daily','Core library and daily suggestions',393,'mind',None,h=87)
 action(c,'Plus','Daily + live online sessions and replays',493,'mind',None,h=87)
 action(c,'Performance packs','Race day and specific goals',593,'training','mind-extras',h=87)
 foot(c,'Plans and pricing to be agreed with Maya.');cta(c,'Explore events and coaching','mind-extras')

def mind_extras(c):
 shell(c,'More with Maya','Events, packs and personal support','mind','Your access','mind-access')
 for i,(t,s,k,target) in enumerate([('Race-day preparation','One-off performance packs','training','mind-access'),('Live events','Locations and tickets when released','calendar',None),('One-to-one coaching','Apply / price on application','mind',None),('Mental fitness at a centre','Explore local coaching','calendar','services')]):action(c,t,s,269+i*106,k,target,h=93)
 foot(c,'Proposed IMULAB access / subject to agreement.');cta(c,'Find a Performance Centre','centres')

def plan(c):
 shell(c,'Your Performance Plan','Wednesday 28 October','neutral',active='Plan')
 for i,(t,s,k,target) in enumerate([('Results review','Arrange your clinical follow-up','blood','trend'),('Easy run','18:00 / 35 minutes','training','session'),("Today's meals",'4 meals / vegetarian','nutrition','meals'),('Find your focus','6 minutes with Maya','mind','practice'),('Evening check-in','Energy, soreness and sleep','recovery','wearables')]):action(c,t,s,262+i*87,k,target,h=76)
 cta(c,'Book a Performance Centre','centres');bottom_nav(c,'Plan')

def progress(c):
 shell(c,'Your progress','Last week / 19-25 October','neutral',active='You')
 for i,(v,n,s) in enumerate([('3/4','Training sessions','One session moved'),('4','Mental practices','Completed this week'),('5/7','Daily check-ins','Your own reflections')]):
  y=267+i*103;panel(c,y,90);text(c,v,42,y+23,31,weight='Medium');text(c,n,128,y+22,15.5,weight='Medium');text(c,s,128,y+51,11.4,MUTED,maxw=213)
 action(c,'Sharing with Jordan','Choose what your coach can see',590,None,'sharing')
 cta(c,'Manage sharing','sharing');bottom_nav(c,'You')

def sharing(c):
 shell(c,'Your sharing','Jordan / your performance coach','neutral',back='Your progress',target='progress',active='You')
 for i,(t,s,state) in enumerate([('Wearable summaries','Sleep, HRV and activity','On'),('Blood results and review','Shared clinical context','On'),('Mental-fitness activity','Sessions and completion','Off')]):
  y=270+i*108;panel(c,y,96);text(c,t,42,y+20,15,weight='Medium',maxw=250);text(c,s,42,y+49,12,MUTED);text(c,state,344,y+68,11.5,P[ACTIVE]['pale'],'Medium',align='right')
 panel(c,610,90);para(c,'Change each permission independently. Booking a service does not grant your coach access to your records.',42,628,303,12.6,leading=19)
 cta(c,'Save my permissions','progress')

def coach(c,proposal=False):
 global ACTIVE
 ACTIVE='neutral';c.drawImage(P['neutral']['asset'],0,0,W,H);box(c,0,0,W,H,'#0B0F0D',alpha=.22)
 text(c,'IMULAB',34,32,18,spacing=4);text(c,'COACH WORKSPACE',926,35,12,MUTED,align='right')
 text(c,'Alex Morgan',34,101,33,weight='Medium');text(c,'10K goal / shared with consent',34,150,14,MUTED)
 for i,n in enumerate(['Overview','Evidence','Plan','Check-ins']):
  x=34+i*143;box(c,x,194,132,44,P[ACTIVE]['panel'],16,border=P[ACTIVE]['line']);text(c,n,x+66,209,13,align='center')
 if not proposal:
  for x,v,l,s in [(34,'3/4','Training sessions','19-25 October'),(344,'3/5','Energy check-in','Reported today'),(654,'6h 42m',"Last night's sleep",'Night ending 28 October')]:
   box(c,x,263,272,112,P[ACTIVE]['panel'],24,.97,P[ACTIVE]['line']);text(c,v,x+20,282,31,weight='Medium');text(c,l,x+20,326,13);text(c,s,x+20,350,10.5,MUTED)
  box(c,34,397,494,168,P[ACTIVE]['panel'],26,.97,P[ACTIVE]['line']);label(c,"TODAY'S SESSION",54,417);text(c,'35-minute easy run',54,450,25,weight='Medium');para(c,'Energy reported lower. Check how Alex feels before proposing an adjustment.',54,494,450,15)
  box(c,548,397,378,168,P[ACTIVE]['panel'],26,.97,P[ACTIVE]['line']);label(c,'SHARED CLINICAL CONTEXT',568,417);text(c,'Ferritin / 24 µg/L',568,452,24,weight='Medium');text(c,'Clinical review requested',568,494,15,DRAFT);text(c,'Mental activity: not shared',568,534,11.5,MUTED)
  text(c,'The clinical team manages blood-result follow-up.',34,610,12.5,MUTED);box(c,670,586,256,45,P[ACTIVE]['pale'],16);text(c,'Review the plan',798,602,14,P[ACTIVE]['deep'],'Medium',align='center');link(c,'coach-proposal',670,586,256,45)
 else:
  for x,lab,v in [(34,'CURRENT AGREED','35'),(506,'PROPOSED','25')]:
   box(c,x,268,420,160,P[ACTIVE]['panel'],26,.97,P[ACTIVE]['line']);label(c,lab,x+22,290);text(c,v,x+22,330,51,weight='Medium');text(c,'min',x+101,367,17);text(c,'Easy run',x+212,349,24,weight='Medium');text(c,'Conversational effort',x+212,392,12,MUTED)
  box(c,34,450,596,127,P[ACTIVE]['panel'],26,.97,P[ACTIVE]['line']);label(c,'MESSAGE TO ALEX',56,472);para(c,'You reported lower energy. Shall we shorten the run and keep the effort easy?',56,504,550,17)
  text(c,'Not sent yet',674,481,21,weight='Medium');text(c,'Alex can accept or reply.',674,521,13,MUTED)
  text(c,'The agreed plan stays active until Alex accepts.',34,612,12.5,MUTED);box(c,670,586,256,45,P[ACTIVE]['pale'],16);text(c,'Send proposal to Alex',798,602,13.2,P[ACTIVE]['deep'],'Medium',align='center')

def booking_shell(c,title,sub,step,back,target):
 shell(c,title,sub,'neutral',back,target,active='Plan')
 for i in range(5):box(c,29+i*68,253,60,3,P['neutral']['pale'] if i<step else '#4A4E4C',1)
 text(c,f'{step} of 5',361,267,10,MUTED,align='right')

def centres(c):
 booking_shell(c,'Find your centre','Choose a location and service',1,'Your plan','plan')
 action(c,'London','Change location',291,'calendar',None,h=82)
 panel(c,391,169);label(c,'EXAMPLE CENTRE',42,413);text(c,'IMULAB London',42,445,24,weight='Medium');text(c,'City of London / view location',42,485,13,MUTED);text(c,'Testing, nutrition and coaching',42,518,12.5,MUTED)
 action(c,'Next blood-test slot','Wednesday 4 November / 09:30',579,'calendar','appointment')
 foot(c,'Online consultations are also available.');cta(c,'View services at this centre','services')

def services(c):
 booking_shell(c,'Choose a service','IMULAB London / example centre',2,'Find your centre','centres')
 for i,(t,s,k,price) in enumerate([('Performance blood test','Collection + clinician report','blood','£95'),('Nutrition consultation','Personal support / 45 minutes','nutrition','£65'),('Mental fitness coaching','Centre coach / 45 minutes','mind','£75'),('Performance assessment','Movement and training review','training','£85')]):
  y=291+i*98;panel(c,y,86);icon(c,k,40,y+18,19);text(c,t,72,y+17,14.2,weight='Medium',maxw=262);text(c,s,42,y+51,11.3,MUTED,maxw=253);text(c,price,346,y+56,14,P[ACTIVE]['pale'],'Medium',align='right');link(c,'appointment',22,y,346,86)
 foot(c,'Illustrative services and prices.');cta(c,'Choose an appointment','appointment')

def appointment(c):
 booking_shell(c,'Choose your time','Blood test / 20-minute collection',3,'Centre services','services')
 panel(c,294,289);label(c,'NOVEMBER 2026',42,315)
 for i,(d,n) in enumerate([('MON',2),('TUE',3),('WED',4),('THU',5),('FRI',6)]):
  x=42+i*62;box(c,x,350,55,70,P[ACTIVE]['pale'] if i==2 else '#2A302D',15);col=P[ACTIVE]['deep'] if i==2 else WHITE;text(c,d,x+27.5,364,9.3,col,align='center');text(c,n,x+27.5,387,22,col,'Medium',align='center')
 text(c,'Wednesday 4 November',42,450,16,weight='Medium')
 for i,t in enumerate(['09:30','10:00','11:30']):
  x=42+i*105;box(c,x,488,96,47,P[ACTIVE]['pale'] if i==0 else '#2A302D',15);text(c,t,x+48,503,16,P[ACTIVE]['deep'] if i==0 else WHITE,'Medium',align='center')
 text(c,'Europe/London / GMT',42,553,11.5,MUTED)
 action(c,'Your appointment','IMULAB London / clinical team',604,'calendar','review')
 cta(c,'Review booking','review')

def review(c):
 booking_shell(c,'Review your booking','Check the details before payment',4,'Choose your time','appointment')
 panel(c,295,172);text(c,'Performance blood test',42,317,21,weight='Medium');text(c,'IMULAB London',42,355,14);text(c,'Wed 4 Nov / 09:30-09:50 GMT',42,386,14,weight='Medium',maxw=309);text(c,'Collection with the clinical team',42,428,12.5,MUTED)
 panel(c,482,99);text(c,'Total to pay',42,506,17,weight='Medium');text(c,'£95',346,498,31,weight='Medium',align='right');text(c,'Collection, laboratory panel and clinician report',42,548,10.7,MUTED,maxw=309)
 action(c,'Payment method','Card ending 4242 / change',598,None,None,h=78)
 foot(c,'Example terms: free cancellation up to 24h before.',y=691);foot(c,'Coach data access is managed separately.',y=710)
 cta(c,'Confirm booking and pay £95','confirmed')

def confirmed(c):
 booking_shell(c,"You're booked",'Your appointment is in your plan',5,'Your booking','review')
 panel(c,295,239);circle(c,195,339,24,P[ACTIVE]['pale']);line(c,183,339,191,347,P[ACTIVE]['deep'],2,1);line(c,191,347,208,330,P[ACTIVE]['deep'],2,1)
 text(c,'Performance blood test',195,392,22,weight='Medium',align='center');text(c,'Wednesday 4 November',195,433,16,align='center');text(c,'09:30-09:50 GMT / IMULAB London',195,463,12.4,MUTED,align='center');text(c,'£95 paid / example booking IMU-1104',195,499,11.1,MUTED,align='center')
 action(c,'Directions and preparation','Location and collection instructions',550,'calendar',None,h=77)
 action(c,'Manage booking','Reschedule, cancel or add to calendar',640,'calendar',None,h=77)
 cta(c,'Return to my Performance Plan','booked-plan')

def booked_plan(c):
 shell(c,'Your Performance Plan','Upcoming / Wednesday 4 November','neutral',active='Plan')
 panel(c,266,181);label(c,'CONFIRMED / PERFORMANCE CENTRE',42,286,size=9.5);text(c,'Performance blood test',42,320,22,weight='Medium');text(c,'09:30-09:50 GMT',42,362,18);text(c,'IMULAB London',42,404,13,MUTED);arrow(c,345,369);link(c,'confirmed',22,266,346,181)
 action(c,"Today's meals",'Open your food plan',466,'nutrition','meals')
 action(c,'Find your focus','An included practice with Maya',568,'mind','practice')
 cta(c,'Open Biology and my reports','blood');bottom_nav(c,'Plan')

# The notes explain the user action, without design commentary.
PAGES=[]
def add(id,title,section,layer,draw,intro,notes,status=None):
 PAGES.append(dict(id=id,title=title,section=section,layer=layer,draw=draw,intro=intro,notes=notes,status=status or 'Product concept. Fictional member data.'))
CLIN='Illustrative results and laboratory intervals. Performance ranges are draft examples; clinical review pending.'
MAYA='Proposed IMULAB collaboration and access model; subject to agreement with Maya.'
BOOK='Concept booking. Centres, services, prices and availability are examples. No payment or booking is made.'
add('home','Your performance','Home','neutral',home,'Open a layer, your plan or search.',[('Choose a layer','Tap the pebble, icon or label to enter its coloured fabric interior.'),('Look something up','Search genes, blood markers and wearable data directly from Home.'),('Open your plan','Find daily actions, follow-ups and appointments together.')])
add('search','Search your results','Search / 1 of 7','neutral',search,'Find a result while you need it.',[('Use familiar names','Search a gene, variant, rsID, marker name or recognised alternative name.'),('Choose the source','Filter personal results by blood, genetics or wearable data. General learning stays separate.'),('Return quickly','Recent searches reopen the result or show that a measurement is missing.')])
add('search-genetics','Find a genetic result','Search / 2 of 7','biology',search_genetics,'See the matching result before opening the detail.',[('Check the exact variant','MTHFR C677T and the reported C/T genotype appear together.'),('Check the source and status','The report, laboratory, date and pending interpretation are visible.'),('Keep learning separate','General information is labelled and opens its source; it is not presented as a personal finding.')],CLIN+' Genetic data and laboratory names are fictional examples.')
add('genetic-detail','Understand the next step','Search / 3 of 7','biology',genetic_detail,'A quick answer with an appropriate next action.',[('Read the reported finding','The genotype is preserved without a good/bad score or an invented nutrient level.'),('Open measured results','Review folate, active B12 and homocysteine separately from the genetic result.'),('Ask the clinical team','Send a question with the specific report before changing the plan.')],CLIN+' A genetic variant alone does not establish a nutrient deficiency.')
add('search-marker','Look up a blood marker','Search / 4 of 7','biology',search_marker,'Read the value, date and comparison at a glance.',[('Recognise the marker','Vitamin D also matches its laboratory name, 25-OH vitamin D.'),('Keep the ranges distinct','The source laboratory reference stays separate from the draft performance comparison.'),('Open the full result','View the range graphic and evidence status before deciding on a follow-up.')],CLIN)
add('search-wearable','Return to an agreed action','Search / 5 of 7','recovery',search_wearable,'Use a quick lookup to return to your current plan.',[('Check your own baseline','The latest HRV reading is compared with the member\'s previous 28 days from the same device.'),('See the existing action','An agreed evening check-in is available alongside the result, with its coach and date.'),('Act without guessing','Open the current plan. The search does not silently rewrite it from one reading.')])
add('search-empty','When a result is missing','Search / 6 of 7','biology',search_empty,'Make missing information clear.',[('Show what was searched','No match applies to the linked reports, not every test the member may have taken.'),('Avoid a false conclusion','A missing value is not displayed as normal or used to generate a recommendation.'),('Check or search again','Open existing blood reports or try another marker name.')])
add('search-review','Ask about a result','Search / 7 of 7','biology',search_review,'Keep the question and relevant result together.',[('Edit the question','A short starting question can be changed before it is sent.'),('Choose what to share','The recipient and selected report are shown before sending.'),('Keep the plan clear','The question does not automatically change treatment, supplements or training.')],'Product concept. Fictional member data. This screen previews a message; nothing is sent.')
add('biology-hub','Biology','Biology','biology',lambda c:hub(c,'biology'),'Choose results, next steps or your history.',[('View your results','Open blood results and the original laboratory report.'),('Search a marker','The Search control remains available within every layer.'),('Compare over time','Move from a marker to its previous measurements.')])
add('blood','Blood results','Biology','biology',blood,'Read each result alongside two distinct comparisons.',[('Scan your markers','Results and units stay aligned, with a marker showing their position.'),('Read both ranges','Standard reference and draft performance bands remain separate.'),('Open a result','Tap Vitamin D for full ranges, context and review status.')],CLIN)
add('marker','Standard and performance','Biology','biology',marker,'See where one result sits in each range.',[('Keep the laboratory range','The supplied standard interval remains visible.'),('Show selected performance ranges','These are additional, evidence-led comparisons only where supported and clinically reviewed.'),('Check this example','65 nmol/L is within the shown standard range and below the draft performance example.')],CLIN)
add('range-evidence','Evidence and context','Biology','biology',range_evidence,'Understand why a performance range is shown.',[('See the review status','Draft examples are clearly separated from approved guidance.'),('Know when it applies','The intended population and clinical context belong with the evidence.'),('Return to the result','The measured value and laboratory interval stay unchanged.')],CLIN)
add('trend','Blood trends','Biology','biology',trend,'Compare like-for-like measurements across dates.',[('Follow the change','Ferritin moves from 49 to 24 µg/L in this example.'),('Read the reference lines','Lower limits appear on the plot; full intervals are listed beneath.'),('Add the follow-up','Save the requested clinical review to the Performance Plan.')],CLIN)
add('methylation','Nutrient pathways','Biology','biology',methylation,'A concept for measured nutrients and genetic context.',[('Read measured markers','Active B12, folate and homocysteine keep their values, units and references.'),('Keep test types separate','A genetic variant is not a nutrient level or a direct methylation measurement.'),('Review before acting','Open the report and discuss the findings with the clinical team.')],CLIN+' Methylation is a report concept, not a validated score.')
add('recovery-hub','Recovery','Recovery','recovery',lambda c:hub(c,'recovery'),'Open your recovery summary, routine or trends.',[('See the latest summary','Sleep, resting heart rate and HRV are brought together.'),('Build your routine','Return to your evening check-in and recovery habits.'),('Open your history','Compare readings from the same wearable and method.')])
add('wearables','Wearable overview','Recovery','recovery',wearables,'Last night alongside your own recent values.',[('Read the essentials','Sleep duration, resting heart rate and HRV are immediately visible.'),('Check dates and sync','The measurement period and latest sync sit beside the data.'),('Inspect a metric','Open HRV for its history and your personal baseline.')])
add('hrv','Wearable trends','Recovery','recovery',hrv,'One metric with a personal baseline.',[('Compare over time','Nightly RMSSD is shown in milliseconds.'),('Recognise gaps','A missing night remains empty rather than being estimated.'),('Share with context','Choose whether to include this information in your coach check-in.')])
add('device','Connected devices','Recovery','recovery',device,'See what your wearable shares with IMULAB.',[('Check the connection','See the connected device and last successful sync.'),('Control each data type','Sleep, heart rate, HRV and workouts have separate settings.'),('Change access','Update or disconnect the connection when needed.')])
add('training-hub','Training','Training','training',lambda c:hub(c,'training'),'Start a session or review your routine.',[('Find today\'s session','Open the workout agreed in your plan.'),('Keep a routine','See upcoming activity and recovery days.'),('Review progress','Return to completed sessions and your own feedback.')])
add('session','Today\'s session','Training','training',session,'Understand the workout before starting.',[('See time and effort','Duration, start time and intended effort are shown together.'),('Follow the stages','Warm-up, main session and cool-down are clear.'),('Start and record','Complete the session, then record how it felt.')])
add('session-log','Session feedback','Training','training',session_log,'Capture useful context for your coach.',[('Rate the effort','A simple scale records how hard the session felt.'),('Add a note','Share energy, discomfort or anything that affected the session.'),('Save the outcome','Feedback remains attached to that workout.')])
add('nutrition-hub','Nutrition','Nutrition','nutrition',lambda c:hub(c,'nutrition'),'Open your food plan, habits or progress.',[('Find your plan','Access meals and any practitioner-reviewed supplement plan.'),('Build daily habits','Keep food choices and routines easy to return to.'),('Review change','Look back at check-ins with your practitioner.')])
add('nutrition-plan','Your nutrition plan','Nutrition','nutrition',nutrition_plan,'Food choices connected to your goals and routine.',[('Work around training','Meals and timing sit alongside the planned session.'),('Understand the choices','Review the goals, preferences and evidence behind the plan.'),('Get support','Book a nutrition consultation from this layer.')])
add('meals','Meals for the day','Nutrition','nutrition',meals,'A practical food plan with room to adapt.',[('Open a meal','Check ingredients, portions and preparation.'),('Make a swap','Choose an alternative that respects your preferences.'),('Prepare ahead','Add selected ingredients to a shopping list.')])
add('meal','Meal details','Nutrition','nutrition',meal,'See what you need before preparing a meal.',[('Check the ingredients','Quantities are visible for the selected serving.'),('Review allergens','Allergen and ingredient information belongs with the recipe.'),('Adapt the plan','Swap the meal or add its ingredients to your list.')])
add('mind-hub','Mental fitness','Mental fitness','mind',lambda c:hub(c,'mind'),'Choose a practice, event preparation or Maya\'s introduction.',[('Start a daily practice','Open a guided visualisation from your current access.'),('Prepare for performance','Explore race-day and specific-goal packs.'),('Meet Maya','Read her background and see the ways to join.')],MAYA)
add('maya','Meet Maya','Mental fitness','mind',maya,'Learn about Maya before choosing your access.',[('Read her introduction','Maya is a visualisation coach, speaker and author of Visualise.'),('Start what is included','Selected practices are available through the current plan.'),('Explore further access','Compare the proposed plans, events and coaching options.')],MAYA)
add('practice','Daily visualisation','Mental fitness','mind',practice,'Focus on one guided practice.',[('Control playback','Play, pause and move back or forward by 15 seconds.'),('Follow the words','Open a transcript when listening is not convenient.'),('Return to the practice','Save it to your Performance Plan for another day.')],MAYA)
add('mind-access','Plans and access','Mental fitness','mind',mind_access,'Understand what is included before upgrading.',[('Your current plan includes','An introduction and two selected practices in this example.'),('Choose more access','Daily adds the core library; Plus adds live online practice and replays.'),('Keep extras clear','Performance packs, in-person events and coaching are separate options.')],MAYA+' Prices and renewal terms are to be agreed.')
add('mind-extras','Events and coaching','Mental fitness','mind',mind_extras,'Explore additional ways to work with Maya.',[('Choose an add-on','Race-day and goal-specific packs can be one-off purchases.'),('Join a live event','See dates, locations, availability and tickets when confirmed.'),('Find personal support','Apply for one-to-one coaching or explore centre-based mental fitness sessions.')],MAYA+' Quarterly events and Maya-trained centre coaches are proposed, not confirmed.')
add('plan','Your Performance Plan','Your plan','neutral',plan,'Know the next action in each layer.',[('Bring your day together','Training, food, practice, recovery and clinical follow-up appear in one place.'),('Open the detail','Tap an item to return to its layer.'),('Book support','Choose a Performance Centre directly from your plan.')])
add('progress','Your progress','Member','neutral',progress,'Review consistency and control sharing.',[('See what you completed','Review training, mental practices and daily check-ins.'),('Keep useful context','Your coach sees information that you choose to share.'),('Review permissions','Open sharing settings without leaving your progress page.')])
add('sharing','Sharing permissions','Member','neutral',sharing,'Decide what each coach can access.',[('Choose each category','Wearables, blood results and mental activity are separate permissions.'),('See the recipient','The named coach stays visible above the settings.'),('Keep booking separate','Purchasing a service does not automatically share your records.')])
add('coach','The coach view','Coach','neutral',lambda c:coach(c,False),'Shared information supports a more useful conversation.',[('See the wider context','Session completion, energy and sleep appear together.'),('Respect the clinical role','Blood-result follow-up remains with the clinical team.'),('Review together','The coach can discuss and propose a change to the plan.')])
add('coach-proposal','Agree a plan change','Coach','neutral',lambda c:coach(c,True),'A clear proposal before the agreed session changes.',[('Compare the sessions','Current and proposed duration are shown side by side.'),('Explain the adjustment','The coach adds a short personal message.'),('Let the member respond','Alex can accept or reply; the existing plan remains active meanwhile.')])
add('centres','Find a centre','Booking / 1 of 5','neutral',centres,'Find a place and service that suit you.',[('Choose a location','Search a place and see the available services.'),('Compare availability','The next appointment helps the member choose.'),('Open the centre','View its location, services and online options.')],BOOK)
add('services','Choose a service','Booking / 2 of 5','neutral',services,'Understand the service before selecting a time.',[('See what is included','Blood testing includes collection, laboratory work and a clinician report.'),('Explore other support','Nutrition, mental fitness coaching and assessments sit in the same flow.'),('Check the price','The selected service and total stay visible through checkout.')],BOOK+' A Maya-trained coaching offer is proposed and subject to agreement.')
add('appointment','Choose a time','Booking / 3 of 5','neutral',appointment,'Select a date and available appointment.',[('Choose the day','Available dates remain easy to scan.'),('Choose the time','Slots show the centre\'s local timezone.'),('Review the details','Check the service and location before checkout.')],BOOK)
add('review','Review and pay','Booking / 4 of 5','neutral',review,'A final check before confirming the booking.',[('Review the appointment','Service, centre, date and time are grouped together.'),('Check the total','The price and selected payment method are visible.'),('Confirm deliberately','The button clearly states that the action books and pays.')],BOOK)
add('confirmed','Booking confirmed','Booking / 5 of 5','neutral',confirmed,'Keep the appointment and next steps together.',[('See the confirmation','Time, place, price and booking reference are visible.'),('Prepare for the visit','Open directions, collection instructions and calendar options.'),('Manage the booking','Return to reschedule or cancel within the applicable terms.')],BOOK)
add('booked-plan','Back in your plan','Your plan','neutral',booked_plan,'The appointment appears alongside daily actions.',[('Find the booking','Open the confirmed appointment from the Performance Plan.'),('Continue the day','Meals and mental practice remain easy to reach.'),('Return to results','After testing, open Biology to view the new report.')],BOOK)

SOURCES=[('Maya Raichoora / official website','https://mayaraichoora.com/'),('MedlinePlus / understanding laboratory results','https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/'),('Endocrine Society / vitamin D guideline','https://www.endocrine.org/clinical-practice-guidelines/vitamin-d-for-prevention-of-disease'),('MedlinePlus / genetic test interpretation','https://medlineplus.gov/genetics/understanding/testing/interpretingresults/'),('MedlinePlus / MTHFR gene test','https://medlineplus.gov/lab-tests/mthfr-gene-test/')]

def screen(c,p):
 global H,W,CURRENT
 CURRENT=p['id'];H=650 if p['id'].startswith('coach') else 844;W=960 if H==650 else 390
 p['draw'](c)

def device_on_page(c,p,notes=True):
 global H,W
 tablet=p['id'].startswith('coach');lw,lh=(960,650) if tablet else (390,844)
 if tablet:sw=640 if notes else 1200;sh=sw*lh/lw;sx=35 if notes else (PW-sw)/2;sy=(PH-sh)/2
 else:sh=806;sw=sh*lw/lh;sx=170 if notes else (PW-sw)/2;sy=37
 H=PH;W=PW
 box(c,sx-7,sy-7,sw+14,sh+14,'#363C38',39 if not tablet else 25)
 box(c,sx-4,sy-4,sw+8,sh+8,'#080B09',36 if not tablet else 22)
 c.saveState();path=c.beginPath();path.roundRect(sx,PH-sy-sh,sw,sh,32 if not tablet else 18);c.clipPath(path,stroke=0)
 c.translate(sx,PH-sy-sh);c.scale(sw/lw,sh/lh);screen(c,p);c.restoreState();H=PH;W=PW

def sheet(c,p,n,notes=True):
 global H,W,ACTIVE,CURRENT
 H=PH;W=PW;CURRENT=p['id'];ACTIVE=p['layer'];c.bookmarkPage(p['id']);c.addOutlineEntry(f'{n:02d} {p["title"]}',p['id'],0)
 box(c,0,0,PW,PH,'#0C100E')
 if notes:box(c,700,0,740,PH,PAPER)
 device_on_page(c,p,notes)
 if notes:
  x=754;text(c,'IMULAB',x,48,19,INK,spacing=4);text(c,f'{n:02d} / {len(PAGES):02d}',1386,54,11.5,'#6C726B',align='right')
  text(c,p['section'].upper(),x,121,10.5,'#626B61',spacing=1)
  y=para(c,p['title'],x,161,625,38,INK,46,'Medium')+23
  y=para(c,p['intro'],x,y,613,20,'#4E554C',29)+26;line(c,x,y,1386,y,'#7B8376',.65,.4);y+=31
  for head,body in p['notes']:
   text(c,head,x,y,17.5,INK,'Medium',maxw=628);y=para(c,body,x,y+29,617,16,'#4E554C',24)+25
  if y>759:raise ValueError(f'Notes overflow {p["id"]}: {y}')
  line(c,x,787,1386,787,'#7B8376',.65,.4);para(c,p['status'],x,805,623,10.8,'#667061',15.6)
  if p['id']=='maya':
   text(c,'Source: Maya\'s official website',x,870,10,'#53634B');c.linkURL(SOURCES[0][1],(x,15,x+220,33),relative=0)
  elif p['id']=='range-evidence':
   text(c,'Evidence context: Endocrine Society guideline',x,870,10,'#53634B');c.linkURL(SOURCES[2][1],(x,15,x+300,33),relative=0)
  elif p['id'] in ['genetic-detail','search-genetics']:
   text(c,'Context: MedlinePlus / genetic result interpretation',x,870,10,'#53634B');c.linkURL(SOURCES[3 if p['id']=='search-genetics' else 4][1],(x,15,x+340,33),relative=0)
  else:text(c,'APP CONCEPT / TINTED BUTTONS / 28 OCTOBER 2026',x,872,8.7,'#7C8377',spacing=.6)
  text(c,p['title'],350,866,11.4,'#C0C5BE',align='center',maxw=635)
 else:
  text(c,f'{n:02d}',1384,864,10.5,'#B4BCB2',align='right')
  status='Product concept. Fictional data.'
  if p['layer']=='biology':status+=' Performance ranges shown are draft examples; clinical review pending.'
  elif p['layer']=='mind':status+=' Proposed collaboration and access model, subject to agreement with Maya.'
  elif p['id'] in ['centres','services','appointment','review','confirmed','booked-plan']:status+=' Example centre, services, availability and prices.'
  text(c,status,40,866,9,'#B4BCB2',maxw=1250)
 CHECKS.append(dict(id=p['id'],notes=notes,page=n));c.showPage()

def main():
 global H,W,LINKS,UI_TEXT
 for p in PAGES:
  H=650 if p['id'].startswith('coach') else 844;W=960 if H==650 else 390
  c=canvas.Canvas(str(TMP/f'{p["id"]}.pdf'),pagesize=(W,H),pageCompression=1);screen(c,p);c.save()
 print('Native screens created:',len(PAGES),flush=True)
 LINKS=True
 for fname,notes in [('IMULAB-Whole-App-Search-With-Notes.pdf',True),('IMULAB-Whole-App-Search-Screens.pdf',False)]:
  c=canvas.Canvas(str(OUT/fname),pagesize=(PW,PH),pageCompression=1);c.setTitle('IMULAB | Whole App | Search and Tinted Buttons'+(' | With Notes' if notes else ''));c.setAuthor('IMULAB');c.setSubject('Product concept with fictional data. Draft performance examples and proposed partner offers are labelled.')
  for n,p in enumerate(PAGES,1):sheet(c,p,n,notes)
  c.save();r=PdfReader(OUT/fname);assert len(r.pages)==len(PAGES) and len(r.outline)==len(PAGES)
  print(fname,round((OUT/fname).stat().st_size/1e6,2),'MB',flush=True)
 ids={p['id'] for p in PAGES};assert set(LINK_TARGETS)<=ids
 (ROOT/'source/pages.json').write_text(json.dumps([{k:v for k,v in p.items() if k!='draw'} for p in PAGES],indent=2))
 (ROOT/'source/checks.json').write_text(json.dumps(dict(pages=len(PAGES),links=len(LINK_TARGETS),checks=CHECKS,sources=SOURCES,notes='All measurements, intervals, services and prices are illustrative. Draft ranges retained under the user instruction.'),indent=2))
 (ROOT/'source/text-bounds.json').write_text(json.dumps(UI_TEXT,indent=2))
if __name__=='__main__':main()

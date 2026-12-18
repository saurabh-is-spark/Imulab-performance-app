from pathlib import Path
import json, math, shutil, subprocess, zipfile
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor, Color
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

ROOT = Path(__file__).resolve().parents[1]
PROJECT = ROOT.parents[1]
A = ROOT / "assets"
TMP = PROJECT / "tmp/pdfs/product-journey-v4"
OUT = PROJECT / "output/pdf/IMULAB-App-Screens-With-Notes.pdf"
POP = "/Users/christymarshall/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/override/pdftoppm"
W, H = 390, 780
PW, PH = 1600, 900
PAPER, INK, WHITE = "#F3F0E9", "#101210", "#F8F5EE"
MUTED, GOLD, LINE = "#B9BDB3", "#DFCBA6", "#363C34"
RED, BLUE, OLIVE, MIND = "#FF5049", "#75BCE7", "#B0BE78", "#C9C5D1"
CHECKS = []

for p in (A, TMP, OUT.parent, ROOT/"screens", ROOT/"pages"):
    p.mkdir(parents=True, exist_ok=True)
for weight in ("Regular", "Medium"):
    pdfmetrics.registerFont(TTFont(weight, str(A/f"Manrope-{weight}.ttf")))

def box(c, x, y, w, h, color, r=0, border=None, alpha=1):
    c.saveState()
    c.setFillColor(HexColor(color)); c.setFillAlpha(alpha)
    if border: c.setStrokeColor(HexColor(border)); c.setLineWidth(.7)
    fn = c.roundRect if r else c.rect
    if r: fn(x,H-y-h,w,h,r,fill=1,stroke=bool(border))
    else: fn(x,H-y-h,w,h,fill=1,stroke=bool(border))
    c.restoreState()

def text(c, value, x, y, size=15, color=WHITE, weight="Regular",
         leading=None, spacing=0, align="left", maxw=None):
    for i, s in enumerate(value.split("\n")):
        width=pdfmetrics.stringWidth(s, weight, size)+max(0,len(s)-1)*spacing
        if maxw and width>maxw+.2:
            raise ValueError(f"Text too wide: {s!r} ({width:.1f}>{maxw})")
        xx=x-(width/2 if align=="center" else width if align=="right" else 0)
        t=c.beginText(xx,H-y-size*.82-i*(leading or size*1.3))
        t.setFont(weight,size);t.setFillColor(HexColor(color));t.setCharSpace(spacing);t.textOut(s);c.drawText(t)

def para(c, value, x, y, w, size=15, color=WHITE, leading=None, weight="Regular"):
    leading=leading or size*1.45
    result=[]
    for paragraph in value.split("\n"):
        line=""
        for word in paragraph.split():
            candidate=(line+" "+word).strip()
            if pdfmetrics.stringWidth(candidate,weight,size)>w and line:
                result.append(line);line=word
            else:line=candidate
        result.append(line)
    text(c,"\n".join(result),x,y,size,color,weight,leading,maxw=w)
    return y+len(result)*leading

def line(c,x,y,x2,y2,color=LINE,width=.8,alpha=1):
    c.saveState();c.setStrokeColor(HexColor(color));c.setStrokeAlpha(alpha);c.setLineWidth(width)
    c.setLineCap(1);c.setLineJoin(1)
    c.line(x,H-y,x2,H-y2);c.restoreState()

def dot(c,x,y,r,color):
    c.setFillColor(HexColor(color));c.circle(x,H-y,r,fill=1,stroke=0)

def arrow(c,x,y,back=False,color=WHITE):
    s=-1 if back else 1
    line(c,x-s*4,y-5,x+s*2,y+1,color,1.4)
    line(c,x+s*2,y+4,x-s*4,y+10,color,1.4)

def image(c,path,x,y,w,h,r=0,fit="cover",anchor=.5):
    im=Image.open(path)
    ratio=(max if fit=="cover" else min)(w/im.width,h/im.height)
    iw,ih=im.width*ratio,im.height*ratio
    c.saveState()
    p=c.beginPath()
    if r:p.roundRect(x,H-y-h,w,h,r)
    else:p.rect(x,H-y-h,w,h)
    c.clipPath(p,stroke=0)
    c.drawImage(str(path),x+(w-iw)/2,H-y-h-(ih-h)*(1-anchor),iw,ih,mask="auto")
    c.restoreState()

def tag(c,s,x,y,color=GOLD,size=9.5):
    text(c,s.upper(),x,y,size,color,spacing=1.25)

def button(c,s,y=665,x=27,w=336,h=51,secondary=False,size=15):
    box(c,x,y,w,h,INK if secondary else WHITE,r=13,border="#60665B" if secondary else None)
    text(c,s,x+w/2,y+(h-size)/2-1,size,WHITE if secondary else INK,"Medium",align="center",maxw=w-28)

def icon(c,kind,x,y,size=22,color=WHITE):
    c.saveState();c.translate(x,H-y);c.scale(size/24,size/24)
    c.setStrokeColor(HexColor(color));c.setFillColor(HexColor(color))
    c.setLineWidth(1.65);c.setLineCap(1);c.setLineJoin(1)
    p=c.beginPath()
    if kind=="blood":
        p.moveTo(12,0);p.curveTo(8,-7,3,-11,3,-16);p.curveTo(3,-27,21,-27,21,-16);p.curveTo(21,-11,16,-7,12,0)
        c.drawPath(p,stroke=1);p=c.beginPath();p.moveTo(7,-15);p.curveTo(6,-20,11,-22,12,-22)
    elif kind=="recovery":
        p.moveTo(17,-1);p.curveTo(-5,-2,-4,-26,17,-25);p.curveTo(23,-24,25,-20,26,-17);p.curveTo(13,-21,7,-7,17,-1)
    elif kind=="training":
        p.moveTo(0,-14);p.lineTo(7,-14);p.lineTo(10,-3);p.lineTo(15,-26);p.lineTo(18,-14);p.lineTo(25,-14)
    elif kind=="nutrition":
        p.moveTo(2,-24);p.curveTo(0,-5,15,-1,25,-1);p.curveTo(26,-18,15,-27,4,-21);p.moveTo(0,-29);p.lineTo(19,-8)
    elif kind=="mind":
        p.moveTo(12,-2);p.curveTo(8,2,2,-2,4,-6);p.curveTo(-2,-7,-1,-14,3,-15)
        p.curveTo(-1,-20,3,-26,8,-23);p.curveTo(9,-27,12,-25,12,-23);p.lineTo(12,-2)
        p.moveTo(14,-2);p.curveTo(18,2,24,-2,22,-6);p.curveTo(28,-7,27,-14,23,-15)
        p.curveTo(27,-20,23,-26,18,-23);p.curveTo(17,-27,14,-25,14,-23);p.lineTo(14,-2)
        p.moveTo(4,-6);p.lineTo(8,-9);p.moveTo(3,-15);p.lineTo(8,-14)
        p.moveTo(22,-6);p.lineTo(18,-9);p.moveTo(23,-15);p.lineTo(18,-14)
    elif kind=="play":
        p.moveTo(5,-2);p.lineTo(22,-12);p.lineTo(5,-22);p.close()
    elif kind=="calendar":
        p.rect(2,-23,22,19);p.moveTo(2,-10);p.lineTo(24,-10)
        p.moveTo(7,0);p.lineTo(7,-7);p.moveTo(19,0);p.lineTo(19,-7)
    c.drawPath(p,stroke=1,fill=kind=="play");c.restoreState()

def status(c):
    text(c,"9:41",28,16,10.5,WHITE,"Medium")
    for i in range(4):
        box(c,303+i*3.6,25-(i+1)*2.3,2.3,(i+1)*2.3,WHITE,r=.8)
    box(c,326,18,21,9,INK,r=2,border=WHITE);box(c,328,20,16,5,WHITE,r=1);box(c,349,21,2,3,WHITE,r=.6)

def nav(c,active="Home",mental=False,partner=False):
    box(c,18,732,354,35,INK,r=13)
    names=["Practice","Explore","Live","Centre"] if mental else ["Home","Plan","Community","You"]
    for i,n in enumerate(names):
        x=58+i*91
        text(c,n,x,744,10.4,WHITE if n==active else MUTED,align="center")
        if n==active:line(c,x-12,764,x+12,764,GOLD,1.8)
    if partner:text(c,"Powered by IMULAB",195,647,8.5,MUTED,align="center")

def shell(c,back="Home",mental=False,active="Home",partner=False,knit=True):
    if mental and active=="Home":active="Practice"
    box(c,0,0,W,H,"#0D0F0D")
    if knit:
        image(c,A/"knit.png",0,0,W,H)
        box(c,0,0,W,H,"#000000",alpha=.25)
    box(c,18,83,354,636,INK,r=26)
    status(c)
    text(c,"DAVID LLOYD CLUBS" if partner else "IMULAB",28,53,13.2 if partner else 15,WHITE,spacing=2.6 if not partner else 1)
    arrow(c,34,105,True,MUTED);text(c,back,50,99,11.5,MUTED)
    nav(c,active,mental,partner)

def uirow(c,y,title,sub=None,category=None,color=GOLD,arrowed=True):
    if category:
        dot(c,35,y+7,3,color);tag(c,category,48,y,color,8.4)
        y+=23
    text(c,title,29,y,16,WHITE,"Medium",maxw=310)
    if sub: text(c,sub,29,y+26,12.2,MUTED,maxw=315)
    if arrowed:arrow(c,351,y+4,color=MUTED)

def home(c,partner=False):
    box(c,0,0,W,H,"#070807")
    image(c,A/"home-art.png",0,28,W,693,fit="contain")
    status(c)
    text(c,"DAVID LLOYD" if partner else "IMULAB",27,61,17,WHITE,spacing=3.7 if not partner else 1.3)
    if partner:text(c,"C L U B S",28,88,8.5,MUTED)
    data=[("BIOLOGY","blood",RED,213),("RECOVERY","recovery",BLUE,286),
          ("TRAINING","training",GOLD,357),("NUTRITION","nutrition",OLIVE,429),
          ("MENTAL\nPERFORMANCE","mind",MIND,503)]
    for name,kind,color,y in data:
        icon(c,kind,28,y-29,21,color)
        text(c,name,27,y+6,9.7,WHITE,"Medium",leading=13,spacing=.3)
        line(c,101,y,126,y,color,1.1);dot(c,127,y,2.5,color)
    box(c,25,658,340,56,"#191C18",r=28,border="#74786D",alpha=.91)
    text(c,"Your Performance Plan",47,679,17,WHITE,"Medium")
    arrow(c,345,680)
    if partner:text(c,"Powered by IMULAB",195,737,10,MUTED,align="center")

LINKS_ENABLED = False
LINK_CHECKS = []
AMBER = "#F0BA7B"
PANEL = "#1C231C"

def jump(c,target,x,y,w,h):
    if LINKS_ENABLED:
        c.linkRect("",target,(x,H-y-h,x+w,H-y),relative=1,thickness=0)
        LINK_CHECKS.append(target)

def cta(c,s,target,y=665,secondary=False):
    button(c,s,y,secondary=secondary,size=14)
    jump(c,target,27,y,336,51)

def pill(c,s,x,y,color=OLIVE,size=10):
    ww=pdfmetrics.stringWidth(s,"Medium",size)+20
    box(c,x,y,ww,22,PANEL,r=7,border="#444C3E")
    text(c,s,x+10,y+6,size,color,"Medium")

def top(c,layer,title,sub=None,color=GOLD,back="Home"):
    shell(c,back)
    tag(c,layer,29,142,color)
    text(c,title,29,169,31,weight="Medium",leading=38,maxw=334)
    bottom=169+len(title.split("\n"))*38
    if sub:text(c,sub,29,bottom+12,12.4,MUTED,maxw=331)
    return bottom+48

def reference_bar(c,x,y,w,lo,hi,val,domain):
    a,b=domain
    px=lambda v:x+(v-a)/(b-a)*w
    box(c,x,y,w,7,"#5D4439",r=3.5)
    box(c,px(lo),y,px(hi)-px(lo),7,"#8C9B73",r=3.5)
    line(c,px(val),y-8,px(val),y+15,WHITE,1.3)
    dot(c,px(val),y+3.5,4,WHITE)
    text(c,str(lo),px(lo),y+24,10.4,MUTED,align="center")
    text(c,str(hi),px(hi),y+24,10.4,MUTED,align="center")

def blood_results(c):
    top(c,"BIOLOGY / EXAMPLE RESULTS","Your blood results.","Sample collected 12 Oct 2026",RED)
    pill(c,"1 below lab interval",29,256,AMBER)
    text(c,"4 markers shown",361,262,11,MUTED,align="right")
    vals=[
        ("Ferritin","24","µg/L","Below lab interval 30-400",AMBER),
        ("Vitamin D","65","nmol/L","Within lab interval 50-150",OLIVE),
        ("Active B12","95.4","pmol/L","Above lab lower limit >37.5",OLIVE),
        ("Folate","6.8","µg/L","Above lab lower limit >3.0",OLIVE),
    ]
    for i,(name,value,unit,lab,col) in enumerate(vals):
        y=302+i*76
        text(c,name,29,y,16,weight="Medium")
        text(c,value,303,y,20,WHITE,"Medium",align="right")
        text(c,unit,303,y+25,10,MUTED,align="right")
        text(c,lab,29,y+29,11.4,col,maxw=250)
        arrow(c,351,y+4,color=MUTED)
        line(c,29,y+59,361,y+59)
    jump(c,"03-marker-detail",27,295,336,76)
    text(c,"Open original laboratory report",29,625,12.2,MUTED)
    cta(c,"View clinician review","04-result-trend")

def marker_detail(c):
    top(c,"BIOLOGY / BLOOD","Ferritin","Sample collected 12 Oct 2026",RED,"Blood results")
    text(c,"24",29,255,70,weight="Medium")
    text(c,"µg/L",119,295,18,MUTED)
    pill(c,"Below lab reference interval",29,342,AMBER)
    tag(c,"LAB REFERENCE INTERVAL",29,392,size=8.5)
    text(c,"30-400 µg/L",361,388,14,WHITE,"Medium",align="right")
    reference_bar(c,38,444,309,30,400,24,(0,450))
    text(c,"Below",29,501,10.5,AMBER)
    text(c,"Within lab interval",175,501,10.5,OLIVE,align="center")
    text(c,"Above",361,501,10.5,AMBER,align="right")
    line(c,29,536,361,536)
    para(c,"Ferritin reflects stored iron. A low result needs interpretation alongside your history and other blood tests.",29,558,327,14.2,MUTED,21)
    cta(c,"View trend and clinician review","04-result-trend")

def result_trend(c):
    top(c,"BIOLOGY / HISTORY","Ferritin over time","Same lab and method / µg/L",RED,"Ferritin")
    x0,x1,y0,y1=59,345,284,463
    scale=lambda v:y1-v/60*(y1-y0)
    for val in (0,30,60):
        yy=scale(val)
        line(c,x0,yy,x1,yy,"#3B4536",.8)
        text(c,str(val),45,yy-5,10,MUTED,align="right")
    yy=scale(30)
    c.saveState();c.setDash(3,3);line(c,x0,yy,x1,yy,AMBER,1);c.restoreState()
    text(c,"Dashed line: lower lab limit 30",x0,259,9.4,AMBER)
    xs=[74,202,331]; vals=[49,31,24]
    for i in range(2):line(c,xs[i],scale(vals[i]),xs[i+1],scale(vals[i+1]),WHITE,1.8)
    for xx,val,date in zip(xs,vals,["07 Jul","25 Aug","12 Oct"]):
        dot(c,xx,scale(val),4.5,WHITE if val>=30 else AMBER)
        text(c,str(val),xx,scale(val)+(13 if val<30 else -27),14,WHITE,"Medium",align="center")
        text(c,date,xx,482,10.5,MUTED,align="center")
    box(c,29,525,332,106,PANEL,r=13)
    tag(c,"CLINICIAN REVIEW / 13 OCT",44,541,size=8.5)
    para(c,"Your ferritin has fallen below this lab's interval. Arrange a clinical review to discuss the result.",44,565,301,13.2,WHITE,19)
    cta(c,"Add follow-up to my plan","13-connected-plan")

def methylation(c):
    top(c,"BIOLOGY / REPORT CONCEPT","Methylation\n& nutrients","Blood measurements + genetic context",RED,"Biology")
    tag(c,"BLOOD / 12 OCT 2026",29,302,size=9)
    for y,name,value,ref in [
        (336,"Active B12","95.4 pmol/L","Lab lower limit >37.5"),
        (405,"Folate","6.8 µg/L","Lab lower limit >3.0"),
        (474,"Homocysteine","11.2 µmol/L","Lab interval 5-15"),
    ]:
        text(c,name,29,y,15,weight="Medium")
        text(c,value,361,y,14,WHITE,"Medium",align="right")
        text(c,ref,29,y+26,11.5,MUTED)
        line(c,29,y+50,361,y+50)
    box(c,29,547,332,88,PANEL,r=12)
    tag(c,"GENETIC VARIANT / EXAMPLE",43,560,BLUE,8)
    text(c,"MTHFR C677T: C/T",43,582,16,weight="Medium")
    text(c,"One variant copy / not a nutrient level",43,610,10.8,MUTED)
    button(c,"Open report and clinical review",665,size=13.5)

def recovery(c):
    top(c,"RECOVERY","Your recovery.","Last night / 19-20 Oct",BLUE)
    dot(c,33,263,3,OLIVE)
    text(c,"Connected wearable / synced 07:32",44,256,11.8,MUTED)
    box(c,29,292,332,143,PANEL,r=14)
    tag(c,"SLEEP DURATION",46,312,BLUE,9)
    text(c,"6h 42m",44,346,44,weight="Medium")
    text(c,"Your 28-day average: 7h 20m",46,406,12,MUTED)
    for x,value,label,context in [(29,"55 bpm","Resting heart rate","Usual average 52"),(204,"48 ms","Nightly HRV","Usual band 50-62")]:
        text(c,value,x,465,26,weight="Medium")
        text(c,label,x,504,11.5,BLUE)
        text(c,context,x,527,10.5,MUTED)
    jump(c,"07-wearable-trend",197,453,165,96)
    line(c,29,565,361,565)
    text(c,"How do you feel?",29,585,17,weight="Medium")
    text(c,"Energy 3/5   /   Soreness: mild",29,615,12.8,MUTED)
    cta(c,"Open wearable trends","07-wearable-trend")

def wearable_trend(c):
    top(c,"RECOVERY / WEARABLES","Your HRV trend","Nightly RMSSD / milliseconds",BLUE,"Recovery")
    text(c,"48",29,253,52,weight="Medium")
    text(c,"ms",100,286,19,MUTED)
    text(c,"Latest night",361,290,12,MUTED,align="right")
    x0,x1,y0,y1=58,349,345,494
    sy=lambda v:y1-(v-40)/30*(y1-y0)
    box(c,x0,sy(62),x1-x0,sy(50)-sy(62),"#263B43",r=0)
    for val in (40,50,60,70):
        text(c,str(val),45,sy(val)-5,9.5,MUTED,align="right")
        line(c,x0,sy(val),x1,sy(val),"#3D4C4C",.55)
    vals=[54,52,None,49,51,46,48];xs=[x0+i*(x1-x0)/6 for i in range(7)]
    for i,v in enumerate(vals):
        if v is not None:
            if i and vals[i-1] is not None:line(c,xs[i-1],sy(vals[i-1]),xs[i],sy(v),BLUE,1.8)
            dot(c,xs[i],sy(v),3.3,BLUE)
        else:
            text(c,"No data",xs[i],sy(44),7.7,MUTED,align="center")
        text(c,str(14+i),xs[i],y1+16,9.5,MUTED,align="center")
    box(c,29,548,12,9,"#263B43")
    text(c,"Usual band 50-62 ms / prior 28 days",50,546,11,MUTED)
    text(c,"14-20 October / same wearable and method",29,576,10.9,MUTED)
    para(c,"This trend is context for your check-in, not a diagnosis or a training instruction.",29,606,324,12.2,MUTED,18)
    cta(c,"Add to coach check-in","14-member-progress")

def training(c):
    top(c,"TRAINING","Your training week.","Goal: your next 10K",GOLD)
    for i,(d,mode) in enumerate(zip(["M","T","W","T","F","S","S"],["S","R","-","I","S","R","L"])):
        x=29+i*48
        box(c,x,256,43,58,WHITE if i==1 else PANEL,r=9)
        text(c,d,x+21.5,266,11,INK if i==1 else MUTED,align="center")
        text(c,mode,x+21.5,291,11,INK if i==1 else WHITE,"Medium",align="center")
    tag(c,"TODAY / TUESDAY 20 OCT",29,350,size=9)
    text(c,"Easy aerobic run",29,382,27,weight="Medium")
    text(c,"35 minutes",29,423,20,GOLD)
    text(c,"Comfortable, conversational effort",29,457,12.5,MUTED)
    for y,dur,label in [(504,"5 min","Warm up"),(544,"25 min","Easy run"),(584,"5 min","Cool down")]:
        text(c,dur,29,y,13,GOLD,"Medium");text(c,label,121,y,14)
        line(c,29,y+27,361,y+27)
    text(c,"S strength / R run / I intervals / L long run",29,631,9.6,MUTED)
    button(c,"Open session and log effort",665,size=14)

def nutrition(c):
    top(c,"NUTRITION","Your nutrition plan.","Vegetarian / 10K training",OLIVE)
    box(c,29,254,332,102,PANEL,r=14)
    tag(c,"AGREED WITH YOUR PRACTITIONER",44,269,OLIVE,8)
    para(c,"Regular meals. Fuel around training.\nFood choices that fit your routine.",44,296,297,16,WHITE,24)
    for y,name,sub in [
        (393,"Today's meals","Breakfast, lunch, dinner and a session snack"),
        (468,"Why this plan?","Your goal, preferences and reviewed evidence"),
        (543,"Your results review","Ferritin follow-up remains with the clinician"),
    ]:
        text(c,name,29,y,17,weight="Medium")
        text(c,sub,29,y+29,11.2,MUTED,maxw=324)
        arrow(c,351,y+4,color=MUTED)
        line(c,29,y+57,361,y+57)
    jump(c,"10-food-day",27,385,336,70)
    text(c,"Book a nutrition consultation",29,628,12,OLIVE)
    jump(c,"17-choose-centre",27,620,336,28)
    cta(c,"Open today's meals","10-food-day")

def food_day(c):
    top(c,"NUTRITION / TODAY","Food for your day.","Your easy run is at 18:00",OLIVE,"Nutrition")
    meals=[
        ("08:00","BREAKFAST","Yoghurt, oats and berries","View portions and ingredients"),
        ("12:30","LUNCH","Lentil and roast vegetable bowl","With a citrus dressing"),
        ("16:30","BEFORE YOUR SESSION","Banana and toast","Adjust to appetite and timing"),
        ("19:15","DINNER","Tofu, rice and vegetables","Open recipe or choose a swap"),
    ]
    for i,(time,cat,title,sub) in enumerate(meals):
        y=262+i*91
        text(c,time,29,y,11.2,OLIVE,"Medium")
        tag(c,cat,86,y,size=7.9)
        text(c,title,29,y+26,15,weight="Medium",maxw=312)
        text(c,sub,29,y+51,11.4,MUTED)
        arrow(c,351,y+30,color=MUTED)
        line(c,29,y+75,361,y+75)
    text(c,"Swap meals / check ingredients and allergens",29,638,10.7,MUTED)
    button(c,"Add ingredients to shopping list",665,size=13.6)

def maya_compact(c):
    shell(c,"Mental performance",mental=True)
    tag(c,"MENTAL FITNESS",29,143)
    text(c,"Join Maya.",29,174,33,weight="Medium")
    image(c,A/"maya.jpg",29,226,332,183,r=15,anchor=.16)
    text(c,"Maya Raichoora",29,430,21,weight="Medium")
    text(c,"Visualisation coach / author of Visualise",29,464,11.4,MUTED)
    tag(c,"YOUR CURRENT PLAN INCLUDES",29,509,size=8.8)
    text(c,"Find your focus",29,538,18,weight="Medium")
    text(c,"Guided visualisation / 6 minutes",29,567,12,MUTED)
    cta(c,"Start your practice","12-mental-practice",599)
    text(c,"Upgrade your plan / race-preparation packs",29,677,11.4,GOLD)
    text(c,"Live sessions / find a coach",29,700,10.8,MUTED)
    jump(c,"17-choose-centre",27,694,336,24)

def mental_practice(c):
    shell(c,"Today's practice",mental=True)
    tag(c,"WITH MAYA RAICHOORA",29,145)
    text(c,"Find your focus.",29,181,30,weight="Medium")
    text(c,"Guided visualisation / 6 minutes",29,232,13,MUTED)
    for i in range(53):
        hh=10+(max(0,math.sin(math.pi*i/52))**.8)*(23+24*abs(math.sin(i*.69)))
        line(c,37+i*6.1,369-hh/2,37+i*6.1,369+hh/2,WHITE if i<21 else "#66705F",1.8)
    line(c,29,443,361,443,"#565F50",2);line(c,29,443,156,443,GOLD,2)
    dot(c,156,443,3.5,GOLD)
    text(c,"02:18",29,460,11.5,MUTED);text(c,"06:00",361,460,11.5,MUTED,align="right")
    dot(c,195,556,35,WHITE)
    box(c,185,544,6,24,INK,r=1.4);box(c,199,544,6,24,INK,r=1.4)
    text(c,"-15 sec",91,551,12,MUTED,align="center");text(c,"+15 sec",299,551,12,MUTED,align="center")
    text(c,"Read transcript",195,636,13,WHITE,align="center")
    text(c,"Save to my Performance Plan",195,689,12,GOLD,align="center")
    jump(c,"13-connected-plan",27,673,336,34)

def connected_plan(c):
    shell(c,"Your performance",active="Plan")
    text(c,"Your plan.",29,144,34,weight="Medium")
    text(c,"Tuesday 20 October",29,194,13,MUTED)
    items=[
        ("BIOLOGY","Arrange your results review","Ferritin / clinician follow-up",RED,"04-result-trend"),
        ("TRAINING","Your easy run","18:00 / 35 minutes",GOLD,"08-training"),
        ("NUTRITION","Today's meals","Your food and training, together",OLIVE,"10-food-day"),
        ("MENTAL FITNESS","Find your focus","6 minutes with Maya",MIND,"12-mental-practice"),
        ("RECOVERY","Evening check-in","Energy, soreness and sleep routine",BLUE,"06-recovery"),
    ]
    for i,(cat,title,sub,col,target) in enumerate(items):
        y=242+i*76
        uirow(c,y,title,sub,cat,col)
        line(c,29,y+68,361,y+68)
        jump(c,target,27,y,336,69)
    cta(c,"Book a Performance Centre","17-choose-centre")

def checkmark(c,x,y,color=OLIVE):
    line(c,x,y+6,x+5,y+11,color,1.6);line(c,x+5,y+11,x+15,y,color,1.6)

def member_progress(c):
    shell(c,"Your performance",active="You")
    text(c,"Your progress.",29,143,32,weight="Medium")
    text(c,"Last week / 13-19 October",29,192,12.7,MUTED)
    for i,(num,title,sub) in enumerate([("3/4","Training sessions","One session moved"),("4","Mental practices","Short sessions completed"),("5/7","Daily check-ins","Your own reflections")]):
        y=252+i*83
        text(c,num,29,y,30,weight="Medium")
        text(c,title,117,y+2,16,weight="Medium")
        text(c,sub,117,y+30,11.5,MUTED)
        line(c,29,y+64,361,y+64)
    tag(c,"SHARED WITH JORDAN / YOUR COACH",29,527,size=8.3)
    for y,name,state,col in [(560,"Wearable summaries","On",OLIVE),(590,"Blood results and review","On",OLIVE),(620,"Mental-fitness activity","Off",MUTED)]:
        text(c,name,29,y,12.6);text(c,state,361,y,12.1,col,"Medium",align="right")
    button(c,"Review my sharing permissions",665,size=13.5)

def coach_base(c,active):
    box(c,0,0,960,650,"#101510")
    text(c,"IMULAB",34,28,17,spacing=4)
    text(c,"Coach workspace",924,31,13,MUTED,align="right")
    line(c,34,72,924,72)
    text(c,"Alex Morgan",34,101,34,weight="Medium")
    text(c,"10K goal / member since July",34,152,14,MUTED)
    pill(c,"Shared with consent",745,103,OLIVE)
    for x,n in [(34,"Overview"),(166,"Evidence"),(292,"Plan"),(375,"Check-ins")]:
        text(c,n,x,199,14,WHITE if n==active else MUTED,"Medium" if n==active else "Regular")
        if n==active:line(c,x,224,x+pdfmetrics.stringWidth(n,"Regular",14),224,GOLD,2)

def coach_client(c):
    coach_base(c,"Overview")
    for x,val,lab in [(34,"3/4","Sessions completed"),(343,"3/5","Latest energy check-in"),(651,"6h 42m","Last night's sleep")]:
        text(c,val,x,258,33,weight="Medium");text(c,lab,x,306,13,MUTED)
    for x,period in [(34,"13-19 Oct"),(343,"Reported 20 Oct"),(651,"Night ending 20 Oct")]:
        text(c,period,x,329,9.5,MUTED)
    line(c,34,345,924,345)
    tag(c,"FOR YOUR NEXT CONVERSATION",34,374,size=10)
    text(c,"Check how today's run feels.",34,408,24,weight="Medium")
    para(c,"Alex reported lower energy. Review the planned effort together before changing the session.",34,452,461,17,MUTED,25)
    box(c,550,375,374,177,PANEL,r=15)
    tag(c,"SHARED CLINICAL REVIEW",569,396,RED,9)
    text(c,"Ferritin / 24 µg/L",569,428,22,weight="Medium")
    para(c,"Clinician follow-up requested.\nThe clinical team retains the review.",569,469,334,14,MUTED,22)
    text(c,"Mental activity: not shared",569,526,11,MUTED)
    line(c,34,582,924,582)
    text(c,"Source dates and sharing scope remain visible.",34,607,12,MUTED)
    box(c,664,597,260,33,WHITE,r=8)
    text(c,"Review today's plan",794,607,12,INK,"Medium",align="center")
    jump(c,"16-coach-plan",664,597,260,33)

def coach_plan(c):
    coach_base(c,"Plan")
    tag(c,"PROPOSED CHANGE / TUE 20 OCT",34,258,size=10)
    for x,lab,title,sub,col in [
        (34,"CURRENT AGREED SESSION","35-minute easy run","Warm-up / easy run / cool-down",MUTED),
        (505,"PROPOSED SESSION","25-minute easy run","Keep effort conversational",GOLD),
    ]:
        box(c,x,293,419,130,PANEL,r=14,border="#505C43" if x==505 else None)
        tag(c,lab,x+20,313,col,8.5)
        text(c,title,x+20,349,24,weight="Medium",maxw=379)
        text(c,sub,x+20,389,13,MUTED)
    tag(c,"MESSAGE TO ALEX",34,460,size=9)
    para(c,"You reported lower energy. Let's agree a shorter session if that feels right today. Your clinical review remains separate.",34,493,598,17,WHITE,26)
    box(c,700,465,224,99,"#232A1F",r=13)
    text(c,"Not sent yet",718,485,17,weight="Medium")
    text(c,"Alex can accept or reply.",718,519,12,MUTED)
    line(c,34,585,924,585)
    text(c,"Current plan stays active until a change is agreed.",34,612,12,MUTED)
    box(c,681,599,243,35,WHITE,r=8)
    text(c,"Send proposal to Alex",802.5,610,12,INK,"Medium",align="center")

def booking_header(c,title,sub,step,back):
    shell(c,back,active="Plan")
    tag(c,"PERFORMANCE CENTRES",29,142,size=9)
    text(c,title,29,173,30,weight="Medium",maxw=333)
    text(c,sub,29,221,12,MUTED,maxw=331)
    for i in range(5):
        box(c,29+i*68,253,60,3,OLIVE if i<step else "#3A4434",r=1.5)
    text(c,f"Step {step} of 5",361,270,9,MUTED,align="right")

def choose_centre(c):
    booking_header(c,"Find your centre.","Search a location and compare services",1,"Your plan")
    box(c,29,308,332,49,PANEL,r=11,border="#55604A")
    text(c,"London",46,324,16,weight="Medium")
    text(c,"Change",344,327,11,GOLD,align="right")
    pill(c,"All services",29,378,WHITE);pill(c,"Blood tests",146,378,OLIVE)
    box(c,29,425,332,143,PANEL,r=14,border="#8B9B75")
    tag(c,"SELECTED / EXAMPLE CENTRE",45,442,OLIVE,8)
    text(c,"IMULAB London",45,470,23,weight="Medium")
    text(c,"City of London / view location",45,507,12,MUTED)
    text(c,"Testing / nutrition / coaching",45,534,11.5,MUTED)
    text(c,"Next blood-test slot: Wed 28 Oct, 09:30",29,594,11.6,WHITE)
    text(c,"Online consultations are also available.",29,627,11.4,MUTED)
    cta(c,"View services at this centre","18-choose-service")

def choose_service(c):
    booking_header(c,"Choose a service.","IMULAB London / City of London",2,"Find your centre")
    box(c,29,309,332,152,PANEL,r=14,border="#8B9B75")
    tag(c,"SELECTED / BLOOD TEST",45,327,RED,8.6)
    text(c,"Performance blood test",45,355,20,weight="Medium",maxw=300)
    text(c,"£95",45,389,26,weight="Medium")
    text(c,"20-minute collection",122,402,11,MUTED)
    text(c,"Laboratory panel + clinician report",45,436,11.4,MUTED)
    for y,title,price in [(486,"Nutrition consultation","£65"),(533,"Mental fitness coaching","£75"),(580,"Performance assessment","£85")]:
        text(c,title,29,y,13.5,weight="Medium")
        text(c,price,361,y,13.5,GOLD,align="right")
        line(c,29,y+28,361,y+28)
    text(c,"Illustrative prices / view details and preparation",29,630,10.2,MUTED)
    cta(c,"Choose an appointment","19-appointment")

def appointment(c):
    booking_header(c,"Choose your time.","Performance blood test / 20 minutes",3,"Centre services")
    tag(c,"OCTOBER 2026",29,308,size=9)
    dates=[("MON","26"),("TUE","27"),("WED","28"),("THU","29"),("FRI","30")]
    for i,(d,n) in enumerate(dates):
        x=29+i*68
        box(c,x,339,60,69,WHITE if i==2 else PANEL,r=10)
        text(c,d,x+30,352,8.5,INK if i==2 else MUTED,align="center")
        text(c,n,x+30,375,20,INK if i==2 else WHITE,"Medium",align="center")
    tag(c,"WEDNESDAY 28 OCTOBER",29,442,size=8.9)
    for i,time in enumerate(["09:30","10:00","11:30"]):
        x=29+i*115
        box(c,x,471,102,45,WHITE if i==0 else PANEL,r=9,border=None if i==0 else "#4A5543")
        text(c,time,x+51,485,16,INK if i==0 else WHITE,"Medium",align="center")
    text(c,"Local time: Europe/London (GMT)",29,544,11.4,MUTED)
    line(c,29,575,361,575)
    text(c,"IMULAB London",29,599,16,weight="Medium")
    text(c,"Collection with the clinical team",29,628,11.8,MUTED)
    cta(c,"Review booking","20-booking-review")

def booking_review(c):
    booking_header(c,"Review your booking.","Check the details before confirming",4,"Choose your time")
    text(c,"Performance blood test",29,310,20,weight="Medium")
    text(c,"IMULAB London / City of London",29,345,12.2,MUTED)
    text(c,"Wed 28 Oct / 09:30-09:50 GMT",29,374,14,weight="Medium")
    text(c,"Collection with the clinical team",29,404,11.8,MUTED)
    line(c,29,439,361,439)
    text(c,"Service, collection and lab review",29,460,12.5,MUTED)
    text(c,"Total to pay",29,493,17,weight="Medium")
    text(c,"£95",361,486,30,WHITE,"Medium",align="right")
    text(c,"Pay by card / select payment method",29,538,12,MUTED)
    line(c,29,565,361,565)
    para(c,"Example terms: cancel up to 24 hours before for a full refund. After that, no refund.",29,586,325,11.8,MUTED,18)
    text(c,"Coach data sharing is managed separately.",29,638,10.4,MUTED)
    cta(c,"Confirm booking and pay £95","21-booking-confirmed")

def booking_confirmed(c):
    booking_header(c,"You're booked.","Your appointment is in your plan",5,"Your booking")
    dot(c,195,343,25,"#2F3F28");checkmark(c,187,338,OLIVE)
    text(c,"Performance blood test",195,397,23,WHITE,"Medium",align="center")
    text(c,"Wednesday 28 October",195,439,16,WHITE,align="center")
    text(c,"09:30-09:50 GMT / IMULAB London",195,468,12.8,MUTED,align="center")
    text(c,"£95 paid / example booking IMU-1028",195,497,11,OLIVE,align="center")
    for y,title in [(547,"Directions and preparation"),(587,"Add to calendar"),(627,"Manage booking")]:
        text(c,title,29,y,13.3,weight="Medium")
        arrow(c,351,y+1,color=MUTED)
        if y<627:line(c,29,y+27,361,y+27)
    cta(c,"Return to my Performance Plan","22-plan-with-booking")

def plan_with_booking(c):
    shell(c,"Your performance",active="Plan")
    text(c,"Your plan.",29,144,34,weight="Medium")
    text(c,"Upcoming / Wednesday 28 October",29,195,12.7,MUTED)
    box(c,29,250,332,166,PANEL,r=15,border="#7C8B6A")
    tag(c,"CONFIRMED / PERFORMANCE CENTRE",45,269,OLIVE,8)
    text(c,"Performance blood test",45,301,20,weight="Medium")
    text(c,"09:30-09:50 GMT",45,340,16,GOLD)
    text(c,"IMULAB London / City of London",45,371,12,MUTED)
    arrow(c,341,344,color=WHITE)
    jump(c,"21-booking-confirmed",29,250,332,166)
    uirow(c,454,"Your meals for the day","Open your food plan","NUTRITION",OLIVE)
    line(c,29,527,361,527)
    uirow(c,552,"Find your focus","An included practice with Maya","MENTAL FITNESS",MIND)
    jump(c,"10-food-day",27,449,336,77)
    jump(c,"12-mental-practice",27,548,336,77)
    cta(c,"Open Biology and my reports","02-blood-results")

PAGES=json.loads((ROOT/"source/pages.json").read_text())

def draw_content(c,info):
    globals()[info["screen"]](c)
    if info["screen"]=="home":
        for target,y in [("02-blood-results",213),("06-recovery",286),("08-training",357),("09-nutrition",429),("11-maya",503)]:
            jump(c,target,24,y-28,341,72)
        jump(c,"13-connected-plan",25,658,340,56)
    elif info["screen"] not in ("coach_client","coach_plan"):
        previous={
            "marker_detail":"02-blood-results","result_trend":"02-blood-results",
            "methylation":"02-blood-results","wearable_trend":"06-recovery",
            "food_day":"09-nutrition","mental_practice":"11-maya",
            "choose_centre":"13-connected-plan","choose_service":"17-choose-centre",
            "appointment":"18-choose-service","booking_review":"19-appointment",
            "booking_confirmed":"20-booking-review",
        }
        jump(c,previous.get(info["screen"],"01-home"),27,95,180,27)
        if info["screen"] in ("maya_compact","mental_practice"):
            jump(c,"11-maya",22,732,77,35)
            jump(c,"17-choose-centre",291,732,77,35)
        else:
            jump(c,"01-home",22,732,77,35)
            jump(c,"13-connected-plan",113,732,77,35)
            jump(c,"14-member-progress",291,732,77,35)

def draw_screen(info,target):
    global H
    tablet=info["screen"].startswith("coach_")
    H=650 if tablet else 780
    c=canvas.Canvas(str(target),pagesize=(960 if tablet else W,H))
    c.setTitle(info["title"].replace("\n"," "))
    draw_content(c,info);c.save();H=780

def device(c,info,standalone=False):
    global H
    H=PH
    tablet=info["screen"].startswith("coach_")
    sx,sy,sw,sh,rad=(46,235,648,438.75,24) if tablet else (165,52,390,780,41)
    if standalone:
        sx,sy,sw,sh,rad=(235,67.45,1130,765.1,40) if tablet else (605,52,390,780,41)
    for i in range(16,0,-1):
        box(c,sx-i*.9,sy+i*.55,sw+i*1.8,sh+i*.9,"#000000",r=rad+i,alpha=.022)
    box(c,sx-9,sy-10,sw+18,sh+20,"#42473F",r=rad+9,border="#85897E")
    box(c,sx-6,sy-7,sw+12,sh+14,"#080A08",r=rad+6)
    box(c,sx-11,sy+122,2.5,58,"#74796F",r=1)
    box(c,sx+sw+8,sy+167,2.2,70,"#5D6358",r=1)
    c.saveState()
    clip=c.beginPath();clip.roundRect(sx,PH-sy-sh,sw,sh,rad);c.clipPath(clip,stroke=0)
    c.translate(sx,PH-sy-sh)
    logical_w,logical_h=(960,650) if tablet else (390,780)
    c.scale(sw/logical_w,sh/logical_h);H=logical_h
    draw_content(c,info);c.restoreState();H=PH
    if not tablet:
        box(c,sx+158,sy+11,74,20,"#000000",r=10)
        dot(c,sx+219,sy+21,2.2,"#102338")
        box(c,sx+141,sy+772,108,3.5,WHITE,r=2)
    H=780

def page(c,info,n):
    global H
    H=PH
    c.bookmarkPage(info["id"])
    c.addOutlineEntry(f'{n:02d}  {info["screen_caption"]}',info["id"],0)
    box(c,0,0,PW,PH,PAPER);box(c,0,0,720,PH,"#111610")
    line(c,720,0,720,900,"#CCCFC2",.8)
    device(c,info);H=PH;x=798
    text(c,"IMULAB",x,55,23,"#222A20",spacing=5.5)
    text(c,f"{n:02d} / {len(PAGES):02d}",1518,64,12,"#697162",align="right")
    tag(c,info["section"],x,128,"#64734D",11)
    text(c,info["title"],x,165,44,"#172015","Medium",leading=53,maxw=720)
    y=165+53*len(info["title"].split("\n"))+24
    y=para(c,info["intro"],x,y,697,21,"#404A3A",31)+31
    line(c,x,y,1518,y,"#CDD1C2",.8);y+=30
    for i,(title,body) in enumerate(info["notes"],1):
        text(c,f"{i:02d}",x,y+2,11,"#75845E","Medium")
        text(c,title,x+43,y,19,"#1C2818","Medium",maxw=654)
        y=para(c,body,x+43,y+31,647,17,"#4D5747",25)+24
    if y>774:raise ValueError(f"Page overflow {info['id']}: {y}")
    line(c,x,792,1518,792,"#CDD1C2",.8)
    para(c,info["status"],x,809,704,11.7,"#697260",17)
    if info.get("source"):
        title,url=info["source"]
        text(c,title,x,861,10.5,"#51623E")
        ww=pdfmetrics.stringWidth(title,"Regular",10.5)
        c.linkURL(url,(x,PH-875,x+ww,PH-856),relative=0)
    else:text(c,"IMULAB / PRODUCT JOURNEY",x,863,9,"#79816F",spacing=1.3)
    text(c,info["screen_caption"],360,867,12,"#AEB8A2",align="center",maxw=690)
    CHECKS.append(dict(page=n,screen=info["id"],notes_bottom=round(y,2),within_bounds=y<=774))
    c.showPage();H=780

def main():
    global LINKS_ENABLED
    for info in PAGES:
        p=TMP/f'{info["id"]}.pdf';draw_screen(info,p)
        subprocess.run([POP,"-r","216","-png","-singlefile",str(p),str(ROOT/"screens"/info["id"])],check=True)
    LINKS_ENABLED=True
    c=canvas.Canvas(str(OUT),pagesize=(PW,PH),pageCompression=1)
    c.setTitle("IMULAB | The Product Journey")
    c.setAuthor("IMULAB")
    c.setSubject("Five layers, one shared performance plan, and a complete centre-booking journey. Product concepts with fictional data.")
    for n,info in enumerate(PAGES,1):page(c,info,n)
    c.save()
    subprocess.run([POP,"-r","172.8","-jpeg","-jpegopt","quality=96,optimize=y",str(OUT),str(TMP/"page")],check=True)
    for n,info in enumerate(PAGES,1):
        shutil.copy2(TMP/f"page-{n:02d}.jpg",ROOT/"pages"/f'{info["id"]}.jpg')
    (ROOT/"source/layout-checks.json").write_text(json.dumps(CHECKS,indent=2))
    (ROOT/"source/internal-links.json").write_text(json.dumps(LINK_CHECKS,indent=2))
    print(json.dumps({"pdf":str(OUT),"pages":len(PAGES),"links":len(LINK_CHECKS),"size_mb":round(OUT.stat().st_size/1048576,2)},indent=2))

exec((ROOT/"source/refine.py").read_text())

if __name__=="__main__":main()


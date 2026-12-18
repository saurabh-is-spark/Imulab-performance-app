"""Revision 4: layer material continuity, concise UI, independent range bands."""
CURRENT_LAYER = 'connected'
LAYER_COLORS = {'biology':RED,'recovery':BLUE,'training':GOLD,'nutrition':OLIVE,'knit':MIND,'connected':GOLD}

def shell(c,back="Home",mental=False,active="Home",partner=False,knit=True):
    if mental and active=='Home':active='Practice'
    key=CURRENT_LAYER
    box(c,0,0,W,H,'#080A09')
    # Native layout placement preserves the coloured peripheral edge on a tall phone.
    if knit:c.drawImage(str(A/f'{key}.png'),0,0,W,H,mask='auto')
    box(c,0,0,W,42,'#000000',alpha=.52)
    box(c,18,127,354,591,'#0B0E0C',r=23,alpha=.95)
    box(c,22,46,143,34,'#080B09',r=9,alpha=.88)
    status(c)
    text(c,'IMULAB',34,56,14,WHITE,spacing=3.2)
    box(c,23,92,145,29,'#080B09',r=10,alpha=.88)
    arrow(c,35,101,True,MUTED);text(c,back,51,98,11,MUTED,maxw=115)
    nav(c,active,mental,partner)

def top(c,layer,title,sub=None,color=GOLD,back='Home'):
    shell(c,back)
    tag(c,layer,29,145,color,size=8.5)
    text(c,title.rstrip('.'),29,175,30,weight='Medium',leading=36,maxw=332)
    bottom=175+len(title.split('\n'))*36
    if sub:text(c,sub,29,bottom+10,11.4,MUTED,maxw=331)
    return bottom+43

def comparison_band(c,x,y,w,domain,standard,performance,value,h=6):
    lo,hi=domain
    px=lambda v:x+max(0,min(1,(v-lo)/(hi-lo)))*w
    for yy in (y,y+14):box(c,x,yy,w,h,'#242A27',r=2)
    box(c,px(standard[0]),y,px(standard[1])-px(standard[0]),h,'#87938E',r=2)
    if performance:
        box(c,px(performance[0]),y+14,px(performance[1])-px(performance[0]),h,GOLD,r=2)
    line(c,px(value),y-4,px(value),y+14+h+4,WHITE,1.2)
    dot(c,px(value),y-4,2.2,WHITE)

def blood_results(c):
    top(c,'BIOLOGY / BLOOD','Blood results','12 Oct 2026 / 4 markers shown',RED)
    box(c,29,255,12,5,'#87938E',r=2);text(c,'Standard',47,252,10,MUTED)
    box(c,127,255,12,5,GOLD,r=2);text(c,'Performance*',145,252,10,GOLD)
    for i,(name,val,unit,std,perf,domain,st,pt) in enumerate([
        ('Ferritin',24,'µg/L',(30,400),(50,150),(0,450),'Below','Below*'),
        ('Vitamin D',65,'nmol/L',(50,150),(90,120),(0,180),'Within','Below*'),
        ('Folate',6.8,'µg/L',(3,25),(10,20),(0,25),'Within','Below*'),
    ]):
        y=288+i*91
        text(c,name,29,y,17,weight='Medium')
        text(c,str(val),332,y-5,28,WHITE,'Medium',align='right')
        text(c,unit,332,y+28,10,MUTED,align='right')
        arrow(c,353,y+3,color=MUTED)
        comparison_band(c,29,y+34,171,domain,std,perf,val)
        if name=='Folate':
            line(c,201,y+33,205,y+37,'#87938E',1.2);line(c,205,y+37,201,y+41,'#87938E',1.2)
        text(c,st,215,y+32,9.5,AMBER if st=='Below' else MUTED)
        text(c,pt,215,y+47,9.5,GOLD)
        line(c,29,y+73,361,y+73)
    text(c,'Active B12',29,563,16,weight='Medium')
    text(c,'95.4',332,558,25,WHITE,'Medium',align='right')
    text(c,'pmol/L',332,587,10,MUTED,align='right')
    text(c,'Within standard / >37.5 pmol/L',29,591,10.5,MUTED)
    text(c,'Performance range not applied',29,611,10.2,MUTED)
    text(c,'*Draft performance ranges / clinical review pending',29,643,9.5,GOLD)
    jump(c,'03-marker-detail',27,373,336,86)
    jump(c,'04-result-trend',27,283,336,86)
    jump(c,'05-methylation',27,464,336,80)
    cta(c,'Explore Vitamin D','03-marker-detail')

def marker_detail(c):
    top(c,'BIOLOGY / MARKER DETAIL','Vitamin D','25-OH vitamin D / 12 Oct 2026',RED,'Blood results')
    text(c,'65',27,254,76,weight='Medium')
    text(c,'nmol/L',140,307,17,MUTED)
    dot(c,33,355,3.2,'#A6B9AA');text(c,'Within standard reference range',45,348,12.2,WHITE)
    line(c,29,381,361,381)
    x,w=39,310
    px=lambda v:x+v/180*w
    for label,y,band,col,range_text in [
        ('STANDARD REFERENCE',404,(50,150),'#87938E','50-150'),
        ('IMULAB PERFORMANCE*',479,(90,120),GOLD,'90-120'),
    ]:
        tag(c,label,29,y,col,8.5)
        text(c,range_text,361,y-3,14,WHITE,'Medium',align='right')
        yy=y+30
        box(c,x,yy,w,9,'#262D29',r=3)
        for tick in (0,30,60,90,120,150,180):line(c,px(tick),yy+13,px(tick),yy+16,'#5D6860',.65)
        box(c,px(band[0]),yy,px(band[1])-px(band[0]),9,col,r=3)
        line(c,px(65),yy-8,px(65),yy+16,WHITE,1.5);dot(c,px(65),yy-8,3,WHITE)
    for v in (0,60,120,180):text(c,str(v),px(v),537,9,MUTED,align='center')
    text(c,'Below performance example',29,569,13,GOLD,'Medium')
    text(c,'*Draft / clinical review pending',29,594,10.5,GOLD)
    text(c,'Why this range?',29,630,12.5,WHITE)
    text(c,'Evidence + context',361,631,10.5,MUTED,align='right')
    cta(c,'View blood trends','04-result-trend')

def result_trend(c):
    top(c,'BIOLOGY / TRENDS','Ferritin','Same lab + method / µg/L',RED,'Blood results')
    text(c,'24',27,254,61,weight='Medium')
    text(c,'µg/L',111,296,16,MUTED)
    text(c,'49 → 24',360,278,19,WHITE,'Medium',align='right')
    text(c,'07 Jul - 12 Oct',360,309,10.5,MUTED,align='right')
    x0,x1,y0,y1=59,348,358,503
    sy=lambda v:y1-v/60*(y1-y0)
    for v in (0,15,30,45,60):
        line(c,x0,sy(v),x1,sy(v),'#343D36',.55)
        text(c,str(v),45,sy(v)-4,9,MUTED,align='right')
    for v,col in [(30,'#87938E'),(50,GOLD)]:
        c.saveState();c.setDash(3,3);line(c,x0,sy(v),x1,sy(v),col,1.2);c.restoreState()
    xs=[70,203,338];vs=[49,31,24]
    for i in range(2):line(c,xs[i],sy(vs[i]),xs[i+1],sy(vs[i+1]),WHITE,2)
    for xx,v,d in zip(xs,vs,['07 Jul','25 Aug','12 Oct']):
        dot(c,xx,sy(v),4,WHITE)
        label_y=sy(v)+(10 if v<30 else -23)
        box(c,xx-13,label_y-2,26,17,'#0B0E0C',r=3)
        text(c,str(v),xx,label_y,12,WHITE,'Medium',align='center')
        text(c,d,xx,518,10,MUTED,align='center')
    text(c,'Lower limits shown: standard 30 / performance 50*',29,546,9.7,MUTED)
    text(c,'Standard 30-400   /   Performance 50-150*',29,572,11,WHITE)
    text(c,'*Draft performance range',29,594,9.8,GOLD)
    text(c,'Clinician review requested',29,631,13,AMBER,'Medium')
    cta(c,'Add results review to my plan','13-connected-plan')

def methylation(c):
    top(c,'BIOLOGY / METHYLATION CONCEPT','Nutrient pathways','Blood measurements + genetic context',RED,'Biology')
    tag(c,'MEASURED IN BLOOD / 12 OCT',29,258,RED,8)
    data=[('Active B12','95.4','pmol/L','Standard >37.5','Performance not applied'),
          ('Folate','6.8','µg/L','Standard >3.0','Performance 10-20*'),
          ('Homocysteine','11.2','µmol/L','Standard 5-15','Performance not applied')]
    for i,(name,value,unit,std,perf) in enumerate(data):
        y=288+i*85
        text(c,name,29,y,15,weight='Medium');text(c,value,360,y-4,24,WHITE,'Medium',align='right')
        text(c,std,29,y+26,11,MUTED);text(c,unit,360,y+27,10,MUTED,align='right')
        text(c,perf,29,y+46,10.3,GOLD if i==1 else MUTED)
        line(c,29,y+69,361,y+69)
    tag(c,'GENETIC CONTEXT / EXAMPLE',29,558,BLUE,8)
    text(c,'MTHFR C677T',29,583,17,weight='Medium')
    text(c,'C/T',361,579,25,WHITE,'Medium',align='right')
    text(c,'Variant result / not a nutrient measurement',29,614,10.6,MUTED)
    text(c,'*Draft performance range / clinical review pending',29,642,9.4,GOLD)
    button(c,'Open report + clinical review',665,size=14)

def recovery(c):
    top(c,'RECOVERY / WEARABLES','Last night','19-20 Oct / synced 07:32',BLUE)
    tag(c,'SLEEP',29,258,BLUE,9)
    text(c,'6h 42m',27,286,48,weight='Medium')
    text(c,'28-day average 7h 20m',29,345,11.5,MUTED)
    text(c,'14-20 October / hours',29,376,9.3,MUTED)
    text(c,'0-9h scale',361,376,9.3,MUTED,align='right')
    data=[6.9,7.4,6.6,7.2,7.0,6.8,6.7]
    for i,v in enumerate(data):
        x=35+i*47
        box(c,x,390,27,63,'#202C30',r=4)
        hh=v/9*63;box(c,x,453-hh,27,hh,BLUE if i==6 else '#385C6D',r=4)
        text(c,str(14+i),x+13.5,463,9,MUTED,align='center')
    c.saveState();c.setDash(2,3);line(c,29,453-(7+20/60)/9*63,361,453-(7+20/60)/9*63,'#92A7AD',.7);c.restoreState()
    line(c,29,495,361,495)
    for x,value,unit,label,base in [(29,'55','bpm','Resting heart rate','Usual 52 bpm'),(208,'48','ms','Nightly HRV','Usual 50-62 ms')]:
        text(c,value,x,518,32,weight='Medium');text(c,unit,x+49,539,11,MUTED)
        text(c,label,x,562,11,BLUE);text(c,base,x,584,10.4,MUTED)
    jump(c,'07-wearable-trend',202,509,160,94)
    text(c,'Your check-in',29,627,12,WHITE);text(c,'Energy 3/5',361,627,12,BLUE,'Medium',align='right')
    cta(c,'Explore wearable trends','07-wearable-trend')

def wearable_trend(c):
    top(c,'RECOVERY / HRV','Heart-rate variability','Nightly RMSSD / same wearable',BLUE,'Recovery')
    text(c,'48',27,255,63,weight='Medium');text(c,'ms',113,296,17,MUTED)
    text(c,'Latest night',361,305,11,MUTED,align='right')
    x0,x1,y0,y1=57,348,357,511
    sy=lambda v:y1-(v-40)/30*(y1-y0)
    box(c,x0,sy(62),x1-x0,sy(50)-sy(62),'#1E3743')
    for val in (40,50,60,70):
        text(c,str(val),44,sy(val)-5,9.5,MUTED,align='right')
        line(c,x0,sy(val),x1,sy(val),'#3C4C4E',.55)
    vals=[54,52,None,49,51,46,48];xs=[x0+i*(x1-x0)/6 for i in range(7)]
    for i,v in enumerate(vals):
        if v is not None:
            if i and vals[i-1] is not None:line(c,xs[i-1],sy(vals[i-1]),xs[i],sy(v),BLUE,2)
            dot(c,xs[i],sy(v),3.5,BLUE)
        else:text(c,'No data',xs[i],sy(44),8,MUTED,align='center')
        text(c,str(14+i),xs[i],y1+16,10,MUTED,align='center')
    box(c,29,563,12,9,'#1E3743');text(c,'Usual band 50-62 ms',50,560,12,BLUE)
    text(c,'Baseline: previous 28 days',29,589,11,MUTED)
    text(c,'14-20 October / 6 of 7 nights recorded',29,624,11,MUTED)
    cta(c,'Share in my coach check-in','14-member-progress')

def training(c):
    top(c,'TRAINING / 10K','Today\'s session','Tuesday 20 October',GOLD)
    for i,(d,mode) in enumerate(zip(['M','T','W','T','F','S','S'],['S','R','-','I','S','R','L'])):
        x=29+i*48
        box(c,x,255,43,53,WHITE if i==1 else '#20251F',r=8)
        text(c,d,x+21.5,265,10,INK if i==1 else MUTED,align='center')
        text(c,mode,x+21.5,285,11,INK if i==1 else WHITE,'Medium',align='center')
    text(c,'Easy run',29,342,29,weight='Medium')
    text(c,'35',27,385,61,weight='Medium');text(c,'min',113,425,18,GOLD)
    text(c,'18:00',361,416,24,WHITE,'Medium',align='right')
    text(c,'Conversational effort',29,466,13,MUTED)
    for x,w,col in [(29,47,'#6B685B'),(80,230,GOLD),(314,47,'#6B685B')]:box(c,x,510,w,13,col,r=3)
    for x,dur,label in [(29,'5 min','Warm up'),(145,'25 min','Easy run'),(292,'5 min','Cool down')]:
        text(c,dur,x,541,15,WHITE,'Medium');text(c,label,x,567,10.5,MUTED)
    text(c,'S strength / R run / I intervals / L long run',29,620,9.6,MUTED)
    button(c,'Start session',665,size=14)

def nutrition(c):
    top(c,'NUTRITION','Fuel for your 10K','Vegetarian / agreed with your practitioner',OLIVE)
    tag(c,'TODAY / TRAINING AT 18:00',29,258,OLIVE,8.5)
    text(c,'4 meals',29,290,39,weight='Medium')
    text(c,'Built around your session',29,344,13,MUTED)
    for y,time,name,col in [(399,'16:30','Pre-run snack',OLIVE),(457,'18:00','Easy run',GOLD),(515,'19:15','Dinner',OLIVE)]:
        dot(c,35,y+7,4,col)
        if y<515:line(c,35,y+17,35,y+48,'#4E5C3F',1)
        text(c,time,56,y,13,col,'Medium');text(c,name,135,y,16,weight='Medium')
    line(c,29,558,361,558)
    text(c,'Why this plan?',29,582,14,weight='Medium');arrow(c,351,584,color=MUTED)
    text(c,'Goals / preferences / reviewed results',29,610,11,MUTED)
    text(c,'Nutrition consultation',29,641,11.5,OLIVE)
    jump(c,'17-choose-centre',27,628,336,28)
    jump(c,'10-food-day',27,274,336,272)
    cta(c,'Open today\'s meals','10-food-day')

def food_day(c):
    top(c,'NUTRITION / MEALS','Today\'s meals','Easy run / 18:00',OLIVE,'Nutrition')
    meals=[('08:00','BREAKFAST','Yoghurt, oats + berries','Portions + ingredients'),
           ('12:30','LUNCH','Lentil + roast veg bowl','Recipe + swaps'),
           ('16:30','PRE-RUN','Banana + toast','Timing + portions'),
           ('19:15','DINNER','Tofu, rice + vegetables','Recipe + swaps')]
    for i,(time,cat,title,sub) in enumerate(meals):
        y=263+i*92
        text(c,time,29,y,11.5,OLIVE,'Medium');tag(c,cat,95,y,OLIVE,8)
        text(c,title,29,y+27,16,weight='Medium',maxw=310)
        text(c,sub,29,y+54,11,MUTED);arrow(c,351,y+30,color=MUTED)
        line(c,29,y+77,361,y+77)
    text(c,'Ingredients and allergens shown in each recipe',29,640,10.2,MUTED)
    button(c,'Create shopping list',665,size=14)

def connected_plan(c):
    shell(c,'Your performance',active='Plan')
    text(c,'Your plan',29,149,34,weight='Medium')
    text(c,'Tuesday 20 October',29,199,12,MUTED)
    items=[('blood','Results review','Ferritin / arrange follow-up',RED,'04-result-trend'),
           ('training','Easy run','18:00 / 35 min',GOLD,'08-training'),
           ('nutrition','Today\'s meals','4 meals / vegetarian',OLIVE,'10-food-day'),
           ('mind','Find your focus','6 min with Maya',MIND,'12-mental-practice'),
           ('recovery','Evening check-in','Energy / soreness / sleep',BLUE,'06-recovery')]
    for i,(kind,title,sub,col,target) in enumerate(items):
        y=249+i*78
        icon(c,kind,30,y+2,19,col)
        text(c,title,67,y,17,weight='Medium');text(c,sub,67,y+29,11.5,MUTED)
        arrow(c,351,y+6,color=col);line(c,29,y+62,361,y+62)
        jump(c,target,27,y-5,336,67)
    cta(c,'Book a Performance Centre','17-choose-centre')

def member_progress(c):
    shell(c,'Your performance',active='You')
    text(c,'Your progress',29,149,32,weight='Medium')
    text(c,'Last week / 13-19 October',29,198,12,MUTED)
    for i,(num,label,col,fraction) in enumerate([('3/4','Training sessions',GOLD,.75),('4','Mental practices',MIND,4/7),('5/7','Daily check-ins',BLUE,5/7)]):
        y=252+i*82
        text(c,num,29,y,30,weight='Medium');text(c,label,123,y+7,15,weight='Medium')
        total,done=[(4,3),(4,4),(7,5)][i]
        for j in range(total):box(c,124+j*33,y+42,25,5,col if j<done else '#30382D',r=2)
    line(c,29,506,361,506)
    tag(c,'SHARING WITH JORDAN',29,531,size=8.5)
    for y,label,state,col in [(563,'Wearable summaries','On',BLUE),(593,'Blood results + review','On',RED),(623,'Mental-fitness activity','Off',MUTED)]:
        text(c,label,29,y,12.2);text(c,state,361,y,12,col,'Medium',align='right')
    button(c,'Manage sharing',665,size=14)

def coach_base(c,active):
    box(c,0,0,960,650,'#090D0A')
    c.drawImage(str(A/'connected.png'),0,0,960,650,mask='auto')
    box(c,22,20,916,613,'#0B0F0C',r=19,alpha=.94)
    text(c,'IMULAB',38,33,17,spacing=4)
    text(c,'COACH / ALEX MORGAN',922,38,11,MUTED,spacing=1,align='right')
    line(c,38,76,922,76)
    text(c,'Alex Morgan',38,106,34,weight='Medium')
    text(c,'10K goal / shared with consent',38,155,13,MUTED)
    for x,n in [(38,'Overview'),(176,'Evidence'),(300,'Plan'),(390,'Check-ins')]:
        text(c,n,x,204,14,WHITE if n==active else MUTED)
        if n==active:line(c,x,229,x+pdfmetrics.stringWidth(n,'Regular',14),229,GOLD,2)

def spark(c,vals,x,y,w,h,color):
    low,high=min(vals),max(vals);spread=max(1,high-low)
    pts=[(x+i*w/(len(vals)-1),y+h-(v-low)/spread*h) for i,v in enumerate(vals)]
    for a,b in zip(pts,pts[1:]):line(c,*a,*b,color,1.8)
    dot(c,*pts[-1],3,color)

def coach_client(c):
    coach_base(c,'Overview')
    for x,val,lab,period,col,values in [
        (38,'3/4','Training sessions','13-19 Oct',GOLD,[2,3,2,4,3]),
        (346,'3/5','Energy check-in','20 Oct',OLIVE,[4,4,3,4,3]),
        (654,'6h 42m','Last night\'s sleep','Night ending 20 Oct',BLUE,[6.9,7.4,6.6,7.2,7,6.8,6.7])]:
        text(c,val,x,264,35,weight='Medium');text(c,lab,x,313,13,col)
        text(c,period,x,337,10,MUTED)
        text(c,{38:'5 weeks',346:'5 days',654:'7 nights'}[x],x+215,337,9,MUTED,align='center');spark(c,values,x+171,282,88,35,col)
    line(c,38,376,922,376)
    tag(c,'TODAY\'S SESSION',38,407,GOLD,9)
    text(c,'35-minute easy run',38,441,25,weight='Medium')
    text(c,'Energy lower / check effort with Alex',38,483,14,MUTED)
    box(c,548,398,374,161,'#181D19',r=14)
    icon(c,'blood',567,417,18,RED)
    text(c,'Ferritin',600,417,16,weight='Medium');text(c,'24 µg/L',902,413,23,WHITE,'Medium',align='right')
    text(c,'Clinical review requested',569,462,14,AMBER)
    text(c,'Mental activity: not shared',569,527,11,MUTED)
    text(c,'Clinical team manages blood-result follow-up.',38,600,11,MUTED)
    box(c,664,587,258,38,WHITE,r=8);text(c,'Review today\'s plan',793,600,12,INK,'Medium',align='center')
    jump(c,'16-coach-plan',664,587,258,38)

def coach_plan(c):
    coach_base(c,'Plan')
    tag(c,'TUE 20 OCT / PROPOSED CHANGE',38,265,GOLD,9)
    for x,label,minutes,col in [(38,'CURRENT','35',MUTED),(508,'PROPOSED','25',GOLD)]:
        box(c,x,301,414,149,'#1A211A',r=14)
        tag(c,label,x+20,320,col,9)
        text(c,minutes,x+20,351,50,weight='Medium');text(c,'min',x+96,382,16,col)
        text(c,'Easy run',x+198,370,23,weight='Medium')
        text(c,'Conversational effort',x+198,411,11,MUTED)
    tag(c,'MESSAGE TO ALEX',38,481,GOLD,9)
    para(c,'Lower energy today. Shall we shorten the run and keep the effort easy?',38,512,580,18,WHITE,27)
    text(c,'Not sent yet',742,507,17,GOLD,'Medium')
    text(c,'Alex can accept or reply.',742,539,11,MUTED)
    text(c,'The agreed plan stays active until Alex accepts.',38,608,11,MUTED)
    box(c,681,591,241,37,WHITE,r=8);text(c,'Send proposal to Alex',801.5,603,12,INK,'Medium',align='center')

# Preserve the existing Maya portrait, practice player and complete booking flow.
_original_draw_content=draw_content

def draw_content(c,info):
    global CURRENT_LAYER
    s=info['screen']
    CURRENT_LAYER=('biology' if s in ['blood_results','marker_detail','result_trend','methylation'] else
                   'recovery' if s in ['recovery','wearable_trend'] else
                   'training' if s=='training' else
                   'nutrition' if s in ['nutrition','food_day'] else
                   'knit' if s in ['maya_compact','mental_practice'] else 'connected')
    _original_draw_content(c,info)


def page(c,info,n):
    global H
    H=PH;c.bookmarkPage(info['id']);c.addOutlineEntry(f'{n:02d}  {info["screen_caption"]}',info['id'],0)
    box(c,0,0,PW,PH,PAPER);box(c,0,0,720,PH,'#0D120F')
    device(c,info);H=PH;x=797
    text(c,'IMULAB',x,55,23,'#222A20',spacing=5.5)
    text(c,f'{n:02d} / {len(PAGES):02d}',1518,64,12,'#697162',align='right')
    tag(c,info['section'],x,135,'#61704D',10)
    text(c,info['title'],x,179,49,'#152014','Medium',leading=58,maxw=720)
    y=179+58*len(info['title'].split('\n'))+26
    y=para(c,info['intro'],x,y,690,22,'#4E5846',32)+38
    line(c,x,y,1518,y,'#CCD0C3',.8);y+=36
    for i,(title,body) in enumerate(info['notes'],1):
        text(c,f'{i:02d}',x,y+3,11,'#768461','Medium')
        text(c,title,x+44,y,20,'#1C2818','Medium',maxw=652)
        y=para(c,body,x+44,y+32,645,18,'#4D5747',26)+31
    if y>774:raise ValueError(f'Page overflow {info["id"]}: {y}')
    line(c,x,795,1518,795,'#CDD1C2',.8)
    para(c,info['status'],x,812,704,11.4,'#697260',16)
    if info.get('source'):
        title,url=info['source'];text(c,title,x,864,10,'#51623E')
        ww=pdfmetrics.stringWidth(title,'Regular',10);c.linkURL(url,(x,PH-877,x+ww,PH-858),relative=0)
    else:text(c,'IMULAB / PRODUCT CONCEPT',x,864,9,'#79816F',spacing=1.3)
    text(c,info['screen_caption'],360,867,12,'#AEB8A2',align='center',maxw=690)
    CHECKS.append(dict(page=n,screen=info['id'],notes_bottom=round(y,2),within_bounds=y<=774))
    c.showPage();H=780

# 도플갱어의 본모습과 점액: 삼킨 사람들의 얼굴과 방독면, 찢긴 방호복이 살 속에 남아 있다. 만드는 방법은 kit.py에 적혀 있다.
#   ART_PREVIEW=1 python art/monster.py  : 굽지 않고 미리보기 그림만
from kit import *
tar=mat('tar','#33272a',.3,b1=.5,b2=.35,s1=10,s2=130,var=.42,streak='#08080a',s0=.4,sa=.92,sr=.12,dirt=.75,dc='#050406')
gum=mat('gum','#5a1a1c',.28,b1=.4,s1=26,var=.4,dc='#120406')
bone=mat('bone','#c9b894',.42,s1=30,s2=160,var=.6,streak='#4a2c16',s0=.42,sa=.8,dc='#1c0f08',dirt=.95)
eye=mat('eye','#eee4bc',.12,s1=60,var=.8,dirt=.35,dc='#7a3a24');pup=mat('pupil','#0a0706',.08,dirt=0)
rub=mat('rubber','#1c1e20',.5,s1=14,s2=170,b1=.2,var=.6);gun=mat('gun','#3a4044',.45,.5,wear='#a3a9ab')
glas=mat('glas','#0c1416',.08,s1=30,var=.6);cloth=mat('cloth','#a59f8d',.72,b1=.45,s1=11,s2=150,streak='#241810',sa=.9,s0=.38,var=.5,dc='#140d08')
# ---------- 1단계: 모양 (정면 -Y, 위 +Z) ----------
X=(1,-1);V3=Vector
HIP=[V3((s*.12,.07,.99)) for s in X];KN=[V3((s*.175,-.1,.57)) for s in X];AN=[V3((s*.17,.13,.2)) for s in X];TOE=[V3((s*.18,-.07,.03)) for s in X]
SH=[V3((s*.27,.03,1.66)) for s in X];EL=[V3((s*.41,.1,1.15)) for s in X];WR=[V3((s*.4,-.1,.67)) for s in X];HD=[V3((s*.38,-.17,.5)) for s in X]
NK=V3((0,-.05,1.74));HP=V3((0,-.17,1.95));JP=V3((0,-.17,1.915))
FACE=[((-.085,-.125,1.34),(-.35,-1,.05),1.),((.13,.15,1.6),(.45,1,.25),.95),((.05,-.085,1.12),(.3,-1,-.12),.8),((.185,-.03,.8),(1,-.35,.1),.72)] # 살 속에서 밀고 나오는 얼굴들
def frame(n):
    n=V3(n).normalized();u=V3((0,0,1)).cross(n).normalized();return u,n.cross(u),n
FR=[(V3(c),*frame(n),k) for c,n,k in FACE]
def faces(p,FR=FR):
    h=0
    for c,u,v,n,k in FR:
        d=p-c
        if d.length>.13*k:continue
        a,b,w=d.dot(u)/k,d.dot(v)/k,d.dot(n)/k
        if w<0:continue
        G=lambda x,y,sx,sy:math.exp(-((a-x)/sx)**2-((b-y)/sy)**2)
        h+=k*(-.024*(G(.028,.02,.015,.012)+G(-.028,.02,.015,.012))-.036*G(0,-.052,.017,.024)+.016*G(0,-.006,.009,.02)+.01*(G(.028,.042,.022,.008)+G(-.028,.042,.022,.008))+.008*(G(.043,-.012,.013,.013)+G(-.043,-.012,.013,.013)))
    return h
def skin(p):
    q=p+noise.noise_vector(p*6)*.03;st=1-abs(noise.noise(V3((q.x*26,q.y*26,q.z*4.5))))*2;return fbm(p,8)*.009+max(0,st-.35)*.0085+noise.noise(p*60)*.0014+faces(p)
def skull(c,n,k):u,v,w=frame(n);c=V3(c);M=Matrix((u,v,w)).transposed();return [ell(c-w*.012*k,(.062*k,.085*k,.06*k),M),ell(c-v*.05*k+w*.004*k,(.042*k,.045*k,.05*k),M)]
def drip(p,l,r=.011):p=V3(p);return cap_(p+V3((0,0,.03)),p-V3((0,0,l*.75)),r,max(.0058,r*.42),int(6+l*70))
def chain(P,r,n=5):return [cap_(a,b,r[i],r[i+1],n) for i,(a,b) in enumerate(zip(P,P[1:]))]
P=[ell((0,-.005,1.45),(.175,.125,.24)),ell((0,.06,1.63),(.2,.115,.11)),cap_((0,.04,1.3),(0,.06,1.04),.085,.088,7),ell((0,.065,1.0),(.145,.1,.085)),*chain([(0,.02,1.66),NK,(0,-.12,1.86)],(.09,.07,.062),6)]
for j in range(7): # 갈비뼈와 등뼈
    z=1.57-j*.05;w=.185*math.sqrt(max(.1,1-((z-1.45)/.27)**2));d=.135*math.sqrt(max(.1,1-((z-1.45)/.27)**2))
    for s in X:P+=chain([(s*w*math.sin(a),-math.cos(a)*d*1.03,z+.05*(a-1.6)) for a in (.22,.7,1.2,1.7,2.2,2.8)],(.009,.0125,.0135,.013,.012,.012),4)
for j in range(12):
    z=1.76-j*.066;y=.115+.058*math.sin((z-1.0)*4.1)+(.03 if z>1.45 else 0);P.append(ell((0,min(y,.185),z),(.018,.032,.021)))
for i,s in enumerate(X):
    P+=[cap_((s*.03,-.1,1.655),(s*.26,-.015,1.7),.022,.026,8),ell(SH[i],(.075,.07,.07)),cap_((s*.08,.12,1.66),SH[i],.05,.055,6),*chain([SH[i],SH[i].lerp(EL[i],.35)+V3((s*.012,-.012,0)),EL[i]],(.058,.054,.036),12),ell(EL[i]+V3((0,.018,0)),(.043,.05,.047)),*chain([EL[i],EL[i].lerp(WR[i],.3),WR[i]],(.04,.046,.028),13),ell(WR[i],(.032,.032,.034))]
    P+=[*chain([HIP[i],HIP[i].lerp(KN[i],.35)+V3((0,-.02,0)),KN[i]],(.088,.08,.045),9),ell(KN[i]+V3((0,-.018,0)),(.05,.055,.058)),*chain([KN[i],KN[i].lerp(AN[i],.3)+V3((0,.022,0)),AN[i]],(.046,.053,.028),10),ell(AN[i]+V3((0,.022,0)),(.032,.045,.04)),cap_(AN[i],TOE[i]+V3((0,.03,.02)),.033,.038,6)]
    for t,l in ((.25,.1),(.55,.16),(.8,.08)):P.append(drip(SH[i].lerp(EL[i],t)+V3((0,.0,-.035)),l))
    for t,l in ((.35,.13),(.75,.09)):P.append(drip(EL[i].lerp(WR[i],t)+V3((0,.0,-.03)),l,.009))
for x,y,l in ((.06,-.02,.22),(-.05,.05,.3),(.0,.1,.18),(-.11,.0,.15),(.1,.1,.24)):P.append(drip((x,y,.93),l,.016))
for f in FACE:P+=skull(*f)
SEG=dict(T=[((0,.05,1.0),(0,.02,1.62),.15),((-.19,.03,1.68),(.19,.03,1.68),.085)],H=[((0,-.1,1.86),(0,-.2,2.0),.08)]);BN=['T','H','J','L','L2','R','R2','A','A2','AH','B','B2','BH']+[f't{i}' for i in range(6)]+[f't{i}b' for i in range(6)]
for i in (0,1):a,l='AB'[i],'LR'[i];SEG[a]=[(SH[i],EL[i],.056)];SEG[a+'2']=[(EL[i],WR[i],.042)];SEG[l]=[(HIP[i]-V3((0,0,.05)),KN[i],.08)];SEG[l+'2']=[(KN[i],TOE[i],.05)]
blend('flesh',P,.0088,tar,'flesh','flesh',2900,4,skin)
# 머리: 길게 뒤로 뻗은 두개골, 짝짝이 눈
EYES=[(-.047,-.296,2.037,.0175),(.05,-.286,2.058,.0235),(.012,-.29,2.085,.014),(-.078,-.235,2.085,.0165),(.093,-.21,2.02,.013),(-.02,-.265,2.115,.011),(.05,-.225,2.125,.0125),(-.095,-.215,2.03,.0095)]
P=[ell((0,-.16,2.035),(.098,.165,.108)),ell((0,-.04,2.05),(.075,.13,.08)),ell((0,-.3,1.975),(.068,.075,.04)),cap_((-.07,-.29,2.0),(.07,-.29,2.0),.03,.03,6),cap_((0,-.12,1.86),(0,-.13,1.96),.06,.07,5)]
for s in X:P+=[cap_((s*.075,-.17,1.93),(s*.085,-.24,1.995),.024,.026,5),cap_((s*.05,-.34,2.02),(s*.09,-.22,2.075),.014,.02,5)]
for x,y,z,r in EYES:P.append(ell((x,y+r*.55,z),(r*1.22,r*1.15,r*1.22)))
for x,y,l in ((.05,.03,.12),(-.04,.06,.17),(.0,.09,.1)):P.append(drip((x,y,1.99),l,.012))
def headf(p):
    h=skin(p)*.8
    for x,y,z,r in EYES:
        d=(p-V3((x,y-r*.5,z))).length
        if d<r*1.5:h-=r*.75*(1-(d/(r*1.5))**2)
    return h
blend('head',P,.0052,tar,'head','H',820,4,headf)
for i,(x,y,z,r) in enumerate(EYES):
    n=V3((x*1.6,-1,(z-2.04)*1.4)).normalized();c=V3((x,y,z))
    for k,(sub,g) in enumerate(((3,hi),(1 if r<.02 else 2,lo))):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r);bm.transform(Matrix.Translation(c));o=frombm('eye',bm,eye);lo(o,'eye','H',0,.62) if k else hi(o,'eye')
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r*.5);bm.transform(Matrix.Translation(c+n*r*.93)@n.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Diagonal((.62 if i%2 else 1,1,.22,1)));hi(frombm('pup',bm,pup),'eye')
# 턱
P=[]
for s in X:P+=chain([(s*.078,-.165,1.925),(s*.074,-.235,1.865),(s*.045,-.325,1.835),(0,-.355,1.83)],(.022,.021,.019,.019),6)
P+=[ell((0,-.255,1.838),(.055,.09,.014)),drip((.03,-.33,1.83),.12,.009),drip((-.02,-.345,1.825),.2,.01),drip((-.055,-.27,1.84),.09,.008)]
blend('jaw',P,.005,tar,'jaw','J',420,4,lambda p:skin(p)*.6)
blend('maw',[ell((0,-.225,1.945),(.06,.1,.03)),ell((0,-.17,1.91),(.058,.045,.05))],.006,gum,'maw','H',130,4,lambda p:fbm(p,30,3)*.004)
blend('tong',[*chain([(0,-.2,1.868),(.006,-.28,1.872),(-.004,-.345,1.866),(-.012,-.385,1.838)],(.026,.024,.017,.007),6)],.005,gum,'maw','J',110,4,lambda p:fbm(p,40,3)*.003)
rn=lambda i,k=1:math.sin(i*12.9898*k+k)*43758.5453%1
for i in range(15): # 이빨: 사람 이빨과 송곳니가 뒤섞여 있다
    a=(i/14-.5)*2.5;x=math.sin(a)*.064;y=-.27-math.cos(a)*.088;l=.034+.05*rn(i)**2+.018*(i%4==1);b=V3((x,y,1.972));taper([b+V3((0,0,.012)),b+V3((x*.05,-.004,-l*.5)),b+V3((x*(-.1+.3*rn(i,2)),.012,-l))],.0085+.003*rn(i,3),.0012,bone,'teeth','H',(6,2),4)
for i in range(13):
    a=(i/12-.5)*2.4;x=math.sin(a)*.06;y=-.262-math.cos(a)*.084;l=.03+.045*rn(i,4)**2+.02*(i%5==2);b=V3((x,y,1.845));taper([b-V3((0,0,.012)),b+V3((x*.05,-.004,l*.5)),b+V3((x*(-.1+.3*rn(i,5)),.01,l))],.008+.003*rn(i,6),.0012,bone,'teeth','J',(6,2),4)
# 손과 발: 긴 손가락, 뼈 발톱
for i,s in enumerate(X):
    ab,lb='AB'[i]+'H','LR'[i]+'2';w=WR[i];d=(HD[i]-w).normalized();sd=V3((0,1,0));sd=(sd-d*sd.dot(d)).normalized();f=d.cross(sd)*(1 if d.cross(sd).x*s<0 else -1);T=lambda a,b,c:w+sd*a+f*b+d*c;P=[*chain([w,T(0,0,.05)],(.029,.03),4),ell(T(0,.004,.095),(.03,.04,.05))]
    for j in range(4):
        a=(j-1.5)*.022;L=(.155,.19,.18,.14)[j];K=[T(a,0,.1),T(a*1.7,-.022,.1+L*.42),T(a*2.0,.012,.1+L*.78),T(a*2.1,.045,.1+L)];P+=chain(K,(.0145,.0125,.0115,.009),6)+[ell(K[1],(.0165,)*3),ell(K[2],(.0145,)*3)]
        e=K[3];u=(K[3]-K[2]).normalized();taper([e-u*.018,e+u*.04+f*.004,e+u*.085+f*.022],.0098,.001,bone,'claw',ab,(8,3),5)
    K=[T(-.03,.01,.05),T(-.062,.03,.1),T(-.07,.055,.15)];P+=chain(K,(.016,.013,.009),5);u=(K[2]-K[1]).normalized();taper([K[2]-u*.015,K[2]+u*.03,K[2]+u*.06+f*.014],.0095,.001,bone,'claw',ab,(8,3),5)
    blend('hand',P,.0048,tar,'limb',ab,560,4,lambda p:skin(p)*.4)
    P=[ell(TOE[i]+V3((0,.03,.012)),(.045,.07,.03))]
    for j in range(3):
        a=(j-1)*.42+s*.1;u=V3((math.sin(a),-math.cos(a),0));b=TOE[i]+V3((0,0,.008));K=[b,b+u*.075+V3((0,0,.018)),b+u*.135+V3((0,0,-.008))];P+=chain(K,(.026,.02,.014),5);taper([K[2]-u*.015,K[2]+u*.03+V3((0,0,.008)),K[2]+u*.075+V3((0,0,-.02))],.0125,.001,bone,'claw',lb,(8,3),5)
    blend('foot',P,.0062,tar,'limb',lb,300,4,lambda p:max(-.004,skin(p)*.6))
# 등에서 뻗은 촉수
TB=[]
for i in range(6):
    s=X[i%2];z=1.68-(i//2)*.15;a=(.55,.95,.7)[i//2];o_=V3((s*.075,.15,z));h=(.62,.28,-.12)[i//2];L=(1.05,.92,.8)[i//2]
    K=[o_-V3((0,.05,0)),o_+V3((s*.12*a,.16,.12*(h>0)+.03)),o_+V3((s*.42*a,.32,h*.62)),o_+V3((s*.72*a,.24,h*.85-.05)),o_+V3((s*.88*a,.02,h*.7-.22)),o_+V3((s*.84*a,-.14,h*.5-.42))];TB.append((K[0]+V3((0,.04,0)),K[2]))
    taper(K,.036,.0055,tar,'tend',f'tend{i}',(16,11),6,.85,lambda p:fbm(p,16)*.009+max(0,math.sin(p.length*95))*.0022)
# 살에 파묻힌 방독면과 매달린 끈, 찢긴 방호복
def place(objs,M):
    for L in (HI,LO):
        for q in L[objs[L is LO]:]:q[0].matrix_basis=M@q[0].matrix_basis;bpy.context.view_layer.update()
n0=(len(HI),len(LO));blend('mk',[ell((0,0,0),(.085,.05,.105)),ell((0,-.045,-.055),(.045,.045,.042))],.0052,rub,'mask','T',260,6,lambda p:fbm(p,22,3)*.0016)
for s in X: # 깨진 눈 유리 두 개
    torus((s*.038,-.046,.022),(s*.35,-1,.1),.031,.0065,gun,'T',(12,4),g='mask')
    for k,(sub,g) in enumerate(((3,hi),(1,lo))):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);bm.transform(Matrix.Translation((s*.038,-.04,.022))@Matrix.Diagonal((.03,.012,.03,1)));o=frombm('gl',bm,glas);lo(o,'mask','T') if k else hi(o,'mask')
cyl((0,-.07,-.06),(0,-.115,-.072),.032,gun,'T',b=.004,ls=10,g='mask');cyl((.03,-.055,-.065),(.075,-.1,-.085),.034,gun,'T',b=.004,ls=10,g='mask')
place(n0,Matrix.Translation((.155,-.125,1.56))@Matrix.Rotation(.42,4,'Z')@Matrix.Rotation(-.35,4,'X')@Matrix.Rotation(.5,4,'Y'))
tube([(.17,-.2,1.5),(.13,-.23,1.38),(.05,-.2,1.3),(-.01,-.15,1.26)],.0145,rub,'mask','T',.0034,(10,3),6)
def rag(a0,a1,z0,l,rx,ry,c,bn,seed): # 허리와 어깨에 늘어붙은 옷자락
    for k,(U,W) in enumerate(((60,40),(7,4))):
        bm=bmesh.new();G=[]
        for j in range(W+1):
            v=j/W;row=[]
            for i in range(U+1):
                u=i/U;a=a0+(a1-a0)*u;e=l*(.62+.38*noise.noise(V3((u*4+seed,seed,0)))*1.6)*(1+.25*(abs(noise.noise(V3((u*13,seed,2))))-.3));f=.012*math.sin(u*17+seed)+.007*math.sin(u*31+v*4+seed);r=1+(.16*v+(f*(.3+v))*6)
                row.append(bm.verts.new((c[0]+math.sin(a)*rx*r,c[1]-math.cos(a)*ry*r,z0-v*e+.02*math.sin(u*5+seed))))
            G.append(row)
        for j in range(W):
            for i in range(U):bm.faces.new((G[j][i],G[j+1][i],G[j+1][i+1],G[j][i+1]))
        if k:
            d=bmesh.ops.duplicate(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:]);bm.normal_update();F=[x for x in d['geom'] if isinstance(x,bmesh.types.BMFace)];bmesh.ops.reverse_faces(bm,faces=F);bm.normal_update()
            for x in {v for f in F for v in f.verts}:x.co+=x.normal*.004
            lo(frombm('rag',bm,cloth),'cloth',bn)
        else:o=frombm('rag',bm,cloth);m=o.modifiers.new('s','SOLIDIFY');m.thickness=.004;m.offset=0;hi(o,'cloth')
rag(-.5,1.5,1.03,.34,.155,.115,(0,.065),'T',1.7);rag(2.2,4.1,1.05,.42,.155,.118,(0,.065),'T',5.2);rag(-2.6,-1.0,1.7,.2,.1,.09,(-.24,.03),'A' if SH[0].x<0 else 'B',3.1)
# ---------- 점액: 껍데기를 잃고 무너져 내린 모습 (게임에서는 따로 쓴다) ----------
OX=4.;O=V3((OX,0,0));SB=[]
SF=[((OX-.02,-.17,.43),(.0,-1,.35),1.15),((OX+.26,-.2,.17),(.7,-1,.5),.9),((OX-.3,-.1,.17),(-1,-.6,.6),.85),((OX+.05,.25,.25),(.2,1,.5),.9)]
SR=[(V3(c),*frame(n),k) for c,n,k in SF]
P=[ell(O+V3((0,0,.0)),(.58,.54,.075)),ell(O+V3((0,.02,.08)),(.4,.37,.13)),ell(O+V3((0,.03,.2)),(.26,.23,.16)),*chain([O+V3((0,.04,.25)),O+V3((0,-.02,.42)),O+V3((0,-.08,.47))],(.16,.12,.1),6)]
for f in SF:P+=skull(*f)
for i in range(11):a=i*2.4;r=.45+.2*rn(i);P.append(ell(O+V3((math.sin(a)*r,math.cos(a)*r,.0)),(.13-.05*rn(i,2),.12,.045)))
for i in range(16):a=i*2.1;r=.2+.25*rn(i,7);z=.27-.45*(r-.2);P.append(ell(O+V3((math.sin(a)*r,math.cos(a)*r,max(.05,z))),(.022+.03*rn(i,8),)*3)) # 거품
for i in range(9):a=i*.7;P.append(cap_(O+V3((math.sin(a)*.1,math.cos(a)*.1,.43)),O+V3((math.sin(a)*.3,math.cos(a)*.28,.07)),.022,.035,7))
def slimef(p):
    f=skin(p)*.8+faces(p,SR)
    for x,y,z,r in SEY:
        d=(p-V3((x,y-r*.5,z))).length
        if d<r*1.5:f-=r*.7*(1-(d/(r*1.5))**2)
    return f if p.z>.02 else 0
SEY=[(OX-.06,-.195,.515,.017),(OX+.05,-.19,.55,.023),(OX+.085,-.178,.468,.012),(OX-.02,-.165,.585,.01),(OX-.125,-.15,.44,.0095),(OX+.19,-.235,.235,.013)]
for x,y,z,r in SEY:P.append(ell((x,y+r*.6,z),(r*1.15,)*3))
b=blend('slime',P,.0105,tar,'slime','sl',1500,4,slimef)
for o in (b,LO[-1][0]): # 바닥 아래는 잘라 낸다
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,.004),plane_no=(0,0,-1),clear_outer=True);bm.to_mesh(o.data);bm.free()
for x,y,z,r in SEY:
    n=V3(((x-OX)*2,-1,(z-.5)*2)).normalized();c=V3((x,y,z))
    for k,(sub,g) in enumerate(((3,hi),(1,lo))):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=r);bm.transform(Matrix.Translation(c));o=frombm('eye',bm,eye);lo(o,'seye','sl',0,.62) if k else hi(o,'seye')
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r*.5);bm.transform(Matrix.Translation(c+n*r*.93)@n.to_track_quat('Z','Y').to_matrix().to_4x4()@Matrix.Diagonal((.7,1,.22,1)));hi(frombm('pup',bm,pup),'seye')
for i in range(6):
    a=i*1.05+.5;u=V3((math.sin(a),math.cos(a),0));sw=V3((u.y,-u.x,0))*(.16 if i%2 else -.13);K=[O+u*.2+V3((0,0,.1)),O+u*.4+sw*.2+V3((0,0,.15)),O+u*.6+sw+V3((0,0,.1+.05*(i%3))),O+u*.78+sw*.9+V3((0,0,.045)),O+u*(.92+.08*(i%2))+sw*.2+V3((0,0,.018))];SB.append(O+u*.32+V3((0,0,.12)))
    taper(K,.062,.012,tar,'stend',f's{i}',(14,8),6,.8,lambda p:fbm(p,16)*.01+max(0,math.sin(p.length*80))*.0025)
print('모양',round(time.time()-T0),'초')
if os.environ.get('ART_PREVIEW'):
    preview('monster',dict(front=((-.9,-4.6,1.5),(0,0,1.08)),back=((2.4,3.9,2.1),(0,0,1.15)),face=((-.35,-1.55,1.95),(0,-.15,1.78)),slime=((OX-.7,-2.3,1.25),(OX,0,.2))));sys.exit()
# ---------- 굽기와 내보내기 ----------
RULE=BN+['flesh','sl']+[f'tend{i}' for i in range(6)]+[f's{i}' for i in range(6)];SN=['T']+[f's{i}' for i in range(6)]
def sdist(p,a,b):a,b=V3(a),V3(b);d=b-a;t=max(0,min(1,(p-a).dot(d)/d.length_squared));return (p-a-d*t).length
def weights(rule,p):
    r=RULE[int(round(rule))]
    if r=='sl':return {'T':1}
    if r[0]=='s':i=int(r[1]);f=ss(.27,.4,(p-O).to_2d().length);return {'T':1-f,r:f}
    if r[:4]=='tend':
        i=int(r[4]);a,b=TB[i];f=ss(.01,.14,(p-a).length);h=ss(-.12,.12,(p-b).dot((b-a).normalized()));return {'T':1-f,f't{i}':f*(1-h),f't{i}b':f*h}
    if r!='flesh':return {r:1}
    D={k:min(sdist(p,a,b)/q for a,b,q in v) for k,v in SEG.items() if not(k[0] in 'LA' and p.x<0) and not(k[0] in 'RB' and p.x>0)};m=min(D.values());W={k:math.exp(-5.5*(d-m)) for k,d in D.items()};W=dict(sorted(W.items(),key=lambda x:-x[1])[:3]);t=sum(W.values());return {k:v/t for k,v in W.items()}
parts=bake('monster',RULE,dict(teeth=(.004,.012),claw=(.005,.014),eye=(.005,.012),seye=(.005,.012),cloth=(.012,.03),flesh=(.016,.05),slime=(.016,.05)),Q=(80,80,74))
parts.sort(key=lambda q:q[0]=='flesh');S_=('slime','seye','stend');mo=[x for x in parts if x[0] not in S_];sl=[x for x in parts if x[0] in S_];Q_=dict(flesh=.36,head=.4,eye=.5,teeth=.8,cloth=.6)
def wet(ps): # 살은 꿈틀거리고, 뼈와 눈과 옷은 그대로
    for g,o in ps:
        v=1. if g in ('flesh','slime','tend','stend') else 0.;a=o.data.attributes['tint'].data;a.foreach_set('value',[v]*len(a))
wet(parts)
def shift(b):b[1]['lo'][0]=round(b[1]['lo'][0]+OX,5);return b # 점액을 제자리로
at={'T':V3((0,.06,1.0)),'J':JP,'H':NK.lerp(HP,.5),**{'AB'[i]:SH[i] for i in (0,1)},**{'AB'[i]+'2':EL[i] for i in (0,1)},**{'AB'[i]+'H':WR[i] for i in (0,1)},**{'LR'[i]:HIP[i] for i in (0,1)},**{'LR'[i]+'2':KN[i] for i in (0,1)},**{f't{i}':TB[i][0] for i in range(6)},**{f't{i}b':TB[i][1] for i in range(6)}}
save('monster',dict(mesh=pack(*gather([o for _,o in mo],BN,weights)),far=pack(*gather(far(mo,Q_),BN,weights)),slime=shift(pack(*gather([o for _,o in sl],SN,weights))),slimefar=shift(pack(*gather(far(sl,dict(slime=.4,seye=.6)),SN,weights)))),
  dict(bones={k:g_(v) for k,v in at.items()},order=BN,sbones={f's{i}':g_(SB[i]-O) for i in range(6)},sorder=SN))

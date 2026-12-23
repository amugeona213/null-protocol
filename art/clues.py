# 단서와 사건에 쓰는 작은 것들: 출입 기록기(rec), 찢어진 옷 조각(cloth), 떨어져 나온 실험체 조각(blob). 만드는 방법은 kit.py에 적혀 있다.
#   python art/clues.py 1024        ART_PREVIEW=1 python art/clues.py  : 미리보기만
import kit
from kit import *
kit.AOD=.22;kit.LB=.014
V3=Vector;P_=lambda n,c,r=.55,m=0,**k:mat(n,c,r,m,**{**dict(s1=5,s2=70,var=.7,streak='#2f2216',s0=.55,sa=.6,dirt=.8,dc='#0d0b08',b1=.18,b2=.2),**k})
# ---------- 2·3단계: 색과 재질 ----------
steel=P_('steel','#5f6f73',.5,wear='#a6adae',wr=.01);dark=P_('dark','#262c2f',.5,wear='#7d8588');gun=P_('gun','#3b4245',.42,.6,wear='#a3a9ab');metal=P_('metal','#8f9598',.3,1,var=.6);blk=P_('blk','#121517',.45,dirt=.3);haz=P_('haz','#c39430',.55,stripe='#15181a',sf=3,wear='#8f9496')
paper=P_('paper','#d6d0bd',.85,dirt=.35);ink=mat('ink','#23262a',.8,dirt=0);rub=P_('rub','#181a1c',.75,s2=130,b2=.4);org=P_('org','#c0561f',.5,wear='#e0a080',wr=.006)
lg=mat('lg','#5fe07a',.3,dirt=0,var=.9,s1=20);la=mat('la','#f0a840',.3,dirt=0,var=.9,s1=20);sg=mat('sg','#0c2a2a',.2,dirt=0)
weave=P_('weave','#d8d4ca',.92,s1=7,s2=240,b1=.5,b2=.65,var=.62,streak='#4a2a20',s0=.42,sa=.85);goo=mat('goo','#1d1216',.2,var=.35,b1=.6,s1=9,streak='#5c1a12',sr=.25);tooth=mat('tooth','#cfc4a4',.4);meat=mat('meat','#7a2018',.25,var=.5,b1=.6,s1=14)
# ---------- 도우미 ----------
NAMES=['rec','cloth','blob'];O=V3((0,0,0));CUR=''
def at(n):global O,CUR;CUR=n;O=V3((3.*NAMES.index(n),0,0))
def B(x0,y0,z0,x1,y1,z1,m,b=.008,low=True,em=0,rot=None):
    box(O+V3(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)),(abs(x1-x0),abs(y1-y0),abs(z1-z0)),m,CUR,b,rot,0,em,'p')
    if not low:bpy.data.objects.remove(LO.pop()[0])
def D(*a,**k):B(*a,**{**dict(b=.002),**k},low=False)
def C(p,q,r,m,r2=None,b=.004,ls=10,low=True,em=0):cyl(O+V3(p),O+V3(q),r,m,CUR,r2,b,ls,0,em,'p',low)
def U(pts,r,m,seg=(10,3),ls=6):tube([tuple(O+V3(p)) for p in pts],r,m,'p',CUR,0,seg,ls)
# ---------- 1단계: 모양 (정면 -Y, 벽은 y=.33) ----------
at('rec')
B(-.33,.06,.92,.33,.33,1.82,steel,.028);B(-.36,.2,.88,.36,.34,1.86,dark,.02)                              # 몸통과 벽판
B(-.36,-.02,1.8,.36,.3,1.86,gun,.014)                                                                   # 비막이 챙
B(-.27,.02,1.36,.27,.1,1.74,blk,.018);D(-.24,.013,1.39,.24,.03,1.71,sg,b=.004)                          # 화면 틀 (글자는 게임이 그린다)
B(-.29,.03,1.0,.08,.1,1.3,gun,.012);[D(-.26,.022,1.27-.035*i,.05,.034,1.283-.035*i,blk,b=.002) for i in range(3)]
D(-.24,.018,1.09,.03,.05,1.12,blk,b=.003)                                                               # 종이가 나오는 틈
for k in ((0,1)):                                                                                      # 길게 말려 나온 기록지
    n=22 if k==0 else 7;bm=bmesh.new();R=[]
    for i in range(n+1):
        t=i/n;z=1.105-.5*t;y=.02-.1*math.sin(min(1,t*2.2)*1.57)*(1-t*.25)-.035*math.sin(t*9);z+=.09*max(0,t-.8)*5*(t-.8)*5
        R.append([bm.verts.new(O+V3((x,y,z))) for x in (-.21,0.)])
    for a,b in zip(R,R[1:]):bm.faces.new((a[0],a[1],b[1],b[0]))
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces)>0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    o=frombm('strip',bm,paper)
    if k==0:s=o.modifiers.new('s','SOLIDIFY');s.thickness=.002;hi(o,'p')
    else:lo(o,'p',CUR)
for i in range(13):                                                                                     # 기록지의 글줄
    t=(i+1.5)/16;z=1.105-.5*t;y=.02-.1*math.sin(min(1,t*2.2)*1.57)*(1-t*.25)-.035*math.sin(t*9);w=.09+.08*(math.sin(i*4.7)*.5+.5);D(-.195,y-.004,z,-.195+w,y+.001,z+.008,ink,b=0)
B(.12,.0,1.0,.29,.1,1.3,dark,.014);D(.15,-.006,1.12,.26,.01,1.27,blk,b=.004);D(.145,-.012,1.055,.265,.012,1.075,la,b=0) # 출입증 읽는 자리
for i in range(3):[C((.165+.04*j,.01,1.15+.04*i),(.165+.04*j,-.013,1.15+.04*i),.012,metal,low=False,b=.002) for j in range(3)]
for i,m in enumerate((lg,la,lg)):C((-.27+i*.05,.08,1.335),(-.27+i*.05,.045,1.335),.013,m,ls=8,em=1,b=.003)
D(-.3,.052,.94,.3,.062,.975,haz,b=0);[C((x,.07,z),(x,.05,z),.014,metal,low=False,b=.003) for x in (-.3,.3) for z in (.95,1.79)]
C((.0,.24,1.86),(.0,.24,3.2),.032,gun,ls=8);C((0,.24,1.9),(0,.24,1.98),.05,metal,ls=10);C((0,.24,2.5),(0,.24,2.56),.046,metal,ls=8)
U([(.3,.2,.9),(.33,.12,.7),(.42,.2,.45),(.4,.3,.2),(.4,.31,.0)],.018,rub);C((-.22,.2,1.86),(-.22,.2,1.95),.04,org,ls=10,em=0)
at('cloth') # 방호복에서 찢겨 나온 조각: 바닥에 구겨져 있다
def scrap(n):
    bm=bmesh.new();G={}
    for i in range(n+1):
        for j in range(n+1):
            u,v=i/n*2-1,j/n*2-1;a=math.atan2(v,u);r=math.hypot(u,v);e=.8+.1*math.sin(a*3+1)+.075*math.sin(a*7)+.06*math.sin(a*17+2)-.2*max(0,math.sin(a*5+2.2))**6
            if r>e:
                if r>e+2.2/n*1.2:continue
                u*=e/r;v*=e/r
            p=V3((u*.34,v*.27,0));q=p*5.2;h=.028+.075*max(0,.55-abs(noise.noise(q+V3((3.1,0,0))))*1.9)+.03*noise.noise(q*2.1)+.05*max(0,r-.45)*(math.sin(a*2+.7)*.5+.5);G[i,j]=bm.verts.new(O+V3((p.x,p.y,max(.004,h))))
    for i in range(n):
        for j in range(n):
            f=[G.get(k) for k in ((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
            f=[x for x in f if x]
            if len(f)>2:bm.faces.new(f)
    return bm
o=frombm('scrap',scrap(70),weave);s=o.modifiers.new('s','SOLIDIFY');s.thickness=.006;s.offset=0;x=o.modifiers.new('u','SUBSURF');x.levels=x.render_levels=1;hi(o,'p')
o=frombm('scrap_lo',scrap(16),weave);s=o.modifiers.new('s','SOLIDIFY');s.thickness=.008;s.offset=0;m=evalmesh(o);o.modifiers.clear();o.data=m;lo(o,'p',CUR,1)
for i in range(5): # 풀린 실
    a=i*1.31+.4;p=V3((math.cos(a)*.27,math.sin(a)*.21,.02));d=V3((math.cos(a+.4),math.sin(a+.4),0))
    U([tuple(p),tuple(p+d*.05+V3((0,0,.014))),tuple(p+d*.1+V3((.02,-.01,-.014)))],.0035,weave,(8,2),3);LO[-1]=(*LO[-1][:3],1,0)
at('blob') # 떨어져 나온 조각: 납작한 점액 덩어리에 짧은 다리와 이빨
fold=lambda p,s,a:(.5-abs(noise.noise(p*s)))*a+fbm(p,s*2)*a*.5
T=[ell((0,.02,.13),(.2,.25,.13)),ell((.0,-.16,.12),(.14,.13,.1)),ell((.02,.0,.02),(.3,.33,.035)),ell((-.09,.12,.2),(.09,.1,.07)),ell((.1,.03,.2),(.08,.09,.075))]
for i in range(7):
    a=i*.8976+.3;c,s=math.cos(a),math.sin(a);T+=[cap_((c*.14,s*.17,.1),(c*.3,s*.34,.12+.04*(i%2)),.05,.034,6),cap_((c*.3,s*.34,.12+.04*(i%2)),(c*.42,s*.46,.012),.034,.014,6)]
for b in T:b.transform(Matrix.Translation(O))
blend('blob',T,.011,goo,'p',CUR,1500,5,lambda p:fold(p-O,11,.016))
blend('maw',[ell(O+V3((0,-.255,.13)),(.085,.04,.05))],.008,meat,'p',CUR,90,3)
for i in range(9):
    a=i/9*6.283;x,z=math.cos(a)*.075,math.sin(a)*.042;taper([tuple(O+V3((x,-.262,.13+z))),tuple(O+V3((x*.75,-.305,.13+z*.6))),tuple(O+V3((x*.4,-.33,.13+z*.2)))],.013,.002,tooth,'p',CUR,(6,2),4)
print('모양',round(time.time()-T0),'초')
if os.environ.get('ART_PREVIEW'):
    preview('clues',dict(rec=((-.9,-2.2,1.9),(0,.1,1.4)),cloth=((3.3,-1.0,.8),(3,0,.02)),blob=((6.5,-1.3,.7),(6,0,.1))),(560,620),16);sys.exit()
def uv(o): # 기록기의 옆과 뒤는 그림을 아끼고, 작은 것들은 또렷하게
    me=o.data;rl=me.attributes['rule'].data;ul=me.uv_layers.active.data;bm=bmesh.new();bm.from_mesh(me);bm.free()
    for f in me.polygons:
        k={0:1.,1:1.5,2:1.25}[int(round(rl[f.vertices[0]].value))]
        if k==1. and f.normal.y>.6:k=.15
        for l in f.loop_indices:ul[l].uv*=k
parts=bake('clues',NAMES,{'p':(.014,.05)},(),(80,76,68),None,(6,10,10),dict(margin=.003))
V,I=gather([parts[0][1]],['T'],lambda r,p:{'T':1});me=parts[0][1].data;rl=me.attributes['rule'].data;me.calc_loop_triangles();out={}
tri=[int(round(rl[t.vertices[0]].value)) for t in me.loop_triangles]
for i,n in enumerate(NAMES):
    mp={};vv=[];ii=[]
    for t,r in enumerate(tri):
        if r!=i:continue
        for v in I[t*3:t*3+3]:
            if v not in mp:mp[v]=len(vv);p,nn,u,a,b,tm=V[v];vv.append(((p[0]+3.*i,p[1],p[2]),nn,u,a,b,tm))
            ii.append(mp[v])
    out[n]=pack(vv,ii,'tm')
save('clues',out,{});print({n:b[1]['i']//3 for n,b in out.items()})

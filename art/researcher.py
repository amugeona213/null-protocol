# 연구원 모델: 방호복, 방독면, 산소통. 만드는 방법은 kit.py에 적혀 있다.
from kit import *
suit=mat('suit','#e6e3da',.66,b1=.45,s1=11,s2=150,streak='#33281a',sa=.8,s0=.44,var=.5,dc='#1d160d',mud=1)
trim=mat('trim','#d6d3ca',.5,s1=14,s2=120,streak='#3a2e1c',wear='#8f9496',var=.6)
rub=mat('rubber','#1a1c1e',.48,s1=14,s2=170,b1=.2,var=.7,mud=1)
web=mat('web','#34332b',.86,s1=22,s2=280,var=.65)
steel=mat('steel','#868c8f',.34,1,streak='#4a2c17',var=.65)
gun=mat('gun','#30363a',.42,.55,wear='#a3a9ab')
tape=mat('tape','#5f5c50',.55,s1=30,streak='#2a2013')
scr=mat('screen','#7ff0b8',.2,dirt=0,var=.8);led=mat('led','#ff3a28',.3,dirt=0);lens=mat('lens','#fff0d0',.15,dirt=0);tag=mat('tag','#cbc8b8',.5,s1=30)
# ---------- 1단계: 모양 (정면 -Y, 위 +Z, 미터) ----------
X=(1,-1);HIP=[Vector((s*.1,0,.91)) for s in X];KN=[Vector((s*.118,-.012,.5)) for s in X];AN=[Vector((s*.125,.012,.15)) for s in X]
SH=[Vector((s*.188,0,1.395)) for s in X];EL=[Vector((s*.282,.012,1.135)) for s in X];WR=[Vector((s*.322,-.03,.89)) for s in X];NECK=Vector((0,.005,1.54))
def folds(p):
    h=fbm(p,9)*.008+.003;q=p+noise.noise_vector(p*5)*.045
    def band(c,rad,freq,amp):
        d=(p-Vector(c)).length;f=max(0,1-d/rad);return amp*f*f*(3-2*f)*math.sin(q.z*freq+q.x*freq*.45+noise.noise(p*7)*3)
    for i in (0,1):h+=band(KN[i],.24,70,.016)+band(AN[i],.2,84,.018)+band(EL[i],.17,84,.0145)+band(HIP[i],.2,55,.013)+band(SH[i],.13,70,.008)+band(WR[i],.12,110,.009)
    h+=band((0,-.05,1.12),.27,46,.013)+band((0,.02,1.53),.17,88,.013)+band((0,.15,1.66),.16,60,.006);r=1-abs(noise.noise(Vector((p.x*8,p.y*8,p.z*3.2))))*2;return h+max(0,r-.55)*.015
P=[ell((0,0,1.2),(.178,.138,.27)),ell((0,-.01,1.34),(.19,.142,.14)),ell((0,.005,.97),(.172,.14,.14)),cap_((0,0,1.44),(0,.012,1.57),.112,.092,6),ell((0,.03,1.7),(.122,.134,.146)),ell((0,.05,1.62),(.106,.1,.12))]
for i in (0,1):P+=[cap_(HIP[i],KN[i],.1,.084),cap_(KN[i],AN[i],.084,.083),cap_(SH[i],EL[i],.077,.066),cap_(EL[i],WR[i],.066,.058),cap_((X[i]*.05,.005,1.475),SH[i]+Vector((0,.003,.004)),.075,.07,8)]
body=blend('suit',P,.0085,suit,'suit','suit',3000,7,folds,1)
BVH=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
def surf(p,off=0):c,n,_,_=BVH.find_nearest(Vector(p));return c+n*off,n
def ray(p,d):return BVH.ray_cast(Vector(p),Vector(d))[:2]
def strap(pts,w,m,bone,off=.004,th=.005,close=False,every=4,g='strap',tint=0):
    R=catmull(pts,10,close);K=[surf(p) for p in R];N=len(K);rows=[]
    for i,(c,nn) in enumerate(K):
        a=K[(i-1)%N if close else max(i-1,0)][0];b=K[(i+1)%N if close else min(i+1,N-1)][0];sd=(b-a).cross(nn).normalized();h=max((surf(c+sd*w*t)[0]-c).dot(nn) for t in (-.5,-.17,.17,.5));rows.append([c,sd,nn,max(0,h)*.6])
    for _ in range(4):
        for i in range(N):
            if close or 0<i<N-1:rows[i][3]=(rows[i-1][3]+2*rows[i][3]+rows[(i+1)%N][3])/4;rows[i][0]=(rows[i-1][0]+2*rows[i][0]+rows[(i+1)%N][0])/4;rows[i][2]=(rows[i-1][2]+2*rows[i][2]+rows[(i+1)%N][2]).normalized()
    for k in (0,1):
        idx=list(range(0,N,every if k else 1))
        if k and not close and idx[-1]!=N-1:idx.append(N-1)
        T=(-.5,.5) if k else (-.5,-.17,.17,.5);bm=bmesh.new();V=[]
        for i in idx:
            c,sd,nn,h=rows[i];ln=[bm.verts.new(c+sd*w*t+nn*(off+h+(th/2 if k else 0))) for t in T]
            if k:ln=[bm.verts.new(c-sd*w*.54+nn*(-.006))]+ln+[bm.verts.new(c+sd*w*.54+nn*(-.006))]
            V.append(ln)
        for i in range(len(V) if close else len(V)-1):
            for j in range(len(V[0])-1):bm.faces.new((V[i][j],V[(i+1)%len(V)][j],V[(i+1)%len(V)][j+1],V[i][j+1]))
        f=bm.faces[:];bm.faces.ensure_lookup_table();bm.normal_update()
        if sum(x.normal.dot(surf(x.calc_center_median())[1]) for x in f)<0:bmesh.ops.reverse_faces(bm,faces=f)
        o=frombm('strap',bm,m)
        if k:lo(o,g,bone,tint)
        else:x=o.modifiers.new('s','SOLIDIFY');x.thickness=th;x.offset=0;hi(bev(o,.0012,2),g)
ring=lambda c,rx,ry,z,n=12:[(c[0]+math.cos(a/n*6.2832)*rx,c[1]+math.sin(a/n*6.2832)*ry,z) for a in range(n)]
for s in X:strap([(s*.105,-.2,1.02),(s*.105,-.2,1.2),(s*.1,-.2,1.36),(s*.105,-.1,1.5),(s*.1,.1,1.48),(s*.09,.2,1.3)],.042,web,'T')
strap(ring((0,0),.25,.2,1.03),.055,web,'T',.005,.007,True,8);strap([(-.19,-.12,1.3),(-.1,-.2,1.3),(0,-.2,1.3),(.1,-.2,1.3),(.19,-.12,1.3)],.03,web,'T',.006)
strap(ring((HIP[0][0]+.012,-.005),.13,.13,.74),.036,web,'L',.004,.005,True,12)
strap([(0,-.2,1.46),(0,-.2,1.34),(0,-.2,1.2),(0,-.2,1.08)],.034,trim,'T',.002,.004,tint=.75) # 지퍼 덮개
def on(p,s,m,bone,b=.006,off=0,**k):
    c,n=ray(p,(0,1,0));n=Vector((n.x,n.y,0)).normalized();return box(c+n*(s[1]/2+off),s,m,bone,b,(0,0,math.atan2(n.x,-n.y)),**k)
on((0,-1,1.03),(.052,.014,.044),steel,'T',.003,.008)
for x in (-.132,.138):
    on((x,-1,1.0),(.075,.045,.1),web,'T',.012,.006);on((x,-1,1.037),(.08,.05,.034),web,'T',.007,.0055);on((x,-1,1.022),(.014,.056,.02),steel,'T',.003,.0055)
cu=on((0,-1,1.215),(.135,.05,.105),gun,'T',.009,.012);c0=cu.location;fy=c0.y-.025 # 가슴 장치
box((c0.x-.022,fy-.003,c0.z+.014),(.066,.008,.046),rub,'T',.003);box((c0.x-.022,fy-.0065,c0.z+.014),(.056,.004,.036),scr,'T',.001,em=1)
cyl((c0.x+.041,fy+.004,c0.z+.024),(c0.x+.041,fy-.02,c0.z+.024),.0125,steel,'T',b=.002,ls=8);cyl((c0.x+.041,fy+.004,c0.z-.01),(c0.x+.041,fy-.009,c0.z-.01),.008,led,'T',b=.002,ls=6,em=1)
on((-.1,-1,1.375),(.07,.006,.03),tag,'T',.002,.006)
# 방독면
blend('mask',[ell((0,-.062,1.695),(.102,.082,.128)),ell((0,-.125,1.635),(.058,.05,.05)),ell((0,-.1,1.6),(.055,.06,.045))],.005,rub,'mask','H',620,7,lambda p:fbm(p,22,3)*.0012)
torus((0,-.052,1.69),(0,-1,0),.118,.0135,rub,'H',(22,5),.95,1.15,g='mask')
def visor(U,V):
    c,s,zm=Vector((0,-.062,1.715)),(.099,.096,.098),.035;bm=bmesh.new();vs=[];uvs=[]
    for j in range(V+1):
        for i in range(U+1): # 네모를 둥근 네모로 눌러 유리 모양을 만든다
            a,b=i/U*2-1,j/V*2-1;x=a*math.sqrt(1-b*b*.42);z=b*math.sqrt(1-a*a*.42);x,z=x*.93,zm+z*.585;y=-math.sqrt(max(.0,1-x*x*.985-z*z));vs.append(bm.verts.new((c.x+x*s[0],c.y+y*s[1],c.z+z*s[2])));uvs.append(((a+1)/2,(b+1)/2))
    for j in range(V):
        for i in range(U):k=j*(U+1)+i;bm.faces.new((vs[k],vs[k+1],vs[k+U+2],vs[k+U+1]))
    return bm,uvs
VU,VV=14,9;vb,VUV=visor(VU,VV);vis=frombm('visor',vb,None);E=[(i,0) for i in range(VU)]+[(VU,j) for j in range(VV)]+[(i,VV) for i in range(VU,0,-1)]+[(0,j) for j in range(VV,0,-1)]
edge=[vis.data.vertices[j*(VU+1)+i].co.copy() for i,j in E];A=np.array([p[:] for p in edge])
for _ in range(2):A=(np.roll(A,1,0)+2*A+np.roll(A,-1,0))/4
tube([tuple(a) for a in A[::2]],.0068,gun,'mask','H',seg=(8,1),ls=5,close=True)
cyl((0,-.15,1.628),(0,-.194,1.6165),.036,gun,'H',b=.004,ls=14);cyl((0,-.188,1.618),(0,-.202,1.6145),.03,rub,'H',b=.003,ls=12)
for i in range(6):
    a=i*1.0472;cyl((math.cos(a)*.018,-.196,1.6158+math.sin(a)*.018),(math.cos(a)*.018,-.2035,1.614+math.sin(a)*.018),.0055,steel,'H',b=.001,low=False)
for s in X:
    p=Vector((s*.05,-.135,1.605));d=Vector((s*.78,-.52,-.3)).normalized();cyl(p,p+d*.028,.027,rub,'H',b=.003,ls=8);cyl(p+d*.024,p+d*.068,.043,gun,'H',b=.005,ls=14)
    for t in (.032,.045,.058):torus(p+d*t,d,.0432,.0022,steel,'H',(0,0))
    cyl(p+d*.066,p+d*.073,.036,trim,'H',b=.002,ls=14,tint=1)
    for z in (1.75,1.66):
        strap([(s*.09,-.09,z),(s*.14,0,z+.006),(s*.12,.12,z+.012),(0,.2,z+.014)],.02,rub,'H',.004,.004,every=6);c,n=surf((s*.125,-.045,z));box(c+n*.007,(.02,.026,.026),steel,'H',.003,(0,0,s*1.1))
tube([(.075,-.18,1.575),(.13,-.215,1.5),(.17,-.18,1.42),(.215,-.02,1.475),(.19,.14,1.43),(.1,.2,1.3)],.0165,rub,'mask','hose',.0036,(12,4),7)
# 등: 산소통
box((0,.205,1.24),(.27,.1,.4),gun,'T',.02)
for x in (-.075,.075):
    cyl((x,.285,1.03),(x,.285,1.42),.062,trim,'T',b=.022,ls=16,tint=.85);cyl((x,.285,1.42),(x,.285,1.47),.022,steel,'T',ls=8)
    for z in (1.1,1.34):torus((x,.285,z),(0,0,1),.063,.006,web,'T',(0,0))
box((0,.285,1.478),(.2,.03,.028),steel,'T',.008)
c,n=surf((-.165,-.14,1.47));Z=Vector((0,0,.02)) # 어깨 손전등
cyl(c+Z+Vector((0,.05,0)),c+Z+Vector((0,-.055,0)),.021,gun,'T',b=.003,ls=10);cyl(c+Z+Vector((0,-.05,0)),c+Z+Vector((0,-.072,0)),.028,gun,'T',b=.003,ls=12);cyl(c+Z+Vector((0,-.0705,0)),c+Z+Vector((0,-.0735,0)),.0235,lens,'T',b=0,ls=12,em=.55)
# 무릎 보호대, 장갑, 장화
for i,s in enumerate(X):
    lb,ab='LR'[i],'AB'[i];K=KN[i]
    blend('pad',[ell(K+Vector((0,-.082,.015)),(.058,.022,.075))],.005,gun,'limb',lb+'2',90,5);strap(ring((K.x,K.y),.12,.12,K.z+.03),.022,web,lb+'2',.003,.004,True,12)
    w=WR[i];d=(w-EL[i]).normalized();x=Vector((s,0,0));x=(x-d*x.dot(d)).normalized();y=d.cross(x)*(1 if s>0 else -1);T=lambda a,b,c:w+x*a+y*b+d*c;q=[cap_(T(0,0,-.04),T(0,0,.01),.046,.041,8),ell(T(0,0,.05),(.036,.036,.046))]
    f=y if y.y<0 else -y;T=lambda a,b,c:w+x*a+f*b+d*c
    for j in range(4):
        a=(j-1.5)*.021;L=[.03,.041,.043,.036][j];q+=[cap_(T(0,a,.078),T(-.012,a*1.08,.078+L),.0128,.0118,5),cap_(T(-.012,a*1.08,.078+L),T(-.034,a*1.1,.1+L),.0118,.0104,5)]
    q+=[cap_(T(-.01,.03,.03),T(-.024,.056,.07),.0145,.013,5),cap_(T(-.024,.056,.07),T(-.036,.058,.1),.013,.0112,5)];blend('glove',q,.0042,rub,'limb',ab+'2',430,4,lambda p:fbm(p,40,3)*.0016)
    e=w-d*.1;strap([e+(x*math.cos(t*.6283)+y*math.sin(t*.6283))*.1 for t in range(10)],.03,tape,ab+'2',.004,.004,True,12)
    a=AN[i];tw=-.16*s;R=Matrix.Rotation(-tw,3,'Z');q=lambda x,y,z:Vector((a.x,a.y,0))+R@Vector((x,y,0))+Vector((0,0,z))
    blend('boot',[cap_(q(0,.008,.245),q(0,.01,.1),.094,.064,8),ell(q(0,0,.062),(.055,.08,.05)),ell(q(0,-.082,.056),(.058,.074,.05)),ell(q(0,-.045,.085),(.05,.08,.05),R),ell(q(0,-.03,.016),(.062,.135,.022),R)],.006,rub,'limb',lb+'2',430,6,lambda p:fbm(p,16,3)*.003+max(0,math.sin(p.z*120))*.0012*(p.z>.1))
    strap(ring((a.x,a.y),.13,.13,.315),.034,tape,lb+'2',.004,.004,True,12)
print('모양',round(time.time()-T0),'초')
# ---------- 굽기와 내보내기 ----------
RULE=['T','H','L','L2','R','R2','A','A2','B','B2','suit','hose']
parts=bake('researcher',RULE,dict(strap=(.022,.07)),[vis])
BN=RULE[:10]
def weights(rule,p):
    r=RULE[int(round(rule))];w={}
    if r=='hose':h=ss(1.44,1.57,p.z)*(p.y<0);return {'H':h,'T':1-h}
    if r!='suit':return {r:1}
    i=0 if p.x>0 else 1;ax=abs(p.x);lb,ab='LR'[i],'AB'[i]
    if p.z>1.5:h=ss(1.51,1.58,p.z);return {'H':h,'T':1-h}
    inner=.16+(1.33-p.z)*.17 if p.z<1.33 else .16
    if ax>inner and p.z>.82:
        a=ss(.125,.225,ax) if p.z>1.28 else 1.;e=EL[i];u=(WR[i]-SH[i]).normalized();t=(p-e).dot(u);f=ss(-.055,.055,t);return {'T':1-a,ab:a*(1-f),ab+'2':a*f}
    if p.z<1.02:
        a=1-ss(.84,.99,p.z);f=1-ss(.44,.56,p.z);return {'T':1-a,lb:a*(1-f),lb+'2':a*f}
    return {'T':1}
parts.sort(key=lambda q:q[0]=='suit') # 바깥 장비부터 그리면 가려진 옷을 덜 칠한다
me=vis.data;me.calc_loop_triangles();vv=[((-v.co.x,v.co.z,v.co.y),(-v.normal.x,v.normal.z,v.normal.y),VUV[i]) for i,v in enumerate(me.vertices)];vi=[x for t in me.loop_triangles for x in t.vertices]
save('researcher',dict(mesh=pack(*gather([o for _,o in parts],BN,weights)),far=pack(*gather(far(parts,{'suit':.34}),BN,weights)),visor=pack(vv,vi,False)),
  dict(bones=dict(H=g_(NECK),L=g_(HIP[0]),R=g_(HIP[1]),L2=g_(KN[0]),R2=g_(KN[1]),A=g_(SH[0]),B=g_(SH[1]),A2=g_(EL[0]),B2=g_(EL[1])),order=BN))

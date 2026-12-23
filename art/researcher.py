# 연구원 모델: Blender로 정밀한 모델을 만들고, 가벼운 게임용 모델에 주름·재질을 그림으로 옮겨 담는다(굽기).
#   pip install bpy==5.2.6 numpy pillow     python art/researcher.py [텍스처 크기=1024]
# 결과: src/assets/researcher.bin(모양·뼈대), researcher_{c,n,o}.webp(색, 주름, 그늘·거칠기·금속), researcher.json
# 순서: 1 모양 → 2 색 → 3 재질. 4 빛 ~ 7 카메라는 게임 안에서 한다(src/agents.js, src/light.js).
import bpy, bmesh, math, sys, json, os, time
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
SZ=int(sys.argv[1]) if len(sys.argv)>1 else 1024
HERE=os.path.dirname(os.path.abspath(__file__));OUT=os.path.join(HERE,'..','src','assets');TMP=os.environ.get('ART_TMP','/tmp');T0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;COL=S.collection
def hexc(h):
    h=h.lstrip('#');v=[int(h[i:i+2],16)/255 for i in (0,2,4)];return tuple(((x+.055)/1.055)**2.4 if x>.04045 else x/12.92 for x in v)+(1,)
# ---------- 2·3단계: 색과 재질 ----------
MATS={};REC={}
def mat(name,col,rough=.6,metal=0,**k):
    if name in MATS:return MATS[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree;N=nt.nodes;L=nt.links;b=N['Principled BSDF'];MATS[name]=m;c=hexc(col)
    def n(t,**kw):
        x=N.new(t)
        for a,v in kw.items():setattr(x,a,v)
        return x
    def ramp(src,stops):
        r=n('ShaderNodeValToRGB');e=r.color_ramp.elements
        while len(e)<len(stops):e.new(.5)
        for q,(p,v) in zip(e,stops):q.position=p;q.color=v if isinstance(v,tuple) else (v,v,v,1)
        L.new(src,r.inputs['Fac']);return r.outputs['Color']
    def mix(f,a,bb,mode='MIX'):
        x=n('ShaderNodeMix',data_type='RGBA',blend_type=mode);F=x.inputs[0]
        if isinstance(f,(int,float)):F.default_value=f
        else:L.new(f,F)
        for s,v in ((x.inputs[6],a),(x.inputs[7],bb)):
            if isinstance(v,tuple):s.default_value=v
            else:L.new(v,s)
        return x.outputs[2]
    co=n('ShaderNodeNewGeometry').outputs['Position']
    def nz(sc,det=6,ro=.6,st=None):
        x=n('ShaderNodeTexNoise');x.inputs['Scale'].default_value=sc;x.inputs['Detail'].default_value=det;x.inputs['Roughness'].default_value=ro
        if st:
            mp=n('ShaderNodeMapping');mp.inputs['Scale'].default_value=st;L.new(co,mp.inputs[0]);L.new(mp.outputs[0],x.inputs['Vector'])
        else:L.new(co,x.inputs['Vector'])
        return x.outputs[0]
    dk=tuple(x*k.get('var',.55) for x in c[:3])+(1,);big=nz(k.get('s1',9),8,.65);fine=nz(k.get('s2',90),5,.7)
    base=mix(ramp(big,[(.36,0.),(.64,1.)]),dk,c);base=mix(.5,base,ramp(fine,[(.3,.62),(.7,1.)]),'MULTIPLY')
    rg=ramp(big,[(.3,min(1,rough+.16)),(.7,max(.05,rough-.12))]);me=None
    at=n('ShaderNodeAttribute');at.attribute_name='ao';ao=at.outputs['Color']
    base=mix(ramp(ao,[(.12,k.get('dirt',.85)),(.62,0.)]),base,hexc(k.get('dc','#0d0c0a')))
    if k.get('streak'):
        st=ramp(nz(2.3,7,.72,(3.4,3.4,.5)),[(k.get('s0',.52),0.),(.7,1.)]);base=mix(st,base,mix(k.get('sa',.6),base,hexc(k['streak'])));rg=mix(.4,rg,st)
    if k.get('mud'): # 바짓단과 장화에 튄 오물
        sp=n('ShaderNodeSeparateXYZ');L.new(co,sp.inputs[0]);h=ramp(sp.outputs['Z'],[(.0,1.),(.62,0.)]);h=mix(1.,h,ramp(nz(7,8,.75),[(.38,0.),(.62,1.)]),'MULTIPLY');base=mix(h,base,mix(.75,base,hexc('#17130c')))
    if k.get('wear'):
        bv=n('ShaderNodeBevel');bv.samples=6;bv.inputs['Radius'].default_value=k.get('wr',.005);g=n('ShaderNodeNewGeometry');dp=n('ShaderNodeVectorMath',operation='DOT_PRODUCT');L.new(bv.outputs[0],dp.inputs[0]);L.new(g.outputs['Normal'],dp.inputs[1])
        e=ramp(dp.outputs['Value'],[(.90,1.),(.992,0.)]);e=mix(1.,e,ramp(nz(30,6,.7),[(.42,0.),(.58,1.)]),'MULTIPLY');base=mix(e,base,hexc(k['wear']));wm=k.get('wm',.9);me=mix(e,(metal,)*3+(1,),(wm,)*3+(1,));rg=mix(e,rg,(.34,.34,.34,1))
    b1=n('ShaderNodeBump');b1.inputs['Strength'].default_value=k.get('b1',.25);b1.inputs['Distance'].default_value=k.get('bd',.006);L.new(big,b1.inputs['Height'])
    b2=n('ShaderNodeBump');b2.inputs['Strength'].default_value=k.get('b2',.3);b2.inputs['Distance'].default_value=.003;L.new(fine,b2.inputs['Height']);L.new(b1.outputs[0],b2.inputs['Normal']);L.new(b2.outputs[0],b.inputs['Normal'])
    REC[name]=(base,rg,me if me else metal,ao);return m
def wire(mode): # 굽기: 재질의 값을 그대로 내보내게 바꾼다
    for name,m in MATS.items():
        nt=m.node_tree;L=nt.links;o=nt.nodes['Material Output'];base,rg,me,ao=REC[name]
        if mode=='bsdf':L.new(nt.nodes['Principled BSDF'].outputs[0],o.inputs['Surface']);continue
        e=nt.nodes.get('E') or nt.nodes.new('ShaderNodeEmission');e.name='E';L.new(e.outputs[0],o.inputs['Surface'])
        if mode=='col':L.new(base,e.inputs[0])
        else:
            c=nt.nodes.get('CC') or nt.nodes.new('ShaderNodeCombineColor');c.name='CC';L.new(ao,c.inputs[0]);L.new(rg,c.inputs[1])
            if isinstance(me,(int,float)):c.inputs[2].default_value=me
            else:L.new(me,c.inputs[2])
            L.new(c.outputs[0],e.inputs[0])
suit=mat('suit','#e6e3da',.66,b1=.45,s1=11,s2=150,streak='#33281a',sa=.8,s0=.44,var=.5,dc='#1d160d',mud=1)
trim=mat('trim','#d6d3ca',.5,s1=14,s2=120,streak='#3a2e1c',wear='#8f9496',var=.6)
rub=mat('rubber','#1a1c1e',.48,s1=14,s2=170,b1=.2,var=.7,mud=1)
web=mat('web','#34332b',.86,s1=22,s2=280,var=.65)
steel=mat('steel','#868c8f',.34,1,streak='#4a2c17',var=.65)
gun=mat('gun','#30363a',.42,.55,wear='#a3a9ab')
tape=mat('tape','#5f5c50',.55,s1=30,streak='#2a2013')
scr=mat('screen','#7ff0b8',.2,dirt=0,var=.8);led=mat('led','#ff3a28',.3,dirt=0);lens=mat('lens','#fff0d0',.15,dirt=0);tag=mat('tag','#cbc8b8',.5,s1=30)
# ---------- 도우미: 정밀한 것(HI)과 가벼운 것(LO)을 짝으로 만든다 ----------
HI=[];LO=[]
def obj(name,me,m,smooth=True):
    o=bpy.data.objects.new(name,me);COL.objects.link(o)
    if m:me.materials.append(m)
    if smooth:me.shade_smooth()
    return o
def frombm(name,bm,m,smooth=True):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);bm.free();return obj(name,me,m,smooth)
def hi(o,g):HI.append((o,g));return o
def lo(o,g,bone,tint=0,em=0,keep=False):LO.append((o,g,bone,tint,em));return o
def bev(o,w=.01,seg=3):
    x=o.modifiers.new('b','BEVEL');x.width=w;x.segments=seg;x.limit_method='ANGLE';x.angle_limit=.6;x.harden_normals=True;return o
def box(c,s,m,bone,b=.008,rot=None,tint=0,em=0,g='gear'):
    r=None
    for k in (0,1):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=s,verts=bm.verts)
        if k and b>=.006:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=b*.75,segments=1,affect='EDGES')
        o=frombm('box',bm,m);o.location=c
        if rot:o.rotation_euler=rot
        if k:lo(o,g,bone,tint,em)
        else:hi(bev(o,b) if b else o,g);r=o
    return r
def cyl(p,q,r,m,bone,r2=None,b=.004,ls=12,tint=0,em=0,g='gear',low=True):
    p,q=Vector(p),Vector(q);d=q-p
    for k in (0,1):
        if k and not low:break
        bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=ls if k else 48,radius1=r,radius2=r if r2 is None else r2,depth=d.length);o=frombm('cyl',bm,m);o.location=(p+q)/2;o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
        if k:lo(o,g,bone,tint,em)
        else:hi(bev(o,b,2) if b else o,g)
def torus(c,n,R,r,m,bone,low=(18,5),sx=1,sz=1,tint=0,g='gear'):
    for k,(A,B) in enumerate(((72,14),low)):
        if not A:continue
        bm=bmesh.new();vs=[[bm.verts.new(((R+r*math.cos(b/B*6.2832))*math.cos(a/A*6.2832)*sx,(R+r*math.cos(b/B*6.2832))*math.sin(a/A*6.2832)*sz,r*math.sin(b/B*6.2832))) for b in range(B)] for a in range(A)]
        for a in range(A):
            for b in range(B):bm.faces.new((vs[a][b],vs[(a+1)%A][b],vs[(a+1)%A][(b+1)%B],vs[a][(b+1)%B]))
        o=frombm('tor',bm,m);o.location=c;o.rotation_euler=Vector(n).to_track_quat('Z','Y').to_euler();lo(o,g,bone,tint) if k else hi(o,g)
def ell(c,s,rot=None):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1);bm.transform(Matrix.Translation(c)@(rot.to_4x4() if rot else Matrix())@Matrix.Diagonal((*s,1)));return bm
def cap_(p,q,r1,r2,n=14):
    bm=bmesh.new();p,q=Vector(p),Vector(q)
    for i in range(n+1):
        t=i/n;e=bmesh.new();bmesh.ops.create_icosphere(e,subdivisions=3,radius=r1+(r2-r1)*t);e.transform(Matrix.Translation(p.lerp(q,t)));me=bpy.data.meshes.new('t');e.to_mesh(me);e.free();bm.from_mesh(me);bpy.data.meshes.remove(me)
    return bm
def evalmesh(o):return bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
def blend(name,parts,vox,m,g,bone,tris,smooth=8,fn=None,tint=0):
    bm=bmesh.new()
    for b in parts:
        me=bpy.data.meshes.new('t');b.to_mesh(me);b.free();bm.from_mesh(me);bpy.data.meshes.remove(me)
    o=frombm(name,bm,m);r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=vox;s=o.modifiers.new('s','SMOOTH');s.iterations=smooth;s.factor=.6
    me=evalmesh(o);old=o.data;o.modifiers.clear();o.data=me;bpy.data.meshes.remove(old)
    if fn:
        n=[v.normal.copy() for v in me.vertices]
        for v,k in zip(me.vertices,n):v.co+=k*fn(v.co)
        me.update()
    me.shade_smooth();me.calc_loop_triangles();q=bpy.data.objects.new(name+'_lo',me.copy());COL.objects.link(q);d=q.modifiers.new('d','DECIMATE');d.ratio=tris/len(me.loop_triangles);d.use_collapse_triangulate=True;me2=evalmesh(q);q.modifiers.clear();q.data=me2;me2.shade_smooth()
    x=o.modifiers.new('sub','SUBSURF');x.levels=x.render_levels=1;hi(o,g);lo(q,g,bone,tint);return o
def catmull(pts,n,close=False):
    v=[Vector(p) for p in pts];L=len(v);R=[]
    for i in range(L if close else L-1):
        a,b,c,d=(v[(i+k)%L] if close else v[min(max(i+k,0),L-1)] for k in (-1,0,1,2))
        for t in [x/n for x in range(n)]:R.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not close:R.append(v[-1])
    return R
def tube(pts,r,m,g,bone,rings=0,seg=(10,3),ls=6,close=False,hiobj=True):
    for k in ((0,1) if hiobj else (1,)):
        P=catmull(pts,seg[k],close);B=ls if k else 14;bm=bmesh.new();rows=[];u=None
        for i,p in enumerate(P):
            a=P[(i-1)%len(P)] if close else P[max(i-1,0)];b=P[(i+1)%len(P)] if close else P[min(i+1,len(P)-1)];d=(b-a).normalized();u=(u-d*u.dot(d)).normalized() if u else d.orthogonal().normalized();w=d.cross(u);rr=r+(rings*.5 if k and rings else 0);rows.append([bm.verts.new(p+(u*math.cos(j/B*6.2832)+w*math.sin(j/B*6.2832))*rr) for j in range(B)])
        for i in range(len(rows) if close else len(rows)-1):
            for j in range(B):bm.faces.new((rows[i][j],rows[i][(j+1)%B],rows[(i+1)%len(rows)][(j+1)%B],rows[(i+1)%len(rows)][j]))
        o=frombm('tube',bm,m);lo(o,g,bone) if k else hi(o,g)
    if rings:
        P=catmull(pts,40);L=[0]
        for a,b in zip(P,P[1:]):L.append(L[-1]+(b-a).length)
        n=int(L[-1]/.0125)
        for q in range(n):
            t=L[-1]*(q+.5)/n;i=max(1,next(j for j,x in enumerate(L) if x>=t));f=(t-L[i-1])/max(1e-6,L[i]-L[i-1]);torus(P[i-1].lerp(P[i],f),P[i]-P[i-1],r,rings,m,bone,(0,0),g=g)
def fbm(p,s,o=4):return noise.fractal(p*s,1,2,o)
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
# ---------- 굽기 ----------
R=S.render;R.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=24;R.threads_mode='FIXED';R.threads=4;wd=bpy.data.worlds.new('w');S.world=wd;wd.light_settings.distance=.22
def sel(objs,act):
    for o in bpy.data.objects:o.select_set(False)
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=act
for o,*_ in LO:o.hide_render=True
vis.hide_render=True
# 정밀한 것끼리 묶어 그늘(AO)을 먼저 구해 둔다
G={}
for o,g in HI:
    me=evalmesh(o);me.transform(o.matrix_world);q=bpy.data.objects.new('H',me);COL.objects.link(q);bpy.data.objects.remove(o);G.setdefault(g,[]).append(q)
for g,L in G.items():
    sel(L,L[0]);bpy.ops.object.join();G[g]=o=L[0];o.name='HI_'+g;a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=a
sel(G.values(),G['suit']);R.bake.target='VERTEX_COLORS'
for o in G.values():sel([o],o);bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
print('그늘',round(time.time()-T0),'초')
RULE=['T','H','L','L2','R','R2','A','A2','B','B2','suit','hose'];LG={}
for o,g,bone,tint,em in LO:
    me=o.data;me.transform(o.matrix_basis);o.matrix_basis=Matrix();n=len(me.vertices)
    for k,v in (('rule',RULE.index(bone)),('tint',tint),('em',em)):me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',[v]*n)
    LG.setdefault(g,[]).append(o)
parts=[]
for g,L in LG.items():sel(L,L[0]);bpy.ops.object.join();o=L[0];o.name='LO_'+g;o.hide_render=False;parts.append((g,o))
sel([o for _,o in parts],parts[0][1])
for _,o in parts:o.data.shade_smooth();o.data.set_sharp_from_angle(angle=math.radians(58))
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.0022,area_weight=.3)
bpy.ops.uv.average_islands_scale();bpy.ops.uv.pack_islands(margin=.0025,rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
IM={}
for k in 'cno':
    im=bpy.data.images.new('T'+k,SZ,SZ,float_buffer=False);im.colorspace_settings.name='sRGB' if k=='c' else 'Non-Color';IM[k]=im
bm_=bpy.data.materials.new('bake');bm_.use_nodes=True;tn=bm_.node_tree.nodes.new('ShaderNodeTexImage');bm_.node_tree.nodes.active=tn
for _,o in parts:o.data.materials.clear();o.data.materials.append(bm_)
for k,mode,ty,spp in (('n','bsdf','NORMAL',4),('c','col','EMIT',10),('o','orm','EMIT',10)):
    tn.image=IM[k];wire(mode);S.cycles.samples=spp
    for i,(g,o) in enumerate(parts):
        for h in G.values():h.hide_render=h!=G[g]
        for _,q in parts:q.hide_render=q!=o
        sel([G[g],o],o);bpy.ops.object.bake(type=ty,target='IMAGE_TEXTURES',use_selected_to_active=True,use_cage=True,cage_extrusion=.012 if g!='strap' else .022,max_ray_distance=.04 if g!='strap' else .07,margin=6,use_clear=i==0,normal_space='TANGENT')
    IM[k].filepath_raw=os.path.join(TMP,f'bk_{k}.png');IM[k].file_format='PNG';IM[k].save();print('굽기',k,round(time.time()-T0),'초')
from PIL import Image
for k,q,s in (('c',80,SZ),('n',84,SZ),('o',74,SZ//2)):Image.open(os.path.join(TMP,f'bk_{k}.png')).convert('RGB').resize((s,s),Image.LANCZOS).save(os.path.join(OUT,f'researcher_{k}.webp'),quality=q,method=6)
# ---------- 뼈대 무게와 내보내기. 게임 좌표 = (-x, z, y), 정면 -Z ----------
BN=RULE[:10];ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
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
def gather(objs):
    V=[];I=[]
    for o in objs:
        me=o.data;me.calc_loop_triangles();uv=me.uv_layers.active.data;cn=me.corner_normals;at={k:me.attributes[k].data for k in ('rule','tint','em')};key={}
        for t in me.loop_triangles:
            for l in t.loops:
                v=me.loops[l].vertex_index;n=cn[l].vector;u=uv[l].uv;k=(v,round(u.x,4),round(u.y,4),round(n.x,1),round(n.y,1),round(n.z,1))
                if k not in key:key[k]=len(V);p=me.vertices[v].co;w=sorted(weights(at['rule'][v].value,p).items(),key=lambda x:-x[1])[:4];w+=[('T',0)]*(4-len(w));V.append(((-p.x,p.z,p.y),(-n.x,n.z,n.y),(u.x,u.y),[BN.index(a) for a,_ in w],[b for _,b in w],(at['tint'][v].value,at['em'][v].value)))
                I.append(key[k])
    return V,I
def pack(V,I,skin=True):
    P=np.array([v[0] for v in V]);lo_,hi_=P.min(0),P.max(0);sc=(hi_-lo_).max();n=len(V);o=[]
    o.append(np.round((P-lo_)/sc*65535).astype('<u2').tobytes());o.append(np.round(np.array([v[2] for v in V]).clip(0,1)*65535).astype('<u2').tobytes());o.append(np.array(I,'<u2').tobytes());o.append(np.round(np.array([v[1] for v in V])*127).astype('i1').tobytes())
    if skin:
        o.append(np.array([v[3] for v in V],'u1').tobytes());w=np.array([v[4] for v in V]);w=np.round(w*255).astype(int);w[:,0]+=255-w.sum(1);o.append(w.astype('u1').tobytes());o.append(np.round(np.array([v[5] for v in V])*255).astype('u1').tobytes())
    b=b''.join(x+b'\0'*(-len(x)%4) for x in o);return b,dict(n=n,i=len(I),lo=[round(float(x),5) for x in lo_],sc=round(float(sc),6))
parts.sort(key=lambda q:q[0]=='suit') # 바깥 장비부터 그리면 가려진 옷을 덜 칠한다
V,I=gather([o for _,o in parts]);b1,m1=pack(V,I);far=[] # 멀리서 쓰는 더 가벼운 몸
for g,o in parts:
    q=o.copy();q.data=o.data.copy();COL.objects.link(q);d=q.modifiers.new('d','DECIMATE');d.ratio=.34 if g=='suit' else .3;d.use_collapse_triangulate=True;me=evalmesh(q);q.modifiers.clear();q.data=me;far.append(q)
V2,I2=gather(far);b3,m3=pack(V2,I2);me=vis.data;me.calc_loop_triangles();vv=[((-v.co.x,v.co.z,v.co.y),(-v.normal.x,v.normal.z,v.normal.y),VUV[i]) for i,v in enumerate(me.vertices)];vi=[x for t in me.loop_triangles for x in t.vertices];b2,m2=pack(vv,vi,False)
g_=lambda p:[round(-p.x,4),round(p.z,4),round(p.y,4)]
J=dict(mesh=m1,far={**m3,'at':len(b1)},visor={**m2,'at':len(b1)+len(b3)},bones=dict(H=g_(NECK),L=g_(HIP[0]),R=g_(HIP[1]),L2=g_(KN[0]),R2=g_(KN[1]),A=g_(SH[0]),B=g_(SH[1]),A2=g_(EL[0]),B2=g_(EL[1])),order=BN)
open(os.path.join(OUT,'researcher.bin'),'wb').write(b1+b3+b2);json.dump(J,open(os.path.join(OUT,'researcher.json'),'w'))
print('삼각형',len(I)//3,'멀리',len(I2)//3,'꼭짓점',len(V),'유리',len(vi)//3,{f:os.path.getsize(os.path.join(OUT,f))//1024 for f in sorted(os.listdir(OUT))},round(time.time()-T0),'초')
if os.environ.get('ART_BLEND'):bpy.ops.wm.save_as_mainfile(filepath=os.environ['ART_BLEND'])

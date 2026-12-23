# 모델 만들기 도구: 재질, 모양 도우미, 굽기, 내보내기. researcher.py와 monster.py가 함께 쓴다.
#   pip install bpy==5.2.6 numpy pillow     python art/researcher.py [텍스처 크기=1024]     python art/monster.py
# 정밀한 모델(HI)의 주름·재질을 가벼운 모델(LO)의 그림으로 옮겨 담아(굽기) src/assets/에 쓴다.
# 순서: 1 모양 → 2 색 → 3 재질. 4 빛 ~ 7 카메라는 게임 안에서 한다(src/skin.js, src/light.js).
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
MATS={};REC={};AOD=0;LB=.006
def near_ao(d):global AOD;AOD=d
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
    if AOD: # 넓고 평평한 물건은 꼭짓점이 적으므로 그늘을 그 자리에서 계산한다
        at=n('ShaderNodeAmbientOcclusion');at.samples=5;at.inputs['Distance'].default_value=AOD
    else:at=n('ShaderNodeAttribute');at.attribute_name='ao'
    ao=at.outputs['Color']
    base=mix(ramp(ao,[(.12,k.get('dirt',.85)),(.62,0.)]),base,hexc(k.get('dc','#0d0c0a')))
    if k.get('streak'):
        st=ramp(nz(2.3,7,.72,(3.4,3.4,.5)),[(k.get('s0',.52),0.),(.7,1.)]);base=mix(st,base,mix(k.get('sa',.6),base,hexc(k['streak'])));rg=mix(st,rg,(k['sr'],)*3+(1,)) if 'sr' in k else mix(.4,rg,st)
    if k.get('mud'): # 바짓단과 장화에 튄 오물
        sp=n('ShaderNodeSeparateXYZ');L.new(co,sp.inputs[0]);h=ramp(sp.outputs['Z'],[(.0,1.),(.62,0.)]);h=mix(1.,h,ramp(nz(7,8,.75),[(.38,0.),(.62,1.)]),'MULTIPLY');base=mix(h,base,mix(.75,base,hexc('#17130c')))
    if k.get('stripe'): # 비스듬한 경고 줄무늬
        w=n('ShaderNodeTexWave',wave_type='BANDS',bands_direction='DIAGONAL');w.inputs['Scale'].default_value=k.get('sf',1.1);L.new(co,w.inputs['Vector']);base=mix(ramp(w.outputs['Color'],[(.49,0.),(.51,1.)]),base,hexc(k['stripe']))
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
        if k and b>=LB:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=b*.75,segments=1,affect='EDGES')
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
def taper(pts,r1,r2,m,g,bone,seg=(8,5),ls=5,k=.8,fn=None,hiobj=True,em=0): # 끝으로 갈수록 가늘어지는 촉수·이빨·발톱
    for q in ((0,1) if hiobj else (1,)):
        P=catmull(pts,seg[0] if q==0 else 1);
        if q:P=[P[round(i*(len(P)-1)/max(1,seg[1]))] for i in range(seg[1]+1)] if seg[1]<len(P) else P
        B=ls if q else 14;bm=bmesh.new();rows=[];u=None;n=len(P)
        for i,p in enumerate(P[:-1]):
            d=(P[i+1]-P[max(i-1,0)]).normalized();u=(u-d*u.dot(d)).normalized() if u else d.orthogonal().normalized();w=d.cross(u);r=r2+(r1-r2)*(1-i/(n-1))**k
            rows.append([bm.verts.new(c+(c-p).normalized()*(fn(c) if fn and q==0 else 0)) for c in (p+(u*math.cos(j/B*6.2832)+w*math.sin(j/B*6.2832))*r for j in range(B))])
        tip=bm.verts.new(P[-1])
        for i in range(len(rows)-1):
            for j in range(B):bm.faces.new((rows[i][j],rows[i][(j+1)%B],rows[i+1][(j+1)%B],rows[i+1][j]))
        for j in range(B):bm.faces.new((rows[-1][j],rows[-1][(j+1)%B],tip))
        o=frombm('taper',bm,m);lo(o,g,bone,0,em) if q else hi(o,g)
# ---------- 굽기 ----------
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
R=S.render;R.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=24;R.threads_mode='FIXED';R.threads=4;wd=bpy.data.worlds.new('w');S.world=wd;wd.light_settings.distance=.22
def sel(objs,act):
    for o in bpy.data.objects:o.select_set(False)
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=act
def bake(name,RULE,cage={},hide=(),Q=(80,84,74),uv=None,spp=(4,10,10),pack_=None): # 그림 세 장(색, 주름, 그늘·거칠기·금속)을 만들고 가벼운 조각들을 돌려준다
    for o,*_ in LO:o.hide_render=True
    for o in hide:o.hide_render=True
    # 정밀한 것끼리 묶어 그늘(AO)을 먼저 구해 둔다
    G={}
    dg=bpy.context.evaluated_depsgraph_get();ms=[] # 물건이 수천 개일 때도 빠르도록 한 번에 계산한다
    for o,g in HI:me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));me.transform(o.matrix_world);ms.append((g,me))
    bpy.data.batch_remove([o for o,_ in HI])
    for g,me in ms:q=bpy.data.objects.new('H',me);COL.objects.link(q);G.setdefault(g,[]).append(q)
    for g,L in G.items():
        sel(L,L[0]);bpy.ops.object.join();G[g]=o=L[0];o.name='HI_'+g;a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=a
    sel(G.values(),next(iter(G.values())));R.bake.target='VERTEX_COLORS'
    if not AOD:
        for o in G.values():sel([o],o);bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    print('그늘',round(time.time()-T0),'초')
    LG={}
    for o,g,bone,tint,em in LO:
        me=o.data;me.transform(o.matrix_basis);o.matrix_basis=Matrix();n=len(me.vertices)
        for k,v in (('rule',RULE.index(bone)),('tint',tint),('em',em)):me.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',[v]*n)
        LG.setdefault(g,[]).append(o)
    parts=[]
    for g,L in LG.items():sel(L,L[0]);bpy.ops.object.join();o=L[0];o.name='LO_'+g;o.hide_render=False;parts.append((g,o))
    sel([o for _,o in parts],parts[0][1])
    for _,o in parts:o.data.shade_smooth();o.data.set_sharp_from_angle(angle=math.radians(58))
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.0022,area_weight=.3)
    bpy.ops.uv.average_islands_scale()
    if uv:bpy.ops.object.mode_set(mode='OBJECT');[uv(o) for _,o in parts];bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.uv.pack_islands(**(pack_ or dict(margin=.0025)),rotate=True);bpy.ops.object.mode_set(mode='OBJECT')
    IM={}
    for k in 'cno':
        im=bpy.data.images.new('T'+k,SZ,SZ,float_buffer=False);im.colorspace_settings.name='sRGB' if k=='c' else 'Non-Color';IM[k]=im
    bm_=bpy.data.materials.new('bake');bm_.use_nodes=True;tn=bm_.node_tree.nodes.new('ShaderNodeTexImage');bm_.node_tree.nodes.active=tn
    for _,o in parts:o.data.materials.clear();o.data.materials.append(bm_)
    for k,mode,ty,spp in (('n','bsdf','NORMAL',spp[0]),('c','col','EMIT',spp[1]),('o','orm','EMIT',spp[2])):
        tn.image=IM[k];wire(mode);S.cycles.samples=spp
        for i,(g,o) in enumerate(parts):
            for h in G.values():h.hide_render=h!=G[g]
            for _,q in parts:q.hide_render=q!=o
            sel([G[g],o],o);bpy.ops.object.bake(type=ty,target='IMAGE_TEXTURES',use_selected_to_active=True,use_cage=True,cage_extrusion=cage.get(g,(.012,.04))[0],max_ray_distance=cage.get(g,(.012,.04))[1],margin=6,use_clear=i==0,normal_space='TANGENT')
        IM[k].filepath_raw=os.path.join(TMP,f'bk_{name}_{k}.png');IM[k].file_format='PNG';IM[k].save();print('굽기',k,round(time.time()-T0),'초')
    from PIL import Image
    for k,q,s in (('c',Q[0],SZ),('n',Q[1],SZ),('o',Q[2],SZ//2)):Image.open(os.path.join(TMP,f'bk_{name}_{k}.png')).convert('RGB').resize((s,s),Image.LANCZOS).save(os.path.join(OUT,f'{name}_{k}.webp'),quality=q,method=6)
    return parts
# ---------- 내보내기. 게임 좌표 = (-x, z, y), 정면 -Z ----------
def gather(objs,BN,weights):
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
    if skin and skin!='tm':
        o.append(np.array([v[3] for v in V],'u1').tobytes());w=np.array([v[4] for v in V]);w=np.round(w*255).astype(int);w[:,0]+=255-w.sum(1);o.append(w.astype('u1').tobytes());o.append(np.round(np.array([v[5] for v in V])*255).astype('u1').tobytes())
    if skin=='tm':o.append(np.round(np.array([v[5] for v in V])*255).astype('u1').tobytes())
    b=b''.join(x+b'\0'*(-len(x)%4) for x in o);return b,dict(n=n,i=len(I),lo=[round(float(x),5) for x in lo_],sc=round(float(sc),6))
def far(parts,ratio): # 멀리서 쓰는 더 가벼운 몸
    F=[]
    for g,o in parts:
        q=o.copy();q.data=o.data.copy();COL.objects.link(q);d=q.modifiers.new('d','DECIMATE');d.ratio=ratio.get(g,.3);d.use_collapse_triangulate=True;me=evalmesh(q);q.modifiers.clear();q.data=me;F.append(q)
    return F
def preview(name,views,size=(440,640),spp=10,spots=[Vector((0,0,0))]): # 굽기 전에 정밀한 모델을 빨리 살펴본다. views: {이름: (카메라, 바라보는 곳)}
    for o,*_ in LO:o.hide_render=True
    for n,m in MATS.items():
        b=m.node_tree.nodes['Principled BSDF'];q=REC[n]
        for i,v in (('Base Color',q[0]),('Roughness',q[1]),('Metallic',q[2])):
            if isinstance(v,(int,float)):b.inputs[i].default_value=v
            else:m.node_tree.links.new(v,b.inputs[i])
        if AOD:continue
        w=m.node_tree.nodes.new('ShaderNodeRGB');w.outputs[0].default_value=(1,1,1,1)
        for l in list(q[3].links):m.node_tree.links.new(w.outputs[0],l.to_socket)
    S.cycles.samples=spp;S.cycles.use_denoising=True;R.resolution_x,R.resolution_y=size;wd.use_nodes=True;wd.node_tree.nodes['Background'].inputs[0].default_value=(.02,.024,.026,1)
    for q,p,e,sz in [(q,*x) for q in spots for x in (((-1.6,-2.4,3.2),95,.7),((2.2,1.6,2.8),90,.6),((.5,-3.4,1.2),22,.5))]:
        l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=sz;o=bpy.data.objects.new('l',l);COL.objects.link(o);o.location=q+Vector(p);o.rotation_euler=(Vector((0,0,1.2))-Vector(p)).to_track_quat('-Z','Y').to_euler()
    c=bpy.data.cameras.new('c');c.lens=50;cam=bpy.data.objects.new('c',c);COL.objects.link(cam);S.camera=cam
    for v,(a,b) in views.items():
        cam.location=a;cam.rotation_euler=(Vector(b)-Vector(a)).to_track_quat('-Z','Y').to_euler();R.filepath=os.path.join(TMP,f'pv_{name}_{v}.png');bpy.ops.render.render(write_still=True)
    print('미리보기',round(time.time()-T0),'초')
g_=lambda p:[round(-p.x,4),round(p.z,4),round(p.y,4)]
def save(name,blobs,J): # blobs: {이름: (바이트, 정보)}
    at=0
    with open(os.path.join(OUT,name+'.bin'),'wb') as f:
        for k,(b,m) in blobs.items():J[k]={**m,'at':at};f.write(b);at+=len(b)
    json.dump(J,open(os.path.join(OUT,name+'.json'),'w'));print({k:m['i']//3 for k,(b,m) in blobs.items()},{f:os.path.getsize(os.path.join(OUT,f))//1024 for f in sorted(os.listdir(OUT)) if f.startswith(name)},round(time.time()-T0),'초')
    if os.environ.get('ART_BLEND'):bpy.ops.wm.save_as_mainfile(filepath=os.environ['ART_BLEND'])

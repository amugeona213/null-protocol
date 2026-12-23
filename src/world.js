// 3D 시설. 층마다 한 번만 만들고, 움직이지 않는 것은 몇 덩어리로 합쳐 그린다.
import * as THREE from 'three';
import {CW,GW,GH,FN,FS,FT,ROOMS,DOORS,PROPS,FI,FLOORS,LAMPS,DUCT,PARTS,TR,org,hallC,grid,floorAt} from './map.js';
import {Q} from './data.js';
import {pickDetail} from './researcher.js';
import {C,baked,floorMat,lightAt,lampDir,uBake} from './light.js';
import {canvas,tex,makeAgent,makeMonster,makeSlime,makeBody,slimeMesh,animAgent,freeAgent} from './agents.js';
import {wallTex,floorTile,ceilTex,grungeTex,ductTex,overlay,lightMap,signTex,atlas,DECAL,handTex,tankTex,glow,lookOf} from './textures.js';
export {makeAgent,makeMonster,makeSlime,animAgent,freeAgent};
const H=3.2,DH=2.45,D0=H+.06,D1=H+1.16,DW=.62; // 통로 바닥·천장 높이와 반폭
export const DUCT_EYE=D0+.62;
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
const lam=(c,o)=>new THREE.MeshLambertMaterial({color:c,...o});
const PUMP=new THREE.CylinderGeometry(.15,.17,.62,14),FIST=new THREE.SphereGeometry(.085,10,8);
let hs=7;const hr=()=>(hs=(hs*16807)%2147483647)/2147483647; // 꾸미기용 난수 (층마다 늘 같은 모양)

/* ---------- 면을 모아 한 덩어리로 ---------- */
class Geo{
 constructor(f){this.f=f;this.p=[];this.n=[];this.u=[];this.c=[];this.l=[];this.i=[]}
 // n: 면 방향 하나, 또는 꼭짓점마다 하나씩 넷. lit: 구운 빛을 받을지
 quad(v,n,uv,col,lit=true){const b=this.p.length/3,m=Array.isArray(n[0]);for(let k=0;k<4;k++){const w=m?n[k]:n;this.p.push(...v[k]);this.n.push(...w);this.u.push(...uv[k]);this.c.push(col.r,col.g,col.b);if(lit)this.l.push(...lightAt(this.f,v[k][0]+w[0]*.15,v[k][1],v[k][2]+w[2]*.15,...w));else this.l.push(0,0,0)}this.i.push(b,b+1,b+2,b,b+2,b+3)}
 box(x0,y0,z0,x1,y1,z1,col,lit=true,all=false){const s=.7,q=(v,n,a,b,c,d)=>this.quad(v,n,[[a*s,b*s],[c*s,b*s],[c*s,d*s],[a*s,d*s]],col,lit);
  q([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1],x0,y0,x1,y1);q([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1],x1,y0,x0,y1);
  q([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0],z1,y0,z0,y1);q([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0],z0,y0,z1,y1);
  q([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0],x0,z1,x1,z0);if(y0>.3||all)q([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0],x0,z0,x1,z1)}
 cyl(x,z,r,y0,y1,col,lit=true,seg=16,r2=r,cap=true){const s=Math.sin,c=Math.cos;for(let i=0;i<seg;i++){const a=i/seg*6.2832,b=(i+1)/seg*6.2832,m=(a+b)/2,A=[s(a),0,c(a)],B=[s(b),0,c(b)];
  this.quad([[x+s(a)*r,y0,z+c(a)*r],[x+s(b)*r,y0,z+c(b)*r],[x+s(b)*r2,y1,z+c(b)*r2],[x+s(a)*r2,y1,z+c(a)*r2]],[A,B,B,A],[[a*r*.7,y0*.7],[b*r*.7,y0*.7],[b*r*.7,y1*.7],[a*r*.7,y1*.7]],col,lit);
  if(cap)this.quad([[x,y1,z],[x+s(a)*r2,y1,z+c(a)*r2],[x+s(b)*r2,y1,z+c(b)*r2],[x,y1,z]],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],col,lit)}}
 // 가로로 누운 관: 축 x 또는 z
 pipe(ax,a0,a1,o,y,r,col,seg=8){for(let i=0;i<seg;i++){const a=i/seg*6.2832,b=(i+1)/seg*6.2832,P=(t,k)=>ax==='x'?[t,y+Math.sin(k)*r,o+Math.cos(k)*r]:[o+Math.cos(k)*r,y+Math.sin(k)*r,t],N=k=>ax==='x'?[0,Math.sin(k),Math.cos(k)]:[Math.cos(k),Math.sin(k),0],n=Math.max(1,Math.round((a1-a0)/2));
  for(let j=0;j<n;j++){const t0=a0+(a1-a0)*j/n,t1=a0+(a1-a0)*(j+1)/n,v=[P(t0,a),P(t1,a),P(t1,b),P(t0,b)];if(ax!=='x')v.reverse();const m=ax==='x'?[N(a),N(a),N(b),N(b)]:[N(b),N(b),N(a),N(a)];this.quad(v,m,[[t0*.7,a*.2],[t1*.7,a*.2],[t1*.7,b*.2],[t0*.7,b*.2]],col)}}}
 // 붙이는 그림: 가운데, 가로·세로 방향 벡터, 면 방향, 아틀라스 칸
 decal(p,u,v,n,i,col){const a=i%4*.25+.002,b=1-Math.floor(i/4)*.25-.002,w=.246;this.quad([[p[0]-u[0]-v[0],p[1]-u[1]-v[1],p[2]-u[2]-v[2]],[p[0]+u[0]-v[0],p[1]+u[1]-v[1],p[2]+u[2]-v[2]],[p[0]+u[0]+v[0],p[1]+u[1]+v[1],p[2]+u[2]+v[2]],[p[0]-u[0]+v[0],p[1]-u[1]+v[1],p[2]-u[2]+v[2]]],n,[[a,b-w],[a+w,b-w],[a+w,b],[a,b]],col||WH)}
 mesh(mat){const g=new THREE.BufferGeometry(),F=THREE.Float32BufferAttribute;g.setAttribute('position',new F(this.p,3));g.setAttribute('normal',new F(this.n,3));g.setAttribute('uv',new F(this.u,2));g.setAttribute('color',new F(this.c,3));g.setAttribute('bl',new F(this.l,3));g.setIndex(this.i);return new THREE.Mesh(g,mat)}}
const WH=C('#ffffff'),DV=new THREE.Vector3();

export class World{
 constructor(cv){
  this.r=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});this.ratio=+Q.get('ratio')||Math.min(devicePixelRatio||1,1.5);this.r.setPixelRatio(this.ratio);
  this.r.toneMapping=THREE.ACESFilmicToneMapping;this.r.toneMappingExposure=1.12;
  const s=this.s=new THREE.Scene();s.background=C('#020304');s.fog=new THREE.Fog('#05090a',5,46);
  this.cam=new THREE.PerspectiveCamera(74,1,.06,110);this.cam.rotation.order='YXZ';s.add(this.cam);
  this.hemi=new THREE.HemisphereLight('#aebfc4','#2a2f30',.3);this.dir=new THREE.DirectionalLight('#c4d4da',.22);this.dir.position.set(.35,1,.25);s.add(this.hemi,this.dir);
  this.torch=new THREE.SpotLight('#ffeccb',0,30,.56,.8,.85);this.torch.position.set(.22,-.18,0);this.torch.target.position.set(0,-.12,-6);this.cam.add(this.torch,this.torch.target);
  this.fl=new THREE.PointLight('#cfe2ea',0,7.5,1.2);s.add(this.fl);
  this.power=1;this.F={};this.f=-1;this.em=new THREE.MeshBasicMaterial({vertexColors:true});this.halo=new THREE.SpriteMaterial({map:glow(),color:'#dfeef2',transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false});this.init();this.setFloor(0);this.slime=new THREE.Group();this.bodies=new THREE.Group();s.add(this.slime,this.bodies);this.bk={};this.resize();addEventListener('resize',()=>this.resize())}
 resize(){const w=innerWidth,h=innerHeight;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.fov=w/h<1?86:72;this.cam.updateProjectionMatrix()}
 // 층은 처음 갈 때 만들고, 지나온 층은 바로 아래층만 남기고 치운다
 setFloor(f){if(this.f===f)return;const old=this.f;if(this.F[old])this.F[old].g.visible=false;this.f=f;if(!this.F[f])this.build(f);for(const k in this.F)if(+k!==f&&+k!==old)this.drop(k);const F=this.F[f];F.g.visible=true;this.dev=F.dev;this.signs=F.signs;this.holo=F.holo;this.hm=F.hm;this.shut=F.shut;this.exits=F.exits}
 drop(k){const F=this.F[k];delete this.F[k];this.s.remove(F.g);const keep=new Set([this.halo,this.em]);F.g.traverse(o=>{if(!o.isMesh)return;if(o.geometry!==PUMP)o.geometry.dispose();const m=o.material;if(keep.has(m))return;if(m.map&&!m.map._keep)m.map.dispose();m.dispose()});F.own.forEach(t=>t.dispose())}
 build(f){
  hs=77+f*991;const s=new THREE.Group(),F=this.F[f]={g:s,dev:{},signs:[],shut:{},exits:[],own:[]};this.s.add(s);const [ox,oy]=org(f),FL=FLOORS[f],TABLE={...hallC(f),r:TR},lamps=LAMPS[f];
  const ce=new Geo(f),walls={},floors={},DC=new Geo(f),holes=new Map();
  const V=FI[f].filter(i=>i.type==='vent');for(const v of V)holes.set(v.cy*GW+v.cx,.5);for(const [x,y] of FL.peep)holes.set(y*GW+x,.2);
  for(let y=oy;y<oy+FL.h;y++)for(let x=ox;x<ox+FL.w;x++){const r=cell(x,y);if(r<0)continue;const R=ROOMS[r],k=lookOf(R),a=x*CW,b=y*CW,c=a+CW,d=b+CW,fl=floors[k]=floors[k]||new Geo(f);
   fl.quad([[a,0,d],[c,0,d],[c,0,b],[a,0,b]],[0,1,0],[[a/4,d/4],[c/4,d/4],[c/4,b/4],[a/4,b/4]],WH,false);
   const cq=(x0,z0,x1,z1)=>ce.quad([[x0,H,z0],[x1,H,z0],[x1,H,z1],[x0,H,z1]],[0,-1,0],[[x0/4,z0/4],[x1/4,z0/4],[x1/4,z1/4],[x0/4,z1/4]],WH),q=holes.get(y*GW+x),mx=a+1,mz=b+1;
   if(q){cq(a,b,c,mz-q);cq(a,mz+q,c,d);cq(a,mz-q,mx-q,mz+q);cq(mx+q,mz-q,c,mz+q)}else for(const i of [0,1])for(const j of [0,1])cq(a+i,b+j,a+i+1,b+j+1);
   const g=walls[r]=walls[r]||new Geo(f),wall=(p,q,n)=>{const t=(n[0]?p[1]:p[0])/4,dt=(n[0]?q[1]-p[1]:q[0]-p[0])/8;for(let k=0;k<4;k++)for(let j=0;j<2;j++){const y0=H*k/4,y1=H*(k+1)/4,A=[p[0]+(q[0]-p[0])*j/2,p[1]+(q[1]-p[1])*j/2],B=[p[0]+(q[0]-p[0])*(j+1)/2,p[1]+(q[1]-p[1])*(j+1)/2],u0=t+dt*j,u1=t+dt*(j+1);g.quad([[A[0],y0,A[1]],[B[0],y0,B[1]],[B[0],y1,B[1]],[A[0],y1,A[1]]],n,[[u0,k/4],[u1,k/4],[u1,(k+1)/4],[u0,(k+1)/4]],WH)}
     // 벽에 붙는 얼룩과 표지
     const z=hr(),m=[(p[0]+q[0])/2+n[0]*.012,0,(p[1]+q[1])/2+n[2]*.012],u=[(q[0]-p[0])/2,0,(q[1]-p[1])/2],D=(i,w,h,y)=>DC.decal([m[0],y,m[2]],[u[0]*w,0,u[2]*w],[0,h,0],n,i);
     if(R.x0==null){if(z<.05)D(DECAL.warn,.42,.42,1.65);else if(z<.1)D(DECAL.exit,.4,.4,1.9);else if(z<.14)D(DECAL.stop,.42,.42,1.7);else if(z<.2)D(DECAL.hand,.55,.55,1.35);else if(z<.24)D(DECAL.panel,.42,.46,1.45);else if(z<.29)D(DECAL.claw,.6,.6,1.4);else if(z<.42)D(DECAL.rust,.8,.8,2.2)}
     else if(z<.05)D(DECAL.mask,.4,.4,1.75);else if(z<.09)D(DECAL.board,.7,.6,1.7);else if(z<.12)D(DECAL.hand,.55,.55,1.3);else if(z<.24)D(DECAL.rust,.8,.8,2.2);else if(z<.27)D(DECAL.claw,.6,.6,1.5);else if(z<.3)D(DECAL.crack,.6,.6,1.6)};
   if(cell(x,y-1)<0)wall([a,b],[c,b],[0,0,1]);if(cell(x,y+1)<0)wall([c,d],[a,d],[0,0,-1]);if(cell(x-1,y)<0)wall([a,d],[a,b],[1,0,0]);if(cell(x+1,y)<0)wall([c,b],[c,d],[-1,0,0]);
   {const z=hr(),i=z<.018?DECAL.splat:z<.036?DECAL.paper:z<.05?DECAL.rubble:z<.062?DECAL.drag:z<.085?DECAL.crack:-1;if(i>=0){const w=.55+hr()*.5,t=hr()*6.28,u=[Math.cos(t)*w,0,Math.sin(t)*w];DC.decal([mx,.008+hr()*.004,mz],u,[u[2],0,-u[0]],[0,1,0],i)}}}
  const own=t=>{F.own.push(t);return t},over=own(overlay(f)),lm=own(lightMap(f)),rect=new THREE.Vector4(ox*CW,oy*CW,FL.w*CW,FL.h*CW);
  for(const k in floors){const t=floorTile(k);t._keep=1;s.add(floors[k].mesh(floorMat(new THREE.MeshPhongMaterial({map:t,specular:k==='tile'?'#3a4144':'#1d2123',shininess:k==='tile'?46:18}),over,lm,rect)))}
  const bm=o=>baked(new THREE.MeshLambertMaterial({vertexColors:true,...o})),keepT=t=>{t._keep=1;return t};
  s.add(ce.mesh(bm({map:keepT(ceilTex())})));for(const i in walls)s.add(walls[i].mesh(bm({map:wallTex(ROOMS[i])})));
  // 움직이지 않는 물건들: P=빛을 받는 것, E=스스로 빛나는 것
  const P=new Geo(f),E=new Geo(f);
  for(const l of lamps){P.box(l.x-.78,H-.1,l.z-.2,l.x+.78,H-.02,l.z+.2,C('#3c4244'));if(l.i&&!l.fl){const c=C(l.c).lerp(WH,.35).multiplyScalar(.55+.45*l.i);E.box(l.x-.7,H-.125,l.z-.13,l.x+.7,H-.09,l.z-.03,c,false,true);E.box(l.x-.7,H-.125,l.z+.03,l.x+.7,H-.09,l.z+.13,c,false,true)}else P.box(l.x-.7,H-.12,l.z-.12,l.x+.7,H-.09,l.z+.12,C('#15191a'))
   if(!l.i&&hr()<.5)P.box(l.x+.3,H-.75,l.z-.01,l.x+.32,H-.1,l.z+.01,C('#0d0f10'))}
  for(const d of DOORS){if(d.f!==f)continue;const x0=d.x0*CW,x1=(d.x1+1)*CW,z0=d.y0*CW,z1=(d.y1+1)*CW,R=ROOMS[d.r],O=ROOMS[d.r2],o=C('#3b4245'),st=C(R.col).lerp(C('#17191a'),.15),k=C('#4d5355');P.box(x0,DH,z0,x1,H,z1,k);
   const post=(a,b,c,e)=>P.box(a,0,b,c,DH+.08,e,o);
   for(const near of [0,1]){if(d.ax==='y'){const z=near?z1:z0,q=near?1:-1;post(x0-.02,z-.14,x0+.18,z+.14);post(x1-.18,z-.14,x1+.02,z+.14);P.box(x0-.02,DH-.06,z-.14,x1+.02,DH+.12,z+.14,o);P.box(x0+.18,DH-.1,z+q*.1,x1-.18,DH-.06,z+q*.15,st);E.box(x1-.1,1.25,z+q*.141,x1-.04,1.33,z+q*.15,C('#8c2a20'),false)}
    else{const x=near?x1:x0,q=near?1:-1;post(x-.14,z0-.02,x+.14,z0+.18);post(x-.14,z1-.18,x+.14,z1+.02);P.box(x-.14,DH-.06,z0-.02,x+.14,DH+.12,z1+.02,o);P.box(x+q*.1,DH-.1,z0+.18,x+q*.15,DH-.06,z1-.18,st);E.box(x+q*.141,1.25,z0+.04,x+q*.15,1.33,z0+.1,C('#8c2a20'),false)}}
   // 벽 속으로 밀려 들어간 철문 끝
   const mx=(x0+x1)/2,mz=(z0+z1)/2,leaf=C('#5a6265');if(d.ax==='y'){P.box(x0,0,mz-.06,x0+.34,DH,mz+.06,leaf);P.box(x1-.34,0,mz-.06,x1,DH,mz+.06,leaf);for(let x=x0+1;x<x1;x+=2)DC.decal([x,.012,mz],[1,0,0],[0,0,-.32],[0,1,0],DECAL.hazard)}else{P.box(mx-.06,0,z0,mx+.06,DH,z0+.34,leaf);P.box(mx-.06,0,z1-.34,mx+.06,DH,z1,leaf);DC.decal([mx,.012,mz],[0,0,1],[.32,0,0],[0,1,0],DECAL.hazard)}
   const lab=(name,col,x,z,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.37),new THREE.MeshBasicMaterial({map:signTex(name,col)}));m.position.set(x,DH+.37,z);m.rotation.y=ry;s.add(m);F.signs.push(m.material)};
   if(d.ax==='y'){const inn=d.dir>0?z1:z0,out=d.dir>0?z0:z1;lab(R.n,R.col,mx,out-d.dir*.03,d.dir>0?Math.PI:0);lab(O.n,O.col,mx,inn+d.dir*.03,d.dir>0?0:Math.PI)}
   else{const inn=d.dir>0?x1:x0,out=d.dir>0?x0:x1;lab(R.n,R.col,out-d.dir*.03,mz,d.dir>0?-Math.PI/2:Math.PI/2);lab(O.n,O.col,inn+d.dir*.03,mz,d.dir>0?Math.PI/2:-Math.PI/2)}}
  this.pipes(P,f,holes);this.vents(P,f,V,FL.peep);const TK=new Geo(f);this.props(P,E,f,TABLE,DC,TK);this.devices(P,E,f,s,F);
  const ph=o=>baked(new THREE.MeshPhongMaterial({vertexColors:true,specular:'#2f3639',shininess:26,...o}));
  s.add(P.mesh(ph({map:keepT(grungeTex())})));s.add(E.mesh(this.em));if(TK.i.length){const m=new THREE.MeshBasicMaterial({map:tankTex(f===2||f===0?'#1a5238':'#1b4a58')});F.tk=m;s.add(TK.mesh(m))}s.add(DC.mesh(bm({map:keepT(atlas()),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})));
  for(const l of lamps){if(!l.i||l.fl)continue;const h=new THREE.Sprite(this.halo);h.position.set(l.x,H-.2,l.z);h.scale.set(3*l.i+.4,1*l.i+.2,1);s.add(h)}
  F.fl=lamps.filter(l=>l.fl);F.fm=new THREE.MeshBasicMaterial({color:'#dfeef2'});for(const l of F.fl){const m=new THREE.Mesh(new THREE.BoxGeometry(1.4,.035,.2),F.fm);m.position.set(l.x,H-.13,l.z);s.add(m)}
  s.add(F.duct=this.ducts(f,V,FL.peep));F.duct.visible=false;
  // 중앙 탁자의 홀로그램
  const h=F.holo=new THREE.Group();h.position.set(TABLE.x,1.7,TABLE.z);s.add(h);const hm=F.hm=new THREE.MeshBasicMaterial({color:'#7fb9bf',wireframe:true,transparent:true,opacity:.32});
  h.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.46,1),hm));for(const [r,a] of [[.78,.4],[.98,-.5]]){const t=new THREE.Mesh(new THREE.TorusGeometry(r,.008,4,48),hm);t.rotation.x=Math.PI/2+a;h.add(t)}}
 init(){const s=this.s;
  const n=150,pp=new Float32Array(n*3);for(let i=0;i<n;i++){pp[i*3]=Math.random()*22-11;pp[i*3+1]=Math.random()*H;pp[i*3+2]=Math.random()*22-11}const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(pp,3));this.dust=new THREE.Points(dg,new THREE.PointsMaterial({color:'#c8d2d2',size:.018,transparent:true,opacity:.38}));s.add(this.dust);
  // 손에 든 기록판
  const pad=this.pad=new THREE.Group();const m1=lam('#1a1e20'),[pc,pg]=canvas(200,250);this.padCtx=pg;this.padTex=tex(pc);const m2=new THREE.MeshBasicMaterial({map:this.padTex,color:'#b9b9b9'});pad.add(new THREE.Mesh(new THREE.BoxGeometry(.2,.27,.02),m1));const sc=new THREE.Mesh(new THREE.PlaneGeometry(.17,.21),m2);sc.position.set(0,.01,.012);pad.add(sc);const gl=lam('#101415');for(const [x,y,z,a] of [[.07,-.13,.02,.8],[-.075,-.1,.03,.35],[-.085,-.07,.03,.32],[-.08,-.04,.028,.3]]){const h=new THREE.Mesh(FIST,gl);h.position.set(x,y,z);h.scale.setScalar(a);pad.add(h)}pad.position.set(.34,-.29,-.52);pad.scale.setScalar(.8);pad.rotation.set(-.55,-.35,.05);this.cam.add(pad)}
 // 복도 천장의 배관·전선 받침, 방의 들보
 pipes(P,f,holes){const [ox,oy]=org(f),F=FLOORS[f],c1=C('#6b3f2a'),c2=C('#3f4f4d'),c3=C('#2a2f31'),me=C('#565e61');
  for(const y of F.hc){const x0=(ox+4)*CW+.1,x1=(ox+F.w-4)*CW-.1,z=(oy+y)*CW;P.pipe('x',x0,x1,z+.24,H-.26,.09,c1);P.pipe('x',x0,x1,z+.48,H-.2,.055,c2);P.pipe('x',x0,x1,z+3.78,H-.24,.07,me);P.box(x0,H-.34,z+3.32,x1,H-.31,z+3.62,c3,true,true);for(let i=0;i<4;i++)P.box(x0,H-.31,z+3.35+i*.065,x1,H-.27+(i%2)*.015,z+3.39+i*.065,C(['#111415','#5b2a22','#151a1c','#2f3b44'][i]));
   for(let x=x0+1.5;x<x1;x+=4){P.box(x,H-.4,z+.1,x+.07,H,z+.6,c3,true,true);P.box(x,H-.38,z+3.28,x+.05,H,z+3.9,c3,true,true);P.cyl(x+.9,z+.24,.0,0,0,c3,false,3)}}
  for(const [x,y0,y1] of F.vc){const z0=(oy+y0)*CW,z1=(oy+y1+1)*CW,X=(ox+x)*CW;P.pipe('z',z0,z1,X+.25,H-.24,.08,c2);P.pipe('z',z0,z1,X+3.75,H-.24,.06,c1)}
  ROOMS.forEach(q=>{if(q.x0==null||q.f!==f)return;const n=Math.floor((q.x1-q.x0+1)/3),heavy=['gen','tank','crate','garage','rack','hall'].includes(q.th);if(!heavy)return;for(let i=1;i<=n;i++){const x=(q.x0+i*(q.x1-q.x0+1)/(n+1))*CW,z0=q.y0*CW,z1=(q.y1+1)*CW;let ok=true;for(const k of holes.keys())if(Math.abs((k%GW+.5)*CW-x)<.9)ok=false;if(ok)P.box(x-.09,H-.24,z0,x+.09,H,z1,c3,true,true)}
   if(q.th==='gen'||q.th==='tank'){P.pipe('x',q.x0*CW,(q.x1+1)*CW,q.y0*CW+.3,2.5,.11,c1);P.pipe('x',q.x0*CW,(q.x1+1)*CW,q.y0*CW+.26,2.2,.07,c2)}})}
 // 아래에서 보이는 환풍구: 두꺼운 틀과 벌어진 창살
 vents(P,f,V,peep){const o=C('#5f696d'),k=C('#33393c');const fr=(x,z,q,w,y0)=>{P.box(x-q-w,y0,z-q-w,x+q+w,H,z-q,o,true,true);P.box(x-q-w,y0,z+q,x+q+w,H,z+q+w,o,true,true);P.box(x-q-w,y0,z-q,x-q,H,z+q,o,true,true);P.box(x+q,y0,z-q,x+q+w,H,z+q,o,true,true)};
  for(const v of V){fr(v.x,v.z,.5,.12,H-.07);
   // 한쪽이 떨어져 매달린 뚜껑
   for(let i=0;i<7;i++)P.box(v.x-.5,H-.98+i*.135,v.z+.5,v.x+.5,H-.93+i*.135,v.z+.55,k,true,true);P.box(v.x-.52,H-1.02,v.z+.5,v.x-.47,H,v.z+.56,o,true,true);P.box(v.x+.47,H-1.02,v.z+.5,v.x+.52,H,v.z+.56,o,true,true)}
  for(const [cx,cy] of peep){const x=(cx+.5)*CW,z=(cy+.5)*CW;fr(x,z,.2,.05,H-.03);for(let i=-1;i<2;i++)P.box(x-.2,H-.02,z+i*.1-.012,x+.2,H+.01,z+i*.1+.012,k,true,true)}}
 // 천장 위의 통로
 ducts(f,V,peep){const g=new Geo(f),E=new Geo(f),G=new THREE.Group(),[ox,oy]=org(f),FL=FLOORS[f],src=[...V.map(v=>[v.x,v.z,.95]),...peep.map(([x,y])=>[(x+.5)*CW,(y+.5)*CW,.4])];
  const Lt=(x,z)=>{let r=.05,q=.055,b=.06;for(const [a,c,k] of src){const d=(a-x)**2+(c-z)**2;if(d<30){const s=k/(1+d*1.1);r+=.85*s;q+=.66*s;b+=.42*s}}return [r,q,b]};
  const Q4=(v,n,uv)=>{g.quad(v,n,uv,WH,false);const o=g.l.length-12;v.forEach((p,i)=>{const c=Lt(p[0],p[2]),w=n[1]<0?.7:n[1]>0?.8:1;for(let j=0;j<3;j++)g.l[o+i*3+j]=c[j]*w})};
  const hole=new Map([...V.map(v=>[v.cy*GW+v.cx,.5]),...peep.map(([x,y])=>[y*GW+x,.2])]);
  const flat=(x0,z0,x1,z1,q,mx,mz)=>{const F2=(a,b,c,d)=>c>a&&d>b&&Q4([[a,D0,d],[c,D0,d],[c,D0,b],[a,D0,b]],[0,1,0],[[a/1.24,d/2],[c/1.24,d/2],[c/1.24,b/2],[a/1.24,b/2]]);if(q){F2(x0,z0,x1,mz-q);F2(x0,mz+q,x1,z1);F2(x0,mz-q,mx-q,mz+q);F2(mx+q,mz-q,x1,mz+q)}else F2(x0,z0,x1,z1);Q4([[x0,D1,z0],[x1,D1,z0],[x1,D1,z1],[x0,D1,z1]],[0,-1,0],[[x0/1.24,z0/2],[x1/1.24,z0/2],[x1/1.24,z1/2],[x0/1.24,z1/2]])};
  const side=(p,q,n)=>{const t=n[0]?p[1]:p[0],l=n[0]?q[1]-p[1]:q[0]-p[0];Q4([[p[0],D0,p[1]],[q[0],D0,q[1]],[q[0],D1,q[1]],[p[0],D1,p[1]]],n,[[t/1.24,0],[(t+l)/1.24,0],[(t+l)/1.24,1],[t/1.24,1]])};
  for(let y=oy;y<oy+FL.h;y++)for(let x=ox;x<ox+FL.w;x++){const m=DUCT[y*GW+x];if(!m)continue;const X=(x+.5)*CW,Z=(y+.5)*CW,w=DW,q=hole.get(y*GW+x);flat(X-w,Z-w,X+w,Z+w,q,X,Z);
   if(m&1){flat(X-w,Z-1,X+w,Z-w);side([X-w,Z-w],[X-w,Z-1],[1,0,0]);side([X+w,Z-1],[X+w,Z-w],[-1,0,0])}else side([X-w,Z-w],[X+w,Z-w],[0,0,1]);
   if(m&2){flat(X-w,Z+w,X+w,Z+1);side([X-w,Z+1],[X-w,Z+w],[1,0,0]);side([X+w,Z+w],[X+w,Z+1],[-1,0,0])}else side([X+w,Z+w],[X-w,Z+w],[0,0,-1]);
   if(m&4){flat(X-1,Z-w,X-w,Z+w);side([X-1,Z-w],[X-w,Z-w],[0,0,1]);side([X-w,Z+w],[X-1,Z+w],[0,0,-1])}else side([X-w,Z+w],[X-w,Z-w],[1,0,0]);
   if(m&8){flat(X+w,Z-w,X+1,Z+w);side([X+w,Z-w],[X+1,Z-w],[0,0,1]);side([X+1,Z+w],[X+w,Z+w],[0,0,-1])}else side([X+w,Z-w],[X+w,Z+w],[-1,0,0])}
  // 내려가는 구멍의 테두리와 이음매
  const am=C('#c98f3c'),dk=C('#2b3134');for(const v of V)for(const [a,b,c,d] of [[-.56,-.56,.56,-.5],[-.56,.5,.56,.56],[-.56,-.5,-.5,.5],[.5,-.5,.56,.5]])E.box(v.x+a,D0-.12,v.z+b,v.x+c,D0+.03,v.z+d,am,false);
  for(const [cx,cy] of peep){const x=(cx+.5)*CW,z=(cy+.5)*CW;for(let i=-2;i<3;i++)E.box(x-.2,D0-.02,z+i*.08-.01,x+.2,D0+.01,z+i*.08+.01,dk,false)}
  const t=ductTex();t._keep=1;G.add(g.mesh(baked(new THREE.MeshPhongMaterial({map:t,vertexColors:true,specular:'#59666c',shininess:34}))));G.add(E.mesh(new THREE.MeshBasicMaterial({vertexColors:true})));return G}
 props(P,E,f,TABLE,DC,TK){
  const k=C('#1f2426'),k2=C('#2d3437'),me=C('#6d7679'),li=C('#8f8d80'),bk=C('#070809');
  for(const [t,x0,z0,x1,z1,h,pf] of PROPS){if(pf!==f)continue;const W=x1-x0,D=z1-z0,mx=(x0+x1)/2,mz=(z0+z1)/2,lx=W>=D,n1=Math.floor(x0*3+z0);
   // 긴 쪽을 따라 놓는 상자: a=긴 축, d=짧은 축 (0~1이 아니라 미터)
   const bx=(a0,y0,d0,a1,y1,d1,c,G=P,lit=true)=>lx?G.box(x0+a0,y0,z0+d0,x0+a1,y1,z0+d1,c,lit,true):G.box(x0+d0,y0,z0+a0,x0+d1,y1,z0+a1,c,lit,true),LN=lx?W:D,DP=lx?D:W;
   if(t==='gen'){const r=Math.min(W,D)/2-.08;P.box(x0,0,z0,x1,.22,z1,k);P.cyl(mx,mz,r,.22,h-.5,C('#75603a'),true,20);for(const y of [.5,1,1.5])P.cyl(mx,mz,r+.05,y,y+.09,k2,true,20);P.cyl(mx,mz,r,h-.5,h-.2,k2,true,20,r*.55);P.cyl(mx,mz,.12,h-.2,H,me,true,10);E.cyl(mx,mz,r+.012,1.16,1.24,C('#d98a34'),false,20,r+.012,false);for(let i=0;i<4;i++){const a=i*1.571+.78;P.cyl(mx+Math.sin(a)*(r+.06),mz+Math.cos(a)*(r+.06),.045,.1,h-.55,me,true,6)}}
   if(t==='engine'){P.box(x0,0,z0,x1,.28,z1,k);bx(.15,.28,.2,LN-.15,h-.35,DP-.2,C('#4b5456'));for(let i=0;i<Math.floor(LN/.42);i++)bx(.22+i*.42,.4,.12,.34+i*.42,h-.45,DP-.12,k2);bx(.3,h-.35,.45,LN-.3,h,DP-.45,C('#6b3f2a'));for(const q of [.6,LN-.6]){const x=lx?x0+q:mx,z=lx?mz:z0+q;P.cyl(x,z,.14,h-.1,H,me,true,10)}bx(.5,.8,DP-.2,.9,1.05,DP-.17,C('#b8452f'),E,false);bx(1.1,.8,DP-.2,1.5,1.05,DP-.17,C('#6da06a'),E,false)}
   if(t==='tank'){const r=Math.min(W,D)/2-.05;P.cyl(mx,mz,r,0,.35,k,true,20);P.cyl(mx,mz,r-.04,.35,.45,me,true,20);for(let i=0;i<20;i++){const p=i/20*6.2832,u=(i+1)/20*6.2832,q=r-.1,S=Math.sin,K=Math.cos;TK.quad([[mx+S(p)*q,.45,mz+K(p)*q],[mx+S(u)*q,.45,mz+K(u)*q],[mx+S(u)*q,h-.4,mz+K(u)*q],[mx+S(p)*q,h-.4,mz+K(p)*q]],[S(p),0,K(p)],[[i/20,0],[(i+1)/20,0],[(i+1)/20,1],[i/20,1]],WH,false)}
    P.cyl(mx,mz,r,h-.4,h-.1,k2,true,20);P.cyl(mx,mz,r*.7,h-.1,h,me,true,16,r*.4);P.cyl(mx,mz,.09,h,H,me,true,8);for(let i=0;i<6;i++){const a=i*1.047+.5;P.cyl(mx+Math.sin(a)*(r-.05),mz+Math.cos(a)*(r-.05),.032,.35,h-.3,me,true,6)}}
   if(t==='rack'){P.box(x0,0,z0,x1,h,z1,k);for(const s of [0,1]){const d0=s?DP-.02:-.012,d1=s?DP+.012:.02;bx(.06,.12,d0,LN-.06,h-.1,d1,C('#121617'));for(let i=0;i<8;i++){const y=.2+i*.25;bx(.1,y,s?DP:-.02,LN-.1,y+.19,s?DP+.02:0,k2);for(let j=0;j<Math.floor(LN/.3);j++){const q=(i*3+j*7+n1)%7;if(q>3)continue;bx(.16+j*.3,y+.07,s?DP+.02:-.026,.2+j*.3,y+.1,s?DP+.026:-.02,C(q<2?'#5fae6a':q<3?'#c98a34':'#a83a2c'),E,false)}}}bx(.1,h,.1,LN-.1,h+.06,DP-.1,k2)}
   if(t==='desk'){bx(0,h-.22,0,LN,h-.16,DP,C('#5c5448'));bx(.08,0,.08,.5,h-.22,DP-.08,k2);bx(LN-.5,0,.08,LN-.08,h-.22,DP-.08,k2);const H0=h-.16;for(let i=0;i<Math.floor(LN/1.1);i++){const a=.35+i*1.1,on=(n1+i)%3;bx(a+.25,H0,DP/2-.06,a+.41,H0+.12,DP/2+.06,k);bx(a,H0+.1,DP/2-.04,a+.66,H0+.52,DP/2+.04,k);for(const q of [-.052,.04])bx(a+.04,H0+.14,DP/2+q,a+.62,H0+.48,DP/2+q+.012,C(on===0?'#0a0d0e':on===1?'#37685c':'#6b5228'),E,false);bx(a+.05,H0,DP-.24,a+.5,H0+.03,DP-.08,k);bx(a+.72,H0,.1+i*.05,a+.93,H0+.012,.4+i*.05,li)}}
   if(t==='counter'){bx(0,0,.05,LN,h-.06,DP-.05,C('#4a5254'));bx(-.02,h-.06,0,LN+.02,h,DP,C('#767d7c'));for(let i=0;i<Math.floor(LN/.6);i++){bx(.05+i*.6,.1,DP-.05,.6+i*.6,h-.12,DP-.025,k2);bx(.05+i*.6,.1,.025,.6+i*.6,h-.12,.05,k2)}for(let i=0;i<Math.floor(LN/.36);i++){const q=(n1+i*3)%6,a=.2+i*.36,x=lx?x0+a:mx,z=lx?mz:z0+a;if(q<2){P.cyl(x,z,.07,h,h+.1,me,true,8);P.cyl(x,z,.05,h+.1,h+.26,q?C('#2a5b45'):C('#5a4a24'),true,8,.03)}else if(q===2)P.box(x-.12,h,z-.1,x+.12,h+.2,z+.1,k2);else if(q===3){P.cyl(x,z,.03,h,h+.3,k,true,6);P.cyl(x,z,.09,h+.3,h+.36,k2,true,8)}}}
   if(t==='table'){bx(0,h-.07,0,LN,h,DP,C('#4d453b'));for(const a of [.12,LN-.2])for(const d of [.1,DP-.18])bx(a,0,d,a+.08,h-.07,d+.08,k);if(h>.6)for(let i=0;i<Math.floor(LN/.8);i++)for(const s of [0,1]){const a=.25+i*.8,fall=(n1+i+s)%5===0;if(fall)continue;const d=s?DP+.12:-.52;bx(a,.42,d,a+.42,.47,d+.4,k2);bx(a,.47,s?d+.36:d,a+.42,.9,s?d+.4:d+.04,k2);for(const q of [.02,.36])for(const e of [.02,.34])bx(a+q,0,d+e,a+q+.03,.42,d+e+.03,k)}for(let i=0;i<Math.floor(LN/.7);i++){const a=.3+i*.7;bx(a,h,.2+(i%2)*.2,a+.24,h+.012,.5+(i%2)*.2,li)}}
   if(t==='case'){P.box(x0,0,z0,x1,.7,z1,k);P.box(x0+.05,.7,z0+.05,x1-.05,.74,z1-.05,k2);for(const [x,z] of [[x0,z0],[x1-.05,z0],[x0,z1-.05],[x1-.05,z1-.05]])P.box(x,.7,z,x+.05,h,z+.05,me);P.box(x0,h-.08,z0,x1,h,z1,k);P.cyl(mx,mz,.34,.74,.8,bk,false,12);P.cyl(mx,mz,.2,.8,1.5,bk,true,9,.09);P.cyl(mx,mz,.13,1.5,1.72,li,true,9,.06);E.box(x0+.1,h-.11,z0+.1,x1-.1,h-.085,z1-.1,C('#8fb9c4'),false,true)}
   if(t==='truck'){const c=C('#4d5a50');for(const a of [.7,LN-1.1])for(const d of [.0,DP-.3])bx(a-.45,0,d,a+.45,.9,d+.3,bk);bx(0,.45,.12,LN,.75,DP-.12,k);bx(0,.75,.08,LN*.62,h,DP-.08,c);for(let i=0;i<6;i++)bx(.15+i*.5,.85,.05,.2+i*.5,h-.1,DP-.05,k2);bx(LN*.64,.75,.1,LN,h-.45,DP-.1,C('#5a665c'));bx(LN*.7,1.35,.06,LN-.35,h-.6,DP-.06,C('#0d1416'));bx(LN-.02,1.35,.25,LN+.02,h-.6,DP-.25,C('#0d1416'));for(const d of [.25,DP-.5])bx(LN-.01,.85,d,LN+.03,1.05,d+.25,C('#8d7d55'),E,false)}
   if(t==='plant'){P.box(x0,0,z0,x1,.5,z1,C('#4c4a42'));P.box(x0+.08,.46,z0+.08,x1-.08,.53,z1-.08,C('#1d1610'));bx(0,1.95,DP/2-.06,LN,2,DP/2+.06,C('#5c4670'),E,false);for(const a of [.03,LN-.07])bx(a,.5,DP/2-.02,a+.04,2,DP/2+.02,me);for(let i=0;i<LN/.24-1;i++){const a=.2+i*.24,x=lx?x0+a:mx+(i%2?.2:-.2),z=lx?mz+(i%2?.2:-.2):z0+a,y=.75+(i*37%5)*.12,dead=(i+n1)%3===0,g=C(dead?'#4a3d22':i%2?'#33502a':'#435f30');P.cyl(x,z,.014,.5,y+.1,C('#2c3a1e'),true,5);for(let j=0;j<3;j++)P.cyl(x+Math.sin(j*2.1+i)*.07,z+Math.cos(j*2.1+i)*.07,.11,y-.12+j*.07,y+.1+j*.1,g,true,5,.01,false)}}
   if(t==='crate'){const c=C(['#6b5434','#584629','#4f5a4c','#5f3a2a'][n1%4]),u=c.clone().multiplyScalar(.55);P.box(x0,0,z0,x1,h,z1,c);for(const y of [0,h/2-.04,h-.08])P.box(x0-.025,y,z0-.025,x1+.025,y+.08,z1+.025,u);for(const [x,z] of [[x0,z0],[x1,z0],[x0,z1],[x1,z1]])P.box(x-.045,0,z-.045,x+.045,h,z+.045,u);if(n1%3===0)P.box(x0+.15,h,z0+.1,x0+.75,h+.42,z0+.65,C('#5a5142'))}
   if(t==='barrel')for(let i=0;i<Math.max(1,Math.floor(LN/.62));i++){const a=.33+i*.62,x=lx?x0+a:mx,z=lx?mz:z0+a,c=C(['#3f5560','#6b4524','#4a4d3a'][(n1+i)%3]);P.cyl(x,z,.28,0,h,c,true,14);for(const y of [.02,h*.35,h*.66,h-.05])P.cyl(x,z,.295,y,y+.04,c.clone().multiplyScalar(.7),true,14);P.cyl(x+.1,z,.035,h,h+.03,k,true,6)}
   if(t==='shelf'){const u=C('#3b4245');for(const a of [0,LN-.05])for(const d of [0,DP-.05])bx(a,0,d,a+.05,h,d+.05,u);for(let i=0;i<5;i++)bx(0,i*h/4-(i===4?.05:-.06),0,LN,i*h/4+(i===4?0:.1),DP,u);for(let i=0;i<4;i++)for(let j=0;j<LN/.17-1;j++){const q=(i*5+j*3+n1)%9;if(q>6)continue;const c=C(['#5e3329','#6b6656','#2c4a44','#6b5528','#343c42','#54504a','#3d3428'][q]),o=.07+j*.17,y=i*h/4+.1,T=.22+((i+j)*7%4)*.05;bx(o,y,.07,o+.13,y+T,DP-.07,c)}}
   if(t==='locker'){const c=C(['#46575c','#4f5248'][n1%2]),m=Math.max(1,Math.round(LN/.42)),w=LN/m;P.box(x0,0,z0,x1,h,z1,c.clone().multiplyScalar(.55));for(let i=0;i<m;i++)for(const s of [0,1]){const d=s?DP:-.02;bx(i*w+.02,.08,d,i*w+w-.02,h-.04,d+.02,c);for(let j=0;j<3;j++)bx(i*w+.1,h-.35+j*.07,s?DP+.02:-.026,i*w+w-.1,h-.33+j*.07,s?DP+.026:-.02,bk);bx(i*w+w-.09,h*.5,s?DP+.02:-.04,i*w+w-.06,h*.5+.12,s?DP+.04:-.02,me)}}
   if(t==='fridge'){P.box(x0,0,z0,x1,h,z1,C('#6f7774'));for(const s of [0,1]){const d=s?DP:-.03;bx(.03,.1,d,LN-.03,h*.55,d+.03,C('#828a86'));bx(.03,h*.57,d,LN-.03,h-.04,d+.03,C('#828a86'));bx(LN-.16,h*.3,s?DP+.03:-.07,LN-.12,h*.52,s?DP+.07:-.03,k)}}
   if(t==='washer'){const m=Math.max(1,Math.round(LN/.8)),w=LN/m;for(let i=0;i<m;i++){bx(i*w+.02,0,0,i*w+w-.02,h,DP,C('#767c7a'));for(const s of [0,1]){bx(i*w+.18,.28,s?DP:-.02,i*w+w-.18,.72,s?DP+.02:0,bk);bx(i*w+.08,h-.2,s?DP:-.015,i*w+w-.08,h-.06,s?DP+.015:0,k2)}}}
   if(t==='sofa'){const c=C(['#4a3a30','#35424a','#4c4436'][n1%3]);bx(0,.1,0,LN,.42,DP,c);bx(0,.42,0,.16,.62,DP,c);bx(LN-.16,.42,0,LN,.62,DP,c);bx(.18,.42,.06,LN/2-.01,.5,DP-.06,c.clone().multiplyScalar(1.25));bx(LN/2+.01,.42,.06,LN-.18,.5,DP-.06,c.clone().multiplyScalar(1.25))}
   if(t==='bed'||t==='bunk'){for(const y of t==='bunk'?[.3,1.35]:[.3]){bx(0,y,0,LN,y+.08,DP,me);bx(.04,y+.08,.05,LN-.04,y+.24,DP-.05,C('#7c7a6e'));bx(.08,y+.24,.12,.5,y+.33,DP-.12,li);bx(LN*.45,y+.22,.03,LN-.03,y+.27,DP-.03,C(['#3d4a46','#54382e'][n1%2]))}for(const a of [0,LN-.05])for(const d of [0,DP-.05])bx(a,0,d,a+.05,t==='bunk'?1.85:.62,d+.05,me)}
   if(t==='slime')DC.decal([mx,.013,mz],[.85,0,0],[0,0,-.85],[0,1,0],DECAL.splat);
   if(t==='pod'){P.box(x0,0,z0,x1,.3,z1,k);P.box(x0,h-.3,z0,x1,h,z1,k);P.cyl(mx,mz,.25,h,H,me,true,10);for(const [x,z] of [[x0,z0],[x1-.14,z0],[x0,z1-.14],[x1-.14,z1-.14]])P.box(x,.3,z,x+.14,h-.3,z+.14,me);for(let i=1;i<9;i++){const o=i*W/9;if(i===4||i===5){P.box(x0+o,.3,z0+.05,x0+o+.03,1.0,z0+.08,me);continue}P.box(x0+o,.3,z0+.05,x0+o+.03,h-.3,z0+.08,me);P.box(x0+o,.3,z1-.08,x0+o+.03,h-.3,z1-.05,me);P.box(x0+.05,.3,z0+o,x0+.08,h-.3,z0+o+.03,me);P.box(x1-.08,.3,z0+o,x1-.05,h-.3,z0+o+.03,me)}P.cyl(mx,mz,.8,.3,.34,bk,false,16);DC.decal([mx,.012,z0-.75],[1.1,0,0],[0,0,-.75],[0,1,0],DECAL.drag);DC.decal([mx,.013,z0-.4],[.7,0,0],[0,0,-.7],[0,1,0],DECAL.splat);E.box(x0+.2,h-.33,z0+.2,x1-.2,h-.29,z1-.2,C('#a8321f'),false,true)}
   if(t==='pillar'){P.box(x0,0,z0,x1,H,z1,C('#575c5a'));P.box(x0-.04,0,z0-.04,x1+.04,.9,z1+.04,C('#6b552b'));for(let i=0;i<3;i++)P.box(x0-.045,.12+i*.28,z0-.045,x1+.045,.24+i*.28,z1+.045,C('#171a1b'))}}
  P.cyl(TABLE.x,TABLE.z,1.2,0,.12,k,true,28);P.cyl(TABLE.x,TABLE.z,.85,.12,.7,k2,true,24);P.cyl(TABLE.x,TABLE.z,TABLE.r,.7,.84,C('#4d5557'),true,40);P.cyl(TABLE.x,TABLE.z,TABLE.r-.12,.84,.86,C('#15191b'),true,36);E.cyl(TABLE.x,TABLE.z,.72,.86,.872,C('#3f7a80'),false,28);E.cyl(TABLE.x,TABLE.z,TABLE.r+.004,.75,.78,C('#8a6a32'),false,40,TABLE.r+.004,false)}
 devices(P,E,f,s,F){
  const L=(x,z,m)=>{const o=lightAt(f,x,1.2,z);return m*Math.min(1,.18+.75*(o[0]+o[1]+o[2])/3)};
  for(const i of FI[f]){if(i.type==='table'||i.type==='vent')continue;
   const g=new THREE.Group();g.position.set(i.x,0,i.z);g.rotation.y={N:0,S:Math.PI,W:Math.PI/2,E:-Math.PI/2}[i.side];s.add(g);
   const bx=(w,h,d,c,x,y,z,rx=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshPhongMaterial({color:C(c).lerp(C('#1c2022'),.3),specular:'#30373a',shininess:24,emissive:C(c).multiplyScalar(L(i.sx??i.x,i.sz??i.z,.17))}));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   const scr=(w,h,x,y,z,rx,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c}));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   const sign=(t,c,y=2.5,z=-.32,w=1.5)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.2),new THREE.MeshBasicMaterial({map:signTex(t,c,480,96)}));m.position.set(0,y,z);g.add(m);F.signs.push(m.material)};
   let sc=null;const pc=PARTS[i.k]?.c;
   if(i.type==='dev'){bx(1.4,.86,.5,'#4c5456',0,.46,0);bx(1.46,.06,.56,'#2b3134',0,.03,0);bx(1.5,.07,.6,pc,0,.93,.02);for(const x of [-.35,.35]){bx(.6,.7,.02,'#3a4144',x,.47,.255);bx(.2,.03,.03,'#8b9497',x,.7,.275)}
    if(i.k===0){bx(1.3,1.1,.16,'#363d3f',0,1.6,-.18);bx(1.38,.06,.2,'#5a6265',0,2.17,-.18);for(let q=0;q<6;q++){bx(.12,.26,.06,q%2?'#8f8b7c':pc,-.45+q*.18,1.42,-.08);bx(.05,.12,.06,'#15181a',-.45+q*.18,1.42,-.03)}sc=scr(1.05,.28,0,1.9,-.09,0,'#6db56a')}
    if(i.k===1){bx(1.3,.95,.14,'#6f726a',0,1.55,-.18);bx(1.2,.8,.02,'#111516',0,1.57,-.105);bx(1.2,.03,.16,'#20262a',0,.985,.12);for(let q=0;q<9;q++)bx(.07,.03,.07,q%4?'#59625f':'#8f3a2c',-.44+q*.11,.98,.17);sc=scr(1.12,.72,0,1.57,-.09,0,'#6db56a')}
    if(i.k===2){for(const x of [-.4,.4]){const m=new THREE.Mesh(PUMP,new THREE.MeshPhongMaterial({color:'#345c63',specular:'#55666c',shininess:40,emissive:C('#345c63').multiplyScalar(L(i.sx,i.sz,.17))}));m.position.set(x,1.35,-.05);g.add(m);bx(.36,.06,.36,'#5a6265',x,1.67,-.05)}bx(.9,.14,.14,'#6b3f2a',0,1.72,-.05);const t=new THREE.Mesh(new THREE.TorusGeometry(.2,.035,8,20),lam('#8f2b22'));t.position.set(0,1.3,.16);g.add(t);bx(.38,.03,.03,'#8f2b22',0,1.3,.16);bx(.03,.38,.03,'#8f2b22',0,1.3,.16);sc=scr(.4,.2,0,1.98,-.02,0,'#6db56a')}sign(i.n,pc)}
   if(i.type==='box'){bx(.8,.6,.55,'#4d4632',0,.32,0);bx(.84,.08,.59,pc,0,.64,0,-.06);for(const x of [-.3,.3])bx(.07,.5,.6,'#24282a',x,.33,0);bx(.2,.1,.03,'#8f8b7c',0,.4,.285);sign(PARTS[i.k].n+' 상자',pc,1.15,-.2,1)}
   if(i.type==='bio'){bx(.6,1.05,.4,'#363d3f',0,.52,0);bx(.66,.05,.46,'#5a6265',0,.03,0);bx(.7,.5,.1,'#666a64',0,1.25,.02,-.5);sc=scr(.5,.36,0,1.28,.08,-.5,'#5fa78c');bx(.9,.8,.1,'#2b3134',0,2.0,-.28);const m=new THREE.Mesh(new THREE.PlaneGeometry(.8,.7),new THREE.MeshBasicMaterial({map:handTex()}));m.position.set(0,2,-.22);g.add(m);F.signs.push(m.material);sign('생체 인증','#2f6f68',2.62,-.3,1.3)}
   if(i.type==='breaker'){bx(.86,1.36,.26,'#3a4144',0,1.25,-.2);bx(.78,1.28,.3,'#8a6a26',0,1.25,-.18);bx(.5,.7,.04,'#1b1f21',0,1.2,-.03);bx(.1,.44,.12,'#9c2d22',0,1.3,.02,.5);sc=scr(.4,.12,0,1.76,-.02,0,'#6db56a');bx(.8,.6,.3,'#363d3f',0,.3,-.18);for(const x of [-.25,0,.25])bx(.05,1.3,.05,'#17191a',x,2.55,-.25);sign('전원 차단기','#b98a2c')}
   if(i.type==='log'){bx(.9,.85,.5,'#4d4032',0,.42,0);for(const y of [.25,.55]){bx(.8,.24,.02,'#5e4e3c',0,y,.255);bx(.2,.03,.03,'#8b8672',0,y,.275)}bx(.5,.38,.08,'#1f2426',0,1.12,0,-.2);sc=scr(.43,.3,0,1.13,.05,-.2,'#b98f56');sign('기록 장치','#8a6a45',1.75,-.3,1.1)}
   if(i.type==='test'){bx(.86,.9,.6,'#6a6d66',0,.45,0);bx(.86,.12,.6,'#2c5f53',0,.96,0);const r=new THREE.Mesh(new THREE.TorusGeometry(.34,.06,10,28),lam('#363d3f'));r.position.set(0,1.4,0);g.add(r);sc=scr(.5,.5,0,1.4,0,0,'#74b09c');sc.material.side=THREE.DoubleSide;sign('점액 검사기','#3f8f7c')}
   if(i.type==='cctv'){bx(2,.9,.6,'#363d3f',0,.45,0);bx(1.8,.03,.4,'#15191a',0,.92,.05);for(let a=0;a<3;a++)for(let b=0;b<2;b++){bx(.62,.46,.1,'#171b1d',-.66+a*.66,1.3+b*.52,-.2);const m=scr(.55,.39,-.66+a*.66,1.3+b*.52,-.145,0,(a+b)%2?'#4f6e66':'#6b7f73');sc=sc||m}sign('CCTV','#a8443a')}
   if(i.type==='ext'){bx(.7,1.1,.12,'#7a2a22',0,1.1,-.3);bx(.6,1,.02,'#14181a',0,1.1,-.235);const m=new THREE.Mesh(PUMP,new THREE.MeshPhongMaterial({color:'#2f63a8',emissive:'#0c1a2c',shininess:50}));m.position.set(0,1,-.12);g.add(m);sc=m;sign('냉각 소화기','#3f7fd1',1.95,-.3,1.1)}
   if(i.type==='exit'){bx(4.6,.4,.3,'#6b552b',0,2.75,-.2);for(const x of [-2.15,2.15])bx(.3,2.7,.4,'#6b552b',x,1.35,-.2);const L=bx(1.95,2.6,.14,'#5a6265',-1,1.3,-.24),R=bx(1.95,2.6,.14,'#5a6265',1,1.3,-.24);for(const [q,x] of [[L,-1],[R,1]])for(let j=0;j<4;j++){const m=new THREE.Mesh(new THREE.BoxGeometry(1.8,.08,.05),lam('#2b3134'));m.position.set(0,-.95+j*.62,.08);q.add(m)}scr(3.9,2.6,0,1.3,-.29,0,'#dfeaf2');sc=scr(.7,.12,0,2.75,-.04,0,'#d0402f');F.exits.push([L,R]);sign('출구','#2f6f68',2.98,-.02,1.6)}
   if(i.type==='stair'){const [a,b,c,d]=i.shaft,e=i.side==='E',X0=a*CW,X1=(c+1)*CW,Z0=b*CW,Z1=(d+1)*CW,fx=e?X0:X1,dir=e?1:-1;for(let q=0;q<7;q++){const u=fx+dir*(.75+q*.45),v=u+dir*.46;P.box(Math.min(u,v),i.up?0:-.02,Z0,Math.max(u,v),i.up?.3+q*.34:.04,Z1,C(q%2?'#50575a':'#454c4f'))}
    const m=new THREE.Mesh(new THREE.BoxGeometry(.14,2.6,4),new THREE.MeshPhongMaterial({color:i.up?'#6e3f26':'#3d4447',specular:'#3a4144',emissive:i.up?'#150b06':'#0a0c0d'}));m.position.set(fx+dir*.35,1.3,(Z0+Z1)/2);for(let q=0;q<9;q++){const w=new THREE.Mesh(new THREE.BoxGeometry(.18,.05,4),lam('#23282a'));w.position.y=-1.2+q*.3;m.add(w)}s.add(m);for(let q=0;q<6;q++)P.box(fx-.05,2.55,Z0+q*.7,fx+.3,2.75,Z0+q*.7+.35,C('#8a6a26'));if(i.up)F.shut[i.id]=m;
    const t=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.52),new THREE.MeshBasicMaterial({map:signTex(i.up?'위층 계단':'내려가는 계단','#c8642f',480,96)}));t.position.set(fx-dir*.04,2.88,(Z0+Z1)/2);t.rotation.y=e?-Math.PI/2:Math.PI/2;s.add(t);F.signs.push(t.material)}
   F.dev[i.id]={g,sc}}}
 // 장치 화면 색으로 상태 표시
 setState(P,sync){const f=this.f,on=P.lit||f!==P.f;
  for(const i of FI[f]){const d=this.dev[i.id];if(!d?.sc)continue;let c;
   if(i.type==='dev')c=f===P.f&&P.devs[i.id]===0?(performance.now()%900<450?'#e23c2a':'#3f120d'):'#4f9a55';
   else if(i.type==='breaker')c=on?'#5fae6a':'#e23c2a';else if(i.type==='bio')c=f!==P.f||P.bio.done>=P.bio.need?'#4f9a55':P.lit?'#d9ab4c':'#1a2021';
   else if(i.type==='test')c=P.items[i.id]||!P.lit?'#28302e':'#74b09c';else if(i.type==='exit')c=P.fin?P.fin.open<sync?'#5fae6a':'#d9ab4c':'#e23c2a';else if(i.type==='ext'){d.sc.visible=!P.items[i.id];continue}else continue;d.sc.material.color.set(c)}
  for(const k in this.shut)this.shut[k].userData.o=f===P.prev||(f!==P.f&&P.fl.indexOf(f)<P.fi);
  this.exO=P.fin?Math.min(1,Math.max(0,1-(P.fin.open-sync)/14000)):0;this.hm.color.set(P.fin?'#e2452f':'#7fb9bf');
  const k=P.slime.length+':'+f+':'+(P.slime.at(-1)?.x||0);if(k!==this.sk){this.sk=k;this.slime.clear();P.slime.forEach((q,i)=>{if(q.f!==f)return;const m=slimeMesh(q.r);m.position.set(q.x,.02+i*.0004,q.z);this.slime.add(m)})}
  for(const k in this.bk)if(!P.bodies[k]){freeAgent(this.bk[k]);delete this.bk[k]}
  for(const k in P.bodies){const b=P.bodies[k];let m=this.bk[k];if(!m){m=this.bk[k]=makeBody(b.ci);m.position.set(b.x,0,b.z);m.rotation.y=b.yaw;this.bodies.add(m)}m.visible=b.f===f&&!P.meet;if(m.visible)this.shade(m)}}
 // 사람이 선 자리의 밝기를 옷에 입힌다
 shade(g){const u=g.userData.U;if(!u)return;const x=g.position.x,z=g.position.z,k=Math.round(x*2)+','+Math.round(z*2);if(g.userData.lk!==k){g.userData.lk=k;const o=lightAt(floorAt(x,z),x,1.2,z);g.userData.lt=[o[0]*.82+.08,o[1]*.82+.08,o[2]*.82+.08];g.userData.ld=lampDir(floorAt(x,z),x,1.3,z)}if(g.userData.D){const d=g.userData.ld;g.userData.D.value.lerp(DV.set(d[0],d[1],d[2]),.12)}const l=g.userData.lt,b=uBake.value;const T=[l[0]*b.r+.02,l[1]*b.g+.02,l[2]*b.b+.02];u.value.r+=(T[0]-u.value.r)*.15;u.value.g+=(T[1]-u.value.g)*.15;u.value.b+=(T[2]-u.value.b)*.15}
 frame(dt,dark,alarm,flick=0){
  // 느린 기기에서는 해상도를 낮춘다
  this.ft=(this.ft||.016)*.97+dt*.03;if(this.ft>.034&&this.ratio>.6&&performance.now()-(this.rt||0)>4000){this.rt=performance.now();this.ratio*=.82;this.r.setPixelRatio(this.ratio);this.resize()}
  const t=dark?0:1;this.power+=(t-this.power)*Math.min(1,dt*(dark?7:2.5));const p=this.power,q=1-p,now=performance.now(),pulse=Math.max(0,Math.sin(now/520)),B=uBake.value,F=this.F[this.f],cut=flick>0&&Math.random()<.45?.15:1;
  // 정전: 천장등 대신 빨간 비상등이 천천히 숨 쉰다
  B.setRGB(1.28*p*cut+(.16+.55*pulse)*q,1.28*p*cut+(.015+.03*pulse)*q,1.28*p*cut+(.012+.022*pulse)*q);
  if(alarm){const a=.5+.5*Math.sin(now/210);B.r+=.25+.55*a;B.g+=.05;B.b+=.04}
  const eye=this.eye?1:0;this.hemi.intensity=(.16+.1*eye)*p+(.1+.62*eye)*q;this.hemi.color.setRGB(.72*p+(eye?.55:.5)*q,.8*p+(eye?.5:.25)*q,.84*p+(eye?.52:.22)*q);this.dir.intensity=.2*p+.06*q;
  this.torch.intensity=this.noTorch?0:this.duct?3.2:1.7*p+8*q;this.em.color.setRGB(.05+.95*p*cut,.03+.97*p*cut,.03+.97*p*cut);this.halo.opacity=.26*p*cut+.1*pulse*q;this.halo.color.setRGB(.86*p+q,.94*p+.1*q,.97*p+.07*q);
  this.s.fog.near=3+2*p;this.s.fog.far=this.duct?16:20+22*p;this.s.fog.color.setRGB(.004+.004*p,.004+.008*p,.005+.009*p);
  // 고장 나서 깜빡이는 등
  if(F.fl.length){const c=this.cam.position;let b=null,d=1e9;for(const l of F.fl){const e=(l.x-c.x)**2+(l.z-c.z)**2;if(e<d){d=e;b=l}}if(now>(this.ff||0)){this.ff=now+40+Math.random()*(Math.random()<.25?900:140);this.fv=Math.random()<.55?.25+Math.random()*.75:.04}const v=p*(this.fv||0);this.fl.position.set(b.x,2.7,b.z);this.fl.intensity=v*5.5;F.fm.color.setScalar(.06+v*.95)}else this.fl.intensity=0;
  if(F.tk)F.tk.color.setScalar(.3+.62*p*cut);F.duct.visible=!!this.duct||this.cam.position.y>H-.3;
  for(const m of this.signs)m.color.setScalar(.14+.62*p);
  for(const k in this.shut){const m=this.shut[k];m.position.y+=((m.userData.o?3.75:1.3)-m.position.y)*Math.min(1,dt*2)}for(const [L,R] of this.exits){L.position.x=-1-1.8*(this.exO||0);R.position.x=1+1.8*(this.exO||0)}
  this.dust.position.set(this.cam.position.x,0,this.cam.position.z);this.dust.visible=!this.duct;
  this.holo.rotation.y+=dt*.35;this.holo.children[0].rotation.x+=dt*.2;pickDetail([...this.s.children,...this.bodies.children],this.cam.position);this.r.render(this.s,this.cam)}
}

// 3D 시설. 층마다 한 번만 만들고, 움직이지 않는 것은 몇 덩어리로 합쳐 그린다.
import * as THREE from 'three';
import {CW,GW,GH,FN,FS,FT,ROOMS,DOORS,PROPS,FI,ITEM,FLOORS,LAMPS,DUCT,PARTS,TR,SABO,cloudR,org,hallC,grid,floorAt} from './map.js';
import {Q} from './data.js';
import {makeDust,makeCloud,makeSparks,stepSparks,TINT} from './air.js';
import {pickDetail} from './skin.js';
import {placeProps,Piles,single,uGlow} from './props.js';
import {C,baked,floorMat,lightAt,lampDir,uBake} from './light.js';
import {animBody,canvas,tex,makeAgent,makeMonster,makeSlime,makeBody,slimeMesh,animAgent,freeAgent} from './agents.js';
import {wallTex,floorTile,ceilTex,grungeTex,ductTex,overlay,lightMap,signTex,atlas,DECAL,handTex,tankTex,glow,lookOf} from './textures.js';
export {makeAgent,makeMonster,makeSlime,makeBody,animBody,animAgent,freeAgent};
const H=3.2,DH=2.45,D0=H+.06,D1=H+1.16,DW=.62; // 통로 바닥·천장 높이와 반폭
export const DUCT_EYE=D0+.62;
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
const lam=(c,o)=>new THREE.MeshLambertMaterial({color:c,...o});
const FIST=new THREE.SphereGeometry(.085,10,8);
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
const UP=new THREE.Vector3(0,1,0),WH=C('#ffffff'),DV=new THREE.Vector3();

// 벽에 붙은 명패: 스스로 빛나지 않고 천장등과 손전등을 받는다. i가 있으면 그 장치의 앞을 보게 붙인다
function plate(f,map,w,h,x,y,z,ry,i){const g=new THREE.PlaneGeometry(w,h),o=lightAt(f,i?i.sx:x+Math.sin(ry)*.3,y,i?i.sz:z+Math.cos(ry)*.3,i?0:Math.sin(ry),0,i?0:Math.cos(ry));g.setAttribute('bl',new THREE.Float32BufferAttribute([0,1,2,3].flatMap(()=>[o[0],o[1],o[2]]),3));const m=new THREE.Mesh(g,baked(new THREE.MeshLambertMaterial({map})));m.position.set(x,y,z);m.rotation.y=ry;return m}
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
 setFloor(f){if(this.f===f)return;const old=this.f;if(this.F[old])this.F[old].g.visible=false;this.f=f;if(!this.F[f])this.build(f);for(const k in this.F)if(+k!==f&&+k!==old)this.drop(k);const F=this.F[f];F.g.visible=true;this.dev=F.dev;this.signs=F.signs;this.holo=F.holo;this.hm=F.hm;this.shut=F.shut;this.exits=F.exits;this.fire=F.fire;for(const k in this.cl){this.cl[k].removeFromParent();this.cl[k].geometry.dispose();this.cl[k].material.dispose()}this.cl={}}
 drop(k){const F=this.F[k];delete this.F[k];this.s.remove(F.g);const keep=new Set([this.halo,this.em]);F.g.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();const m=o.material;if(keep.has(m)||m._keep)return;if(m.map&&!m.map._keep)m.map.dispose();m.dispose()});F.own.forEach(t=>t.dispose())}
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
  const P=new Geo(f),E=new Geo(f),M=new Piles(f);
  for(const l of lamps){M.put('lamp',l.x,0,l.z);if(l.i&&!l.fl){const c=C(l.c).lerp(WH,.35).multiplyScalar(.55+.45*l.i);E.box(l.x-.7,H-.125,l.z-.13,l.x+.7,H-.09,l.z-.03,c,false,true);E.box(l.x-.7,H-.125,l.z+.03,l.x+.7,H-.09,l.z+.13,c,false,true)}
   if(!l.i&&hr()<.5)P.box(l.x+.3,H-.75,l.z-.01,l.x+.32,H-.1,l.z+.01,C('#0d0f10'))}
  const SH=new Piles(f);F.fire=new THREE.Group();F.fire.visible=false;F.fire.position.y=2.6;s.add(F.fire); // 부서지면 내려오는 방화문
  for(const d of DOORS){if(d.f!==f)continue;const x0=d.x0*CW,x1=(d.x1+1)*CW,z0=d.y0*CW,z1=(d.y1+1)*CW,R=ROOMS[d.r],O=ROOMS[d.r2],st=C(R.col).lerp(C('#17191a'),.15),k=C('#4d5355');P.box(x0,DH,z0,x1,H,z1,k);
   const post=(x,z,a)=>M.put('post',x,0,z,a),bar=(x,z,a,w)=>M.put('lintel',x,0,z,a,[w/2,1,1]);
   for(const near of [0,1]){const q=near?1:-1;if(d.ax==='y'){const z=near?z1:z0;post(x0,z,Math.PI);post(x1,z,0);bar((x0+x1)/2,z,0,x1-x0);P.box(x0+.18,DH-.1,z+q*.1,x1-.18,DH-.06,z+q*.17,st)}
    else{const x=near?x1:x0;post(x,z0,Math.PI/2);post(x,z1,-Math.PI/2);bar(x,(z0+z1)/2,Math.PI/2,z1-z0);P.box(x+q*.1,DH-.1,z0+.18,x+q*.17,DH-.06,z1-.18,st)}}
   // 벽 속으로 밀려 들어간 철문 끝
   const mx=(x0+x1)/2,mz=(z0+z1)/2,leaf=C('#5a6265');if(d.ax==='y'){P.box(x0,0,mz-.06,x0+.34,DH,mz+.06,leaf);P.box(x1-.34,0,mz-.06,x1,DH,mz+.06,leaf);for(let x=x0+1;x<x1;x+=2)DC.decal([x,.012,mz],[1,0,0],[0,0,-.32],[0,1,0],DECAL.hazard)}else{P.box(mx-.06,0,z0,mx+.06,DH,z0+.34,leaf);P.box(mx-.06,0,z1-.34,mx+.06,DH,z1,leaf);DC.decal([mx,.012,mz],[0,0,1],[.32,0,0],[0,1,0],DECAL.hazard)}
   const lab=(name,col,x,z,ry)=>s.add(plate(f,signTex(name,col),1.5,.33,x,DH+.37,z,ry));
   SH.put('shut',mx,0,mz,d.ax==='y'?0:Math.PI/2,[(d.ax==='y'?x1-x0:z1-z0)/4,.96,1],C('#9c4a34'));
   if(d.ax==='y'){const inn=d.dir>0?z1:z0,out=d.dir>0?z0:z1;lab(R.n,R.col,mx,out-d.dir*.03,d.dir>0?Math.PI:0);lab(O.n,O.col,mx,inn+d.dir*.03,d.dir>0?0:Math.PI)}
   else{const inn=d.dir>0?x1:x0,out=d.dir>0?x0:x1;lab(R.n,R.col,out-d.dir*.03,mz,d.dir>0?-Math.PI/2:Math.PI/2);lab(O.n,O.col,inn+d.dir*.03,mz,d.dir>0?Math.PI/2:-Math.PI/2)}}
  this.pipes(P,f,holes);this.vents(P,f,V,FL.peep);const TK=new Geo(f);this.props(M,f,TABLE,DC,TK);this.devices(P,M,f,s,F);M.add(s);SH.add(F.fire);
  const ph=o=>baked(new THREE.MeshPhongMaterial({vertexColors:true,specular:'#2f3639',shininess:26,...o}));
  s.add(P.mesh(ph({map:keepT(grungeTex())})));s.add(E.mesh(this.em));if(TK.i.length){const m=new THREE.MeshBasicMaterial({map:tankTex(f===2||f===0?'#1a5238':'#1b4a58')});F.tk=m;s.add(TK.mesh(m))}s.add(DC.mesh(bm({map:keepT(atlas()),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})));
  for(const l of lamps){if(!l.i||l.fl)continue;const h=new THREE.Sprite(this.halo);h.position.set(l.x,H-.2,l.z);h.scale.set(3*l.i+.4,1*l.i+.2,1);s.add(h)}
  F.fl=lamps.filter(l=>l.fl);F.fm=new THREE.MeshBasicMaterial({color:'#dfeef2'});for(const l of F.fl){const m=new THREE.Mesh(new THREE.BoxGeometry(1.4,.035,.2),F.fm);m.position.set(l.x,H-.13,l.z);s.add(m)}
  s.add(F.duct=this.ducts(f,V,FL.peep));F.duct.visible=false;
  // 중앙 탁자의 홀로그램
  const h=F.holo=new THREE.Group();h.position.set(TABLE.x,1.7,TABLE.z);s.add(h);const hm=F.hm=new THREE.MeshBasicMaterial({color:'#7fb9bf',wireframe:true,transparent:true,opacity:.32});
  h.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.46,1),hm));for(const [r,a] of [[.78,.4],[.98,-.5]]){const t=new THREE.Mesh(new THREE.TorusGeometry(r,.008,4,48),hm);t.rotation.x=Math.PI/2+a;h.add(t)}}
 init(){const s=this.s;this.cl={};this.bo=0;this.hz=0;this.hc=[0,0,0];s.add(this.sparks=makeSparks());
  s.add(this.dust=makeDust());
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
 // 물건: 모양은 props.js, 여기서는 바닥 자국과 배양조의 액체만
 props(M,f,TABLE,DC,TK){placeProps(M,f,PROPS,TABLE);
  for(const [t,x0,z0,x1,z1,h,pf] of PROPS){if(pf!==f)continue;const mx=(x0+x1)/2,mz=(z0+z1)/2;
   if(t==='tank'){const q=(x1-x0)*.385;for(let i=0;i<20;i++){const p=i/20*6.2832,u=(i+1)/20*6.2832,S=Math.sin,K=Math.cos;TK.quad([[mx+S(p)*q,.45,mz+K(p)*q],[mx+S(u)*q,.45,mz+K(u)*q],[mx+S(u)*q,2.1,mz+K(u)*q],[mx+S(p)*q,2.1,mz+K(p)*q]],[S(p),0,K(p)],[[i/20,0],[(i+1)/20,0],[(i+1)/20,1],[i/20,1]],WH,false)}}
   if(t==='slime')DC.decal([mx,.013,mz],[.85,0,0],[0,0,-.85],[0,1,0],DECAL.splat);
   if(t==='pod'){DC.decal([mx,.012,z0-.75],[1.1,0,0],[0,0,-.75],[0,1,0],DECAL.drag);DC.decal([mx,.013,z0-.4],[.7,0,0],[0,0,-.7],[0,1,0],DECAL.splat)}}}
 devices(P,M,f,s,F){const pt=c=>C(c).lerp(WH,.25);
  for(const i of FI[f]){if(i.type==='table'||i.type==='vent')continue;const ry={N:0,S:Math.PI,W:Math.PI/2,E:-Math.PI/2}[i.side];
   const g=new THREE.Group();g.position.set(i.x,0,i.z);g.rotation.y=ry;s.add(g);
   const put=(n,c)=>M.put(n,i.x,0,i.z,ry+Math.PI,[1,1,1],c&&pt(c));
   const scr=(w,h,x,y,z,rx,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c}));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   // 따로 움직이거나 사라지는 물건: 장치의 앞(+z)을 보게 돌려 붙인다
   const loose=(n,x,z,y=0)=>{const w=new THREE.Vector3(x,y,z).applyAxisAngle(UP,ry),m=single(f,n,i.x+w.x,y,i.z+w.z,ry+Math.PI);m.position.set(x,y,z);m.rotation.y=Math.PI;g.add(m);return m};
   // 부서지면 나타나는 잔해. y는 가운데 높이, k는 크기
   const wreck=(x,y,z,k)=>{const m=loose('wreck',x,z,y-k);m.scale.setScalar(k);m.visible=false;const w=new THREE.Vector3(x,y,z+.12).applyAxisAngle(UP,ry),n=new THREE.Vector3(0,0,1).applyAxisAngle(UP,ry);m.userData.at={x:i.x+w.x,y,z:i.z+w.z,nx:n.x,nz:n.z};return m};
   let sc=null,wk=null;const pc=PARTS[i.k]?.c;
   if(i.type==='dev'){put('dev'+i.k,pc);sc=i.k===0?scr(1.05,.28,0,1.9,-.09,0,'#6db56a'):i.k===1?scr(1.12,.72,0,1.57,-.09,0,'#6db56a'):scr(.4,.2,0,1.98,-.02,0,'#6db56a')}
   if(i.type==='box'){put('box',pc)}
   if(i.type==='bio'){put('bio');sc=scr(.5,.36,0,1.28,.08,-.5,'#5fa78c');const m=new THREE.Mesh(new THREE.PlaneGeometry(.8,.7),new THREE.MeshBasicMaterial({map:handTex()}));m.position.set(0,2,-.215);g.add(m);F.signs.push(m.material)}
   if(i.type==='breaker'){put('breaker');sc=scr(.4,.12,0,1.76,-.02,0,'#6db56a')}
   if(i.type==='log'){put('log');sc=scr(.43,.3,0,1.133,.062,-.2,'#b98f56')}
   if(i.type==='test'){put('test');sc=scr(.5,.5,0,1.4,0,0,'#74b09c');sc.material.side=THREE.DoubleSide}
   if(i.type==='cctv'){put('cctv');for(let a=0;a<3;a++)for(let b=0;b<2;b++){const m=scr(.55,.39,-.66+a*.66,1.3+b*.52,-.145,0,(a+b)%2?'#4f6e66':'#6b7f73');sc=sc||m}}
   if(i.type==='ext'){put('ext');sc=loose('extb',0,-.13,.62)}
   if(i.type==='pow'){put('pow');sc=scr(.34,.03,.26,1.77,.248,0,'#5fae6a');wk=wreck(.34,.72,.36,1)}
   if(i.type==='gas'){put('gas');sc=scr(.5,.03,0,2.225,-.185,0,'#5fae6a');wk=wreck(-.06,1.72,.16,.6)}
   if(i.type==='steam'){put('steam');sc=scr(.3,.03,0,.885,-.24,0,'#5fae6a');wk=wreck(.04,1.27,.2,.6)}
   if(i.type==='com'){put('com');sc=scr(.5,.025,0,1.7,.206,0,'#5fae6a');wk=wreck(.08,1,.27,.85)}
   if(i.type==='lock'){put('lock');sc=scr(.5,.03,0,1.845,.062,0,'#5fae6a');wk=wreck(0,1.35,.12,.85)}
   if(i.type==='exit'){put('gate');const L=loose('leaf',-1,-.24),R=loose('leaf',1,-.24);scr(3.9,2.6,0,1.3,-.33,0,'#dfeaf2');sc=scr(.7,.12,0,2.75,-.04,0,'#d0402f');F.exits.push([L,R]);g.add(plate(f,signTex('출구','#2f6f68',480,96),1.4,.28,0,2.98,-.02,0,i))}
   if(i.type==='stair'){const [a,b,c,d]=i.shaft,e=i.side==='E',X0=a*CW,X1=(c+1)*CW,Z0=b*CW,Z1=(d+1)*CW,fx=e?X0:X1,dir=e?1:-1;for(let q=0;q<7;q++){const u=fx+dir*(.75+q*.45),v=u+dir*.46;P.box(Math.min(u,v),i.up?0:-.02,Z0,Math.max(u,v),i.up?.3+q*.34:.04,Z1,C(q%2?'#50575a':'#454c4f'))}
    const zc=(Z0+Z1)/2,m=single(f,'shut',fx+dir*.35,0,zc,Math.PI/2,C(i.up?'#a0603c':'#6c777b'));m.position.set(fx+dir*.35,0,zc);m.rotation.y=Math.PI/2;s.add(m);M.put('lintel',fx+dir*.12,.14,zc,Math.PI/2,[2,1,1]);if(i.up)F.shut[i.id]=m;
    s.add(plate(f,signTex(i.up?'위층 계단':'내려가는 계단','#c8642f',480,96),1.7,.34,fx-dir*.04,2.86,(Z0+Z1)/2,e?-Math.PI/2:Math.PI/2))}
   F.dev[i.id]={g,sc,wk}}}
 // 장치 화면 색으로 상태 표시
 setState(P,sync){const f=this.f,on=P.lit||f!==P.f;this.P=P;this.sy=sync;this.syT=performance.now();this.lockT=f===P.f?P.lock||0:0;
  for(const id in P.sab)if(ITEM[id].f===f&&!this.cl[id]&&!P.meet&&(ITEM[id].type==='gas'||ITEM[id].type==='steam')){const c=this.cl[id]=makeCloud(id);this.s.add(c)}
  for(const i of FI[f]){const d=this.dev[i.id];if(!d?.sc)continue;let c;
   if(d.wk){const bad=P.sab[i.id]!=null;d.wk.visible=bad;d.sc.material.color.set(bad?(performance.now()%700<350?'#e23c2a':'#3f120d'):i.type==='pow'&&!on?'#d9ab4c':on?'#4f9a55':'#1a2021');continue}
   if(i.type==='dev')c=f===P.f&&P.devs[i.id]===0?(performance.now()%900<450?'#e23c2a':'#3f120d'):'#4f9a55';
   else if(i.type==='breaker')c=on?'#5fae6a':'#e23c2a';else if(i.type==='bio')c=f!==P.f||P.bio.done>=P.bio.need?'#4f9a55':P.lit?'#d9ab4c':'#1a2021';
   else if(i.type==='test')c=P.items[i.id]||!P.lit?'#28302e':'#74b09c';else if(i.type==='exit')c=P.fin?P.fin.open<sync?'#5fae6a':'#d9ab4c':'#e23c2a';else if(i.type==='ext'){d.sc.visible=!P.items[i.id];continue}else continue;d.sc.material.color.set(c)}
  for(const k in this.shut)this.shut[k].userData.o=f===P.prev||(f!==P.f&&P.fl.indexOf(f)<P.fi);
  this.exO=P.fin?Math.min(1,Math.max(0,1-(P.fin.open-sync)/14000)):0;this.hm.color.set(P.fin?'#e2452f':'#7fb9bf');
  const k=P.slime.length+':'+f+':'+(P.slime.at(-1)?.x||0);if(k!==this.sk){this.sk=k;this.slime.clear();P.slime.forEach((q,i)=>{if(q.f!==f)return;const m=slimeMesh(q.r);m.position.set(q.x,.02+i*.0004,q.z);this.slime.add(m)})}
  for(const k in this.bk)if(!P.bodies[k]){freeAgent(this.bk[k]);delete this.bk[k]}
  for(const k in P.bodies){const b=P.bodies[k];let m=this.bk[k];if(!m){m=this.bk[k]=makeBody(b.ci);m.userData.at=performance.now()-(b.eat?Math.max(0,sync-b.t):sync-b.t>1500?9e3:0);m.userData.eat=!!b.eat;m.position.set(b.x,0,b.z);m.rotation.y=b.yaw;this.bodies.add(m)}m.visible=b.f===f&&!P.meet;if(m.visible)this.shade(m)}}
 // 사람이 선 자리의 밝기를 옷에 입힌다
 shade(g){const u=g.userData.U;if(!u)return;const x=g.position.x,z=g.position.z,k=Math.round(x*2)+','+Math.round(z*2);if(g.userData.lk!==k){g.userData.lk=k;const o=lightAt(floorAt(x,z),x,1.2,z);g.userData.lt=[o[0]*.82+.08,o[1]*.82+.08,o[2]*.82+.08];g.userData.ld=lampDir(floorAt(x,z),x,1.3,z)}if(g.userData.D){const d=g.userData.ld;g.userData.D.value.lerp(DV.set(d[0],d[1],d[2]),.12)}const l=g.userData.lt,b=uBake.value;const T=[l[0]*b.r+.02,l[1]*b.g+.02,l[2]*b.b+.02];u.value.r+=(T[0]-u.value.r)*.15;u.value.g+=(T[1]-u.value.g)*.15;u.value.b+=(T[2]-u.value.b)*.15}
 // haze: 카메라가 들어가 있는 구름 {k:종류} 또는 null
 frame(dt,dark,alarm,flick=0,haze=null){
  // 느린 기기에서는 해상도를 낮춘다
  this.ft=(this.ft||.016)*.97+dt*.03;if(this.ft>.034&&this.ratio>.6&&performance.now()-(this.rt||0)>4000){this.rt=performance.now();this.ratio*=.82;this.r.setPixelRatio(this.ratio);this.resize()}
  const t=dark?0:1;this.power+=(t-this.power)*Math.min(1,dt*(dark?7:2.5));const p=this.power,q=1-p,now=performance.now(),pulse=Math.max(0,Math.sin(now/520)),B=uBake.value,F=this.F[this.f],cut=flick>0&&Math.random()<.45?.15:1;
  // 정전: 천장등 대신 빨간 비상등이 천천히 숨 쉰다
  // 층 전체 정전(마지막 추격은 빼고)에는 비상등이 거의 꺼지고 손전등이 코앞만 비춘다
  this.bo+=((dark&&!alarm?1:0)-this.bo)*Math.min(1,dt*6);const bo=this.bo,em=1-.72*bo;
  B.setRGB(1.28*p*cut+(.16+.55*pulse)*q*em,1.28*p*cut+(.015+.03*pulse)*q*em,1.28*p*cut+(.012+.022*pulse)*q*em);
  if(alarm){const a=.5+.5*Math.sin(now/210);B.r+=.25+.55*a;B.g+=.05;B.b+=.04}
  const eye=this.eye?1:0;this.hemi.intensity=(.16+.1*eye)*p+(.1+.62*eye)*q*(1-(eye?.45:.7)*bo);this.hemi.color.setRGB(.72*p+(eye?.55:.5)*q,.8*p+(eye?.5:.25)*q,.84*p+(eye?.52:.22)*q);this.dir.intensity=.2*p+.06*q*(1-.8*bo);
  this.torch.intensity=this.noTorch?0:this.duct?3.2:1.7*p+q*(8-.6*bo);this.torch.target.position.y=-.12-.95*bo;this.torch.distance=30-23.5*bo*(this.duct?0:1);this.torch.decay=.85+.25*bo;this.em.color.setRGB(.05+.95*p*cut,.03+.97*p*cut,.03+.97*p*cut);uGlow.value.copy(this.em.color).multiplyScalar(1.15);this.halo.opacity=.26*p*cut+.1*pulse*q*em;this.halo.color.setRGB(.86*p+q,.94*p+.1*q,.97*p+.07*q);
  this.s.fog.near=3+2*p;this.s.fog.far=this.duct?16:20+22*p-(eye?7:11)*bo;this.s.fog.color.setRGB(.004+.004*p,.004+.008*p,.005+.009*p).multiplyScalar(1-.85*bo);
  // 방금 쓰러진 사람은 무너져 내리고, 잡아먹히는 사람은 버둥거린다
  for(const k in this.bk){const m=this.bk[k],u=m.userData,e=(now-u.at)/1000;if(u.end||!m.visible)continue;animBody(m,u.eat?e*2.2:e,u.eat?e:-1);u.pool.scale.setScalar(Math.min(1,.15+e*(u.eat?.45:.3)));if(e>3)u.end=1}
  // 가스나 증기 속: 안개가 짙어지고 그 색으로 물든다
  this.hz+=((haze?1:0)-this.hz)*Math.min(1,dt*2.2);if(haze)this.ht=haze;if(this.hz>.01){const h=this.hz,g=this.ht==='gas',T=TINT[this.ht],b=(g?.3:.5)*(.12+.88*p*cut),F2=this.s.fog,c=F2.color;F2.near+=(.1-F2.near)*h;F2.far+=((g?8.5:4.2)-F2.far)*h;c.r+=(T[0]*b-c.r)*h;c.g+=(T[1]*b-c.g)*h;c.b+=(T[2]*b-c.b)*h}
  {const px=this.r.domElement.height/2/Math.tan(this.cam.fov*Math.PI/360),t=now/1000,u=this.dust.material.uniforms;u.uC.value.copy(this.cam.position);u.uT.value=t;u.uP.value=p;u.uB.value=bo;u.uH.value=px;u.uE.value=this.noTorch?0:1;
   let at=null,bd=196;const S=this.P?.sab||{},c=this.P?this.sy+(this.P.run?(now-this.syT)*(this.P.speed||1):0):0;
   for(const id in this.cl){const m=this.cl[id],v=m.material.uniforms,on=S[id]!=null&&!this.P.meet;v.uK.value+=((on?1:0)-v.uK.value)*Math.min(1,dt*(on?2:.9));if(on)v.uR.value=cloudR(m.userData.k,c-S[id]);v.uT.value=t;v.uH.value=px;v.uL.value=.1+.75*p*cut;m.visible=!this.duct&&!this.P?.meet;if(!on&&v.uK.value<.02){m.removeFromParent();m.geometry.dispose();m.material.dispose();delete this.cl[id]}}
   for(const id in S){const w=this.dev[id]?.wk?.userData.at;if(!w||ITEM[id].type==='gas'||ITEM[id].type==='steam')continue;const d=(w.x-this.cam.position.x)**2+(w.z-this.cam.position.z)**2;if(d<bd){bd=d;at=w}}
   if(stepSparks(this.sparks,at,dt,now))this.onSpark?.(Math.sqrt(bd));
   const down=this.lockT>c?0:2.6,y=this.fire.position;y.y+=(down-y.y)*Math.min(1,dt*(down?2.5:9));this.fire.visible=y.y<2.5}
  // 고장 나서 깜빡이는 등
  if(F.fl.length){const c=this.cam.position;let b=null,d=1e9;for(const l of F.fl){const e=(l.x-c.x)**2+(l.z-c.z)**2;if(e<d){d=e;b=l}}if(now>(this.ff||0)){this.ff=now+40+Math.random()*(Math.random()<.25?900:140);this.fv=Math.random()<.55?.25+Math.random()*.75:.04}const v=p*(this.fv||0);this.fl.position.set(b.x,2.7,b.z);this.fl.intensity=v*5.5;F.fm.color.setScalar(.06+v*.95)}else this.fl.intensity=0;
  if(F.tk)F.tk.color.setScalar(.3+.62*p*cut);F.duct.visible=!!this.duct||this.cam.position.y>H-.3;
  for(const m of this.signs)m.color.setScalar(.05+.09*(1-bo)+.62*p);
  for(const k in this.shut){const m=this.shut[k];m.position.y+=((m.userData.o?2.45:0)-m.position.y)*Math.min(1,dt*2)}for(const [L,R] of this.exits){L.position.x=-1-1.8*(this.exO||0);R.position.x=1+1.8*(this.exO||0)}
  this.dust.visible=!this.duct;
  this.holo.rotation.y+=dt*.35;this.holo.children[0].rotation.x+=dt*.2;pickDetail([...this.s.children,...this.bodies.children],this.cam.position);this.r.render(this.s,this.cam)}
}

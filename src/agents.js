// 사람과 도플갱어의 3D 모습
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {COLORS,GLYPHS} from './data.js';
import {C,lit} from './light.js';
import {buildResearcher} from './researcher.js';
export const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]};
export const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
const M4=new THREE.Matrix4(),E=new THREE.Euler(),QT=new THREE.Quaternion();
// 조각 하나: [모양, 색, 위치, 회전, 크기]
function bake(parts,pal){return mergeGeometries(parts.map(([g,c,p=[0,0,0],r=[0,0,0],s=[1,1,1]])=>{let q=g.index?g.toNonIndexed():g.clone();q.applyMatrix4(M4.compose(new THREE.Vector3(...p),QT.setFromEuler(E.set(...r)),new THREE.Vector3(...s)));q.deleteAttribute('uv');const n=q.attributes.position.count,a=new Float32Array(n*3),k=pal[c]||C(c);for(let i=0;i<n;i++){a[i*3]=k.r;a[i*3+1]=k.g;a[i*3+2]=k.b}q.setAttribute('color',new THREE.BufferAttribute(a,3));return q}))}
const S=(a=14,b=10)=>new THREE.SphereGeometry(1,a,b),CAP=(r,l)=>new THREE.CapsuleGeometry(r,l,3,9),TO=(r,t,n=16,a=6.2832)=>new THREE.TorusGeometry(r,t,5,n,a);
/* ---------- 연구원: 낡은 방호복, 방독면, 산소통 (모양은 researcher.js) ----------
   방호복 색과 얼굴 유리의 표식으로 누구인지 알아본다. */
const VIS={},PATCH={},TINT={};
const tintOf=ci=>{if(TINT[ci])return TINT[ci];const col=C(COLORS[ci]),h={};col.getHSL(h);const g=h.l*.55+.05;return TINT[ci]=col.lerp(new THREE.Color(g,g,g),.38).lerp(C('#1c2022'),.3)};
// 얼굴 유리 안쪽에 비치는 표식
function visTex(ci){if(VIS[ci])return VIS[ci];const [c,x]=canvas(256,176),col=C(COLORS[ci]).lerp(C('#ffffff'),.45).getStyle();x.fillStyle='#000';x.fillRect(0,0,256,176);x.shadowColor=col;x.shadowBlur=10;x.fillStyle=col;x.font='bold 112px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(GLYPHS[ci%10],128,100);return VIS[ci]=tex(c)}
function patchTex(ci){if(PATCH[ci])return PATCH[ci];const [c,x]=canvas(96,96);x.fillStyle='#14181a';x.fillRect(0,0,96,96);x.strokeStyle=COLORS[ci];x.lineWidth=5;x.strokeRect(5,5,86,86);x.fillStyle=C(COLORS[ci]).lerp(C('#fff'),.35).getStyle();x.font='56px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(GLYPHS[ci%10],48,51);return PATCH[ci]=tex(c)}
let shadowTex;const blob=()=>{const [c,g]=canvas(64,64),q=g.createRadialGradient(32,32,3,32,32,32);q.addColorStop(0,'rgba(0,0,0,.75)');q.addColorStop(.5,'rgba(0,0,0,.35)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)};
const shade=r=>{shadowTex=shadowTex||blob();const s=new THREE.Mesh(new THREE.PlaneGeometry(r,r),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));s.rotation.x=-Math.PI/2;s.position.y=.014;return s};
export function makeAgent(i){const ci=((i%20)+20)%20,g=new THREE.Group(),b=new THREE.Group();g.add(b);const R=buildResearcher(b,tintOf(ci),visTex(ci));
 const pt=new THREE.Mesh(new THREE.PlaneGeometry(.115,.115),lit(new THREE.MeshLambertMaterial({map:patchTex(ci)}),R.U));pt.position.set(0,1.225,.352);R.T.add(pt);
 const sh=shade(1.15);g.add(sh);g.userData={b,...R,sh,t:Math.random()*9,ph:Math.random()*6,down:0,walk:0};return g}
// 화면에서 치울 때 그 사람만 쓰던 것을 지운다 (모양과 그림은 함께 쓰므로 남긴다)
export function freeAgent(g){g.removeFromParent();g.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.dispose();o.material?.dispose();if(o.geometry?.type==='PlaneGeometry')o.geometry.dispose()})}
/* ---------- 도플갱어의 본모습 ---------- */
// 울퉁불퉁한 점액 덩어리: 공을 일그러뜨린다
const lump=(r,seed,a=.16,d=3)=>{const g=new THREE.SphereGeometry(1,d*8,d*6),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+a*(Math.sin(x*4.1+seed)*Math.cos(y*3.7+seed*2)+.6*Math.sin(z*7.3+x*3+seed)+.35*Math.cos(y*11+z*6));p.setXYZ(i,x*n*r[0],y*n*r[1],z*n*r[2])}g.computeVertexNormals();return g};
const SM={value:new THREE.Color(.4,.4,.4)};
const goo=(U)=>lit(new THREE.MeshPhongMaterial({vertexColors:true,specular:'#8fa3ad',shininess:70,emissive:'#020304'}),U);
const PAL={k:C('#08090b'),k2:C('#101216'),bone:C('#b9b09a'),meat:C('#4a0f10'),pale:C('#8f8a80')};
const put=(g,x,y,z,rx=0,ry=0,rz=0)=>[g,'k',[x,y,z],[rx,ry,rz]];
let MG;
export function makeMonster(){const g=new THREE.Group(),b=new THREE.Group(),U={value:new THREE.Color(.5,.5,.5)},m=goo(U);g.add(b);
 if(!MG){const ribs=[];for(let i=0;i<5;i++)ribs.push([TO(.27-i*.018,.014,14,3.5),'k2',[0,1.52-i*.12,-.03],[1.45,0,-.18+3.1416+.0],[1,.95,1]]);
  const teeth=[];for(let i=0;i<13;i++){const a=(i/12-.5)*2;teeth.push([new THREE.ConeGeometry(.013,.075+(i%3)*.018,5),'bone',[a*.125,.055-Math.abs(a)*.03,-.245+a*a*.07],[3.1416+.15,0,0]],[new THREE.ConeGeometry(.012,.065+(i%2)*.025,5),'bone',[a*.115,-.115+a*a*.03,-.225+a*a*.06],[-.15,0,0]])}
  MG={body:bake([put(lump([.62,.2,.58],1,.2),0,.12,0),put(lump([.34,.46,.3],2,.14),0,.62,.03),put(lump([.3,.48,.24],3,.12),0,1.2,.04),put(lump([.4,.26,.27],4,.13),0,1.66,.02),...ribs,put(CAP(.1,.18),0,1.9,-.09,.6),...[0,1,2,3,4,5].map(i=>put(lump([.05,.13+i%3*.07,.05],i,.1,1),Math.sin(i*1.9)*.36,.78+(i%2)*.36,Math.cos(i*1.9)*.27))],PAL),
   head:bake([put(lump([.17,.24,.23],7,.08),0,.09,.0),put(lump([.13,.085,.16],8,.08),0,-.13,-.09,.3),[S(12,8),'meat',[0,-.035,-.13],[0,0,0],[.12,.075,.1]],...teeth,put(CAP(.028,.14),-.15,-.03,-.07,.2,0,.12),put(CAP(.028,.14),.15,-.03,-.07,.2,0,-.12)],PAL),
   eyes:mergeGeometries([[-.075,.14,-.205,.026],[.082,.155,-.2,.02],[-.02,.215,-.2,.015],[.045,.245,-.18,.011],[-.12,.235,-.15,.012],[.13,.075,-.17,.012]].map(([x,y,z,r])=>new THREE.SphereGeometry(r,8,6).translate(x,y,z))),
   up:bake([put(CAP(.07,.52),0,-.3,0),put(lump([.1,.12,.1],5,.15,2),0,0,0),put(lump([.075,.09,.075],6,.15,2),0,-.62,0)],PAL),
   lo:bake([put(CAP(.05,.56),0,-.32,0),put(lump([.075,.11,.06],9,.12,2),0,-.68,0),...[-1,0,1,2].map(i=>[new THREE.ConeGeometry(.02,.3,6),i%2?'k':'k2',[i*.038-.02,-.86,-.03-Math.abs(i)*.01],[3.1416+.18,0,i*.12]])],PAL),
   tail:bake([[new THREE.ConeGeometry(.075,1.15,8),'k',[0,-.56,0],[3.1416,0,0]]],PAL)}}
 const add=(q,x,y,z,p=b)=>{const o=new THREE.Mesh(q,m);o.position.set(x,y,z);p.add(o);return o};
 add(MG.body,0,0,0);const hd=add(MG.head,0,2.02,-.16),ey=new THREE.Mesh(MG.eyes,new THREE.MeshBasicMaterial({color:'#e8dfae'}));hd.add(ey);
 const A=add(MG.up,-.36,1.68,0),B=add(MG.up,.36,1.68,0),A2=add(MG.lo,0,-.64,0,A),B2=add(MG.lo,0,-.64,0,B),T=[];for(let i=0;i<6;i++){const a=(i/5-.5)*2.6,t=add(MG.tail,Math.sin(a)*.2,1.45-(i%2)*.3,.18+Math.cos(a)*.06);t.rotation.set(-1.9-(i%3)*.25,0,Math.sin(a)*1.1);T.push([t,t.rotation.x,t.rotation.z,i])}
 g.add(shade(2.2));g.userData={monster:1,b,hd,A,B,A2,B2,T,t:Math.random()*9,M:m,ey,U};return g}
// 껍데기를 잃은 검은 점액
let SG;
export function makeSlime(){const g=new THREE.Group(),b=new THREE.Group(),U={value:new THREE.Color(.5,.5,.5)},m=goo(U);g.add(b);
 if(!SG)SG={body:bake([put(lump([.66,.1,.62],1,.22),0,.06,0),put(lump([.42,.26,.4],2,.2),0,.2,.02),put(lump([.24,.24,.24],3,.18),.03,.42,-.1),...[0,1,2,3,4].map(i=>[S(10,6),'k',[Math.sin(i*1.3)*.72,.035,Math.cos(i*1.3)*.68],[0,0,0],[.14-i%2*.05,.045,.13]])],PAL),eyes:mergeGeometries([[-.07,.5,-.29,.024],[.06,.47,-.31,.03],[.13,.55,-.25,.014],[-.01,.58,-.24,.012]].map(([x,y,z,r])=>new THREE.SphereGeometry(r,8,6).translate(x,y,z))),arm:bake([[new THREE.ConeGeometry(.055,.62,7),'k',[0,.3,0]]],PAL)};
 b.add(new THREE.Mesh(SG.body,m),new THREE.Mesh(SG.eyes,new THREE.MeshBasicMaterial({color:'#e8dfae'})));const T=[];for(let i=0;i<6;i++){const a=i*1.05+.3,o=new THREE.Mesh(SG.arm,m);o.position.set(Math.sin(a)*.38,.1,Math.cos(a)*.38);o.rotation.set(Math.cos(a)*1.15,0,-Math.sin(a)*1.15);b.add(o);T.push([o,o.rotation.x,o.rotation.z,i])}
 g.add(shade(1.9));g.userData={slime:1,b,T,t:Math.random()*9,U};return g}
/* ---------- 쓰러진 사람과 점액 자국 ---------- */
export function makeBody(ci){const g=makeAgent(ci),u=g.userData;u.b.rotation.x=-1.52;u.b.position.set(0,.2,.85);u.H.rotation.set(.1,.7,.12);u.L.rotation.set(.18,0,-.18);u.L2.rotation.x=-.5;u.R.rotation.z=.22;u.A.rotation.set(.2,0,-.7);u.A2.rotation.x=.7;u.B.rotation.set(-.35,0,.2);u.B2.rotation.x=1.1;u.glass(.12);u.sh.scale.setScalar(1.6);const p=slimeMesh(1.05);p.position.set(0,.015,-.1);g.add(p);return g}
let slimeT;export function slimeMesh(r){if(!slimeT){const [c,x]=canvas(256,256);x.fillStyle='#050607';const P=(cx,cy,q,k)=>{x.beginPath();for(let i=0;i<=60;i++){const a=i/60*6.283,w=q*(1+Math.sin(a*5+k)*.13+Math.sin(a*3+k*2)*.12+Math.sin(a*11+k)*.05);x.lineTo(cx+Math.cos(a)*w,cy+Math.sin(a)*w)}x.fill()};P(128,128,84,1);P(212,98,13,2);P(46,176,16,3);P(168,222,10,4);P(70,40,9,5);P(228,150,6,1);
  const g=x.createRadialGradient(100,96,4,110,110,80);g.addColorStop(0,'rgba(120,140,150,.32)');g.addColorStop(1,'rgba(20,24,28,0)');x.fillStyle=g;x.globalCompositeOperation='source-atop';x.fillRect(0,0,256,256);x.fillStyle='rgba(190,205,215,.4)';for(const [a,b,q] of [[92,84,13],[150,112,7],[118,158,5],[210,95,4]]){x.beginPath();x.ellipse(a,b,q,q*.42,-.6,0,7);x.fill()}slimeT=tex(c)}
 const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2.5,r*2.5),new THREE.MeshLambertMaterial({map:slimeT,transparent:true,depthWrite:false,emissive:'#0a0c0e',polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;m.rotation.z=r*40%6;return m}
/* ---------- 움직임 ---------- */
export function animAgent(g,dt,moving,down,still){const u=g.userData;u.t+=dt;const t=u.t,s=Math.sin;
 if(u.slime){u.b.scale.set(1+s(t*2.6)*.05,1+s(t*3.1+1)*.09+(moving?s(t*9)*.1:0),1+s(t*2.2+2)*.05);for(const [p,x,z,i] of u.T){p.rotation.x=x+s(t*(moving?7:2)+i)*.3;p.rotation.z=z+s(t*(moving?6:1.7)+i*2)*.3}return}
 if(u.monster){const f=down?0:1,w=u.walk=(u.walk||0)+((moving?1:0)-(u.walk||0))*Math.min(1,dt*6);u.b.position.y=s(t*6)*.05*f*(.3+w);u.b.rotation.x=(-.1-.16*w)*f;u.b.rotation.z=s(t*3.2)*.05*f;u.hd.rotation.set(.15+.12*w+s(t*1.7)*.08*f,s(t*.9)*.35*f*(1-w*.7),s(t*2.3)*.2*f);u.A.rotation.set(.35+s(t*6)*.8*w+s(t*1.3)*.1*f,0,-.2);u.B.rotation.set(.35-s(t*6)*.8*w+s(t*1.5)*.1*f,0,.2);u.A2.rotation.x=.55+.3*w;u.B2.rotation.x=.55+.3*w;for(const [p,x,z,i] of u.T){p.rotation.x=x+s(t*(moving?8:2.4)+i)*.35*f;p.rotation.z=z+s(t*(moving?7:2)+i*2)*.3*f}u.M.emissive.set(down?'#3d7f8c':'#020304');return}
 // 걷기: 무릎과 팔꿈치까지 굽히고, 멈추면 숨만 쉰다
 u.walk+=((moving?1:0)-u.walk)*Math.min(1,dt*9);if(still)u.walk=0;const w=u.walk<.01?0:u.walk;if(w)u.ph+=dt*8.2;u.down+=((down?1:0)-u.down)*Math.min(1,dt*6);const p=u.ph,q=s(p),br=s(t*1.5);
 u.L.rotation.x=q*.58*w;u.R.rotation.x=-q*.58*w;u.L2.rotation.x=-(.08+.85*Math.max(0,s(p-1.9)))*w-.03;u.R2.rotation.x=-(.08+.85*Math.max(0,s(p-1.9+Math.PI)))*w-.03;
 u.A.rotation.set(-q*.5*w+.04,0,.1-br*.012);u.B.rotation.set(q*.5*w+.04,0,-.1+br*.012);u.A2.rotation.x=.22+(.35-q*.2)*w;u.B2.rotation.x=.22+(.35+q*.2)*w;
 u.b.position.y=(Math.abs(Math.cos(p))*.04-.018)*w+u.down*.24;u.T.scale.set(1,1,1+br*.012);u.T.rotation.y=q*.07*w;u.H.rotation.set(s(t*.7+1)*.03+.03*w,s(t*.43)*.14*(1-w),0);u.b.rotation.x=-.05*w-u.down*1.5;u.b.position.z=u.down*.8;u.glass(down?(Math.random()<.12?.9:.12):1)}

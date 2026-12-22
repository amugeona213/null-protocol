// 사람과 도플갱어의 3D 모습
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {COLORS,GLYPHS} from './data.js';
import {C,lit} from './light.js';
export const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]};
export const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
const M4=new THREE.Matrix4(),E=new THREE.Euler(),QT=new THREE.Quaternion();
// 조각 하나: [모양, 색, 위치, 회전, 크기]
function bake(parts,pal){return mergeGeometries(parts.map(([g,c,p=[0,0,0],r=[0,0,0],s=[1,1,1]])=>{let q=g.index?g.toNonIndexed():g.clone();q.applyMatrix4(M4.compose(new THREE.Vector3(...p),QT.setFromEuler(E.set(...r)),new THREE.Vector3(...s)));q.deleteAttribute('uv');const n=q.attributes.position.count,a=new Float32Array(n*3),k=pal[c]||C(c);for(let i=0;i<n;i++){a[i*3]=k.r;a[i*3+1]=k.g;a[i*3+2]=k.b}q.setAttribute('color',new THREE.BufferAttribute(a,3));return q}))}
const S=(a=14,b=10)=>new THREE.SphereGeometry(1,a,b),CY=(a,b,h,n=12)=>new THREE.CylinderGeometry(a,b,h,n),CAP=(r,l)=>new THREE.CapsuleGeometry(r,l,3,9),BX=(w,h,d,r=.02)=>new RoundedBoxGeometry(w,h,d,1,r),TO=(r,t,n=16,a=6.2832)=>new THREE.TorusGeometry(r,t,5,n,a);
const LA=p=>new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),20);
/* ---------- 연구원: 낡은 방호복, 방독면, 산소통 ----------
   방호복 색과 얼굴 유리의 표식으로 누구인지 알아본다. */
const GEO={},VIS={},PATCH={};
function parts(ci){if(GEO[ci])return GEO[ci];const col=C(COLORS[ci]),h={};col.getHSL(h);
 const g0=h.l*.55+.05,suit=col.clone().lerp(new THREE.Color(g0,g0,g0),.32).lerp(C('#1c2022'),.44),pal={suit,suit2:suit.clone().multiplyScalar(.68),acc:col.clone().lerp(C('#15181a'),.18),dark:C('#1b1f22'),rub:C('#0f1214'),strap:C('#2c2a25'),met:C('#7c8487'),met2:C('#454c4f'),tape:C('#8b8672'),glass:C('#0b1114')};
 const torso=[[LA([[.02,.8],[.13,.82],[.172,.9],[.176,1],[.168,1.08],[.182,1.18],[.203,1.3],[.2,1.4],[.165,1.47],[.1,1.52],[.075,1.55]]),'suit',[0,0,0],[0,0,0],[1,1,.74]],
  [S(12,8),'suit2',[0,.88,0],[0,0,0],[.17,.12,.135]],[TO(.172,.02),'suit2',[0,1.1,0],[1.571,0,0],[1,.76,1.3]],
  [BX(.25,.2,.06,.022),'dark',[0,1.29,-.142],[-.1,0,0]],[BX(.09,.055,.02,.008),'acc',[-.065,1.33,-.178],[-.1,0,0]],[BX(.07,.09,.02,.008),'met2',[.06,1.29,-.178],[-.1,0,0]],[CY(.012,.012,.02,8),'met',[.045,1.325,-.19],[1.471,0,0]],[CY(.012,.012,.02,8),'met',[.075,1.325,-.19],[1.471,0,0]],
  [BX(.045,.44,.02,.008),'strap',[-.115,1.27,-.128],[-.14,0,.12]],[BX(.045,.44,.02,.008),'strap',[.115,1.27,-.128],[-.14,0,-.12]],[BX(.3,.035,.02,.008),'strap',[0,1.16,-.142]],
  [TO(.176,.024),'strap',[0,.98,0],[1.571,0,0],[1,.78,1.5]],[BX(.075,.055,.03,.01),'met',[0,.98,-.143]],[BX(.085,.11,.055,.015),'dark',[-.155,.94,-.07],[0,.7,0]],[BX(.085,.11,.055,.015),'dark',[.155,.94,-.07],[0,-.7,0]],[BX(.06,.15,.06,.015),'strap',[.185,.92,.05],[0,-1.4,0]],[CY(.02,.02,.17,8),'met2',[-.185,.93,.05]],
  [S(12,8),'acc',[-.215,1.425,0],[0,0,.35],[.082,.062,.088]],[S(12,8),'acc',[.215,1.425,0],[0,0,-.35],[.082,.062,.088]],
  [BX(.27,.36,.1,.03),'dark',[0,1.27,.165]],[CAP(.056,.3),'met2',[-.072,1.27,.24]],[CAP(.056,.3),'met2',[.072,1.27,.24]],[CY(.059,.059,.035),'acc',[-.072,1.36,.24]],[CY(.059,.059,.035),'acc',[.072,1.36,.24]],[CY(.02,.02,.06,8),'met',[-.072,1.5,.24]],[CY(.02,.02,.06,8),'met',[.072,1.5,.24]],[BX(.2,.03,.04,.01),'met',[0,1.525,.24]],
  [TO(.095,.032),'rub',[0,1.525,.005],[1.571,0,0]]];
 // 머리: 두건, 얼굴 유리 테, 정화통, 호스
 const hose=new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.07,.0,-.15],[.17,-.07,-.1],[.2,-.06,.05],[.12,-.03,.2]].map(p=>new THREE.Vector3(...p))),12,.02,7);
 const head=[[S(20,16),'suit',[0,.145,.012],[0,0,0],[.158,.19,.172]],[LA([[.12,-.05],[.135,.0],[.13,.06]]),'suit2',[0,0,0],[0,0,0],[1,1,1.05]],[TO(.118,.02,24),'rub',[0,.158,-.112],[0,0,0],[1,1.02,1.2]],[S(12,8),'rub',[0,.035,-.128],[0,0,0],[.078,.062,.07]],
  [CY(.036,.042,.05,14),'met2',[0,.022,-.2],[1.571,0,0]],[CY(.043,.043,.045,14),'dark',[-.092,.012,-.155],[1.571,0,.75]],[CY(.043,.043,.045,14),'dark',[.092,.012,-.155],[1.571,0,-.75]],[CY(.03,.03,.012,14),'met',[-.11,.012,-.172],[1.571,0,.75]],[CY(.03,.03,.012,14),'met',[.11,.012,-.172],[1.571,0,-.75]],[hose,'rub'],
  [BX(.05,.05,.1,.012),'dark',[.158,.215,-.05]],[CY(.018,.018,.02,10),'met',[.158,.215,-.105],[1.571,0,0]],[TO(.163,.009,24,3.1416),'strap',[0,.16,.015],[0,1.571,0],[1,1.12,1]],[BX(.03,.16,.012,.004),'tape',[0,.27,.128],[.62,0,0]]];
 const up=[[CAP(.062,.18),'suit',[0,-.13,0]],[TO(.06,.012,14),'suit2',[0,-.09,0],[1.571,0,0]],[BX(.075,.05,.075,.02),'acc',[0,-.17,0]],[S(10,8),'dark',[0,-.27,.012],[0,0,0],[.056,.06,.06]]],
  lo=[[CAP(.05,.15),'suit2',[0,-.12,0]],[CY(.056,.05,.05),'tape',[0,-.205,0]],[CY(.05,.044,.06),'rub',[0,-.235,0]],[BX(.062,.1,.075,.026),'rub',[0,-.305,0]],[BX(.026,.062,.03,.012),'rub',[0,-.295,-.046],[.35,0,0]],[BX(.054,.055,.06,.02),'rub',[0,-.365,-.008],[.25,0,0]]],
  th=[[CAP(.083,.22),'suit',[0,-.18,0]],[TO(.078,.012,14),'strap',[0,-.2,0],[1.571,0,0]]],
  sh=[[CAP(.063,.22),'suit2',[0,-.17,0]],[BX(.1,.12,.05,.022),'dark',[0,-.01,-.055]],[CY(.073,.07,.15),'rub',[0,-.33,0]],[CY(.076,.076,.02),'tape',[0,-.255,0]],[BX(.115,.085,.25,.03),'rub',[0,-.435,-.045]],[BX(.12,.03,.262,.01),'dark',[0,-.47,-.045]]];
 return GEO[ci]={torso:bake(torso,pal),head:bake(head,pal),up:bake(up,pal),lo:bake(lo,pal),th:bake(th,pal),sh:bake(sh,pal)}}
const visor=new THREE.SphereGeometry(.158,20,14,Math.PI*1.5-.86,1.72,Math.PI/2-.68,1.36);
function visTex(ci){if(VIS[ci])return VIS[ci];const [c,x]=canvas(192,160),col=C(COLORS[ci]).lerp(C('#ffffff'),.5).getStyle(),g=x.createRadialGradient(96,80,8,96,80,110);g.addColorStop(0,'#1a2a2c');g.addColorStop(.6,'#0b1214');g.addColorStop(1,'#030506');x.fillStyle=g;x.fillRect(0,0,192,160);
 x.shadowColor=col;x.shadowBlur=14;x.fillStyle=col;x.font='92px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(GLYPHS[ci%10],96,86);x.shadowBlur=0;
 const r=x.createLinearGradient(30,10,90,90);r.addColorStop(0,'rgba(200,220,225,.42)');r.addColorStop(.35,'rgba(200,220,225,.06)');r.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=r;x.beginPath();x.moveTo(26,18);x.lineTo(92,10);x.lineTo(56,120);x.lineTo(20,110);x.fill();
 x.strokeStyle='rgba(210,225,230,.22)';x.lineWidth=1.2;x.beginPath();x.moveTo(150,20);x.lineTo(138,44);x.lineTo(146,58);x.moveTo(138,44);x.lineTo(124,50);x.stroke();return VIS[ci]=tex(c)}
function patchTex(ci){if(PATCH[ci])return PATCH[ci];const [c,x]=canvas(96,96);x.fillStyle='#14181a';x.fillRect(0,0,96,96);x.strokeStyle=COLORS[ci];x.lineWidth=5;x.strokeRect(5,5,86,86);x.fillStyle=C(COLORS[ci]).lerp(C('#fff'),.35).getStyle();x.font='56px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(GLYPHS[ci%10],48,51);return PATCH[ci]=tex(c)}
let shadowTex;const blob=()=>{const [c,g]=canvas(64,64),q=g.createRadialGradient(32,32,3,32,32,32);q.addColorStop(0,'rgba(0,0,0,.75)');q.addColorStop(.5,'rgba(0,0,0,.35)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)};
const shade=r=>{shadowTex=shadowTex||blob();const s=new THREE.Mesh(new THREE.PlaneGeometry(r,r),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));s.rotation.x=-Math.PI/2;s.position.y=.014;return s};
export function makeAgent(i){const ci=((i%20)+20)%20,G=parts(ci),g=new THREE.Group(),b=new THREE.Group(),U={value:new THREE.Color(.5,.5,.5)};g.add(b);
 const m=lit(new THREE.MeshPhongMaterial({vertexColors:true,specular:'#30363a',shininess:22}),U),piv=(geo,x,y,p,z=0)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o};
 const T=piv(G.torso,0,0,b),H=piv(G.head,0,1.55,b),L=piv(G.th,-.092,.9,b),R=piv(G.th,.092,.9,b),L2=piv(G.sh,0,-.4,L),R2=piv(G.sh,0,-.4,R),A=piv(G.up,-.238,1.41,b),B=piv(G.up,.238,1.41,b),A2=piv(G.lo,0,-.27,A),B2=piv(G.lo,0,-.27,B);
 const scr=new THREE.Mesh(visor,new THREE.MeshBasicMaterial({map:visTex(ci)}));scr.position.set(0,.152,.022);scr.scale.set(1,1.02,1.12);H.add(scr);
 const pt=new THREE.Mesh(new THREE.PlaneGeometry(.13,.13),lit(new THREE.MeshLambertMaterial({map:patchTex(ci)}),U));pt.position.set(0,1.24,.302);b.add(pt);
 const sh=shade(1.15);g.add(sh);g.userData={b,T,H,L,R,L2,R2,A,B,A2,B2,scr,sh,U,t:Math.random()*9,ph:Math.random()*6,down:0,walk:0};return g}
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
export function makeBody(ci){const g=makeAgent(ci),u=g.userData;u.b.rotation.x=-1.52;u.b.position.set(0,.2,.85);u.H.rotation.set(.1,.7,.12);u.L.rotation.set(.18,0,-.18);u.L2.rotation.x=-.5;u.R.rotation.z=.22;u.A.rotation.set(.2,0,-1.05);u.A2.rotation.x=.7;u.B.rotation.set(-.35,0,.55);u.B2.rotation.x=1.1;u.scr.material.color.setScalar(.12);u.sh.scale.setScalar(1.6);const p=slimeMesh(1.05);p.position.set(0,.015,-.1);g.add(p);return g}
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
 u.A.rotation.set(-q*.5*w+.04,0,-.1-br*.012);u.B.rotation.set(q*.5*w+.04,0,.1+br*.012);u.A2.rotation.x=.22+(.35-q*.2)*w;u.B2.rotation.x=.22+(.35+q*.2)*w;
 u.b.position.y=(Math.abs(Math.cos(p))*.04-.018)*w+u.down*.24;u.T.scale.set(1,1,1+br*.012);u.T.rotation.y=q*.07*w;u.H.rotation.set(s(t*.7+1)*.03+.03*w,s(t*.43)*.14*(1-w),0);u.b.rotation.x=-.05*w-u.down*1.5;u.b.position.z=u.down*.8;u.scr.material.color.setScalar(down?(Math.random()<.12?.9:.12):1)}

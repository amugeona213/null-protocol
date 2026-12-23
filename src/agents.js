// 사람과 도플갱어의 3D 모습
import * as THREE from 'three';
import {COLORS,GLYPHS} from './data.js';
import {C,lit} from './light.js';
import {buildResearcher} from './researcher.js';
import {buildMonster,buildSlime,animMonster,animSlime,setFoot} from './monster.js';
export const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]};
export const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
/* ---------- 연구원: 낡은 방호복, 방독면, 산소통 (모양은 researcher.js) ----------
   방호복 색과 얼굴 유리의 표식으로 누구인지 알아본다. */
const VIS={},PATCH={},TINT={};
export const tintOf=ci=>{if(TINT[ci])return TINT[ci];const col=C(COLORS[ci]),h={};col.getHSL(h);const g=h.l*.55+.05;return TINT[ci]=col.lerp(new THREE.Color(g,g,g),.38).lerp(C('#1c2022'),.3)};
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
/* ---------- 도플갱어의 본모습과 점액 (모양은 monster.js) ---------- */
const beast=(build,r,k)=>{const g=new THREE.Group(),b=new THREE.Group();g.add(b);const m=build(b);g.add(shade(r));g.userData={[k]:1,b,...m,t:Math.random()*9,ph:0,walk:0,down:0};return g};
export const makeMonster=()=>beast(buildMonster,2.2,'monster');
export const makeSlime=()=>beast(buildSlime,1.9,'slime'); // 껍데기를 잃은 검은 점액
/* ---------- 쓰러진 사람과 점액 자국 ---------- */
export function makeBody(ci){const g=makeAgent(ci),u=g.userData;animBody(g,9);u.glass(.12);u.sh.scale.setScalar(1.6);const p=slimeMesh(1.05);p.position.set(0,.015,-.1);g.add(p);u.pool=p;return g}
let slimeT;export function slimeMesh(r){if(!slimeT){const [c,x]=canvas(256,256);x.fillStyle='#050607';const P=(cx,cy,q,k)=>{x.beginPath();for(let i=0;i<=60;i++){const a=i/60*6.283,w=q*(1+Math.sin(a*5+k)*.13+Math.sin(a*3+k*2)*.12+Math.sin(a*11+k)*.05);x.lineTo(cx+Math.cos(a)*w,cy+Math.sin(a)*w)}x.fill()};P(128,128,84,1);P(212,98,13,2);P(46,176,16,3);P(168,222,10,4);P(70,40,9,5);P(228,150,6,1);
  const g=x.createRadialGradient(100,96,4,110,110,80);g.addColorStop(0,'rgba(120,140,150,.32)');g.addColorStop(1,'rgba(20,24,28,0)');x.fillStyle=g;x.globalCompositeOperation='source-atop';x.fillRect(0,0,256,256);x.fillStyle='rgba(190,205,215,.4)';for(const [a,b,q] of [[92,84,13],[150,112,7],[118,158,5],[210,95,4]]){x.beginPath();x.ellipse(a,b,q,q*.42,-.6,0,7);x.fill()}slimeT=tex(c)}
 const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2.5,r*2.5),new THREE.MeshLambertMaterial({map:slimeT,transparent:true,depthWrite:false,emissive:'#0a0c0e',polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;m.rotation.z=r*40%6;return m}
/* ---------- 움직임 ---------- */
const {sin,cos,min,max,PI}=Math,ease=(a,b,t)=>{t=max(0,min(1,(t-a)/(b-a)));return t*t*(3-2*t)};
// 다리를 이만큼 굽혔을 때 가장 낮은 발끝이 바닥에 닿도록 몸을 내릴 높이. hip,knee: 관절 [y,z], foot: 발의 점들 [y,z], pitch: 몸 전체의 기울기
export function footY(hip,knee,foot,legs,pitch=0){let lo=9;const sp=sin(pitch),cp=cos(pitch);for(const [a,k] of legs){const sa=sin(a),ca=cos(a),sk=sin(k),ck=cos(k);for(const [fy,fz] of foot){const y0=fy-knee[0],z0=fz-knee[1],y1=y0*ck-z0*sk+knee[0]-hip[0],z1=y0*sk+z0*ck+knee[1]-hip[1],y=y1*ca-z1*sa+hip[0],z=y1*sa+z1*ca+hip[1];lo=min(lo,y*cp-z*sp)}}return -lo}
const HIP=[.91,0],KNEE=[.5,-.01],SOLE=[[0,.1],[0,-.17]];
// moving: 0 서 있기, 1 걷기, 2 뛰기, 3 두 손으로 작업, 4 내리치기. act: {k:종류, t:지난 초} 한 번 하고 끝나는 동작
// see: {y,p} 몸에서 본 시선의 좌우와 위아래(라디안), turn: 제자리에서 몸을 돌리는 중
export function animAgent(g,dt,moving,down,still,act,see,turn){const u=g.userData;u.t+=dt;const t=u.t,s=sin;
 if(u.slime)return animSlime(u,dt,moving);if(u.monster)return animMonster(u,dt,moving,down,act,see);
 const go=moving===1||moving===2||moving===true,wk=moving===3||moving===4;
 u.walk+=((go?moving===2?1:.56:turn?.26:0)-u.walk)*min(1,dt*9);if(still)u.walk=0;const w=u.walk<.01?0:u.walk,a=min(1,w/.56),r=max(0,(w-.56)/.44);if(w)u.ph+=dt*(3.2+5.6*w);u.down+=((down?1:0)-u.down)*min(1,dt*6);
 u.wk=(u.wk||0)+((wk&&!still?1:0)-(u.wk||0))*min(1,dt*8);if(wk)u.sm=moving===4;
 const p=u.ph,q=s(p),br=s(t*1.5),A=(.4+.3*r)*a,K=(.62+.83*r)*a;
 // 무릎: 앞으로 넘기는 다리는 깊이 접고, 디딘 다리는 살짝만 눌린다
 const kn=f=>-(.03+K*max(0,s(f+2.05))**1.4+(.13+.18*r)*a*max(0,s(f-1.75))),L=[q*A+.07*r,kn(p)],R=[-q*A+.07*r,kn(p+PI)];
 // 서 있을 때는 한쪽 다리에 천천히 무게를 옮긴다
 const id=1-a,sw=s(t*.31)*id;L[1]-=.1*max(0,sw)*id;R[1]-=.1*max(0,-sw)*id;L[0]+=.05*max(0,sw)*id;R[0]+=.05*max(0,-sw)*id;
 let lean=-(.04*a+.13*r),ax=-q*(.42+.34*r)*a+.04,bx=q*(.42+.34*r)*a+.04,a2=.2+.2*a+.85*r-q*.16*a,b2=.2+.2*a+.85*r+q*.16*a,az=.1-br*.012,bz=-.1+br*.012,hx=s(t*.7+1)*.03+.02*a+.1*r,hy=s(t*.43)*.16*id+s(t*.17+2)*.12*id,ty=q*(.09+.05*r)*a,cr=0;
 if(u.wk>.01){const k=u.wk,h=s(t*(u.sm?6.5:5)),z=s(t*3.1+1);if(u.sm){const c=max(0,h),e=c*c;ax+=(.5+1.5*e-ax)*k;bx+=(.5+1.5*e-bx)*k;a2+=(1.1-.6*(1-e)-a2)*k;b2+=(1.1-.6*(1-e)-b2)*k;az+=(-.12-az)*k;bz+=(.12-bz)*k;lean-=(.06+.14*(1-e))*k;hx-=.12*k;cr=.1*k}
  else{ax+=(.95+h*.09-ax)*k;bx+=(.95-z*.1-bx)*k;a2+=(.75-h*.12-a2)*k;b2+=(.75+z*.14-b2)*k;az+=(-.1+z*.05-az)*k;bz+=(.1+h*.05-bz)*k;lean-=.07*k;hx-=(.16+z*.04)*k;hy=hy*(1-k)+z*.12*k;cr=.05*k}}
 // 시선: 고개가 대부분 돌고 가슴이 조금 거든다. 두 손으로 일할 때는 손을 보는 쪽이 이긴다
 if(see){const k=1-.6*u.wk;hx=hx*(1-.5*k)+see.p*k;hy=hy*(1-.8*k)+see.y;ty+=see.y*.12}
 if(act){const e=act.t;
  if(act.k==='cough'){const k=ease(0,.12,e)*(1-ease(.75,1.15,e)),c=max(0,s(e*13))*k;lean-=(.12+.12*c)*k;hx-=(.25+.2*c)*k;bx+=(1.25-bx)*k;b2+=(1.75-b2)*k;bz+=(.42-bz)*k;cr+=.06*k}
  if(act.k==='kill'){const k=ease(0,.1,e)*(1-ease(.4,.75,e)),j=ease(.08,.2,e);bx+=(-.7+2.35*j-bx)*k;b2+=(1.3-1.15*j-b2)*k;ax+=(.9-ax)*k*.7;a2+=(.9-a2)*k*.7;lean-=.22*j*k;ty+=(-.25+.5*j)*k;cr+=.1*k}
  if(act.k==='eat'){const k=ease(0,.25,e)*(1-ease(1.35,1.7,e)),j=s(e*17)*.05;ax+=(1.35+j-ax)*k;bx+=(1.35-j-bx)*k;a2+=(.35-a2)*k;b2+=(.35-b2)*k;az+=(.12-az)*k;bz+=(-.12-bz)*k;lean-=(.12+j*.5)*k;hx+=(.42+j)*k;cr+=.12*k}}
 if(cr){L[0]+=cr*1.1;R[0]+=cr*.9;L[1]-=cr*2.2;R[1]-=cr*2.1}
 u.L.rotation.x=L[0];u.R.rotation.x=R[0];u.L2.rotation.x=L[1];u.R2.rotation.x=R[1];u.L.rotation.z=u.R.rotation.z=0;
 u.A.rotation.set(ax,0,az);u.B.rotation.set(bx,0,bz);u.A2.rotation.x=a2;u.B2.rotation.x=b2;
 // 뛸 때는 두 발이 모두 뜨는 순간이 있다
 u.b.position.y=footY(HIP,KNEE,SOLE,[L,R],lean)+max(0,Math.abs(cos(p+.35))-.55)*.13*r+u.down*.24;u.b.position.x=sw*.018+q*.012*a;u.T.scale.set(1,1,1+br*.012);u.T.rotation.y=ty;u.H.rotation.set(hx-lean*(see?1:.6),hy,0,'YXZ');u.b.rotation.x=lean-u.down*1.5;u.b.rotation.z=-q*.018*a+sw*.012;u.b.position.z=u.down*.8;u.glass(down?(Math.random()<.12?.9:.12):1)}
/* 쓰러지기: t초가 지났을 때의 모습 (끝나면 makeBody의 자세). bite: 물어뜯기는 동안의 발버둥 */
const LIE={H:[.1,.7,.12],L:[.18,0,-.18],L2:[-.5,0,0],R:[0,0,.22],R2:[0,0,0],A:[.2,0,-.7],A2:[.7,0,0],B:[-.35,0,.2],B2:[1.1,0,0]},FALL={H:[-.5,.2,0],L:[.75,0,-.05],L2:[-1.5,0,0],R:[.35,0,.08],R2:[-1.3,0,0],A:[.8,0,.5],A2:[.9,0,0],B:[1.1,0,-.4],B2:[1.2,0,0]};
export function animBody(g,t,bite=-1){const u=g.userData,a=ease(0,.38,t),b=ease(.3,.8,t),k=bite>=0?max(0,1-bite/1.9)*ease(0,.2,bite):0,bump=t<1.1?sin(max(0,t-.8)*21)*.03*max(0,1.1-t)*3:0;
 for(const n in LIE){const F=FALL[n],E=LIE[n],i=n.charCodeAt(0)+n.length*5;u[n].rotation.order='XYZ';u[n].rotation.set(F[0]*a*(1-b)+E[0]*b+sin(bite*19+i)*.55*k,F[1]*a*(1-b)+E[1]*b+sin(bite*15+i*2)*.2*k,F[2]*a*(1-b)+E[2]*b+sin(bite*16+i*3)*.3*k)}
 u.b.rotation.x=-1.52*b+.1*a*(1-b);u.b.position.set(0,(footY(HIP,KNEE,SOLE,[[.75*a,-1.5*a]],0)+.04*a)*(1-b)+.2*b+bump,.85*b)}
setFoot(footY);

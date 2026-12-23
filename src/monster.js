// 도플갱어의 본모습과 점액: art/monster.py(Blender)가 만든 모양·뼈대·그림
import * as THREE from 'three';
import RAW from './assets/monster.bin';
import INFO from './assets/monster.json';
import TC from './assets/monster_c.webp';
import TN from './assets/monster_n.webp';
import TO from './assets/monster_o.webp';
import {unpack,load,skin,rig} from './skin.js';
let A;const assets=()=>{if(A)return A;const r=unpack(RAW);return A={mesh:r(INFO.mesh,1),far:r(INFO.far,1),slime:r(INFO.slime,1),slimefar:r(INFO.slimefar,1),c:load(TC,1),n:load(TN),o:load(TO)}};
setTimeout(assets,1500); // 처음 나타날 때 멈칫하지 않게 미리 읽는다
const PAR={H:'T',J:'H',A:'T',B:'T',A2:'A',B2:'B',AH:'A2',BH:'B2',L2:'L',R2:'R'};for(let i=0;i<6;i++){PAR['t'+i]='T';PAR['t'+i+'b']='t'+i;PAR['s'+i]='T'}
function build(b,near,far,order,bones,rad,y){const a=assets(),U={value:new THREE.Color(.5,.5,.5)},D={value:new THREE.Vector3(.2,1,.2)},x={uT:{value:0},uIce:{value:0},uO:{value:a.o}};
 return {...rig(b,order,bones,PAR,[a[near],a[far]],[skin('wet',U,D,{map:a.c,normalMap:a.n},x),skin('wetfar',U,D,{map:a.c},x)],rad,y),U,D,x}}
export const buildMonster=b=>build(b,'mesh','far',INFO.order,INFO.bones,2.4,1.1);
export const buildSlime=b=>build(b,'slime','slimefar',INFO.sorder,INFO.sbones,1.4,.3);
const s=Math.sin,mx=Math.max,rnd=k=>{const v=s(k*127.1+3.7)*43758.5;return v-Math.floor(v)};
export function animSlime(u,dt,moving){const t=u.t,J=u.J,w=u.walk+=((moving?1:0)-u.walk)*Math.min(1,dt*6);u.x.uT.value=t*(1+w);
 u.b.scale.set(1+s(t*2.2)*.03-w*.04,1+s(t*2.7+1)*.06+w*s(t*8)*.1,1+s(t*1.9+2)*.03+w*.08+w*s(t*8+1.4)*.06);
 for(let i=0;i<6;i++){const p=J['s'+i].rotation,k=t*(1.6+5*w)+i*1.9;p.x=s(k)*(.16+.2*w);p.z=s(k*.83+i)*(.16+.16*w)}}
const ease=(a,b,t)=>{t=mx(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t)};
/* 한 번 하고 끝나는 동작의 자세. 숫자는 [x,y,z] 회전, b: 몸 [앞으로 기울기, 높이] */
const CROUCH={T:[-.62,0,0],H:[.72,0,0],J:-.35,A:[-.75,0,-.35],A2:.9,AH:-.3,B:[-.75,0,.35],B2:.9,BH:-.3,L:[1.05,0,-.12],L2:-1.35,R:[.75,0,.12],R2:-1.25,lean:-.12};
const FLY={T:[-.42,0,0],H:[.95,0,0],J:-1.05,A:[2.15,0,-.42],A2:.15,AH:-.75,B:[2.3,0,.42],B2:.15,BH:-.75,L:[-.35,0,-.12],L2:-.55,R:[-.7,0,.12],R2:-.35,lean:-.72};
const LAND={T:[-.95,0,0],H:[.75,0,0],J:-.5,A:[1.15,0,-.75],A2:.75,AH:-.6,B:[1.1,0,.75],B2:.8,BH:-.6,L:[1.35,0,-.2],L2:-1.55,R:[.55,0,.2],R2:-1.45,lean:-.2};
const FEED={T:[-1.12,0,0],H:[-.12,0,0],J:-.6,A:[1.15,0,-.95],A2:.85,AH:-.6,B:[1.1,0,.95],B2:.9,BH:-.6,L:[1.55,0,-.3],L2:-1.75,R:[1.35,0,.3],R2:-1.7,lean:-.12};
const REAR={T:[.28,0,0],H:[.95,0,0],J:-1.1,A:[-.35,0,-.75],A2:.75,AH:.4,B:[-.35,0,.75],B2:.75,BH:.4,L:[.75,0,-.2],L2:-1.05,R:[.6,0,.2],R2:-1.0,lean:0};
const HIP=[.99,.07],KNEE=[.57,-.1],SOLE=[[0,.02],[0,-.16]];
let fy;export const setFoot=f=>fy=f; // agents.js의 footY
// act: {k:'pounce'|'bite', t:지난 초}
export function animMonster(u,dt,moving,down,act,see){const J=u.J,t=u.t;u.down+=((down?1:0)-u.down)*Math.min(1,dt*7);const d=u.down,f=1-d;u.x.uIce.value=d;
 const go=moving&&moving<3||moving===true,w=(u.walk+=((go&&!down?moving===1?.6:1:0)-u.walk)*Math.min(1,dt*6));u.ph+=dt*(2.2+5.4*w)*(w>.02?1:0);const p=u.ph,q=s(p),k=t*(1.5+4*w);if(!down)u.x.uT.value=t;
 // 다리: 넘기는 다리는 무릎을 깊이 접어 끌어당기고, 디딘 다리는 몸무게에 눌린다
 const kn=h=>-(.1+1.15*w*mx(0,s(h+2.05))**1.3+.32*w*mx(0,s(h-1.7))),P={T:[(-.07+s(t*1.3)*.025)*f-.42*w-.42*d,q*.16*w+s(t*.6)*.05*f,s(t*.9)*.03*f],L:[q*.66*w+.1+.08*w-.12*d,0,0],R:[-q*.66*w+.06+.08*w+.1*d,0,0],L2:kn(p)-.2*d,R2:kn(p+Math.PI)-.1*d};
 // 팔: 달릴 때는 앞으로 뻗어 움켜쥐려 한다
 const g=s(t*1.1)*.05*f;P.A=[-q*.55*w+.5*w+g+.12*f,0,-.04+g*.6];P.B=[q*.55*w+.5*w-g+.12*f,0,.04+g*.6];
 P.A2=.18+(.55+q*.2)*w+s(t*1.7)*.06*f;P.B2=.18+(.55-q*.2)*w+s(t*1.9+2)*.06*f;P.AH=.1+s(t*2.3)*.14*f-.35*w;P.BH=.1+s(t*2.0+1)*.14*f-.35*w;
 // 머리: 느리게 살피다가 가끔 경련한다
 const n=Math.floor(t*.9),e=t*.9-n,tw=rnd(n)>.62&&e<.28?(rnd(n*3+Math.floor(e*36))-.5)*f:0;
 P.H=[.08*f+.42*w+tw*.5-.35*d,s(t*.55)*.42*f*(1-w*.8)-q*.1*w+tw*.7,s(t*1.1)*.14*f*(1-w*.6)+tw*.9];
 P.J=-(.05+(.07+.07*s(t*1.4)+Math.abs(tw)*.7+w*.2*mx(0,s(t*5)))*f+.28*d);P.lean=-.1*w;let up=mx(0,Math.abs(Math.cos(p+.35))-.6)*.16*w,wild=0;
 if(see){P.H[0]+=(see.p-P.T[0]*.5)*f;P.H[1]=P.H[1]*.35+see.y*.85*f;P.T[1]+=see.y*.15*f}
 const mix=(Q,v)=>{if(v<=0)return;for(const n in Q)if(Array.isArray(Q[n]))for(let i=0;i<3;i++)P[n][i]+=(Q[n][i]-P[n][i])*v;else P[n]+=(Q[n]-P[n])*v};
 if(act&&!down){const c=act.t;
  if(act.k==='pounce'){ // 웅크렸다가 몸을 던지고, 놓치면 네 발로 미끄러진다
   mix(CROUCH,ease(0,.2,c));mix(FLY,ease(.3,.42,c));mix(LAND,ease(.78,.92,c));const out=ease(1.15,1.65,c);if(out){const Z=P;mix({T:[-.07,0,0],H:[.08,0,0],J:-.1,A:[.12,0,-.04],A2:.18,AH:.1,B:[.12,0,.04],B2:.18,BH:.1,L:[.1,0,0],L2:-.1,R:[.06,0,0],R2:-.1,lean:0},out)}
   up+=c>.33&&c<.87?s((c-.33)/.54*Math.PI)*.55:0;wild=ease(.1,.3,c)*(1-ease(1,1.5,c));P.AH+=s(c*30)*.1*wild;P.BH+=s(c*27)*.1*wild}
  if(act.k==='bite'){ // 찍어 누르고 물어뜯다가, 고개를 젖혀 삼킨다
   mix(LAND,ease(0,.05,c)*(1-ease(.1,.3,c)));mix(FEED,ease(.05,.25,c)*(1-ease(2.15,2.5,c)));const b=ease(.2,.35,c)*(1-ease(1.6,1.75,c)),z=c*5.2,h=s(z*2);P.H[0]+=(.32*h-.12)*b;P.H[1]+=s(c*31)*.4*b*mx(0,s(z+.6));P.H[2]+=s(c*23)*.22*b;P.J+=(-.35+.55*mx(0,h))*b;P.T[1]+=s(z)*.14*b;P.T[0]+=.09*h*b;P.A[0]+=s(z*1.3)*.16*b;P.B[0]-=s(z*1.3)*.16*b;
   mix(REAR,ease(1.62,1.85,c)*(1-ease(2.2,2.5,c)));P.J+=.5*mx(0,s((c-1.75)*16))*ease(1.75,1.85,c)*(1-ease(2.2,2.3,c));wild=1-ease(2.1,2.4,c)}}
 for(const n in P){if(n==='lean')continue;const r=J[n].rotation;Array.isArray(P[n])?r.set(...P[n]):r.x=P[n]}
 u.b.rotation.x=P.lean;u.b.rotation.z=q*.03*w;u.b.position.y=fy(HIP,KNEE,SOLE,[[P.L[0],P.L2],[P.R[0],P.R2]],P.lean)+up;u.b.position.z=0;
 for(let i=0;i<6;i++){const a=J['t'+i].rotation,c=J['t'+i+'b'].rotation,h=k*(1+wild)+i*1.37,v=1+wild*1.4;a.x=s(h)*.16*f*v-.12*w-.35*wild;a.y=s(h*.7+i)*.18*f*v;a.z=s(h*.9+i*2)*.14*f*v;c.x=s(h-1.1)*.32*f*v;c.y=s(h*.8-1)*.2*f*v;c.z=s(h*.9-.9+i)*.28*f*v}}

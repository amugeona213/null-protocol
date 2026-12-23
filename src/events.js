// 층마다 다른 사건: 판이 시작될 때 지하 4층부터 1층까지 겹치지 않게 하나씩 정해지고, 층이 열리고 조금 뒤에 벌어진다.
import {HOST,alive,all,onF,dist,see,broken,alertAll,note,fx,lockDoors} from './host.js';
import {FLOORS,ROOMS,ITEM,roomAt,roomName,hallC,randomSpot,findPath,los} from './map.js';
import {rnd,pick,shuffle,josa} from './data.js';
import {warm} from './roles.js';
// n 이름, t 알림 글, i 그림
export const EVENTS={
 cold:{n:'한파',i:'cold',t:'난방이 멈췄습니다. 혼자 오래 있으면 몸이 얼어 느려집니다. 누군가와 붙어 다니세요.'},
 flood:{n:'침수',i:'water',t:'바닥에 물이 찼습니다. 뛰어도 빠르지 않고 물소리가 크게 납니다. 발자국도 씻겨 나갑니다.'},
 blackout:{n:'불안한 전력',i:'bolt',t:'전력이 불안합니다. 이따금 8초 동안 불이 모두 꺼집니다.'},
 voices:{n:'환청',i:'sound',t:'이상한 가스가 새고 있습니다. 들리는 소리를 모두 믿지 마세요.'},
 spores:{n:'포자 안개',i:'eye',t:'포자가 가득 찼습니다. 몇 걸음 앞까지만 보입니다.'},
 nameless:{n:'이름표 고장',i:'person',t:'이름표가 모두 꺼졌습니다. 옷 색으로 사람을 알아보세요.'},
 uniform:{n:'색을 잃은 조명',i:'mask',t:'조명이 이상합니다. 모두가 같은 색 옷으로 보이고, 이름은 가까이 가야 보입니다.'},
 doors:{n:'방화문 오작동',i:'door',t:'방화문이 제멋대로 움직입니다. 이따금 7초 동안 모두 닫힙니다.'},
 reserve:{n:'자동 정비',i:'wrench',t:'잠들어 있던 정비 장치가 깨어났습니다. 고장 난 장치 두 개까지 저절로 고쳐집니다.'},
 pulse:{n:'위치 신호',i:'map',t:'낡은 감지기가 켜졌습니다. 이따금 모두의 위치가 지도에 점으로 나타납니다. 환풍구 안에 있어도 보입니다.'},
 radiation:{n:'방사능 누출',i:'rad',t:'방 하나가 방사능에 오염되었습니다. 10초 넘게 머무르면 한동안 몸이 느려집니다. 오염된 방은 계속 바뀝니다.'},
 purge:{n:'소각 절차',i:'fire',t:'이 층의 소각이 앞당겨졌습니다. 제시간에 끝내면 시간을 벌고, 늦으면 전체 시간이 45초 줄어듭니다.'},
 vents:{n:'환풍구 개방',i:'cam',t:'환풍구 잠금이 풀렸습니다. 이 층에서는 사람도 환풍구로 다닐 수 있습니다.'},
 rollcall:{n:'인원 점호',i:'talk',t:'점호를 시작합니다. 60초 안에 중앙 홀에 모이면 장치 두 개가 저절로 고쳐지고, 못 모이면 방화문이 닫힙니다.'},
 ghosts:{n:'유령의 층',i:'knock',t:'이 층에서는 죽은 사람의 모습이 희미하게 보입니다. 유령은 두 배 자주 미션을 도울 수 있습니다.'},
 silence:{n:'침묵',i:'mic',t:'벽이 소리를 삼킵니다. 바로 옆에 있는 사람의 말과 발소리만 들립니다.'},
 slime:{n:'점액 비',i:'drop',t:'천장에서 검은 점액이 떨어집니다. 누구나 지나간 자리에 점액 자국을 남깁니다.'},
 thin:{n:'산소 부족',i:'run',t:'공기가 모자랍니다. 오래 뛰면 숨이 차서 잠시 걸어야 합니다.'},
 rumor:{n:'떠도는 목소리',i:'help',t:'방송 장치가 혼자 말하기 시작했습니다. 누가 어디 있는지 알려 주지만, 가끔 거짓말을 합니다.'},
 specimen:{n:'떨어져 나온 조각',i:'eat',t:'실험체의 작은 조각이 돌아다닙니다. 닿으면 잠시 붙잡히니 피하세요. 진짜 도플갱어의 점액과 헷갈리지 마세요.'}};
const S=s=>s*1000,here=G=>alive().filter(p=>onF(p)===G.f),left=G=>Object.keys(G.devs).filter(k=>!G.devs[k]);
// 지하 5층을 뺀 층마다 다른 사건
export const planEvents=fl=>{const K=shuffle(Object.keys(EVENTS));return fl.map((f,i)=>i&&f?K.pop():null)};
const autoFix=(G,n)=>{let c=0;for(const k of shuffle(left(G)).slice(0,n)){G.devs[k]=1;fx('fix',ITEM[k]);c++}return c};
const newRoom=(G,o)=>pick(FLOORS[G.f].rooms.filter(r=>r!==o));
const START={blackout:(G,c)=>({next:c+S(6),dark:0}),doors:(G,c)=>({next:c+S(12)}),reserve:(G,c)=>({next:c+S(30),n:0}),pulse:(G,c)=>({next:c+S(4),show:0,dots:[]}),
 radiation:(G,c)=>({room:newRoom(G),next:c+S(42)}),purge:(G,c)=>({until:c+S(165)}),rumor:(G,c)=>({next:c+S(14)}),
 rollcall:(G,c)=>({until:c+S(60),n:0,need:Math.max(2,Math.min(6,Math.ceil(here(G).length*.45)))}),
 specimen:G=>{const s=randomSpot(newRoom(G));return {mob:[s.x,s.z,0]}}};
const TICK={
 cold(G,e,c,dt){for(const p of here(G)){const w=p.duct||alive().some(q=>q!==p&&!q.duct&&onF(q)===G.f&&dist(p,q)<7&&los(p.x,p.z,q.x,q.z));p.alone=w?Math.max(0,(p.alone||0)-dt*3):Math.min(14000,(p.alone||0)+dt);const s=p.role!=='survivor'&&p.alone>9000;if(s!==!!p.slow){p.slow=s;if(s)note(p,'몸이 얼어 갑니다. 다른 사람 곁으로 가세요.','bad');HOST.dirty=true}}},
 blackout(G,e,c){if(c>=e.next){e.dark=c+S(8);e.next=c+S(36+rnd(14));HOST.dirty=true}},
 doors(G,e,c){if(broken('lock'))return;if(G.lock&&G.lock<=c)lockDoors(0);if(c>=e.next){lockDoors(S(7));e.next=c+S(38+rnd(16))}},
 reserve(G,e,c){if(c<e.next||e.n>1)return;e.next=c+S(38);if(autoFix(G,1)){e.n++;alertAll(`정비 장치가 고장 난 장치 하나를 고쳤습니다. (${e.n}/2)`,'good');return 1}},
 pulse(G,e,c){if(c>=e.next){e.dots=here(G).map(p=>[+p.x.toFixed(1),+p.z.toFixed(1)]);e.show=c+S(6);e.next=c+S(26);HOST.dirty=true}},
 radiation(G,e,c,dt){if(c>=e.next){e.room=newRoom(G,e.room);e.next=c+S(42);alertAll(`방사능이 ${josa(ROOMS[e.room].n,'으로/로')} 옮겨 갔습니다.`,'bad')}
  for(const p of here(G)){const on=!p.duct&&roomAt(p.x,p.z)===e.room;p.rad=on?(p.rad||0)+dt:Math.max(0,(p.rad||0)-dt*.5);const s=p.sick>c;if(on&&p.rad>S(10)&&!s&&p.role!=='survivor'){p.sick=c+S(20);p.rad=0;note(p,'방사능에 오래 있었습니다. 20초 동안 몸이 무겁습니다.','bad')}if(s!==!!p.slow){p.slow=s;HOST.dirty=true}}},
 purge(G,e,c){if(!e.over&&c>=e.until){e.over=1;G.end-=S(45);alertAll('늦었습니다. 소각까지 남은 시간이 45초 줄었습니다.','bad')}},
 rollcall(G,e,c,dt){if(e.done)return;const h=hallC(G.f),n=here(G).filter(p=>!p.duct&&!p.goo&&Math.hypot(p.x-h.x,p.z-h.z)<8.5).length;if(n!==e.n){e.n=n;HOST.dirty=true}G.evHold=n>=e.need?(G.evHold||0)+dt:0;
  if(G.evHold>2500){e.done=1;autoFix(G,2);alertAll('점호를 마쳤습니다. 장치가 저절로 고쳐집니다.','good');return 1}
  if(c>=e.until){e.done=2;if(!broken('lock'))lockDoors(S(9));alertAll('점호에 모인 사람이 모자랍니다. 방화문이 닫힙니다.','bad')}if(e.done!==2)return},
 slime(G,e,c){for(const p of here(G)){if(p.duct)continue;if(Math.hypot(p.x-(p.qx??p.x),p.z-(p.qz??p.z))>2.4||p.qx==null){if(p.qx!=null&&Math.random()<.6){G.slime.push({x:+p.x.toFixed(1),z:+p.z.toFixed(1),f:G.f,r:.22+Math.random()*.14});if(G.slime.length>90)G.slime.shift();HOST.dirty=true}p.qx=p.x;p.qz=p.z}}},
 rumor(G,e,c){if(c<e.next)return;e.next=c+S(34+rnd(16));const L=here(G).filter(p=>!p.goo);if(!L.length)return;const p=pick(L),lie=Math.random()<.35,r=lie?newRoom(G):roomAt(p.x,p.z),w=lie?1-warm(p.look.ci):warm(p.look.ci);alertAll(`"${ROOMS[r]?.x0!=null?ROOMS[r].n:'복도'}에... ${w?'따뜻한':'차가운'} 색 옷이... ${pick(['서 있다','숨어 있다','너희를 본다','혼자 있다'])}..."`)},
 specimen(G,e,c,dt){const m=e.mob,X=G.evx=G.evx||{};if(X.wait>c)return;const T=here(G).filter(p=>!p.duct&&!p.goo&&!(p.stuck>c)&&Math.hypot(p.x-m[0],p.z-m[1])<10&&los(p.x,p.z,m[0],m[1])).sort((a,b)=>Math.hypot(a.x-m[0],a.z-m[1])-Math.hypot(b.x-m[0],b.z-m[1]))[0];
  if(T&&Math.hypot(T.x-m[0],T.z-m[1])<1.1){T.stun=Math.max(T.stun,c+2500);T.stuck=c+S(20);G.slime.push({x:+T.x.toFixed(1),z:+T.z.toFixed(1),f:G.f,r:.6});fx('eat',{x:T.x,z:T.z});note(T,'실험체 조각에 붙잡혔습니다!','bad');X.path=null;X.wait=c+S(3);HOST.dirty=true;return}
  if(!X.path?.length||T&&c>(X.re||0)){X.re=c+700;const t=T||randomSpot(newRoom(G));X.path=findPath(m[0],m[1],t.x,t.z)||[]}
  let s=(T?2.5:1.3)*dt/1000;while(s>0&&X.path.length){const [x,z]=X.path[0],d=Math.hypot(x-m[0],z-m[1]);if(d<.1){X.path.shift();continue}const q=Math.min(s,d);m[2]=Math.atan2(-(x-m[0]),-(z-m[1]));m[0]+=(x-m[0])/d*q;m[1]+=(z-m[1])/d*q;s-=q}}};
// 장치가 저절로 고쳐졌으면 참을 돌려준다
export function evTick(G,dt){const c=G.clock;
 if(!G.ev){const k=G.plan?.[G.fi];if(!k||G.fin||c<G.evAt||G.evFi===G.fi)return;G.evFi=G.fi;G.evHold=0;G.evx=null;for(const p of all()){p.alone=p.rad=p.sick=0;p.slow=false;p.qx=null}G.ev={k,at:c,...START[k]?.(G,c)};alertAll(`이상 현상: ${EVENTS[k].n}`,'ev');return}
 return TICK[G.ev.k]?.(G,G.ev,c,dt)}
export function evEnd(G,done){const e=G.ev;if(!e)return;if(e.k==='doors'||e.k==='rollcall')if(!broken('lock'))lockDoors(0);for(const p of all())p.slow=false;
 if(e.k==='purge'&&!e.over&&done){if(G.fi<G.fl.length-1){G.end+=S(30);alertAll('제시간에 끝냈습니다. 소각까지 30초를 벌었습니다.','good')}else e.bonus=1}
 G.ev=null;return e}

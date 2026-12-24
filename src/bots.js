// 봇: 부품을 나르고 고치며 올라간다. 도플갱어 봇은 돕는 척하다 혼자 있는 사람을 노린다.
// 실력 1 초급: 느낌대로 말하고 투표한다. 2 중급: 본 것을 기억해 의심을 쌓는다. 3 고급: 거짓말을 가려내고, 뭉쳐 다니고, 알리바이를 만든다.
import {HOST,act,say,mnow,free,dist,onF,all,alive,humans,see as los,broken,cloudAt,ev,pace,dark} from './host.js';
import {warm,TONE} from './roles.js';
import {ITEM,FI,FLOORS,ROOMS,SABO,findPath,barred,slide,roomName,randomSpot,near,hallC,ductPath} from './map.js';
import {rnd,pick,shuffle,josa} from './data.js';
import {chatting,respond,waitFor} from './talk.js';
const lv=()=>HOST.G.lv||1;
const K=[,{idle:.2,didle:.35,kill:.7,far:30,fix:8,fr:4,see:10,lone:12},{idle:.12,didle:.25,kill:.85,far:44,fix:7,fr:3,see:11,lone:15},{idle:.06,didle:.18,kill:.95,far:70,fix:6,fr:3,see:12,lone:18}],k=()=>K[lv()];
export const sus=(b,c,v,why)=>{if(c==null||c<0||c===b.look.ci)return;const S=b.ai.sus=b.ai.sus||{};S[c]=Math.max(-3,Math.min(5,(S[c]||0)+v));if(why&&v>0){const W=b.ai.why=b.ai.why||{};if(!W[c]||W[c][0]<=v)W[c]=[v,why]}};
const top=(b,ok=()=>true)=>Object.entries(b.ai.sus||{}).map(([c,v])=>[+c,v]).filter(([c])=>ok(c)).sort((x,y)=>y[1]-x[1])[0]||[-1,0];
const sees=(q,p,d=12)=>onF(q)===onF(p)&&dist(q,p)<d&&los(q.x,q.z,p.x,p.z);
const watch=(p,f)=>{if(lv()>1)for(const q of alive())if(q.bot&&!q.dop&&q!==p&&sees(q,p))f(q)};
/* 봇이 눈과 귀로 모으는 단서 (중급부터) */
export const botSee={
 crowd(G,a,V){if(G.lv<2)return;if(a.dop){if(V.filter(x=>!x.dop).length>1)a.ai.crowd=G.clock;return}const W=a.ai.with=a.ai.with||{};for(const x of V){const n=[a,...V].filter(y=>y!==x&&dist(x,y)<8);if(n.length===1)W[x.look.ci]={c:n[0].look.ci,t:G.clock}}},
 fix(G,p,I){watch(p,q=>(q.ai.fx=q.ai.fx||{})[I.id]=p.look.ci)},
 bio(G,p,ok){watch(p,q=>sus(q,p.look.ci,ok?-2:.9,ok?'':'bio'))},
 rig(G,id){for(const q of alive())if(q.bot&&q.ai.fx?.[id]!=null){sus(q,q.ai.fx[id],1.7,'rig');q.ai.fx[id]=null}},
 // 가스를 끝까지 마시고도 쓰러지지 않는 사람을 본다
 breath(G,p){watch(p,q=>sus(q,p.look.ci,1.6,'gas'))},
 duct(G,p){if(G.lv<3)return;for(const q of alive())if(q.bot&&!q.dop&&dist(q,p)<8&&!(q.ai.noise>G.clock)&&Math.random()<.35){q.ai.noise=G.clock+25000;say(q,pick(['천장에서 소리가 나요. 뭉쳐요!','위에서 뭔가 기어가고 있어요.','환풍구에서 소리 들렸죠?']));buddy(G,q)}}};
// 의심스럽지 않은 가장 가까운 사람 곁으로 간다
function buddy(G,b){const F=onF(b),t=alive().filter(x=>x!==b&&!x.goo&&!x.duct&&onF(x)===F&&(b.ai.sus?.[x.look.ci]||0)<1).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(!t)return false;b.ai.bt=G.clock+14000;go(b,t.x,t.z,{to:t.sid,left:9});return true}
export function go(b,x,z,goal){b.ai.path=(b.duct?ductPath:findPath)(b.x,b.z,x,z)||[];b.ai.goal=goal}
export const goI=(b,i,goal)=>i.type==='vent'?go(b,i.x,i.z,{item:i.id,...goal}):go(b,i.sx+(Math.random()-.5)*.5,i.sz+(Math.random()-.5)*.3,{item:i.id,...goal});
export const face=(b,x,z)=>{b.yaw=Math.atan2(-(x-b.x),-(z-b.z))};
const canCall=(G,b)=>b.meets&&G.meetCd<G.clock&&!broken('com')&&!b.ai.goal?.call;
const busy=(G,b,sec,f,mv=0)=>{b.ai.busy=G.clock+sec*1000;b.ai.after=f;b.ai.mv=mv}; // mv 3: 두 손으로 작업, 4: 내리치기
// 사람이 다 죽으면 출구를 열 수 없으므로, 도플갱어 봇은 몇 명을 꼭 살려 둔다
// 아래층일수록 더 살려 두어, 살인이 한꺼번에 몰리지 않고 끝까지 이어지게 한다
const keep=G=>Math.min(Math.max(1,G.N-2),1+Math.max(0,Math.ceil((G.fl.length-1-G.fi)*.45)));
// 유령이 된 봇: 이따금 장치 하나를 고쳐 산 사람들을 돕는다
function ghosts(G,dt){for(const b of all()){if(b.alive||!b.bot||b.esc||b.dop||G.fin)continue;const a=b.ai,c=G.clock;if(!a.gh)a.gh=c+60000+rnd(60000);b.mv=0;
 const T=a.gt&&(!G.devs[a.gt]&&G.devs[a.gt]!=null||G.sab[a.gt])?ITEM[a.gt]:null;if(!T&&a.gh<c){const L=[...Object.keys(G.devs).filter(k=>!G.devs[k]),...Object.keys(G.sab).filter(k=>ITEM[k].type!=='lock')];a.gt=L.length>1||G.sab[L[0]]?pick(L):null;if(!a.gt)a.gh=c+15000}
 if(!a.gx||Math.hypot(a.gx[0]-b.x,a.gx[1]-b.z)<1||onF(b)!==G.f){if(onF(b)!==G.f){const h=hallC(G.f);b.x=h.x;b.z=h.z}const s=randomSpot(pick(FLOORS[G.f].rooms));a.gx=[s.x,s.z]}
 const [x,z]=T?[T.sx,T.sz]:a.gx,d=Math.hypot(x-b.x,z-b.z),s=Math.min(d,2.4*dt);if(d>.3){b.x+=(x-b.x)/d*s;b.z+=(z-b.z)/d*s;b.yaw=Math.atan2(-(x-b.x),-(z-b.z));b.mv=1}else if(T){a.gt=null;a.gh=c+90000+rnd(60000);act(b.sid,{type:'gfix',item:T.id})}}}
export function tickBots(G,dt){ghosts(G,dt);if(G.meet||G.result)return;for(const b of alive()){if(!b.bot)continue;const a=b.ai;b.mv=0;if(b.stun>G.clock)continue;
 if(b.may&&a.morph!=null&&!(lv()>1&&a.morph&&seenAt({f:onF(b),x:b.x,z:b.z}))){if(a.morph)act(b.sid,{type:'morph',yes:true});a.morph=null;b.may=null}
 if(a.unm&&a.unm<G.clock&&!G.fin){a.unm=0;const to=b.look.ci===b.own.ci?b.form:b.own;if(to&&G.roster.find(r=>r.ci===to.ci).st==='ok'&&!humans().some(h=>onF(h)===onF(b)&&dist(h,b)<14&&los(h.x,h.z,b.x,b.z)))act(b.sid,{type:'form'})}
 if(!G.fin&&b.inGas&&flee(G,b)){}
 if(b.leap)continue;if(G.fin&&b.dop&&b.cd.kill<=G.clock){const t=humans().filter(x=>dist(b,x)<4.6&&los(b.x,b.z,x.x,x.z)).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t){const m=t.mv?Math.min(1,dist(b,t)/5)*.8:0;face(b,t.x-Math.sin(t.yaw)*m,t.z-Math.cos(t.yaw)*m);act(b.sid,{type:'pounce',yaw:b.yaw});continue}}
 if(chatting(G,b))continue;
 if(G.fin)a.busy=0;else if(a.busy>G.clock){b.mv=a.mv||0;continue}
 if(a.after&&!G.fin){const f=a.after;a.after=null;f();if(G.meet||G.result)return;continue}
 if(!b.dop&&!G.fin&&!G.tut)look(G,b);if(G.meet||G.result)return;
 if(a.next&&!G.fin){const f=a.next;a.next=null;if(!a.goal?.body)f()} // 부탁받은 일
 const g=a.goal;if(g?.to){const t=G.P[g.to];if(!t?.alive||onF(t)!==onF(b)){a.goal=null;a.path=null}else if(g.fol&&dist(b,t)<2.6&&los(b.x,b.z,t.x,t.z)){a.path=null;if((g.left-=dt)<0)a.goal=null;else{b.mv=0;face(b,t.x,t.z);continue}} // 같이 가기로 한 봇은 상대가 멈추면 옆에 서서 기다린다
  else if(!g.fol&&dist(b,t)<2.6&&los(b.x,b.z,t.x,t.z))a.path=[];else if((a.re=(a.re||0)-dt)<0||g.fol&&!a.path?.length){a.re=.9;if((g.left=(g.left??(G.fin?60:16))-.9)<0){a.goal=null;a.path=null}else go(b,t.x,t.z,g)}}
 if(a.path?.length){walk(G,b,dt);continue}
 if(a.goal?.fol){b.mv=0;continue}
 if(a.goal){const h=a.goal;a.goal=null;arrive(G,b,h);if(G.meet||G.result)return;continue}
 think(G,b);if(G.meet||G.result)return}}
// 독가스: 오래 마시기 전에 맑은 곳으로 나간다. 밸브를 잠그러 온 봇은 조금 더 버틴다
function flee(G,b){const a=b.ai,lim=a.goal?.mend||a.fixing>G.clock?12500:3500;if(b.gas<lim||a.esc>G.clock)return false;a.esc=G.clock+5000;a.busy=0;a.after=null;a.fixing=0;
 const S=[...FLOORS[G.f].rooms,FLOORS[G.f].hall,FLOORS[G.f].hall].map(r=>randomSpot(r)).filter(s=>!cloudAt('gas',s.x,s.z)).sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z))[0];if(!S)return false;if(Math.random()<.3)say(b,pick(['독가스예요! 나가요!','콜록... 숨을 못 쉬겠어요!','밸브 좀 잠가 주세요!']));go(b,S.x,S.z,null);return true}
// 고개를 돌려 보는 곳 [위아래, 좌우]: 가까이 있는 사람을 힐끗 보거나 주위를 살핀다. 도플갱어도 똑같이 한다
const EYE=p=>p.goo?.3:p.dop&&HOST.G.fin?2:1.6;
export function glance(G,b){const a=b.ai,work=b.mv>2;let z=a.gz;
 if(!z||z.t<G.clock){const near=Math.random()<(work?.25:G.fin?1:.65)&&alive().filter(p=>p!==b&&!p.duct&&sees(b,p,work?3.5:7)).sort((x,y)=>dist(b,x)-dist(b,y))[0];
  z=a.gz=near?{sid:near.sid,t:G.clock+1200+Math.random()*2200}:Math.random()<.4&&!work?{y:Math.random()*1.6-.8,p:Math.random()*.3-.12,t:G.clock+600+Math.random()*900}:{y:0,p:work?-.25:0,t:G.clock+900+Math.random()*2200}}
 if(z.sid==null)return [+z.p.toFixed(2),+z.y.toFixed(2)];
 const p=G.P[z.sid],d=p?dist(b,p):99;if(!p?.alive||p.duct||d>8)return a.gz=null,[0,0];
 const y=Math.atan2(-(p.x-b.x),-(p.z-b.z))-b.yaw,o=Math.atan2(Math.sin(y),Math.cos(y));return Math.abs(o)>1.7?[0,0]:[+Math.atan2(EYE(p)-EYE(b),Math.max(d,.6)).toFixed(2),+Math.max(-1.2,Math.min(1.2,o)).toFixed(2)]}
function walk(G,b,dt){const p=b.ai.path,run=G.fin||b.duct||p.length>7||b.inGas||b.ai.run>G.clock;let step=(b.duct?5.6:G.fin?b.dop?4.5:4:run?ev('flood')?2.7:ev('thin')?3:3.7:1.9)*pace(b)*dt;
 while(step>0&&p.length){const [x,z]=p[0],d=Math.hypot(x-b.x,z-b.z);if(d<.15){p.shift();continue}const s=Math.min(step,d),ox=b.x,oz=b.z;if(barred(ox,oz,ox+(x-ox)/d*Math.max(s,.2),oz+(z-oz)/d*Math.max(s,.2)))return;b.x+=(x-b.x)/d*s;b.z+=(z-b.z)/d*s;const y=Math.atan2(-(b.x-ox),-(b.z-oz));let df=y-b.yaw;df=Math.atan2(Math.sin(df),Math.cos(df));b.yaw+=df*Math.min(1,dt*9);step-=s;b.mv=run?2:1}}
function look(G,b){const s=alive().find(p=>p.goo&&!p.duct&&onF(p)===onF(b)&&dist(p,b)<8&&los(b.x,b.z,p.x,p.z));if(s&&!(b.ai.run>G.clock)){b.ai.run=G.clock+9000;say(b,'검은 점액이다! 도망쳐요!');const h=hallC(onF(b));return go(b,h.x+rnd(4)-2,h.z+3,null)}
 for(const id in G.bodies){const t=G.bodies[id];if(t.f!==onF(b)||b.ai.goal?.body===id||Math.hypot(t.x-b.x,t.z-b.z)>k().see||!los(b.x,b.z,t.x,t.z))continue;return go(b,t.x,t.z,{body:id})}
 if(G.lv>2&&!(b.ai.run>G.clock)){const x=alive().find(p=>p!==b&&!p.duct&&(b.ai.sus?.[p.look.ci]||0)>1.8&&sees(b,p,7));if(x&&!alive().some(p=>p!==b&&p!==x&&sees(b,p,11))){b.ai.run=G.clock+9000;const h=hallC(onF(b));return go(b,h.x+rnd(4)-2,h.z+3,null)}
  if(canCall(G,b)&&top(b,c=>alive().some(p=>p.look.ci===c))[1]>2.6)return goI(b,ITEM['tb'+G.f],{call:1})}
 if(b.ai.wit!=null&&G.clock-b.ai.witT<20000&&canCall(G,b))goI(b,ITEM['tb'+G.f],{call:1})}
const lone=(G,b,t)=>!(b.ai.crowd>G.clock-1500*(lv()-1))&&!alive().some(x=>x!==t&&x!==b&&!x.dop&&onF(x)===onF(t)&&dist(x,t)<k().lone&&(los(x.x,x.z,t.x,t.z)||lv()>2&&los(x.x,x.z,b.x,b.z)&&dist(x,b)<9));
const seenAt=v=>humans().some(x=>onF(x)===v.f&&Math.hypot(x.x-v.x,x.z-v.z)<13&&los(x.x,x.z,v.x,v.z));
// 환풍구 안: 노릴 사람 가까이, 또는 아무도 안 보는 곳으로 내려온다
function crawl(G,b){const a=b.ai,V=FI[onF(b)].filter(i=>i.type==='vent'),here=V.find(v=>Math.hypot(v.x-b.x,v.z-b.z)<1),H=humans().filter(x=>onF(x)===onF(b)),ready=b.cd.kill<G.clock&&humans().length>(b.goo?1:keep(G));a.dn=(a.dn||0)+1;
 const t=ready&&H.filter(x=>lone(G,b,x)).sort((x,y)=>dist(b,x)-dist(b,y))[0],d=v=>t?Math.hypot(v.x-t.x,v.z-t.z):Math.abs(Math.hypot(v.x-b.x,v.z-b.z)-24)+rnd(8),free=V.filter(v=>v!==here&&(!seenAt(v)||t&&lv()<3)).sort((x,y)=>d(x)-d(y))[0];
 if(here&&a.dn>1&&!seenAt(here)&&(!t||!free||d(here)<=d(free)+4)||here&&a.dn>7){a.dn=0;return act(b.sid,{type:'vent',item:here.id})}goI(b,free||pick(V),null)}
// 튜토리얼의 봇: 시키는 자리에 서 있거나 천천히 돌아다닌다
function tutor(G,b){const a=b.ai;if(a.at){if(Math.hypot(a.at[0]-b.x,a.at[1]-b.z)>.7)return go(b,a.at[0],a.at[1],null);b.yaw=a.at[2]||0;return busy(G,b,1.5,()=>{})}if(Math.random()<.5)return busy(G,b,2+rnd(4),()=>{});const s=randomSpot(Math.random()<.5?FLOORS[G.f].hall:pick(FLOORS[G.f].rooms));go(b,s.x,s.z,null)}
function think(G,b){const F=onF(b);
 if(G.fin){if(b.dop){const t=humans().sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&b.cd.kill-G.clock<4000)return go(b,t.x,t.z,{to:t.sid,kill:1});return t&&go(b,t.x+rnd(8)-4,t.z+rnd(8)-4,null)}
  const M=alive().filter(p=>p.dop),e=['ex0','ex1'].map(k=>ITEM[k]).sort((x,y)=>score(b,M,x)-score(b,M,y))[b.ai.alt?1:0];if(b.ai.alt==null)b.ai.alt=Math.random()<.35?1:0;if(G.fin.open-G.clock>6000){const S=Array.from({length:5},()=>randomSpot(pick(FLOORS[F].rooms))).sort((x,y)=>score(b,M,x)-score(b,M,y))[0];return go(b,S.x,S.z,null)}return goI(b,e,{esc:1})}
 if(F===G.prev)return goI(b,ITEM['up'+F],{stair:1});
 if(G.tut)return tutor(G,b);
 if(b.duct)return crawl(G,b);
 if(b.goo){const t=b.cd.kill<G.clock&&humans().length>1&&humans().filter(x=>onF(x)===F&&lone(G,b,x)).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&Math.random()<.8)return go(b,t.x,t.z,{to:t.sid,kill:1});const v=near(F,'vent',b.x,b.z);if(v&&Math.random()<.4)return goI(b,v,{vent:1});const s=randomSpot(pick(FLOORS[F].rooms));return go(b,s.x,s.z,null)}
 if(b.dop){const H=humans();if(b.cd.kill<G.clock&&H.length>keep(G)){const t=H.filter(x=>onF(x)===F&&lone(G,b,x)).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&dist(b,t)<k().far&&Math.random()<k().kill){const v=lv()>1&&dist(b,t)>18&&near(F,'vent',b.x,b.z,i=>!seenAt(i));if(v&&Math.hypot(v.x-b.x,v.z-b.z)<11)return goI(b,v,{vent:1});return go(b,t.x,t.z,{to:t.sid,kill:1})}
   if(lv()>2&&!t&&H.length>2&&b.cd.sabo<G.clock&&Math.random()<.5&&sabo(G,b,H))return}
  if(lv()>2&&b.cd.kill>G.clock+15000&&Math.random()<.4){const t=H.filter(x=>onF(x)===F).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&dist(b,t)>6)return go(b,t.x,t.z,{to:t.sid,left:10})}
  if(b.cd.sabo<G.clock&&Math.random()<[,.12,.16,.2][lv()]&&sabo(G,b,H))return}
 if(!b.dop&&lv()>1&&!(b.ai.bt>G.clock)&&!alive().some(x=>x!==b&&!x.duct&&onF(x)===F&&dist(x,b)<13)&&Math.random()<(lv()>2?.6:.3)&&buddy(G,b))return;
 const R=G.ev;if(R?.k==='rollcall'&&!R.done&&R.until-G.clock>9000&&Math.random()<(lv()>1?.75:.5)){const h=hallC(F),t=Math.random()*6.28;return go(b,h.x+Math.sin(t)*4,h.z+Math.cos(t)*4,{wait:1})}
 if(b.role==='guardian'&&!b.used&&Math.random()<.12){const t=alive().filter(x=>x!==b&&!x.duct&&!x.goo&&sees(b,x,5)&&(b.ai.sus?.[x.look.ci]||0)<.6)[0];if(t||Math.random()<.2)act(b.sid,{type:'skill',to:t?.sid})}
 if(b.role==='watcher'&&!(b.cd.skill>G.clock)&&Math.random()<.2){const t=alive().filter(x=>x!==b&&!x.duct&&!x.goo&&sees(b,x,5)).sort((x,y)=>(b.ai.sus?.[y.look.ci]||0)-(b.ai.sus?.[x.look.ci]||0))[0];if(t)act(b.sid,{type:'skill',to:t.sid})}
 if(b.role==='forger'&&!(b.cd.skill>G.clock)&&Math.random()<.05&&!alive().some(x=>x!==b&&!x.dop&&sees(x,b,14)))act(b.sid,{type:'skill'});
 if(b.role==='trickster'&&!b.used&&G.lit&&G.bio.done<G.bio.need&&Math.random()<.12&&alive().some(x=>x!==b&&!x.dop&&onF(x)===F&&Math.hypot(x.x-ITEM['bio'+F].x,x.z-ITEM['bio'+F].z)<9))return goI(b,ITEM['bio'+F],{bio:1});
 if(repair(G,b))return;
 if(Math.random()<(b.dop?k().didle:k().idle))return busy(G,b,1+rnd(3),()=>{const s=randomSpot(Math.random()<.35?FLOORS[G.f].hall:pick(FLOORS[G.f].rooms));go(b,s.x,s.z,null)});
 if(!G.lit&&!broken('pow')&&Math.random()<.45)return goI(b,ITEM['br'+F],{power:1});
 const rem=Object.keys(G.devs).filter(k=>!G.devs[k]).map(k=>ITEM[k]);
 if(b.role==='engineer'&&b.eng!==G.fi&&rem.length&&Math.random()<.6){const d=rem.sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z))[0];return goI(b,d,{fix:1})}
 if(b.part!=null){const d=rem.filter(i=>i.k===b.part).sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z))[0];if(d)return goI(b,d,{fix:1});act(b.sid,{type:'drop'})}
 if(rem.length&&Math.random()<.75){const x=near(F,'box',b.x,b.z,i=>i.k===pick(rem).k)||near(F,'box',b.x,b.z,i=>i.k===rem[0].k);return goI(b,x,{box:1})}
 if(!b.dop&&G.lit&&G.bio.done<G.bio.need&&!b.rest&&!G.bio.by.includes(b.sid)&&Math.random()<(rem.length?.3:.7))return goI(b,ITEM['bio'+F],{bio:1});
 const t=near(F,'test',b.x,b.z,i=>!G.items[i.id]);if(!b.dop&&t&&G.lit&&Math.random()<(lv()>1&&top(b)[1]>.8?.4:.15))return goI(b,t,{test:1});
 const s=randomSpot(pick(FLOORS[F].rooms));go(b,s.x,s.z,null)}
// 도플갱어 봇: 아무도 보지 않는 설비를 골라 부수러 간다
function sabo(G,b,H){const W={pow:G.lit?3:0,gas:H.length>keep(G)+1?2:0,steam:1.5,com:1.5,lock:1},L=SABO.filter(k=>!broken(k)&&W[k]).map(k=>ITEM[k+G.f]).filter(i=>lv()<2||!seenAt(i)).map(i=>[i,(Math.random()+.2)*W[i.type]/(8+Math.hypot(i.x-b.x,i.z-b.z))]).sort((x,y)=>y[1]-x[1])[0];if(!L)return false;goI(b,L[0],{smash:1});return true}
// 고장 난 설비를 고치러 간다. 이미 누가 가고 있으면 맡긴다
function repair(G,b){for(const [k,q] of [['gas',.85],['pow',.7],['com',.35],['steam',.3],['lock',0]]){const id=broken(k),I=ITEM[id];if(!id||Math.random()>q*(b.dop?.35:1)||k==='gas'&&(b.gas>1500||G.clock-G.sab[id].t>70000)||alive().some(x=>x!==b&&x.bot&&x.ai.job?.id===id&&x.ai.job.t>G.clock))continue;b.ai.job={id,t:G.clock+26000};goI(b,I,{mend:1});return true}return false}
const score=(b,M,e)=>Math.hypot(e.x-b.x,e.z-b.z)-1.2*Math.min(30,...M.map(m=>Math.hypot(e.x-m.x,e.z-m.z)));
function arrive(G,b,g){const A=a=>act(b.sid,{item:g.item,...a}),I=ITEM[g.item];if(I)face(b,I.x,I.z);b.ai.job1={g,t:G.clock};if(g.wait)return busy(G,b,5+rnd(3),()=>{});
 if(g.body){if(G.bodies[g.body])A({type:'report',to:g.body});return}
 if(g.kill){const t=G.P[g.to];if(t&&dist(b,t)<3.2&&(G.fin||humans().length>(b.goo?1:keep(G))&&lone(G,b,t))){face(b,t.x,t.z);A({type:b.goo&&!G.fin||Math.random()<(lv()>2?alive().some(x=>x!==b&&x!==t&&!x.dop&&onF(x)===onF(b)&&dist(x,b)<26)?.75:.3:.45)?'eat':'kill',to:g.to});if(!G.meet&&!G.result&&!G.fin&&t&&!t.alive){if(b.form&&Math.random()<.5)b.ai.unm=G.clock+4000;const v=near(onF(b),'vent',b.x,b.z);if(v&&Math.random()<[,.5,.8,.92][lv()]){b.ai.dn=0;goI(b,v,{vent:1})}else{const s=randomSpot(pick(FLOORS[onF(b)].rooms));go(b,s.x,s.z,null)}}}return}
 if(g.stair)return A({type:'stair'});if(g.vent){if(lv()>1&&!b.duct&&seenAt({f:onF(b),x:b.x,z:b.z})){const s=randomSpot(pick(FLOORS[onF(b)].rooms));return go(b,s.x,s.z,null)}return A({type:'vent'})}if(g.call)return A({type:'meeting'});
 if(g.esc){if(G.fin.open>G.clock){b.ai.goal=g;return}b.ai.hold=b.ai.hold||G.clock;if(G.clock-b.ai.hold>2200)A({type:'esc'});else b.ai.goal=g;return}
 if(g.smash){if(G.sab[g.item]||lv()>1&&seenAt(I)){const s=randomSpot(pick(FLOORS[onF(b)].rooms));return go(b,s.x,s.z,null)}return busy(G,b,2.6,()=>{if(!seenAt(I)||Math.random()<[,.5,.15,0][lv()])A({type:'smash'});const s=randomSpot(pick(FLOORS[onF(b)].rooms));go(b,s.x,s.z,null)},4)}
 if(g.mend){if(!G.sab[g.item])return;b.ai.fixing=G.clock+9000;return busy(G,b,k().fix-1+rnd(2),()=>{b.ai.fixing=0;if(G.sab[g.item])A({type:'mend'})},3)}
 if(g.power)return busy(G,b,6,()=>A({type:'power'}),3);if(g.box)return busy(G,b,1.5,()=>A({type:'box'}),3);
 if(g.fix)return busy(G,b,k().fix+rnd(k().fr),()=>A({type:'fix',fake:b.dop&&Math.random()<.35}),3);
 if(g.bio)return busy(G,b,3,()=>A({type:'bio'}),3);
 if(g.test)return busy(G,b,5,()=>{const t=alive().filter(x=>x!==b&&!x.goo&&!x.duct&&Math.hypot(x.x-I.x,x.z-I.z)<7).sort((x,y)=>lv()>1?(b.ai.sus?.[y.look.ci]||0)-(b.ai.sus?.[x.look.ci]||0):0)[0];if(t){A({type:'test',to:t.sid});if(b.ai.known!=null&&b.meets)goI(b,ITEM['tb'+G.f],{call:1})}})}

/* ---------- 회의 ---------- */
// 대화하면서 이미 어디 있었는지 말한 봇은 준비한 말을 되풀이하지 않는다
const told=(m,b,t)=>{if(!/^저는 .{1,20}에 있었어요/.test(t))return false;const x=b.ai.alb===m.id;b.ai.alb=m.id;return x&&!/아니에요/.test(t)};
/* 되묻기: 한 사람씩 할 말만 하고 끝나지 않게, 봇끼리 묻고 답하고 조용한 사람에게도 말을 건다 */
const GAP=2300,TURN=4200;
// 줄을 하나씩 내보낸다. 바로 앞 말을 읽을 틈을 둔다
const turn=(m,t)=>{if(!m.L.length||t-(m.sp??-1e9)<GAP||m.busy>mnow())return null;m.L.sort((x,y)=>x.at-y.at);if(m.L[0].at>t)return null;m.sp=t;return m.L.shift()};
const okB=b=>b.alive&&!b.goo;
function askBack(G,m,bots){const B=bots.filter(okB);if(B.length<2)return;const end=2500+Math.min(8,bots.length)*TURN,H=alive().filter(p=>!p.bot&&!p.goo&&p.on);
 // 물어볼 상대: 이름이 가장 많이 오른 봇, 없으면 아무나
 const pair=()=>{const L=B.filter(okB);if(L.length<2)return null;const hot=L.filter(x=>x!==m.askd&&(m.pub?.[x.look.ci]||0)>.5).sort((x,y)=>m.pub[y.look.ci]-m.pub[x.look.ci])[0],b=hot||pick(L.filter(x=>x!==m.askd)),a=pick(L.filter(x=>x!==b));return a&&b?[a,b]:null};
 const ask=(at,q)=>m.L.push({at,f:()=>{const P=pair();if(!P)return;const [a,b]=P;m.askd=b;say(a,`${b.look.name} 님, ${q}`);m.busy=mnow()+4200;respond(G,b,a,q,{side:1,late:700})}});
 ask(2500+Math.min(3,bots.length)*TURN-900,'누구 봤어요?');if(B.length>2)ask(end,'누가 제일 수상해요?');
 // 아직 아무 말도 하지 않은 사람이 있으면 어디 있었는지 물어본다. 대답은 봇이 알아듣는다
 if(H.length)m.L.push({at:end+3200,f:()=>{const h=pick(alive().filter(p=>!p.bot&&!p.goo&&p.on&&!m.hs?.[p.sid])),L=B.filter(okB);if(!h||!L.length)return;const a=pick(L);waitFor(a,h,'where');say(a,`${h.look.name} 님은 아직 말이 없네요. 어디 있었어요?`)}})}
// 신고한 봇이 분석가이거나 옷 조각을 보았으면 먼저 알린다
function hint(G,bots){const m=G.meet,b=m.type==='body'&&bots.find(q=>q.look.name===m.by&&!q.dop);if(!b||G.ana==null&&!G.cl)return null;return {at:1200,b,text:(G.ana!=null?`저는 분석가예요. 쓰러진 지 ${G.ana<10?'10초도 안':G.ana+'초쯤'} 됐어요.`:'')+(G.cl?`${G.ana!=null?' ':''}시체 옆에 ${G.cl.w?'따뜻한':'차가운'} 색 옷 조각이 떨어져 있었어요.`:'')}}
export function botMeeting(G){if(G.tut)return G.tut.meet?.(G);if(G.lv>1)return smartMeet(G);const m=G.meet,bots=shuffle(alive().filter(p=>p.bot&&!p.goo)),sus={},add=(c,v)=>sus[c]=(sus[c]||0)+v,L=m.L,P=c=>G.roster.find(r=>r.ci===c)?.name||'검은 점액';
 for(const r of m.back)add(r.ci,1.6); // 실종됐다가 돌아온 사람은 수상하다
 {const T=hint(G,bots);if(T){L.push(T);if(G.cl)for(const p of alive())if(warm(p.look.ci)===G.cl.w)add(p.look.ci,.3)}}
 bots.slice(0,8).forEach((b,i)=>{const a=b.ai;let text,hit;const seen=Object.entries(b.seen).filter(([,v])=>G.clock-v.t<28000).sort((x,y)=>y[1].t-x[1].t),room=b.room!=null?roomName(b.room):'중앙 홀';
  if(!b.dop&&a.known!=null){text=`검사기로 확인했어요. ${josa(P(a.known),'은/는')} 사람이 아니에요!`;add(hit=a.known,3)}
  else if(!b.dop&&a.wit!=null&&G.clock-a.witT<90000){text=`제가 봤어요. ${josa(P(a.wit),'이/가')} 사람을 공격했어요!`;add(hit=a.wit,3.2)}
  else if(b.dop&&Math.random()<.5){const t=pick(alive().filter(x=>!x.dop&&x!==b));text=pick([`${josa(t.look.name,'이/가')} 환풍구 쪽에서 나오던데요.`,`${josa(t.look.name,'은/는')} 고치는 척만 하던데요.`,`${josa(t.look.name,'이/가')} 저를 따라왔어요.`]);add(hit=t.look.ci,.9)}
  else{const at=m.room&&seen.find(([c,v])=>roomName(v.r)===m.room&&+c!==m.ci);if(at&&!b.dop){text=`${m.room} 근처에서 ${josa(at[1].name,'을/를')} 봤어요.`;add(hit=+at[0],1.3)}
   else{const lost=m.gone.length&&Math.random()<.4&&Object.values(b.seen).find(v=>m.gone.includes(v.name));text=lost?`${josa(lost.name,'이/가')} 안 보여요. 마지막으로 본 곳은 ${roomName(lost.r)}이에요.`:`저는 ${room}에 있었어요.`+(seen.length?` ${josa(seen.slice(0,2).map(x=>x[1].name).join(', '),'을/를')} 봤고요.`:' 혼자였어요.');if(!seen.length&&m.type==='body')add(b.look.ci,.35)}}
  L.push({at:2500+i*TURN+rnd(1200),b,text,hit})});
 const t0=mnow(),voted=new Set();askBack(G,m,bots);const iv=setInterval(()=>{if(HOST.G!==G||G.meet!==m||m.stage==='result')return clearInterval(iv);const t=mnow()-t0;
  if(m.stage==='talk'){const l=turn(m,t);if(!l||l.b&&!okB(l.b))return;if(l.f)return l.f();if(told(m,l.b,l.text))return;say(l.b,l.text);
   // 이름이 나온 봇은 한 번 해명한다
   const x=l.hit!=null&&bots.find(q=>q.look.ci===l.hit&&okB(q)&&!m['d'+q.sid]);if(x){m['d'+x.sid]=1;L.push({at:t+2300,b:x,text:pick(['저 아니에요!','잘못 보신 거예요.','제가요? 아니에요.'])+` 저는 ${x.room!=null?roomName(x.room):'중앙 홀'}에 있었어요.`})}}
  else{m.vt=m.vt||mnow();for(const b of bots)if(!voted.has(b.sid)&&mnow()-m.vt>2500+(b.vw=b.vw||rnd(13000))){voted.add(b.sid);b.vw=0;const c=alive().filter(p=>p!==b&&!p.goo&&!(b.dop&&p.dop)).map(p=>[p.sid,(sus[p.look.ci]||0)+Math.random()*.9]).sort((x,y)=>y[1]-x[1])[0];act(b.sid,{type:'vote',to:c&&c[1]>1.25?c[0]:'skip'})}}},250)}

/* ---------- 회의: 중급과 고급 ----------
   봇마다 자기가 본 것으로 의심 점수(ai.sus)를 쌓고, 남의 말은 그 사람을 믿는 만큼만 받아들인다. */
const P_=c=>HOST.G.roster.find(r=>r.ci===c)?.name||'그 사람';
export function claim(G,by,ci,v,room){const m=G.meet;if(!m)return;m.claims.push({by:by.look.ci,ci,v});m.pub[ci]=(m.pub[ci]||0)+v*.6;
 for(const q of alive()){if(!q.bot||q.dop||q===by||q.goo)continue;const t=Math.max(-.3,1-(q.ai.sus?.[by.look.ci]||0)*.5)*(G.lv>2?.5:.45),s=q.seen[ci];
  // 고급: 내가 본 것과 다른 말을 하는 사람을 의심한다
  if(G.lv>2&&v>0&&room!=null&&s&&G.clock-s.t<16000&&s.r!==room&&ROOMS[s.r]?.x0!=null){sus(q,by.look.ci,1.2,'lie');if(!m.reb&&Math.random()<.7){m.reb=1;m.L.push({at:m.now()+3500,b:q,text:`아닌데요. 저는 ${josa(P_(ci),'을/를')} ${roomName(s.r)}에서 봤어요.`,run:()=>{claim(G,q,ci,-.8);claim(G,q,by.look.ci,.9)}})}continue}
  sus(q,ci,v*t,v>0?'talk':'')}}
function reason(b,c,m){const n=P_(c),w=b.ai.why?.[c]?.[1];return {with:`${josa(m.victim||'','이/가')} 당하기 전에 ${josa(n,'이/가')} 바로 옆에 있었어요.`,near:`${m.room} 근처에서 ${josa(n,'을/를')} 봤어요.`,bio:`${josa(n,'은/는')} 생체 인증에 실패했어요.`,rig:`${josa(n,'이/가')} 고친 장치가 다시 고장 났어요.`,gas:`${josa(n,'은/는')} 독가스를 그렇게 마시고도 멀쩡했어요.`,back:`${josa(n,'은/는')} 한동안 안 보였어요. 왜 이제 나타났죠?`,lie:`${n}의 말은 제가 본 것과 달라요.`,vote:`지난번에 ${josa(n,'이/가')} 엉뚱한 사람을 몰아갔어요.`}[w]||`저도 ${josa(n,'이/가')} 수상해요.`}
function smartMeet(G){const m=G.meet,hard=G.lv>2,here=c=>alive().some(p=>!p.goo&&p.look.ci===c),bots=shuffle(alive().filter(p=>p.bot&&!p.goo)),t0=mnow(),voted=new Set();
 Object.assign(m,{claims:[],pub:{},now:()=>mnow()-t0});
 for(const b of bots){const a=b.ai;if(b.dop)continue;for(const c in a.sus||{})a.sus[c]*=hard?.9:.8;
  if(a.known!=null)sus(b,a.known,5,'test');if(a.wit!=null&&G.clock-a.witT<90000)sus(b,a.wit,4,'wit');
  if(m.type==='body'){const w=a.with?.[m.ci];if(w&&G.clock-w.t<45000)sus(b,w.c,hard?1.8:1.2,'with');
   for(const c in b.seen){const s=b.seen[c],age=G.clock-s.t,d=Math.hypot(s.x-m.at.x,s.z-m.at.z);if(+c!==m.ci&&age<22000&&d<13)sus(b,+c,hard?.9:.7,'near');else if(hard&&age<9000&&d>30)sus(b,+c,-.7)}}
  if(G.cl)for(const p of alive())if(p!==b&&!p.goo)sus(b,p.look.ci,warm(p.look.ci)===G.cl.w?.35:-.25);
  for(const x of m.back)if(b.seen[x.ci]||hard)sus(b,x.ci,hard?1.7:1.1,'back')}
 {const T=hint(G,bots);if(T)m.L.push(T)}
 const alibi=b=>{const S=Object.entries(b.seen).filter(([c,v])=>G.clock-v.t<28000&&here(+c)).sort((x,y)=>y[1].t-x[1].t);return `저는 ${b.room!=null?roomName(b.room):'중앙 홀'}에 있었어요.`+(S.length?` ${josa(S.slice(0,2).map(x=>x[1].name).join(', '),'을/를')} 봤고요.`:' 혼자였어요.')};
 const talk=b=>{const a=b.ai,c0=b.look.ci;
  if(b.dop){const H=alive().filter(x=>!x.dop&&!x.goo),hot=H.map(x=>[x,m.pub[x.look.ci]||0]).sort((x,y)=>y[1]-x[1])[0];if((m.pub[c0]||0)>1&&!a.def){a.def=1;return {text:alibi(b)+' 저는 아니에요.',ci:c0,v:-.7}}
   if(hot?.[1]>(hard?.6:.4))return {text:pick([`저도 ${josa(hot[0].look.name,'이/가')} 수상했어요.`,`${josa(hot[0].look.name,'은/는')} 아까부터 말이 없네요.`]),ci:hot[0].look.ci,v:1};
   const T=hard?H.find(x=>{const s=b.seen[x.look.ci];return s&&G.clock-s.t<20000&&s.r===b.seen[x.look.ci].r}):pick(H);
   if(T&&Math.random()<(hard?.4:.5)){const s=hard?b.seen[T.look.ci].r:null;return hard?{text:`${roomName(s)}에서 ${josa(T.look.name,'을/를')} 봤는데, 뭘 하는지 안 보였어요.`,ci:T.look.ci,v:.9,room:s}:{text:`${josa(T.look.name,'이/가')} 환풍구 쪽에서 나오던데요.`,ci:T.look.ci,v:1,room:pick(FLOORS[G.f].rooms)}}
   return {text:alibi(b)}}
  if(a.known!=null&&here(a.known))return {text:`검사기로 확인했어요. ${josa(P_(a.known),'은/는')} 사람이 아니에요!`,ci:a.known,v:4};
  if(a.wit!=null&&G.clock-a.witT<90000&&here(a.wit))return {text:`제가 봤어요. ${josa(P_(a.wit),'은/는')} 사람이 아니에요!`,ci:a.wit,v:3.4};
  const [c,v]=top(b,here);if(v>(hard?1:1.2))return {text:reason(b,c,m),ci:c,v:Math.min(1.6,v*.6)};
  const ok=hard&&Object.entries(a.sus||{}).find(([c,v])=>v<-1.2&&here(+c)&&(m.pub[c]||0)>.6);if(ok)return {text:`${josa(P_(+ok[0]),'은/는')} 생체 인증을 통과했어요. 사람이에요.`,ci:+ok[0],v:-1.4};
  if(!Object.keys(b.seen).length&&m.type==='body')return {text:alibi(b),ci:c0,v:.3};return {text:alibi(b)}};
 bots.slice(0,8).forEach((b,i)=>{b.ai.def=0;m.L.push({at:2500+i*TURN+rnd(1200),b,talk:1})});askBack(G,m,bots);
 const iv=setInterval(()=>{if(HOST.G!==G||G.meet!==m||m.stage==='result')return clearInterval(iv);const t=m.now();
  if(m.stage==='talk'){const l=turn(m,t);if(l){if(l.f)return l.f();if(!okB(l.b))return;const o=l.talk?talk(l.b):l;if(told(m,l.b,o.text))return;say(l.b,o.text);if(o.run)o.run();else if(o.ci!=null&&o.v!=null)claim(G,l.b,o.ci,o.v,o.room);
    if(o.ci!=null&&o.v>.7){const x=bots.find(q=>q.look.ci===o.ci&&!q.ai.def);if(x&&!m.L.some(y=>y.b===x)){x.ai.def=1;m.L.push({at:t+3000,b:x,text:alibi(x)+' 저 아니에요.',ci:o.ci,v:-.5})}}}}
  else{m.vt=m.vt||mnow();for(const b of bots)if(!voted.has(b.sid)&&mnow()-m.vt>2500+(b.vw=b.vw||rnd(13000))){voted.add(b.sid);b.vw=0;const V=alive().filter(p=>p!==b&&!p.goo&&!(b.dop&&p.dop));let c;
   if(b.dop){c=V.map(p=>[p.sid,m.pub[p.look.ci]||0]).sort((x,y)=>y[1]-x[1])[0];if(c&&c[1]<.7)c=!hard&&Math.random()<.35?[pick(V).sid]:null}
   else{c=V.map(p=>[p.sid,(b.ai.sus?.[p.look.ci]||0)+Math.random()*(hard?.12:.35)]).sort((x,y)=>y[1]-x[1])[0];if(c&&c[1]<(alive().length<=4?1:hard?1.45:1.3))c=null}
   act(b.sid,{type:'vote',to:c?c[0]:'skip'})}}},250)}
// 투표 결과를 보고, 엉뚱한 사람을 몰아간 사람을 기억한다
export function botAfter(G){const m=G.meet;if(G.lv<2||!m.res.out)return;const w=G.lv>2?.8:.45;for(const q of alive())if(q.bot&&!q.dop)for(const c of m.claims||[])if(c.ci===m.res.ci&&c.v>.5)sus(q,c.by,m.res.dop?-w:w,'vote')}
// 사람이 회의에서 한 말을 알아듣는다: 이름과 함께 의심하는 말, 또는 편드는 말
export function botMeetHeard(p,text){const G=HOST.G,m=G.meet;if(G.lv<2||!m?.claims||m.stage==='result')return;const R=G.roster.filter(r=>r.ci!==p.look.ci&&text.includes(r.name)&&alive().some(x=>x.look.ci===r.ci));
 if(/\?|누가|누구|어디|어때/.test(text))return; // 묻는 말은 주장이 아니다
 const good=/아니|아냐|믿|사람이|같이 있|통과/.test(text),bad=/수상|의심|범인|도플|죽였|거짓|환풍구|따라|뽑|투표|봤|이상/.test(text);if(!good&&!bad)return;const n=m.hn=m.hn||{};
 for(const r of R.slice(0,2)){const k=p.sid+r.ci;if((n[k]=(n[k]||0)+1)>2)continue;claim(G,p,r.ci,good?-1:/죽이|죽였|변신|환풍구에서|삼키|삼켰/.test(text)?2.2:1.3)}}

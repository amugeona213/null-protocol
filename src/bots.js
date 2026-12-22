// 봇: 부품을 나르고 고치며 올라간다. 도플갱어 봇은 돕는 척하다 혼자 있는 사람을 노린다.
import {HOST,act,say,free,dist,onF,alive,humans} from './host.js';
import {ITEM,FI,FLOORS,ROOMS,findPath,los,slide,roomName,randomSpot,near,hallC} from './map.js';
import {SPEED,rnd,pick,shuffle,josa} from './data.js';
function go(b,x,z,goal){b.ai.path=findPath(b.x,b.z,x,z)||[];b.ai.goal=goal}
const goI=(b,i,goal)=>go(b,i.sx+(Math.random()-.5)*.5,i.sz+(Math.random()-.5)*.3,{item:i.id,...goal});
const face=(b,x,z)=>{b.yaw=Math.atan2(-(x-b.x),-(z-b.z))};
const busy=(G,b,sec,f)=>{b.ai.busy=G.clock+sec*1000;b.ai.after=f};
// 사람이 다 죽으면 출구를 열 수 없으므로, 도플갱어 봇은 몇 명을 꼭 살려 둔다
const keep=G=>G.N<6?1:G.N<9?(G.fi>2?1:2):G.fi>3?3:4;
export function tickBots(G,dt){for(const b of alive()){if(!b.bot)continue;const a=b.ai;b.mv=0;if(b.stun>G.clock)continue;
 if(b.may&&a.morph!=null){if(a.morph)act(b.sid,{type:'morph',yes:true});a.morph=null;b.may=null}
 if(a.unm&&a.unm<G.clock&&!G.fin){a.unm=0;const to=b.look.ci===b.own.ci?b.form:b.own;if(to&&G.roster.find(r=>r.ci===to.ci).st==='ok'&&!humans().some(h=>onF(h)===onF(b)&&dist(h,b)<14&&los(h.x,h.z,b.x,b.z)))act(b.sid,{type:'form'})}
 if(G.fin)a.busy=0;else if(a.busy>G.clock)continue;
 if(a.after&&!G.fin){const f=a.after;a.after=null;f();if(G.meet||G.result)return;continue}
 if(!b.dop&&!G.fin)look(G,b);if(G.meet||G.result)return;
 const g=a.goal;if(g?.to){const t=G.P[g.to];if(!t?.alive||onF(t)!==onF(b)){a.goal=null;a.path=null}else if(dist(b,t)<2.6&&los(b.x,b.z,t.x,t.z))a.path=[];else if((a.re=(a.re||0)-dt)<0){a.re=.9;if((g.left=(g.left??(G.fin?60:16))-.9)<0){a.goal=null;a.path=null}else go(b,t.x,t.z,g)}}
 if(a.path?.length){walk(G,b,dt);continue}
 if(a.goal){const h=a.goal;a.goal=null;arrive(G,b,h);if(G.meet||G.result)return;continue}
 think(G,b);if(G.meet||G.result)return}}
function walk(G,b,dt){const p=b.ai.path;let step=(G.fin?b.dop?4.5:4:3.4)*dt;
 while(step>0&&p.length){const [x,z]=p[0],d=Math.hypot(x-b.x,z-b.z);if(d<.15){p.shift();continue}const s=Math.min(step,d),ox=b.x,oz=b.z;b.x+=(x-b.x)/d*s;b.z+=(z-b.z)/d*s;const y=Math.atan2(-(b.x-ox),-(b.z-oz));let df=y-b.yaw;df=Math.atan2(Math.sin(df),Math.cos(df));b.yaw+=df*Math.min(1,dt*9);step-=s;b.mv=1}}
function look(G,b){const s=alive().find(p=>p.goo&&onF(p)===onF(b)&&dist(p,b)<8&&los(b.x,b.z,p.x,p.z));if(s&&!(b.ai.run>G.clock)){b.ai.run=G.clock+9000;say(b,'검은 점액이다! 도망쳐요!');const h=hallC(onF(b));return go(b,h.x+rnd(4)-2,h.z+3,null)}
 for(const k in G.bodies){const t=G.bodies[k];if(t.f!==onF(b)||b.ai.goal?.body===k||Math.hypot(t.x-b.x,t.z-b.z)>10||!los(b.x,b.z,t.x,t.z))continue;return go(b,t.x,t.z,{body:k})}
 if(b.ai.wit!=null&&G.clock-b.ai.witT<20000&&b.meets&&G.meetCd<G.clock&&!b.ai.goal?.call)goI(b,ITEM['tb'+G.f],{call:1})}
const lone=(G,b,t)=>!alive().some(x=>x!==t&&x!==b&&!x.dop&&onF(x)===onF(t)&&dist(x,t)<12&&los(x.x,x.z,t.x,t.z));
function think(G,b){const F=onF(b);
 if(G.fin){if(b.dop){const t=humans().sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&b.cd.kill-G.clock<4000)return go(b,t.x,t.z,{to:t.sid,kill:1});return t&&go(b,t.x+rnd(8)-4,t.z+rnd(8)-4,null)}
  const M=alive().filter(p=>p.dop),e=['ex0','ex1'].map(k=>ITEM[k]).sort((x,y)=>score(b,M,x)-score(b,M,y))[b.ai.alt?1:0];if(b.ai.alt==null)b.ai.alt=Math.random()<.35?1:0;if(G.fin.open-G.clock>6000){const S=Array.from({length:5},()=>randomSpot(pick(FLOORS[F].rooms))).sort((x,y)=>score(b,M,x)-score(b,M,y))[0];return go(b,S.x,S.z,null)}return goI(b,e,{esc:1})}
 if(F===G.prev)return goI(b,ITEM['up'+F],{stair:1});
 if(b.goo){const t=b.cd.kill<G.clock&&humans().length>1&&humans().filter(x=>onF(x)===F&&lone(G,b,x)).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&Math.random()<.8)return go(b,t.x,t.z,{to:t.sid,kill:1});const v=near(F,'vent',b.x,b.z);if(v&&Math.random()<.4)return goI(b,v,{vent:1});const s=randomSpot(pick(FLOORS[F].rooms));return go(b,s.x,s.z,null)}
 if(b.dop){const H=humans();if(b.cd.kill<G.clock&&H.length>keep(G)){const t=H.filter(x=>onF(x)===F&&lone(G,b,x)).sort((x,y)=>dist(b,x)-dist(b,y))[0];if(t&&dist(b,t)<30&&Math.random()<.7)return go(b,t.x,t.z,{to:t.sid,kill:1})}
  if(b.cd.sabo<G.clock&&G.lit&&Math.random()<.1)act(b.sid,{type:'sabo'})}
 if(Math.random()<(b.dop?.35:.2))return busy(G,b,1+rnd(3),()=>{const s=randomSpot(Math.random()<.35?FLOORS[G.f].hall:pick(FLOORS[G.f].rooms));go(b,s.x,s.z,null)});
 if(!G.lit&&Math.random()<.45)return goI(b,ITEM['br'+F],{power:1});
 const rem=Object.keys(G.devs).filter(k=>!G.devs[k]).map(k=>ITEM[k]);
 if(b.part!=null){const d=rem.filter(i=>i.k===b.part).sort((x,y)=>Math.hypot(x.x-b.x,x.z-b.z)-Math.hypot(y.x-b.x,y.z-b.z))[0];if(d)return goI(b,d,{fix:1});act(b.sid,{type:'drop'})}
 if(rem.length&&Math.random()<.75){const x=near(F,'box',b.x,b.z,i=>i.k===pick(rem).k)||near(F,'box',b.x,b.z,i=>i.k===rem[0].k);return goI(b,x,{box:1})}
 if(!b.dop&&G.lit&&G.bio.done<G.bio.need&&!b.rest&&!G.bio.by.includes(b.sid)&&Math.random()<(rem.length?.3:.7))return goI(b,ITEM['bio'+F],{bio:1});
 const t=near(F,'test',b.x,b.z,i=>!G.items[i.id]);if(!b.dop&&t&&G.lit&&Math.random()<.15)return goI(b,t,{test:1});
 const s=randomSpot(pick(FLOORS[F].rooms));go(b,s.x,s.z,null)}
const score=(b,M,e)=>Math.hypot(e.x-b.x,e.z-b.z)-1.2*Math.min(30,...M.map(m=>Math.hypot(e.x-m.x,e.z-m.z)));
function arrive(G,b,g){const A=a=>act(b.sid,{item:g.item,...a}),I=ITEM[g.item];if(I)face(b,I.x,I.z);
 if(g.body){if(G.bodies[g.body])A({type:'report',to:g.body});return}
 if(g.kill){const t=G.P[g.to];if(t&&dist(b,t)<3.2&&(G.fin||humans().length>(b.goo?1:keep(G))&&lone(G,b,t))){face(b,t.x,t.z);A({type:b.goo&&!G.fin||Math.random()<.45?'eat':'kill',to:g.to});if(!G.meet&&!G.result&&!G.fin&&t&&!t.alive){if(b.form&&Math.random()<.5)b.ai.unm=G.clock+4000;const v=near(onF(b),'vent',b.x,b.z);if(v&&Math.random()<.5)goI(b,v,{vent:1});else{const s=randomSpot(pick(FLOORS[onF(b)].rooms));go(b,s.x,s.z,null)}}}return}
 if(g.stair)return A({type:'stair'});if(g.vent)return A({type:'vent'});if(g.call)return A({type:'meeting'});
 if(g.esc){if(G.fin.open>G.clock){b.ai.goal=g;return}b.ai.hold=b.ai.hold||G.clock;if(G.clock-b.ai.hold>2200)A({type:'esc'});else b.ai.goal=g;return}
 if(g.power)return busy(G,b,6,()=>A({type:'power'}));if(g.box)return busy(G,b,1.5,()=>A({type:'box'}));
 if(g.fix)return busy(G,b,8+rnd(4),()=>A({type:'fix',fake:b.dop&&Math.random()<.35}));
 if(g.bio)return busy(G,b,3,()=>A({type:'bio'}));
 if(g.test)return busy(G,b,5,()=>{const t=alive().filter(x=>x!==b&&!x.goo&&Math.hypot(x.x-I.x,x.z-I.z)<7)[0];if(t){A({type:'test',to:t.sid});if(b.ai.known!=null&&b.meets)goI(b,ITEM['tb'+G.f],{call:1})}})}
export function botHeard(b,p,text){const G=HOST.G;if(G.meet||p.bot||G.fin||dist(b,p)>7||b.ai.reply>G.clock)return;b.ai.reply=G.clock+6000;b.ai.path=null;b.ai.goal=null;face(b,p.x,p.z);
 busy(G,b,1.4,()=>{if(/같이|따라|가요/.test(text)){say(b,'좋아요, 같이 가요.');go(b,p.x,p.z,{to:p.sid,left:24})}
  else if(/어디|누구|봤/.test(text)){const s=Object.values(b.seen).filter(v=>v.name!==p.look.name).sort((a,b)=>b.t-a.t)[0];say(b,s?`방금 ${roomName(s.r)}에서 ${josa(s.name,'을/를')} 봤어요.`:'아무도 못 봤어요.')}
  else say(b,pick(['조심해요. 혼자 다니지 마세요.','빨리 고치고 올라갑시다.','방금 무슨 소리 못 들었어요?','서로 눈에 보이는 데 있어요.']))})}

/* ---------- 회의 ---------- */
export function botMeeting(G){const m=G.meet,bots=shuffle(alive().filter(p=>p.bot&&!p.goo)),sus={},add=(c,v)=>sus[c]=(sus[c]||0)+v,L=[],P=c=>G.roster.find(r=>r.ci===c)?.name||'검은 점액';
 for(const r of m.back)add(r.ci,1.6); // 실종됐다가 돌아온 사람은 수상하다
 bots.slice(0,8).forEach((b,i)=>{const a=b.ai;let text;const seen=Object.entries(b.seen).filter(([,v])=>G.clock-v.t<28000).sort((x,y)=>y[1].t-x[1].t),room=b.room!=null?roomName(b.room):'중앙 홀';
  if(!b.dop&&a.known!=null){text=`검사기로 확인했어요. ${josa(P(a.known),'은/는')} 사람이 아니에요!`;add(a.known,3)}
  else if(!b.dop&&a.wit!=null&&G.clock-a.witT<90000){text=`제가 봤어요. ${josa(P(a.wit),'이/가')} 사람을 공격했어요!`;add(a.wit,3.2)}
  else if(b.dop&&Math.random()<.5){const t=pick(alive().filter(x=>!x.dop&&x!==b));text=pick([`${josa(t.look.name,'이/가')} 환풍구 쪽에서 나오던데요.`,`${josa(t.look.name,'은/는')} 고치는 척만 하던데요.`,`${josa(t.look.name,'이/가')} 저를 따라왔어요.`]);add(t.look.ci,.9)}
  else{const at=m.room&&seen.find(([c,v])=>roomName(v.r)===m.room&&+c!==m.ci);if(at&&!b.dop){text=`${m.room} 근처에서 ${josa(at[1].name,'을/를')} 봤어요.`;add(at[0],1.3)}
   else{const lost=m.gone.length&&Math.random()<.4&&Object.values(b.seen).find(v=>m.gone.includes(v.name));text=lost?`${josa(lost.name,'이/가')} 안 보여요. 마지막으로 본 곳은 ${roomName(lost.r)}이에요.`:`저는 ${room}에 있었어요.`+(seen.length?` ${josa(seen.slice(0,2).map(x=>x[1].name).join(', '),'을/를')} 봤고요.`:' 혼자였어요.');if(!seen.length&&m.type==='body')add(b.look.ci,.35)}}
  L.push({at:2500+i*4600+rnd(1500),b,text})});
 const t0=Date.now(),voted=new Set();const iv=setInterval(()=>{if(HOST.G!==G||G.meet!==m||m.stage==='result')return clearInterval(iv);const t=(Date.now()-t0)*SPEED;
  if(m.stage==='talk')while(L.length&&L[0].at<t){const l=L.shift();say(l.b,l.text)}
  else{m.vt=m.vt||Date.now();for(const b of bots)if(!voted.has(b.sid)&&(Date.now()-m.vt)*SPEED>2500+(b.vw=b.vw||rnd(13000))){voted.add(b.sid);b.vw=0;const c=alive().filter(p=>p!==b&&!p.goo&&!(b.dop&&p.dop)).map(p=>[p.sid,(sus[p.look.ci]||0)+Math.random()*.9]).sort((x,y)=>y[1]-x[1])[0];act(b.sid,{type:'vote',to:c&&c[1]>1.25?c[0]:'skip'})}}},250)}

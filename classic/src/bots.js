// 봇: 걸어 다니며 조사·거래·입력을 하고, 회의에서는 본 것을 말한다(기만 직책은 거짓말을 한다).
import {HOST,act,say,free,truth} from './host.js';
import {ITEM,ITEMS,TERMS,ROOMS,findPath,los,slide,roomAt,randomSpot,QUAR} from './map.js';
import {SYS,SPEED,rnd,pick,shuffle,josa} from './data.js';
const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const others=(G,b)=>Object.values(G.P).filter(p=>p!==b&&(p.bot||p.on));
function go(b,x,z,goal){b.ai.path=findPath(b.x,b.z,x,z)||[];b.ai.goal=goal;b.ai.stuck=0}
const goItem=(b,i,goal)=>go(b,i.sx+(Math.random()-.5)*.5,i.sz+(Math.random()-.5)*.3,{item:i.id,face:[i.x,i.z],...goal});

export function tickBots(G,dt){
 for(const b of Object.values(G.P)){
  if(!b.bot)continue;const a=b.ai;b.mv=0;
  if(b.stun>G.clock)continue;
  if(b.quar>G.clock){if(!a.path?.length&&Math.random()<dt*.2){const s=randomSpot(QUAR);go(b,s.x,s.z,null)}walk(b,dt);continue}
  if(a.busy>G.clock)continue;
  if(a.after){const f=a.after;a.after=null;f();continue}
  offers(G,b);
  look(G,b);
  if(a.path?.length){walk(b,dt);if(a.goal?.sid){const t=G.P[a.goal.sid];if(near(b,t)<(a.goal.emp?2.1:2.6)&&los(b.x,b.z,t.x,t.z))a.path=[];else if((a.re=(a.re||0)-dt)<0){a.re=1.2;const g=a.goal;if((g.left=(g.left??22)-1.2)<0){a.path=null;a.goal=null}else go(b,t.x,t.z,g)}}continue}
  if(a.goal){arrive(G,b,a.goal);a.goal=null;continue}
  think(G,b)}}
function walk(b,dt){const a=b.ai,p=a.path;if(!p?.length)return;let step=(b.cls==='SCOUT'?4:3.4)*dt;
 while(step>0&&p.length){const [x,z]=p[0],d=Math.hypot(x-b.x,z-b.z);if(d<.15){p.shift();continue}const s=Math.min(step,d),ox=b.x,oz=b.z;b.x+=(x-b.x)/d*s;b.z+=(z-b.z)/d*s;const y=Math.atan2(-(b.x-ox),-(b.z-oz));let df=y-b.yaw;df=Math.atan2(Math.sin(df),Math.cos(df));b.yaw+=df*Math.min(1,dt*9);step-=s;b.mv=1}}
const face=(b,x,z)=>{b.yaw=Math.atan2(-(x-b.x),-(z-b.z))};
const busy=(G,b,sec,f)=>{b.ai.busy=G.clock+sec*1000;b.ai.after=f};

function look(G,b){ // 쓰러진 사람 발견
 for(const id in G.bodies){const t=G.P[id];if(t===b||near(b,t)>9||!los(b.x,b.z,t.x,t.z))continue;const by=G.bodies[id].by===b.sid;
  if(by||b.ai.goal?.body===id||b.ai.skip===id)continue;if(b.dec&&Math.random()<.5){b.ai.skip=id;continue}go(b,t.x,t.z,{sid:id,body:id})}}
function offers(G,b){
 for(const o of Object.values(G.offers)){if(o.to!==b.sid||(o.think=o.think||G.clock+2500)>G.clock)continue;
  const f=G.P[o.from],pool=b.cards.filter(c=>o.want==null||c.s===o.want),c=pick(pool);if(near(b,f)>8)continue;face(b,f.x,f.z);
  act(b.sid,{type:'respond',id:o.id,yes:!!c&&Math.random()<.8,card:c?.id,val:lie(b,c)})}}
const lie=(b,c)=>c&&!c.enc&&b.forge>0&&Math.random()<(b.dec?.65:.06)?(c.v+1+rnd(9))%10:null;
function think(G,b){
 const S=G.sys,open=b.cards.filter(c=>!S[c.s].slots[c.q].f),O=others(G,b).filter(p=>p.stun<=G.clock&&p.quar<=G.clock);
 b.cards.filter(c=>!c.core&&(S[c.s].slots[c.q].f||c.ver===false&&!b.dec)).forEach(c=>act(b.sid,{type:'discard',card:c.id}));
 if(!b.job&&G.ph===0)act(b.sid,{type:'pick',i:rnd(2)});
 if(G.ph===0||Math.random()<.18)return busy(G,b,1.5+rnd(3),()=>{const s=randomSpot(Math.random()<.6?b.room||6:pick([6,7,8,9]));go(b,s.x,s.z,null)});
 if((G.ev.dark||G.ev.leak)&&!b.dec&&Math.random()<.5)return goItem(b,ITEM[G.ev.dark?'breaker':'valve'],{fix:1});
 if(b.dec){
  if(b.cd.emp<G.clock&&O.length){const t=O.sort((x,y)=>near(b,x)-near(b,y))[0];if(near(b,t)<24&&!O.some(x=>x!==t&&near(x,t)<11&&los(x.x,x.z,t.x,t.z)))return go(b,t.x,t.z,{sid:t.sid,emp:1})}
  if(b.cd.sabo<G.clock&&!G.ev.dark&&!G.ev.leak&&Math.random()<.12)act(b.sid,{type:'sabo',what:pick(['dark','dark','leak'])})}
 if(G.ph>=2){const okc=open.find(c=>c.ver===true||G.open.some(o=>o.s===c.s&&o.q===c.q&&o.v===c.v))||(Math.random()<(G.ph===3?.6:.4)&&open.find(c=>c.ver==null&&!c.enc));if(okc&&(G.items['con'+okc.s]||0)<G.clock+3000&&Math.random()<.45)return goItem(b,ITEM['con'+okc.s],{submit:okc.id})}
 const unk=open.filter(c=>c.enc||c.ver==null);
 if(unk.length&&Math.random()<.42)return goItem(b,ITEM[pick(['lab1','lab2'])],{lab:pick(unk).id});
 if(b.cards.length&&O.length&&Math.random()<.4)return go(b,...(t=>[t.x,t.z,{sid:t.sid,talk:1}])(O.sort((x,y)=>near(b,x)-near(b,y))[rnd(Math.min(3,O.length))]));
 const T=shuffle(TERMS.filter(t=>t.room!==QUAR&&(G.items[t.id]||0)<G.clock+8000)).slice(0,4).sort((x,y)=>near(b,x)-near(b,y));if(T.length)goItem(b,T[0],{term:1})}
function arrive(G,b,g){
 const A=a=>act(b.sid,a);if(g.face)face(b,...g.face);const t=g.sid&&G.P[g.sid];if(t)face(b,t.x,t.z);
 if(g.body){if(!G.bodies[g.body])return;return busy(G,b,1.2,()=>A({type:Math.random()<.7?'report':'help',to:g.body}))}
 if(g.emp){if(near(b,t)<3&&!others(G,b).some(x=>x!==t&&near(x,t)<9&&los(x.x,x.z,t.x,t.z))){A({type:'emp',to:g.sid});const s=randomSpot(pick([0,2,5,7,8,9]));go(b,s.x,s.z,null)}return}
 if(g.fix)return busy(G,b,4,()=>A({type:'fix',item:g.item}));
 if(g.submit)return busy(G,b,6,()=>A({type:'submit',item:g.item,card:g.submit}));
 if(g.lab)return busy(G,b,5,()=>{const c=b.cards.find(c=>c.id===g.lab);if(c)A({type:'lab',item:g.item,card:c.id,op:c.enc?'decrypt':'verify'})});
 if(g.term)return busy(G,b,6,()=>A({type:'term',item:g.item}));
 if(g.talk&&near(b,t)<4&&t.stun<=G.clock){const c=pick(b.cards.filter(c=>!c.core||Math.random()<.2));if(!c)return;
  if(Math.random()<.55){say(b,pick([`${SYS[c.s].n} 정보 있어요. 교환할래요?`,`${t.name}, 정보 바꿀래요?`,`${SYS[c.s].n} 쪽 카드 찾았어요.`]));A({type:'offer',to:t.sid,card:c.id,val:lie(b,c),want:Math.random()<.4?rnd(G.k):null});return busy(G,b,7,()=>{})}
  say(b,pick([`이거 받아요. ${SYS[c.s].n} 정보예요.`,'같이 복구합시다.','이 정보 도움이 될 거예요.']));A({type:'give',to:t.sid,card:c.id,val:lie(b,c)});return busy(G,b,2,()=>{})}}
export function botHeard(b,p,text){
 const G=HOST.G;if(G.meet||p.bot||b.stun>G.clock||near(b,p)>7||b.ai.reply>G.clock)return;b.ai.reply=G.clock+6000;
 const a=b.ai,old=a.path;a.path=null;face(b,p.x,p.z);
 busy(G,b,1.6,()=>{if(/교환|정보|거래|카드/.test(text)){const c=pick(b.cards);if(c){say(b,'좋아요, 이거랑 바꿔요.');act(b.sid,{type:'offer',to:p.sid,card:c.id,val:lie(b,c),want:null});busy(G,b,9,()=>{})}else say(b,'지금은 가진 게 없어요.')}
  else if(/따라/.test(text)){say(b,'알겠어요.');go(b,p.x,p.z,{sid:p.sid,follow:1})}
  else say(b,pick(b.dec?['저는 계속 단말기만 봤어요.','글쎄요, 저는 모르겠어요.','의심하지 마세요.']:['조심해요. 누군가 거짓 정보를 퍼뜨려요.','전 복구에 집중할게요.','네, 저도 그렇게 생각해요.']));if(old&&!a.path)a.path=null})}

/* ---------- 회의에서의 봇 ---------- */
export function botMeeting(G){
 const m=G.meet,bots=shuffle(Object.values(G.P).filter(p=>p.bot)),sus={};
 for(const p of Object.values(G.P))sus[p.sid]=0;
 const lines=[];
 bots.slice(0,8).forEach((b,i)=>{
  const seen=Object.entries(b.seen).filter(([,v])=>G.clock-v.t<35000).sort((a,b)=>b[1].t-a[1].t).slice(0,2);
  let room=ROOMS[b.room??6].n,who=seen.map(([s])=>G.P[s].name);
  if(b.dec&&m.type==='body'&&room===m.room)room=ROOMS[pick([0,2,5,7,8,9].filter(r=>ROOMS[r].n!==m.room))].n,who=[];
  let text=`저는 ${room}에 있었어요.`+(who.length?` ${josa(who.join(', '),'을/를')} 봤고요.`:' 혼자였어요.');
  if(m.type==='body'&&!b.dec){const near=Object.entries(b.seen).find(([s,v])=>ROOMS[v.r].n===m.room&&G.clock-v.t<30000&&G.P[s].name!==m.victim);if(near){text=`${m.room} 근처에서 ${josa(G.P[near[0]].name,'을/를')} 봤어요.`;sus[near[0]]+=2}}
  else if(b.dec&&Math.random()<.5){const t=pick(others(G,b).filter(x=>!x.dec));if(t){text=`${josa(t.name,'이/가')} 수상하게 움직이던데요.`;sus[t.sid]+=.8}}
  else {const liar=Object.entries(b.trust).filter(([,t])=>t.bad>0).sort((a,b)=>b[1].bad-a[1].bad)[0];if(liar){text=`${josa(G.P[liar[0]].name,'이/가')} 준 카드가 거짓이었어요.`;sus[liar[0]]+=1.5}}
  lines.push({at:3000+i*(m.type==='final'?4500:5200)+rnd(1500),b,text})});
 const t0=Date.now(),votes=new Set();
 const iv=setInterval(()=>{
  if(HOST.G!==G||G.meet!==m||m.stage==='result')return clearInterval(iv);const t=(Date.now()-t0)*SPEED;
  if(m.stage==='talk')while(lines.length&&lines[0].at<t){const l=lines.shift();say(l.b,l.text)}
  else{m.vt=m.vt||Date.now();for(const b of bots)if(!votes.has(b.sid)&&(Date.now()-m.vt)*SPEED>3000+(b.vw=b.vw||rnd(14000))){votes.add(b.sid);b.vw=0;
   const c=others(G,b).map(p=>[p.sid,sus[p.sid]+(b.trust[p.sid]?.bad||0)*1.2+Math.random()*.9]).sort((a,b)=>b[1]-a[1])[0];act(b.sid,{type:'vote',to:c&&c[1]>1.1?c[0]:'skip'})}}},250)}

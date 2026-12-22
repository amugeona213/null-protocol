// 호스트(방장)의 게임 규칙 엔진. 비밀 정보는 여기에만 있고, 각자에게 볼 수 있는 것만 보낸다.
import {SYS,PHASES,CLASSES,JOB,JOBS,JOB_CATS,ACT_TYPES,BOT_NAMES,SPEED,rnd,pick,shuffle,clamp,josa} from './data.js';
import {ROOMS,HALL,QUAR,ITEM,TERMS,TABLE,roomAt,los,randomSpot} from './map.js';
import {tickBots,botHeard,botMeeting} from './bots.js';

export const HOST={lobby:null,G:null,seq:1,dirty:false,net:null,toMe:null};
const now=()=>Date.now();
const S=sec=>sec*1000;
let last=now(),lastSend=0,lastBots=0;

/* ---------- 로비 ---------- */
export function initLobby(net,code,name,rank,toMe){
 Object.assign(HOST,{net,toMe,seq:2,G:null,lobby:{code,mode:15,players:[{sid:'P1',net:net.id,name,bot:false,rank}]}});
 last=now();setInterval(tick,100)}
export const lobbyView=()=>{const l=HOST.lobby;return {code:l.code,mode:l.mode,players:l.players.map(({sid,name,bot,rank})=>({sid,name,bot,rank}))}};
const uniq=(name,list)=>{let n=name,i=2;while(list.some(p=>p.name===n))n=name.slice(0,8)+i++;return n};
export function castLobby(){const v=lobbyView();for(const p of HOST.lobby.players)if(!p.bot)deliver(p.net,{t:'lobby',lobby:v,you:p.sid})}
function deliver(net,msg){if(net===HOST.net.id)HOST.toMe(msg);else if(net)HOST.net.send(msg,net)}
export function addBot(){const l=HOST.lobby;if(l.players.length>=20)return;const sid='P'+HOST.seq++;
 const free=BOT_NAMES.filter(n=>!l.players.some(p=>p.name===n));l.players.push({sid,net:null,name:uniq(pick(free)||'봇',l.players),bot:true,rank:rnd(4)});castLobby()}
export function removePlayer(sid){const l=HOST.lobby,p=l.players.find(x=>x.sid===sid);if(!p||sid==='P1')return;if(!p.bot)deliver(p.net,{t:'reject',reason:'방장이 방에서 내보냈어요.'});l.players=l.players.filter(x=>x!==p);castLobby()}
export function setMode(m){HOST.lobby.mode=m;castLobby()}
export function onPeerMsg(m,from){
 if(!m||typeof m!=='object')return;const G=HOST.G,l=HOST.lobby;if(!l)return;{const p=G&&byNet(from);if(p&&m.t!=='hello')p.ping=now()}
 if(m.t==='p'){const p=G&&byNet(from);if(p)setPos(p,m.d);return}
 if(m.t==='hello'){
  const name=String(m.name||'요원').slice(0,10);
  if(G&&byNet(from)){const p=byNet(from);if(!p.on){p.on=true;tp(p,p.x,p.z,p.yaw)}HOST.dirty=true;return}
  if(G&&!G.result){const old=Object.values(G.P).find(p=>!p.bot&&p.net!==HOST.net.id&&(!p.on||now()-(p.ping||0)>5000)&&p.name===name);
   if(old){old.net=from;old.on=true;tp(old,old.x,old.z,old.yaw);HOST.dirty=true}else deliver(from,{t:'reject',reason:'이미 게임이 진행 중이에요. 끝난 뒤에 다시 들어와 주세요.'});return}
  if(l.players.some(p=>p.net===from))return castLobby();
  if(l.players.length>=20)return deliver(from,{t:'reject',reason:'방이 가득 찼어요. (최대 20명)'});
  l.players.push({sid:'P'+HOST.seq++,net:from,name:uniq(name,l.players),bot:false,rank:clamp(m.rank|0,0,4)});
  if(!G)castLobby();return}
 const p=G&&byNet(from);if(p&&m.t==='act')act(p.sid,m.a||{})}
export function onPeerLeave(net){const G=HOST.G;
 if(G){const p=byNet(net);if(p){p.on=false;HOST.dirty=true;checkMeet()}}
 const l=HOST.lobby;if(l){const n=l.players.length;l.players=l.players.filter(p=>p.net!==net);if(!G&&l.players.length!==n)castLobby()}}
const byNet=net=>Object.values(HOST.G.P).find(p=>p.net===net);
function setPos(p,d){if(!Array.isArray(d)||d.length<4||d.some(v=>!Number.isFinite(v)))return;if(p.tpn!==d[4])return;p.x=d[0];p.z=d[1];p.yaw=d[2];p.mv=d[3]}
export const hostPos=d=>{const p=HOST.G?.P.P1;if(p)setPos(p,d)};

/* ---------- 게임 생성 ---------- */
const stats=()=>({valid:0,wrong:0,bySys:{},sysSet:new Set(),first:0,given:0,giveTo:new Set(),recvFrom:new Set(),trades:0,partners:new Set(),forged:0,forgedTrade:0,forgedSub:0,forgedProp:0,verifies:0,falseFound:0,verRecv:0,decrypts:0,decValid:0,search:0,contra:0,double:false,adv:0,subByOthers:0,helped:new Set(),cctv:0,traces:0,cardTraces:0,mediate:0,pred:0,liquid:false,unver:0,recvValid:0,coreLate:0,vanguard:false,acq:{},watchT:0,emps:0,sabo:0,saves:0,fixes:0,votesOk:0,votesBad:0,inter:new Set()});
export function startGame(){
 const l=HOST.lobby,N=l.players.length;if(N<3)return;
 const k=N<=5?3:N<=10?4:N<=15?5:6,q=4,T=S(l.mode*60),b=S(60);
 const G=HOST.G={ph:0,mode:l.mode,clock:0,run:true,ends:[b,b+(T-b)*.36,b+(T-b)*.76,T],N,k,q,n3:Math.min(3,N-1),n2:Math.min(2,N-1),seq:1,integ:100,
  sys:SYS.slice(0,k).map(s=>({n:s.n,slots:Array.from({length:q},()=>({v:rnd(10),f:false})),err:0,done:false})),
  P:{},order:[],orders:{},offers:{},items:{},open:[],log:[],alerts:[],aseq:0,ev:{},evAt:b+S(70),meet:null,meetCd:b+S(30),finalMeet:false,pairs:new Set(),conlog:[],bodies:{},result:null,success:null};
 const D=Math.max(1,Math.round(N/5)),dec=new Set(shuffle(l.players.map(p=>p.sid)).slice(0,D));
 const pool={d:shuffle(JOBS.filter(j=>j.c===2)),o:shuffle(JOBS.filter(j=>j.c!==2))},cls=shuffle(Object.keys(CLASSES));
 l.players.forEach((lp,i)=>{
  const d=dec.has(lp.sid),oth=l.players.filter(x=>x!==lp),c=cls[i%cls.length],a=i/N*Math.PI*2;
  const mk=()=>{const j=(d?pool.d:pool.o).pop();return {id:j.id,tp:j.need==='p'?pick(oth).sid:null,ts:j.need==='s'?rnd(k):null}};
  const p=G.P[lp.sid]={sid:lp.sid,net:lp.net,name:lp.name,bot:lp.bot,on:true,rank:lp.rank,ci:i,cls:c,dec:d,forge:(d?5:2)+(c==='JAMMER'?2:0),cards:[],choices:[mk(),mk()],job:null,st:stats(),trust:{},blocked:new Set(),cd:{emp:b+S(45),sabo:b+S(60),lab:0},plog:[],ps:0,pred:null,sent:{},stun:0,quar:0,meets:1,hist:[],seen:{},x:0,z:0,yaw:0,mv:0,room:HALL,tpn:0,tp:null,ai:{}};
  seat(p,a)});
 const slots=[];G.sys.forEach((s,i)=>s.slots.forEach((_,j)=>slots.push([i,j])));
 const r=clamp(Math.round(N*3/slots.length),1,4),P=Object.values(G.P);
 for(const [s,j] of shuffle(slots.flatMap(x=>Array(r).fill(x)))){const p=shuffle([...P]).sort((a,b)=>a.cards.length-b.cards.length||0).find(p=>!p.cards.some(c=>c.s===s&&c.q===j))||pick(P);p.cards.push(mkCard(s,j,true,'init',p))}
 for(const p of P){const [s,j]=pick(slots);p.cards.push(mkCard(s,j,false,'init',p));shuffle(p.cards);p.cards.forEach((c,i)=>{c.core=i<2;c.enc=i>=2&&Math.random()<.35});shuffle(p.cards);p.cards.forEach(c=>gain(p,c))}
 HOST.dirty=true;send()}
function seat(p,a){const r=5.2;tp(p,TABLE.x+Math.sin(a)*r,TABLE.z+Math.cos(a)*r,a)}
export function tp(p,x,z,yaw){p.x=x;p.z=z;p.yaw=yaw;p.tpn++;p.tp={n:p.tpn,x,z,yaw};p.ai.path=null;HOST.dirty=true}
const val=(s,j)=>HOST.G.sys[s].slots[j].v;
function mkCard(s,j,ok,k,p){const v=val(s,j);return {id:'c'+HOST.G.seq++,s,q:j,v:ok?v:(v+1+rnd(9))%10,enc:false,core:false,ver:null,k,from:null,chain:[[k,p.sid]],by:null,dec:false}}
export const truth=c=>c.v===val(c.s,c.q);
function gain(p,c){const G=HOST.G,st=p.st;st.acq[c.s]=(st.acq[c.s]||0)+1;if(G.ph<2&&G.sys.some((s,i)=>s.slots.every((_,j)=>p.cards.some(x=>x.s===i&&x.q===j))))st.vanguard=true}

/* ---------- 기록 ---------- */
export function note(p,m,k=''){p.plog.push({id:++p.ps,t:HOST.G.clock,m,k});if(p.plog.length>50)p.plog.shift();HOST.dirty=true}
function alertAll(m,k=''){const G=HOST.G;G.alerts.push({id:++G.aseq,t:G.clock,m,k});if(G.alerts.length>30)G.alerts.shift();HOST.dirty=true}
const lab=c=>`${SYS[c.s].n} ${c.q+1}번`;
const trust=(v,x)=>v.trust[x]||(v.trust[x]={ok:0,bad:0,tr:0,br:0});
const score=t=>t?clamp(50+12*t.ok-18*t.bad+4*t.tr-12*t.br,0,100):50;
export const free=p=>{const G=HOST.G;return !G.meet&&p.stun<=G.clock&&p.on};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const guilty=p=>p.st.forged>0||p.st.emps>0||p.st.sabo>0;

/* ---------- 행동 ---------- */
export function act(sid,a){
 const G=HOST.G;if(!G||G.result)return;const p=G.P[sid];if(!p)return;
 const no=m=>{note(p,m,'bad')},T=G.P[a.to]&&a.to!==sid?G.P[a.to]:null,card=p.cards.find(c=>c.id===a.card),I=ITEM[a.item];
 HOST.dirty=true;
 // 언제든 가능한 것
 switch(a.type){
 case 'pick':if(!p.job){p.job=p.choices[a.i?1:0];if(G.ph===0&&Object.values(G.P).every(x=>x.job||!x.on))G.ends[0]=Math.min(G.ends[0],G.clock+S(12))}return;
 case 'say':return say(p,a.text);
 case 'vote':if(G.meet?.stage==='vote'&&G.meet.votes[sid]===undefined&&(a.to==='skip'||T)&&p.quar<=G.clock){G.meet.votes[sid]=a.to;checkMeet()}return;
 case 'ready':if(G.meet?.stage==='talk'){G.meet.ready[sid]=1;checkMeet()}return;
 case 'discard':p.cards=p.cards.filter(c=>c!==card);return;
 case 'block':if(!T)return;if(p.blocked.has(T.sid)){p.blocked.delete(T.sid);return}
  p.blocked.add(T.sid);trust(T,sid).br++;for(const o of Object.values(G.offers))if([o.from,o.to].includes(sid)&&[o.from,o.to].includes(T.sid))delete G.offers[o.id];
  if(p.job?.id==='liquidator'&&p.job.tp===T.sid&&p.st.partners.has(T.sid))p.st.liquid=true;note(T,`${josa(p.name,'이/가')} 당신과 관계를 끊었습니다.`,'bad');return;
 case 'predict':if(!T||!ACT_TYPES[a.what]||p.pred)return;p.pred={to:T.sid,what:a.what};return;
 }
 if(!free(p))return;
 const near=(o,r)=>o&&Math.hypot((o.sx??o.x)-p.x,(o.sz??o.z)-p.z)<=r;
 const quar=p.quar>G.clock;
 if(I&&!near(I,I.reach?I.reach+4:4))return no('장치에서 너무 멀어졌어요.');
 if(T&&['give','offer','emp','help'].includes(a.type)&&dist(p,T)>(a.type==='emp'?3.6:8))return no('상대가 너무 멀리 있어요.');
 if(quar&&a.type!=='respond'&&a.type!=='cancel'&&a.type!=='term')return no('격리 중에는 할 수 없어요.');
 switch(a.type){
 case 'term':{
  if(I?.type!=='term')return;if(G.ph<1)return no('단말기는 탐색 단계부터 작동합니다.');if((G.items[I.id]||0)>G.clock)return no('이미 누가 조사한 단말기예요. 잠시 후 다시 작동합니다.');
  const open=[];G.sys.forEach((s,i)=>s.slots.forEach((x,j)=>x.f||open.push([i,j])));if(!open.length)return no('더 찾을 정보가 없습니다.');
  G.items[I.id]=G.clock+S(50);const fresh=open.filter(([s,j])=>!p.cards.some(c=>c.s===s&&c.q===j)),[s,j]=pick(fresh.length?fresh:open);
  const c=mkCard(s,j,Math.random()<.75,'term',p);c.enc=Math.random()<.25;p.cards.push(c);gain(p,c);p.st.search++;note(p,`단말기에서 ${lab(c)} 카드를 찾았습니다.`,'good');hist(p,'단말기를 조사');done(p,'search');return}
 case 'lab':{
  if(I?.type!=='lab'){if(p.cls!=='VERIFIER'||a.op!=='verify')return;if(p.cd.lab>G.clock)return no('휴대용 검증기를 충전하는 중이에요.');p.cd.lab=G.clock+S(60)}
  if(!card)return;
  if(a.op==='decrypt'){if(!card.enc)return;card.enc=false;card.dec=true;p.st.decrypts++;note(p,`${lab(card)} 해독 완료. 값은 ${card.v}입니다.`,'good');return}
  if(card.ver!=null)return;card.ver=truth(card);p.st.verifies++;if(!card.ver)p.st.falseFound++;
  if(card.from){p.st.verRecv++;card.ver?trust(p,card.from).ok++:trust(p,card.from).bad++}
  note(p,`${lab(card)} 카드는 ${card.ver?'진짜':'거짓'}입니다.`,card.ver?'good':'bad');hist(p,'카드를 검증');done(p,'verify');return}
 case 'cctv':if(I?.type==='cctv'&&G.clock-(p.lastTv||-1e9)>S(15)){p.lastTv=G.clock;p.st.cctv++}return;
 case 'trace':{if(I?.type!=='trace'||!card||card.traced)return;card.traced=true;p.st.traces++;p.st.cardTraces++;
  card.path=card.chain.map(([k,x,y])=>k==='init'?`${G.P[x].name} (처음 배분)`:k==='term'?`${G.P[x].name} (단말기)`:G.P[y].name).join(' → ');return}
 case 'conlog':if(I?.type==='trace'&&G.clock-(p.lastLog||-1e9)>S(20)){p.lastLog=G.clock;p.st.traces++}return;
 case 'submit':return submit(p,I,card,no);
 case 'give':{
  if(!T||!card)return;if(G.ph<1)return no('정보 교환은 탐색 단계부터 할 수 있어요.');if(!okPair(p,T))return no('관계가 끊긴 사이입니다.');if(T.stun>G.clock)return no('쓰러진 사람에게는 줄 수 없어요.');
  const v=forge(p,card,a.val);if(v===false)return no('위조할 수 없어요.');const c=copy(p,T,card,v);p.st.sends=(p.st.sends||0)+1;
  note(p,`${T.name}에게 ${lab(c)} 카드를 건넸습니다.`);note(T,`${josa(p.name,'이/가')} ${lab(c)} 카드를 건넸습니다.`,'good');hist(p,`${T.name}에게 정보를 건넴`);fx('give',p);done(p,'send');return}
 case 'offer':{
  if(!T||!card)return;if(G.ph<1)return no('거래는 탐색 단계부터 할 수 있어요.');if(!okPair(p,T))return no('관계가 끊긴 사이입니다.');
  if(Object.values(G.offers).some(o=>o.from===sid&&o.to===T.sid))return no('이미 제안을 보냈어요.');
  const v=a.val===''||a.val==null||+a.val===card.v?null:+a.val;if(v!=null&&(card.enc||p.forge<1))return no('위조할 수 없어요.');
  const id='o'+G.seq++,want=a.want===''||a.want==null?null:clamp(+a.want|0,0,G.k-1);G.offers[id]={id,from:sid,to:T.sid,card:card.id,label:lab(card),val:v,want,exp:G.clock+S(45)};
  note(p,`${T.name}에게 거래를 제안했습니다.`);note(T,`${josa(p.name,'이/가')} 거래를 제안했습니다.`,'good');return}
 case 'cancel':if(G.offers[a.id]?.from===sid)delete G.offers[a.id];return;
 case 'respond':{
  const o=G.offers[a.id];if(!o||o.to!==sid)return;const f=G.P[o.from];
  if(!a.yes){delete G.offers[o.id];note(f,`${josa(p.name,'이/가')} 거래를 거절했습니다.`,'bad');return}
  if(dist(p,f)>9)return no('상대가 너무 멀어졌어요. 가까이 가서 수락하세요.');if(!free(f))return no('상대가 지금 거래할 수 없는 상태예요.');
  const fc=f.cards.find(c=>c.id===o.card);if(!fc){delete G.offers[o.id];return no('상대가 그 카드를 잃어 거래가 취소되었습니다.')}
  if(!card||(o.want!=null&&card.s!==o.want))return no('상대가 원하는 카드를 골라 주세요.');
  const pv=forge(p,card,a.val);if(pv===false)return no('위조할 수 없어요.');let fv=null;if(o.val!=null&&f.forge>0){f.forge--;fv=o.val}
  delete G.offers[o.id];
  const key=[f.sid,sid].sort().join();if(!G.pairs.has(key)){G.pairs.add(key);for(const z of Object.values(G.P))if(z!==p&&z!==f&&z.st.inter.has(sid)&&z.st.inter.has(f.sid))z.st.mediate++}
  const g1=copy(f,p,fc,fv),g2=copy(p,f,card,pv);
  for(const [x,y,gave,got,fg] of [[f,p,g1,g2,fv!=null],[p,f,g2,g1,pv!=null]]){x.st.trades++;x.st.partners.add(y.sid);trust(x,y.sid).tr++;if(fg)x.st.forgedTrade++;if(truth(got)&&!truth(gave))x.st.adv++;
   note(x,`${josa(y.name,'과/와')} 거래해 ${lab(got)} 카드를 받았습니다.`,'good');hist(x,`${josa(y.name,'과/와')} 거래`);
   if(x.cls==='BROKER'&&got.by===y.sid&&Math.random()<.5)note(x,`방금 받은 ${lab(got)} 카드에서 위화감이 듭니다…`,'bad')}
  fx('give',p);done(f,'trade');done(p,'trade');return}
 case 'order':{if(I?.type!=='board')return;const o=[...new Set((a.order||[]).map(Number))].filter(i=>i>=0&&i<G.k);if(o.length<2)return no('서로 다른 시스템을 2개 이상 고르세요.');G.orders[sid]=o;alertAll(`상황판에 ${p.name}의 복구 순서가 올라왔습니다: ${o.map(i=>SYS[i].n).join(', ')}`);return}
 case 'emp':{
  if(!p.dec||!T||G.ph<1||p.cd.emp>G.clock||T.stun>G.clock||T.quar>G.clock)return;if(!los(p.x,p.z,T.x,T.z))return;
  p.cd.emp=G.clock+S(G.N<6?80:55);p.st.emps++;const sv=T.cls==='SURVIVOR';T.stun=G.clock+S(sv?9:30);G.bodies[T.sid]={at:G.clock,room:roomAt(T.x,T.z),by:sid};
  G.conlog.push({t:G.clock,m:`${ROOMS[roomAt(T.x,T.z)].n}에서 EMP 방전 감지`,n:inRoom(roomAt(T.x,T.z)).length});
  if(!sv&&T.cards.length){const pool=T.cards.filter(c=>!c.core),c=pick(pool.length?pool:T.cards);T.cards=T.cards.filter(x=>x!==c);const nc={...c,id:'c'+G.seq++,k:'recv',core:false,ver:null,from:null,traced:false,chain:[...c.chain,['tx',T.sid,sid]]};p.cards.push(nc);gain(p,nc);note(p,`${T.name}에게서 ${lab(nc)} 카드를 빼앗았습니다.`,'good');note(T,`누군가에게 기습당해 ${lab(c)} 카드를 빼앗겼습니다.`,'bad')}else note(T,'누군가에게 기습당했습니다.','bad');
  T.ai.path=null;fx('emp',T);return}
 case 'sabo':{
  if(!p.dec||G.ph<1||p.cd.sabo>G.clock||G.ev.dark||G.ev.leak)return;p.cd.sabo=G.clock+S(85);p.st.sabo++;startEvent(a.what==='leak'?'leak':'dark');return}
 case 'help':{if(!T||T.stun<=G.clock)return;T.stun=0;delete G.bodies[T.sid];p.st.saves++;note(T,`${josa(p.name,'이/가')} 일으켜 주었습니다.`,'good');note(p,`${josa(T.name,'을/를')} 일으켰습니다.`,'good');fx('help',T);return}
 case 'report':{if(!T||T.stun<=G.clock||dist(p,T)>8)return;return startMeet('body',p,T)}
 case 'meeting':{if(I?.type!=='meeting')return;if(G.ph<1)return no('비상 회의는 탐색 단계부터 열 수 있어요.');if(p.meets<1)return no('비상 회의는 한 사람당 한 번만 열 수 있어요.');if(G.meetCd>G.clock)return no('회의를 연 지 얼마 되지 않았어요. 잠시 후 다시 시도하세요.');p.meets--;return startMeet('call',p)}
 case 'fix':{const e=I?.type==='breaker'?'dark':I?.type==='valve'?'leak':null;if(!e||!G.ev[e])return;delete G.ev[e];p.st.fixes++;alertAll(e==='dark'?'전력이 돌아왔습니다.':'냉각수 누출을 막았습니다.','good');fx('fix',p);return}
 }}
const inRoom=r=>Object.values(HOST.G.P).filter(p=>roomAt(p.x,p.z)===r&&(p.on||p.bot));
const okPair=(a,b)=>!a.blocked.has(b.sid)&&!b.blocked.has(a.sid);
function forge(p,c,v){if(v===''||v==null||+v===c.v)return null;if(c.enc||p.forge<1||!(+v>=0&&+v<=9))return false;p.forge--;return +v}
function copy(p,t,c,fv){
 const G=HOST.G,st=p.st,f=fv!=null,nc={id:'c'+G.seq++,s:c.s,q:c.q,v:f?fv:c.v,enc:c.enc,core:false,ver:null,k:'recv',from:p.sid,chain:[...c.chain,['tx',p.sid,t.sid]],by:f?p.sid:c.by,dec:false};
 if(t.cards.some(x=>x.s===nc.s&&x.q===nc.q&&x.v!==nc.v))st.contra++;
 const sv=p.sent[nc.s+':'+nc.q]||(p.sent[nc.s+':'+nc.q]={});for(const w in sv)if(w!==t.sid&&sv[w]!==nc.v)st.double=true;sv[t.sid]=nc.v;
 t.cards.push(nc);gain(t,nc);st.given++;st.giveTo.add(t.sid);t.st.recvFrom.add(p.sid);st.inter.add(t.sid);t.st.inter.add(p.sid);
 if(f)st.forged++;else if(c.by&&c.by!==p.sid&&c.by!==t.sid)G.P[c.by].st.forgedProp++;return nc}
function done(p,what){for(const x of Object.values(HOST.G.P)){if(x.pred?.to!==p.sid)continue;const ok=x.pred.what===what;x.pred=null;if(ok)x.st.pred++;note(x,ok?`예측이 맞았습니다! ${p.name}: ${ACT_TYPES[what]}`:`예측이 빗나갔습니다. ${p.name}: ${ACT_TYPES[what]}`,ok?'good':'bad')}}
function hist(p,m){p.hist.push({t:HOST.G.clock,m});if(p.hist.length>10)p.hist.shift()}
function fx(k,p){const m={t:'fx',k,x:p.x,z:p.z};for(const q of Object.values(HOST.G.P))if(!q.bot&&q.on)deliver(q.net,m)}

function submit(p,I,c,no){
 const G=HOST.G;if(I?.type!=='console'||I.sys>=G.k)return;if(G.ph<2)return no('콘솔은 시설 복구 단계부터 작동합니다.');if(!c||c.s!==I.sys)return;if((G.items[I.id]||0)>G.clock)return no('콘솔이 재부팅 중이에요. 잠시 후 다시 시도하세요.');
 const sys=G.sys[c.s],sl=sys.slots[c.q];if(sl.f)return no('이미 복구된 칸이에요.');
 G.items[I.id]=G.clock+S(15);p.cards=p.cards.filter(x=>x!==c);const ok=truth(c),f=c.from&&G.P[c.from];
 if(f){f.st.subByOthers++;ok?trust(p,f.sid).ok++:trust(p,f.sid).bad++;if(ok)f.st.helped.add(p.sid)}
 if(c.by&&c.by!==p.sid){G.P[c.by].st.forgedSub++;G.P[c.by].st.forgedProp++}
 G.conlog.push({t:G.clock,m:`${sys.n} ${c.q+1}번 입력 ${ok?'성공':'오류'}`,names:inRoom(I.room).map(x=>x.name)});if(G.conlog.length>12)G.conlog.shift();hist(p,`${sys.n} 콘솔에 입력`);
 if(ok){const st=p.st;if(!sys.slots.some(x=>x.f))st.first++;sl.f=true;st.valid++;st.bySys[c.s]=(st.bySys[c.s]||0)+1;st.sysSet.add(c.s);if(f)st.recvValid++;if(c.ver==null)st.unver++;if(c.core&&G.ph===3)st.coreLate++;if(c.dec)st.decValid++;
  note(p,`${lab(c)} 복구 성공!`,'good');fx('ok',p);
  if(sys.slots.every(x=>x.f)){sys.done=true;G.order.push(c.s);alertAll(`${sys.n} 시스템이 복구되었습니다.`,'good')}
  if(G.sys.every(s=>s.done)&&!G.success){G.success=true;alertAll('모든 시스템 복구 완료! 이제 각자의 목표를 마무리하세요.','good');if(G.ph<3)G.ends[2]=G.clock;G.ends[3]=Math.min(G.ends[3],G.clock+S(75))}
 }else{const d=G.ph>=3?12:8;G.integ=Math.max(0,G.integ-d);sys.err++;p.st.wrong++;note(p,`${lab(c)} 입력 오류. 잘못된 정보였습니다.`,'bad');alertAll(`${sys.n} 콘솔에 잘못된 코드가 입력되었습니다. 시설 내구도 -${d}%`,'bad');fx('err',p)}
 done(p,'submit');if(G.integ<=0)end()}

/* ---------- 대화 ---------- */
function say(p,text){
 const G=HOST.G;text=String(text||'').replace(/\s+/g,' ').trim().slice(0,120);if(!text||(p.stun>G.clock&&!G.meet))return;
 const jam=G.ev.jam&&!G.meet;
 for(const q of Object.values(G.P)){const d=dist(p,q);if(!G.meet&&(d>16||(d>7&&!los(p.x,p.z,q.x,q.z))))continue;if(q.bot){if(q!==p)botHeard(q,p,text);continue}if(q.on)deliver(q.net,{t:'say',sid:jam?null:p.sid,name:jam?'???':p.name,text,meet:!!G.meet})}}
export {say};

/* ---------- 회의 ---------- */
function startMeet(type,by,victim){
 const G=HOST.G;if(G.meet||G.result)return;
 const room=victim?ROOMS[roomAt(victim.x,victim.z)].n:null;
 for(const p of Object.values(G.P)){p.stun=0;p.quar=0}G.bodies={};G.ev={};G.run=false;
 const P=Object.values(G.P);P.forEach((p,i)=>seat(p,i/P.length*Math.PI*2));
 G.meet={type,by:by?.name,victim:victim?.name,room,stage:'talk',until:now()+S(G.N>8?80:65)/SPEED,votes:{},ready:{},id:G.seq++};
 botMeeting(G);HOST.dirty=true}
function checkMeet(){const G=HOST.G,m=G?.meet;if(!m)return;const H=Object.values(G.P).filter(p=>!p.bot&&p.on);if(m.stage==='talk'&&H.length&&H.every(p=>m.ready[p.sid]))m.until=Math.min(m.until,now()+1200);if(m.stage==='vote'&&Object.values(G.P).filter(p=>p.on).every(p=>m.votes[p.sid]!==undefined))m.until=Math.min(m.until,now()+800);HOST.dirty=true}
function stepMeet(){
 const G=HOST.G,m=G.meet;if(now()<m.until)return;HOST.dirty=true;
 if(m.stage==='talk'){m.stage='vote';m.until=now()+S(30)/SPEED;return}
 if(m.stage==='vote'){
  const cnt={};for(const v of Object.values(m.votes))cnt[v]=(cnt[v]||0)+1;const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);
  const out=top.length&&top[0][0]!=='skip'&&top[0][1]>(top[1]?.[1]||0)?G.P[top[0][0]]:null;
  for(const [s,v] of Object.entries(m.votes))if(v!=='skip'){guilty(G.P[v])?G.P[s].st.votesOk++:G.P[s].st.votesBad++}
  m.res={cnt,out:out?.sid||null,name:out?.name,guilty:out?guilty(out):null};m.stage='result';m.until=now()+S(8)/SPEED;
  if(out){m.q=out.sid;if(!m.res.guilty)G.integ=Math.max(5,G.integ-6)}return}
 const q=m.q&&G.P[m.q];G.meet=null;G.run=true;G.meetCd=G.clock+S(60);G.evAt=Math.max(G.evAt,G.clock+S(35));
 for(const p of Object.values(G.P)){p.cd.emp=Math.max(p.cd.emp,G.clock+S(25));p.cd.sabo=Math.max(p.cd.sabo,G.clock+S(25))}
 if(q){q.quar=G.clock+S(60);if(guilty(q)){q.cd.emp=G.clock+S(150);q.cd.sabo=G.clock+S(150);}const s=randomSpot(QUAR);tp(q,s.x,s.z,0);note(q,'격리되었습니다. 60초 뒤에 문이 열립니다.','bad')}}

/* ---------- 돌발 사건 ---------- */
function startEvent(k){const G=HOST.G;
 if(k==='dark'){G.ev.dark=1;alertAll('정전! 전력실의 차단기를 올려야 합니다.','bad')}
 if(k==='leak'){G.ev.leak=1;G.leakT=0;alertAll('냉각수 누출! 냉각실의 밸브를 잠그지 않으면 내구도가 계속 떨어집니다.','bad')}
 if(k==='jam'){G.ev.jam=G.clock+S(35);alertAll('통신 교란. 한동안 누가 말하는지 알 수 없습니다.','bad')}
 if(k==='open'){const o=[];G.sys.forEach((s,i)=>s.slots.forEach((x,j)=>x.f||G.open.some(l=>l.s===i&&l.q===j)||o.push([i,j])));if(o.length){const [s,q]=pick(o);G.open.push({s,q,v:val(s,q)});alertAll(`데이터 누출: ${SYS[s].n} ${q+1}번의 값은 ${val(s,q)}입니다.`,'good')}}
 HOST.dirty=true}

/* ---------- 매 틱 ---------- */
const CORRIDOR=11;
let seenAt=0;
function tick(){
 const t=now(),real=Math.min(t-last,3000);last=t;const G=HOST.G;if(!G||G.result)return;
 if(G.meet)stepMeet();
 if(G.run){
  const dt=real*SPEED;G.clock+=dt;
  while(G.ph<4&&G.clock>=G.ends[G.ph]){
   if(G.ph===3)return end();
   G.ph++;HOST.dirty=true;
   if(G.ph===1)for(const p of Object.values(G.P))if(!p.job)p.job=p.choices[0];
   if(G.ph===3&&!G.finalMeet){G.finalMeet=true;startMeet('final');break}
   alertAll(`${PHASES[G.ph].n} 단계 시작. ${PHASES[G.ph].d}.`)}
  if(G.run){
   if(G.ph>=1&&G.clock>=G.evAt){G.evAt=G.clock+S(80+rnd(50));if(!G.ev.dark&&!G.ev.leak)startEvent(pick(['dark','leak','jam','open','open']))}
   if(G.ev.jam&&G.ev.jam<G.clock){delete G.ev.jam;HOST.dirty=true}
   if(G.ph>=1&&!G.success){G.decay=(G.decay||0)+dt*60/(G.ends[3]-G.ends[0]);if(G.decay>=1){G.decay--;G.integ=Math.max(0,G.integ-1);HOST.dirty=true;if(G.integ<=0)return end()}}
   if(G.ev.leak){G.leakT+=dt;if(G.leakT>S(6)){G.leakT=0;G.integ=Math.max(10,G.integ-1);HOST.dirty=true}}
   for(const o of Object.values(G.offers))if(o.exp<G.clock){delete G.offers[o.id];HOST.dirty=true}
   for(const p of Object.values(G.P))for(const k of ['stun','quar'])if(p[k]&&p[k]<=G.clock){p[k]=0;if(k==='stun')delete G.bodies[p.sid];if(k==='quar')note(p,'격리가 풀렸습니다.','good');HOST.dirty=true}
   if(G.clock-seenAt>1000||seenAt>G.clock){seenAt=G.clock;sight(G)}
   tickBots(G,dt/1000)}}
 if(t-lastBots>110){lastBots=t;const d={};let n=0;for(const p of Object.values(G.P))if(p.bot){d[p.sid]=[+p.x.toFixed(2),+p.z.toFixed(2),+p.yaw.toFixed(2),p.mv];n++}if(n){HOST.net.send({t:'b',d});HOST.toMe({t:'b',d})}}
 if(HOST.dirty||t-lastSend>2500)send()}
function sight(G){const P=Object.values(G.P);for(const a of P){const r=roomAt(a.x,a.z);if(r>=0&&r!==CORRIDOR&&r!==a.room)a.room=r;if(!a.job||a.stun>G.clock)continue;
 for(const b of P){if(a===b)continue;const d=dist(a,b);if(d<10&&los(a.x,a.z,b.x,b.z)){a.seen[b.sid]={r,t:G.clock};if(a.job.tp===b.sid&&a.job.id==='watcher'&&d<8)a.st.watchT++}}}}

/* ---------- 직책 판정과 점수 ---------- */
function prog(G,p,fin){
 const j=p.job||p.choices[0],st=p.st,R=(a,b)=>clamp(a/b,0,1),all=Object.values(G.P);
 const top=(f,min=1)=>{const m=f(p),x=Math.max(...all.map(f));return m>=min&&m>=x?1:x?Math.min(.9,m/x):0};
 const held=s=>x=>x.cards.filter(c=>c.s===s).length;
 switch(j.id){
 case 'perfect':return top(x=>x.st.valid);case 'devote':return R(st.given,3);case 'architect':return R(st.sysSet.size,3);case 'helper':return R(st.helped.size,G.n2);
 case 'pioneer':return st.first?1:0;case 'mediator':return st.mediate?1:0;case 'guardian':return (held(j.ts)(p)?.5:0)+(G.sys[j.ts].done?.5:0);case 'vanguard':return st.vanguard?1:0;
 case 'collector':return top(x=>x.st.acq[j.ts]||0,2);case 'recorder':return R(st.recvFrom.size,G.n3);case 'analyst':return R(st.falseFound,2);case 'decoder':return R(st.decrypts,2)*.5+(st.decValid?.5:0);
 case 'seeker':return R(st.search,4);case 'appraiser':return R(st.verRecv,3);case 'courier':return R(st.giveTo.size,G.n3);case 'monopolist':return top(held(j.ts));
 case 'manipulator':return st.forgedProp?1:0;case 'traitor':return R(st.forgedTrade,2);case 'agitator':return R(st.contra,2);case 'forger':return R(st.forgedSub,2);
 case 'deceiver':return R(all.filter(x=>x!==p&&x.cards.some(c=>c.by===p.sid&&c.ver==null)).length,G.n2);case 'double':return st.double?1:0;case 'swindler':return R(st.adv,2);case 'demagogue':return R(st.subByOthers,3);
 case 'observer':return st.valid>1?0:R(st.cctv+st.verifies+st.traces,4);case 'watcher':return R(st.watchT,60);case 'judge':return st.votesOk?1:0;case 'broker':return R(st.partners.size,G.n3);
 case 'conductor':{const o=G.orders[p.sid];if(!o||G.order[0]===undefined||G.order[0]!==o[0])return 0;return G.order[1]===o[1]?1:.5}
 case 'prophet':return R(st.pred,2);case 'tracker':return R(st.cardTraces,3);case 'bystander':return st.trades||st.valid?0:fin?(G.success?1:0):.5;
 case 'opportunist':return R(st.recvValid,2);case 'survivalist':{const n=p.cards.filter(c=>c.core).length;return n>1?(fin?1:.5):n*.25}
 case 'ambitious':return top(x=>x.st.bySys[j.ts]||0);case 'liquidator':return st.liquid?1:st.partners.has(j.tp)?.5:0;case 'buffer':{const s=G.sys[j.ts];return s.err?0:s.done?1:.5}
 case 'gambler':return R(st.unver,3);case 'hermit':return st.trades+(st.sends||0)>1?0:st.valid?1:.5;case 'returner':return st.coreLate?1:0}
 return 0}
const jobText=(G,j)=>JOB[j.id].d.replaceAll('{P}와(과)',j.tp?josa(G.P[j.tp].name,'과/와'):'').replaceAll('{P}',j.tp?G.P[j.tp].name:'').replaceAll('{S}',j.ts!=null?SYS[j.ts].n:'').replaceAll('{3}',G.n3).replaceAll('{2}',G.n2);
function end(){
 const G=HOST.G;if(G.result)return;G.success=G.integ>0&&G.sys.every(s=>s.done);G.run=false;G.meet=null;
 const rows=Object.values(G.P).map(p=>{const v=prog(G,p,true),st=p.st,ok=v>=1;
  const part={job:ok?40:Math.round(v*20),input:st.valid*5-st.wrong*3,vote:st.votesOk*6-st.votesBad*2,team:st.saves*3+st.fixes*4,sab:p.dec?Math.min(12,(st.emps+st.sabo)*3):0};
  return {sid:p.sid,ci:p.ci,name:p.name,bot:p.bot,dec:p.dec,job:JOB[(p.job||p.choices[0]).id].n,desc:jobText(G,p.job||p.choices[0]),ok,v,part,score:Object.values(part).reduce((a,b)=>a+b,0),valid:st.valid,wrong:st.wrong,forged:st.forged,emps:st.emps,sabo:st.sabo,trades:st.trades,falseFound:st.falseFound,votesOk:st.votesOk}}).sort((a,b)=>b.score-a.score);
 G.result={success:G.success,integ:G.integ,done:G.sys.filter(s=>s.done).length,rows};HOST.dirty=true;send()}
export function backToLobby(){const G=HOST.G,l=HOST.lobby;if(!G)return;const keep=Object.values(G.P).filter(p=>p.bot||p.on).map(({sid,net,name,bot,rank})=>({sid,net,name,bot,rank}));l.players=[...keep,...l.players.filter(p=>!p.bot&&!keep.some(k=>k.net===p.net))].slice(0,20);HOST.G=null;castLobby()}

/* ---------- 각자에게 보낼 화면 정보 ---------- */
function send(){
 const G=HOST.G,t=now();if(t-lastSend<140&&!G.result)return;lastSend=t;HOST.dirty=false;const m=G.meet;
 const pub={ph:G.ph,clock:G.clock,run:G.run,speed:SPEED,ends:G.ends,k:G.k,q:G.q,integ:G.integ,items:G.items,open:G.open,ev:{dark:!!G.ev.dark,leak:!!G.ev.leak,jam:!!G.ev.jam},alerts:G.alerts.slice(-8),meetCd:G.meetCd,
  sys:G.sys.map(s=>({done:s.done,err:s.err,slots:s.slots.map(x=>x.f?x.v:null)})),orders:Object.entries(G.orders).map(([s,o])=>({n:G.P[s].name,o})),
  players:Object.values(G.P).map(p=>({sid:p.sid,net:p.net,name:p.name,bot:p.bot,on:p.on,ci:p.ci,stun:p.stun>G.clock,quar:p.quar>G.clock})),
  meet:m?{id:m.id,type:m.type,by:m.by,victim:m.victim,room:m.room,stage:m.stage,left:Math.max(0,m.until-t),voted:Object.keys(m.votes),ready:Object.keys(m.ready).length,res:m.res}:null,success:G.success,result:G.result};
 for(const p of Object.values(G.P)){if(p.bot||!p.on)continue;const j=p.job;
  deliver(p.net,{t:'state',pub,me:{sid:p.sid,cls:p.cls,dec:p.dec,forge:p.forge,cd:p.cd,stun:p.stun,quar:p.quar,meets:p.meets,tp:p.tp,pred:p.pred,blocked:[...p.blocked],
   cards:p.cards.map(c=>({id:c.id,s:c.s,q:c.q,v:c.enc?null:c.v,enc:c.enc,core:c.core,ver:c.ver,k:c.k,from:c.from&&G.P[c.from].name,path:c.path})),
   job:j&&{n:JOB[j.id].n,c:JOB_CATS[JOB[j.id].c],d:jobText(G,j),v:prog(G,p,false),tp:j.tp,ts:j.ts},choices:j?null:p.choices.map(x=>({n:JOB[x.id].n,c:JOB_CATS[JOB[x.id].c],d:jobText(G,x)})),
   offers:Object.values(G.offers).filter(o=>o.from===p.sid||o.to===p.sid).map(o=>({id:o.id,out:o.from===p.sid,sid:o.from===p.sid?o.to:o.from,name:G.P[o.from===p.sid?o.to:o.from].name,label:o.label,want:o.want,exp:o.exp})),
   trust:Object.fromEntries(Object.keys(G.P).filter(x=>x!==p.sid).map(x=>[x,{s:score(p.trust[x]),...(p.trust[x]||{ok:0,bad:0,tr:0,br:0})}])),
   log:p.plog.slice(-20),conlog:roomAt(p.x,p.z)===ITEM.trace.room?G.conlog:null,valid:p.st.valid,wrong:p.st.wrong}})}}

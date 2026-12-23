// 방장의 컴퓨터가 돌리는 규칙 엔진. 누가 도플갱어인지는 여기에만 있고, 각자에게 볼 수 있는 것만 보낸다.
import {BOT_NAMES,SPEED,rnd,pick,shuffle,clamp,josa} from './data.js';
import {slide,ROOMS,FN,FT,FI,ITEM,PARTS,SABO,SN,CLOUD,inCloud,setShut,hallC,floorAt,roomAt,roomName,los,blockedAt} from './map.js';
import {heard,chatter} from './talk.js';
import {tickBots,botMeeting,botMeetHeard,botSee,botAfter,glance} from './bots.js';

export const HOST={lobby:null,G:null,seq:1,dirty:false,net:null,toMe:null};
const now=()=>Date.now(),S=sec=>sec*1000;
let last=now(),lastSend=0,lastBots=0;
export const LEAP={wind:350,air:520,v:13,miss:850,bite:2450},leapAt=ms=>LEAP.v*Math.max(0,Math.min(LEAP.air,ms-LEAP.wind))/1000; // 덮치기: 웅크리는 시간, 나는 시간, 빠르기(m/s), 놓친 뒤 멈칫, 잡아먹는 시간
export const CHOKE=20000,LOCK=14000; // 독가스를 견디는 시간, 방화문이 닫혀 있는 시간

/* ---------- 로비 ---------- */
export function initLobby(net,code,name,rank,toMe){
 Object.assign(HOST,{net,toMe,seq:2,G:null,lobby:{code,mode:6,lv:1,players:[{sid:'P1',net:net.id,name,bot:false,rank}]}});last=now();setInterval(tick,100)}
export const lobbyView=()=>{const l=HOST.lobby;return {code:l.code,mode:l.mode,lv:l.lv,players:l.players.map(({sid,name,bot,rank})=>({sid,name,bot,rank}))}};
const uniq=(name,list)=>{let n=name,i=2;while(list.some(p=>p.name===n))n=name.slice(0,8)+i++;return n};
export function castLobby(){const v=lobbyView();for(const p of HOST.lobby.players)if(!p.bot)deliver(p.net,{t:'lobby',lobby:v,you:p.sid})}
function deliver(net,msg){if(net===HOST.net.id)HOST.toMe(msg);else if(net)HOST.net.send(msg,net)}
export function addBot(){const l=HOST.lobby;if(l.players.length>=20)return;const free=BOT_NAMES.filter(n=>!l.players.some(p=>p.name===n));
 l.players.push({sid:'P'+HOST.seq++,net:null,name:uniq(pick(free)||'봇',l.players),bot:true,rank:rnd(4)});castLobby()}
export function removePlayer(sid){const l=HOST.lobby,p=l.players.find(x=>x.sid===sid);if(!p||sid==='P1')return;if(!p.bot)deliver(p.net,{t:'reject',reason:'방장이 방에서 내보냈어요.'});l.players=l.players.filter(x=>x!==p);castLobby()}
export function setMode(m){HOST.lobby.mode=m;castLobby()}
export function setLv(v){HOST.lobby.lv=v;castLobby()} // 봇 실력: 1 초급, 2 중급, 3 고급
export function onPeerMsg(m,from){
 if(!m||typeof m!=='object')return;const G=HOST.G,l=HOST.lobby;if(!l)return;{const p=G&&byNet(from);if(p&&m.t!=='hello')p.ping=now()}
 if(m.t==='p'){const p=G&&byNet(from);if(p)setPos(p,m.d);return}
 if(m.t==='hello'){
  const name=String(m.name||'연구원').slice(0,10);
  if(G&&byNet(from)){const p=byNet(from);if(!p.on){p.on=true;tp(p,p.x,p.z,p.yaw)}HOST.dirty=true;return}
  if(G&&!G.result){const old=Object.values(G.P).find(p=>!p.bot&&p.net!==HOST.net.id&&(!p.on||now()-(p.ping||0)>5000)&&p.own.name===name);
   if(old){old.net=from;old.on=true;tp(old,old.x,old.z,old.yaw)}else deliver(from,{t:'reject',reason:'이미 게임이 진행 중이에요. 끝난 뒤에 다시 들어와 주세요.'});return}
  if(l.players.some(p=>p.net===from))return castLobby();
  if(l.players.length>=20)return deliver(from,{t:'reject',reason:'방이 가득 찼어요. (최대 20명)'});
  l.players.push({sid:'P'+HOST.seq++,net:from,name:uniq(name,l.players),bot:false,rank:clamp(m.rank|0,0,4)});if(!G)castLobby();return}
 const p=G&&byNet(from);if(p&&m.t==='act')act(p.sid,m.a||{})}
export function onPeerLeave(net){const G=HOST.G;
 if(G){const p=byNet(net);if(p){p.on=false;p.offAt=now();HOST.dirty=true;checkMeet()}}
 const l=HOST.lobby;if(l){const n=l.players.length;l.players=l.players.filter(p=>p.net!==net);if(!G&&l.players.length!==n)castLobby()}}
const byNet=net=>Object.values(HOST.G.P).find(p=>p.net===net);
function setPos(p,d){if(!Array.isArray(d)||d.length<4||d.some(v=>!Number.isFinite(v))||p.tpn!==d[4])return;p.x=d[0];p.z=d[1];p.yaw=d[2];p.mv=d[3]}
export const hostPos=d=>{const p=HOST.G?.P.P1;if(p)setPos(p,d)};

/* ---------- 게임 만들기 ---------- */
export const all=()=>Object.values(HOST.G.P);
export const alive=()=>all().filter(p=>p.alive);
export const humans=()=>alive().filter(p=>!p.dop);
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const onF=p=>floorAt(p.x,p.z);
export const free=p=>{const G=HOST.G;return !G.meet&&p.alive&&p.stun<=G.clock&&(p.on||p.bot)};
const cool=()=>S(HOST.G.N<=5?50:HOST.G.N<=9?(HOST.G.fl.length>4?39:26):31);
export function startGame(){
 const l=HOST.lobby,N=l.players.length;if(N<3)return;const fl=l.mode===4?[0,2,4,5]:[0,1,2,3,4,5];
 const G=HOST.G={N,fl,lv:l.lv||1,fi:-1,f:0,clock:0,run:true,end:S(fl.length*200+60),P:{},items:{},bodies:{},slime:[],alerts:[],aseq:0,seq:1,meet:null,meetCd:S(45),fin:null,prev:-1,sealAt:0,eaten:0,morphs:0,roster:[],result:null};
 const D=N<=8?1:N<=14?2:3,dop=new Set(shuffle(l.players.map(p=>p.sid)).slice(0,D));
 l.players.forEach((lp,i)=>{G.roster.push({ci:i,name:lp.name,st:'ok'});
  G.P[lp.sid]={sid:lp.sid,net:lp.net,bot:lp.bot,on:true,rank:lp.rank,own:{ci:i,name:lp.name},look:{ci:i,name:lp.name},dop:dop.has(lp.sid),alive:true,esc:false,fate:'',part:null,ext:false,rest:false,meets:1,cd:{kill:S(50),sabo:S(60)},stun:0,may:null,drip:0,plog:[],ps:0,st:{fix:0,bio:0,kill:0,vote:0,bad:0,rep:0,spray:0},x:0,z:0,yaw:0,mv:0,tpn:0,tp:null,ai:{},seen:{}}});
 floor(0);seatAll();HOST.dirty=true;send()}
function floor(i){const G=HOST.G,P=alive();G.prev=G.fi<0?-1:G.f;G.fi=i;G.f=G.fl[i];G.lit=false;G.devs={};G.rig=null;for(const id in G.sab)mend(id);G.sab={};G.lock=0;setShut(-1);for(const p of P)p.gas=0;
 const n=clamp(Math.round(1.6+P.length*.45),3,6),devs=FI[G.f].filter(x=>x.type==='dev');
 for(const d of shuffle([...devs]).slice(0,n))G.devs[d.id]=0;
 G.bio={need:0,done:0,by:[]};const h=humans(),want=clamp(Math.ceil(P.length/3.5),1,4);if(h.filter(p=>!p.rest).length<Math.min(want,h.length))for(const p of alive())p.rest=false;G.bio.need=Math.max(1,Math.min(want,h.filter(p=>!p.rest).length))}
function seatAll(){const G=HOST.G,P=alive().filter(p=>!p.goo&&(p.on||p.bot)),h=hallC(G.f);P.forEach((p,i)=>{const a=i/P.length*Math.PI*2;let r=5;while(r>3&&blockedAt(h.x+Math.sin(a)*r,h.z+Math.cos(a)*r))r-=.2;tp(p,h.x+Math.sin(a)*r,h.z+Math.cos(a)*r,a)})}
/* ---------- 부서진 설비 ---------- */
// 고장 난 설비의 상태는 G.sab[장치]={t:부서진 때, by:부순 사람}. 누가 부쉈는지는 아무에게도 보내지 않는다
export const broken=(k)=>{const G=HOST.G,id=k+G.f;return G.sab[id]?id:null};
export const cloudAt=(k,x,z)=>{const G=HOST.G,id=broken(k);return !!id&&floorAt(x,z)===G.f&&inCloud(id,k,G.clock-G.sab[id].t,x,z)};
// 사람 눈에 보이는지: 벽뿐 아니라 어둠과 증기도 시야를 가린다
export const see=(ax,az,bx,bz)=>{const G=HOST.G,d=Math.hypot(ax-bx,az-bz);if(!G.lit&&!G.fin&&d>6)return false;if(d>3&&broken('steam')&&(cloudAt('steam',ax,az)||cloudAt('steam',bx,bz)))return false;return los(ax,az,bx,bz)};
function smash(p,I){const G=HOST.G,k=I.type,at=roomName(I.room);G.sab[I.id]={t:G.clock,by:p.sid};p.cd.sabo=G.clock+S(k==='pow'?60:45);p.st.sabo=(p.st.sabo||0)+1;fx('smash',I);spot(p);
 if(k==='pow'){G.lit=false;alertAll('누군가 주 전원기를 부쉈습니다! 전원기를 고쳐야 불이 들어옵니다.','bad')}
 else if(k==='gas')alertAll(`${at}에서 독가스가 새어 나옵니다! 들이마시면 ${CHOKE/1000}초 만에 죽습니다. 밸브를 잠가야 합니다.`,'bad');
 else if(k==='steam')alertAll(`${at}의 증기 배관이 터졌습니다! 앞이 보이지 않습니다.`,'bad');
 else if(k==='com')alertAll('통신이 끊겼습니다! 지도와 CCTV, 비상 회의를 쓸 수 없습니다.','bad');
 else{G.lock=G.clock+LOCK;setShut(G.f);alertAll(`방화문이 모두 닫혔습니다! ${LOCK/1000}초 동안 방에 갇힙니다.`,'bad')}}
function mend(id,msg,k='good'){const G=HOST.G,I=ITEM[id];delete G.sab[id];if(I.type==='lock'){G.lock=0;setShut(-1)}if(msg)alertAll(msg,k);HOST.dirty=true}
function air(dt){const G=HOST.G,c=G.clock;for(const id in G.sab){const k=ITEM[id].type,t=c-G.sab[id].t;if(CLOUD[k]&&t>S(CLOUD[k].end))mend(id,k==='gas'?'독가스 탱크가 비었습니다. 공기가 맑아졌습니다.':'증기가 모두 빠졌습니다.');else if(k==='lock'&&c>=G.lock)mend(id,'방화문이 다시 열렸습니다.')}
 const g=broken('gas'),by=g&&G.sab[g].by;for(const p of alive()){const on=!!g&&!p.duct&&!p.goo&&cloudAt('gas',p.x,p.z),was=p.gas||0;p.inGas=on;p.gas=on?was+dt:Math.max(0,was-dt*.6);
  if(on&&c>(p.cough||0)){p.cough=c+2600+rnd(1600);fx('cough',p)}if(Math.floor(was/1000)!==Math.floor(p.gas/1000))HOST.dirty=true;
  // 도플갱어도 기침은 하지만 죽지는 않는다
  if(p.dop){if(p.gas>=CHOKE&&!p.immune){p.immune=1;botSee.breath(G,p)}p.gas=Math.min(p.gas,CHOKE+500);if(!on)p.immune=0;continue}if(p.gas<CHOKE)continue;if(humans().length<=1){p.gas=CHOKE-1000;continue}
  p.alive=false;p.part=null;p.fate='독가스';const q=G.P[by];if(q)q.st.kill++;G.bodies[p.sid]={id:p.sid,x:+p.x.toFixed(1),z:+p.z.toFixed(1),f:onF(p),ci:p.look.ci,name:p.look.name,t:c,yaw:p.yaw};fx('cough',p);note(p,'독가스를 너무 많이 들이마셨습니다.','bad');judge();if(G.result)return}}
export function tp(p,x,z,yaw){p.x=x;p.z=z;p.yaw=yaw;p.tpn++;p.tp={n:p.tpn,x,z,yaw};p.mv=0;p.duct=false;p.ai.path=null;p.ai.goal=null;p.ai.after=null;HOST.dirty=true}

/* ---------- 기록 ---------- */
export function note(p,m,k=''){p.plog.push({id:++p.ps,t:HOST.G.clock,m,k});if(p.plog.length>40)p.plog.shift();HOST.dirty=true}
function alertAll(m,k=''){const G=HOST.G;G.alerts.push({id:++G.aseq,t:G.clock,m,k});if(G.alerts.length>30)G.alerts.shift();HOST.dirty=true}
// 소리와 동작. 누가 했는지(s)는 그 자리를 볼 수 있는 사람에게만 알려 준다
function fx(k,p,x){const m={t:'fx',k,x:p.x,z:p.z},F=p.sid&&onF(p);for(const q of all())if(!q.bot&&q.on)deliver(q.net,p.sid&&(!q.alive||onF(q)===F&&dist(p,q)<20&&los(p.x,p.z,q.x,q.z))?{...m,s:p.sid,...x}:m)}

/* ---------- 행동 ---------- */
export function act(sid,a){
 const G=HOST.G;if(!G||G.result)return;const p=G.P[sid];if(!p)return;const no=m=>note(p,m,'bad'),T=a.to!==sid?G.P[a.to]:null,I=ITEM[a.item];HOST.dirty=true;
 switch(a.type){
 case 'say':return say(p,a.text);
 case 'vote':if(p.alive&&!p.goo&&G.meet?.stage==='vote'&&G.meet.votes[sid]===undefined&&(a.to==='skip'||T?.alive&&!T.goo)){G.meet.votes[sid]=a.to;checkMeet()}return;
 case 'ready':if(p.alive&&!p.goo&&G.meet?.stage==='talk'){G.meet.ready[sid]=1;checkMeet()}return;
 case 'morph':{const m=p.may;if(G.meet||!p.alive)return;p.may=null;if(!m||m.until<G.clock)return;if(a.yes){p.form={ci:m.ci,name:m.name};change(p,p.form);note(p,`이제 당신은 ${m.name}입니다. 목소리는 바뀌지 않으니 글로 말하세요.`,'good')}return}
 case 'knock':if(p.alive||p.esc||G.meet||(p.cd.knock||0)>G.clock)return;p.cd.knock=G.clock+S(20);return fx('knock',p)}
 if(!free(p))return;
 if(p.duct&&!['vent','form'].includes(a.type))return no('환풍구 안에서는 할 수 없습니다. 먼저 내려가세요.');
 if(p.goo&&!G.fin&&!['eat','vent','stair','smash'].includes(a.type))return no('점액 상태에서는 할 수 없습니다. 먼저 사람을 삼키세요.');
 if(a.type==='form'){if(!p.dop||!p.form||G.fin||p.cd.form>G.clock)return;const own=p.look.ci===p.own.ci,to=own?p.form:p.own;p.cd.form=G.clock+S(20);p.may=null;if(!p.duct)G.slime.push({x:+p.x.toFixed(1),z:+p.z.toFixed(1),f:onF(p),r:.7});change(p,to);return note(p,own?`다시 ${to.name}의 모습이 되었습니다.`:`변신을 풀었습니다. 다시 ${to.name}입니다.`,'good')}
 if(I&&Math.hypot((I.sx??I.x)-p.x,(I.sz??I.z)-p.z)>(I.type==='table'?6:4))return no('장치에서 너무 멀어졌어요.');
 switch(a.type){
 case 'box':if(I?.type!=='box'||I.f!==G.f)return;p.part=I.k;note(p,`${josa(PARTS[I.k].n,'을/를')} 챙겼습니다.`,'good');return;
 case 'drop':p.part=null;return;
 case 'fix':{if(I?.type!=='dev'||G.devs[I.id]!==0)return;if(p.part!==I.k)return no(`${josa(PARTS[I.k].n,'이/가')} 있어야 고칠 수 있어요.`);
  p.part=null;G.devs[I.id]=1;p.st.fix++;fx('fix',p);botSee.fix(G,p,I);const fake=p.dop&&a.fake&&!G.rig;if(fake)G.rig={id:I.id,at:G.clock+S(14+rnd(12))};
  note(p,fake?'고친 척했습니다. 곧 다시 고장 납니다.':`${josa(I.n,'을/를')} 고쳤습니다.`,'good');return check()}
 case 'power':if(I?.type!=='breaker'||I.f!==G.f||G.lit)return;if(broken('pow'))return no('주 전원기가 부서져 있습니다. 전원기부터 고쳐야 합니다.');G.lit=true;p.st.fix++;fx('fix',p);alertAll(`${FN[G.f]} 전원이 들어왔습니다.`,'good');return check();
 case 'bio':{if(I?.type!=='bio'||I.f!==G.f||G.bio.done>=G.bio.need)return;if(!G.lit)return no('전원이 들어와야 인증기가 켜집니다.');if(G.bio.by.includes(sid))return no('이 층에서는 이미 인증했습니다.');if(p.rest&&!p.dop)return no('아래층에서 인증한 사람은 한 층 쉬어야 합니다.');
  if(p.dop||Math.random()<.18){fx('err',p);botSee.bio(G,p,0);return no(p.dop?'생체 반응이 없습니다. 당신은 통과할 수 없습니다.':'인식 오류. 손을 닦고 다시 대 보세요.')}
  G.bio.done++;G.bio.by.push(sid);p.st.bio++;p.rest=true;fx('ok',p);botSee.bio(G,p,1);note(p,'생체 인증을 통과했습니다.','good');return check()}
 case 'stair':if(I?.type!=='stair'||!I.up||I.f!==G.prev)return;return climb(p);
 case 'vent':{if(!p.dop||I?.type!=='vent'||G.fin||Math.hypot(I.x-p.x,I.z-p.z)>2.6)return;const up=!p.duct;fx('vent',p);if(up)spot(p);tp(p,I.x,I.z,p.yaw);p.duct=up;if(!up)spot(p);p.nx=p.x;p.nz=p.z;return}
 case 'log':if(I?.type==='log'&&!p['r'+I.id]){p['r'+I.id]=1;note(p,`기록 장치: 지금까지 삼켜진 사람 ${G.eaten}명, 모습이 바뀐 횟수 ${G.morphs}번.`,'good')}return;
 case 'test':{if(I?.type!=='test'||I.f!==G.f||!T?.alive||T.duct)return;if(G.items[I.id])return no('시약을 이미 다 썼습니다.');if(!G.lit)return no('전원이 필요합니다.');if(Math.hypot(T.x-I.x,T.z-I.z)>7)return no('검사할 사람이 검사기 가까이 있어야 합니다.');
  G.items[I.id]=1;p.ai.known=T.dop?T.look.ci:null;note(p,`검사 결과: ${josa(T.look.name,'은/는')} ${T.dop?'사람이 아닙니다.':'사람입니다.'}`,T.dop?'bad':'good');note(T,`${josa(p.look.name,'이/가')} 당신을 검사했습니다. 결과는 그 사람만 압니다.`);alertAll(`${roomName(I.room)}의 점액 검사기가 사용되었습니다.`);return}
 case 'ext':if(I?.type!=='ext'||G.items[I.id]||p.ext)return;if(p.dop)return no('차가워서 만질 수 없습니다.');G.items[I.id]=1;p.ext=true;note(p,'냉각 소화기를 챙겼습니다. 도플갱어를 잠시 얼릴 수 있습니다.','good');return;
 case 'spray':if(!p.ext||!T?.alive||T.duct||dist(p,T)>6||!los(p.x,p.z,T.x,T.z))return;p.ext=false;fx('spray',p);if(T.dop){T.stun=T.ice=G.clock+S(6);p.st.spray++;note(T,'몸이 얼어붙었습니다.','bad')}else{T.stun=T.ice=G.clock+S(2);note(T,'차가운 거품을 뒤집어썼습니다.','bad')}return;
 case 'esc':if(I?.type!=='exit'||!G.fin||p.dop)return;if(G.fin.open>G.clock)return no('문이 아직 열리는 중입니다.');p.alive=false;p.esc=true;p.fate='탈출';G.fin.esc++;alertAll(`${josa(p.look.name,'이/가')} 탈출했습니다. (${G.fin.esc}/${G.fin.need}명)`,'good');return judge();
 case 'meeting':if(I?.type!=='table'||I.f!==G.f||G.fin)return;if(p.meets<1)return no('비상 회의는 한 사람이 한 번만 열 수 있습니다.');if(broken('com'))return no('통신이 끊겨 사람들을 부를 수 없습니다.');if(G.meetCd>G.clock)return no('아직 비상 회의를 열 수 없습니다.');p.meets--;return startMeet('call',p);
 case 'report':{const b=G.bodies[a.to];if(!b||G.fin||Math.hypot(b.x-p.x,b.z-p.z)>5)return;p.st.rep++;return startMeet('body',p,b)}
 case 'smash':if(!p.dop||G.fin||!SABO.includes(I?.type)||I.f!==G.f||G.sab[I.id])return;if(p.cd.sabo>G.clock)return no('아직 힘이 모이지 않았습니다.');return smash(p,I);
 case 'mend':{if(!SABO.includes(I?.type)||I.f!==G.f||!G.sab[I.id])return;const n=SN[I.type];p.st.fix++;fx('fix',p);if(I.type==='pow')G.lit=true;mend(I.id,`${josa(n,'을/를')} 고쳤습니다.${I.type==='pow'?' 불이 들어옵니다.':''}`);note(p,`${josa(n,'을/를')} 고쳤습니다.`,'good');return check()}
 case 'pounce':return pounce(p,a.yaw);
 case 'kill':case 'eat':return G.fin?pounce(p,a.yaw):kill(p,T,a.type==='eat'&&!G.fin,no);
 }}
// 겉모습 바꾸기. 그 순간을 본 봇은 새 모습이 도플갱어라는 것을 안다
function change(p,to){const G=HOST.G;p.look={ci:to.ci,name:to.name};G.morphs++;if(!p.duct)spot(p)}
// 수상한 순간(변신, 환풍구 드나들기)을 본 봇은 그 모습을 기억한다
function spot(p){const G=HOST.G;for(const q of alive())if(q.bot&&!q.dop&&dist(q,p)<13&&onF(q)===onF(p)&&see(q.x,q.z,p.x,p.z)){q.ai.wit=p.look.ci;q.ai.witT=G.clock}}
function climb(p){const G=HOST.G,d=ITEM['dn'+G.f];tp(p,d.ax,d.az+(Math.random()-.5),d.yaw)}
// 본모습의 기술: 웅크렸다가 앞으로 몸을 던진다. 닿은 사람은 그 자리에서 잡아먹힌다
function pounce(p,yaw){const G=HOST.G;if(!p.dop||!G.fin||p.leap||p.cd.kill>G.clock)return;if(Number.isFinite(yaw))p.yaw=yaw;p.leap={t:G.clock,yaw:p.yaw,d:0,x:p.x,z:p.z};p.cd.kill=G.clock+S(6);p.ai.path=null;p.ai.goal=null;fx('pounce',p,{yaw:p.yaw})}
function leaps(dt){const G=HOST.G,c=G.clock;for(const p of alive()){const L=p.leap;if(!L)continue;const e=c-L.t;if(p.ice>c){p.leap=null;continue}if(e<LEAP.wind)continue;
  if(p.bot){const s=leapAt(e)-L.d;L.d+=s;slide(p,-Math.sin(L.yaw)*s,-Math.cos(L.yaw)*s)}
  // 지난번 확인한 자리부터 지금 자리까지 지나온 길 전체를 본다(기기가 느려 자리가 뛰어도 사람을 뚫고 지나가지 않는다)
  const lx=p.x-L.x,lz=p.z-L.z,ll=lx*lx+lz*lz,gap=q=>{const k=ll?Math.max(0,Math.min(1,((q.x-L.x)*lx+(q.z-L.z)*lz)/ll)):1,x=L.x+lx*k,z=L.z+lz*k;return los(x,z,q.x,q.z)?Math.hypot(q.x-x,q.z-z):9};
  const T=humans().filter(q=>onF(q)===onF(p)&&gap(q)<1.75).sort((a,b)=>gap(a)-gap(b))[0];L.x=p.x;L.z=p.z;if(T){p.leap=null;devour(p,T);continue}
  if(e>LEAP.wind+LEAP.air+(p.bot?0:200)){p.leap=null;p.stun=c+LEAP.miss;HOST.dirty=true}}
 for(const k in G.bodies){const b=G.bodies[k];if(b.eat&&b.eat<=c){delete G.bodies[k];G.slime.push({x:b.x,z:b.z,f:b.f,r:1.5});HOST.dirty=true;judge();if(G.result)return}}}
function devour(p,T){const G=HOST.G,yaw=Math.atan2(-(T.x-p.x),-(T.z-p.z)),end=G.clock+LEAP.bite;T.alive=false;T.part=null;T.fate='잡아먹힘';G.eaten++;p.st.kill++;p.cd.kill=G.clock+S(9);p.stun=p.bite=end;p.yaw=yaw;tp(p,T.x+Math.sin(yaw)*.75,T.z+Math.cos(yaw)*.75,yaw);
 G.bodies[T.sid]={id:T.sid,x:+T.x.toFixed(2),z:+T.z.toFixed(2),f:onF(T),ci:T.look.ci,name:T.look.name,t:G.clock,yaw:yaw+Math.PI,eat:end};fx('maul',p,{v:T.sid,yaw});note(T,'도플갱어에게 잡아먹혔습니다.','bad');HOST.dirty=true}
function kill(p,T,eat,no){const G=HOST.G;
 if(!p.dop||!T?.alive||T.dop||p.cd.kill>G.clock)return;if(dist(p,T)>3.6||!los(p.x,p.z,T.x,T.z))return no('더 가까이 가야 합니다.');
 if(!G.fin&&humans().length<=1)return no('마지막 한 사람입니다. 출구를 열 때까지 살려 두어야 합니다.');
 T.alive=false;T.part=null;p.st.kill++;p.cd.kill=G.clock+(G.fin?S(9):cool()+(eat?S(8):0));
 for(const q of alive())if(q!==p&&!q.dop&&dist(q,T)<13&&onF(q)===onF(T)&&see(q.x,q.z,T.x,T.z)){q.ai.wit=p.look.ci;q.ai.witT=G.clock}
 const s={x:+T.x.toFixed(1),z:+T.z.toFixed(1),f:onF(T)};
 if(eat){G.eaten++;T.fate='삼켜짐';G.slime.push({...s,r:1.3});p.drip=G.clock+S(13);p.dx=T.x;p.dz=T.z;p.stun=G.clock+S(1.6);if(p.goo){p.goo=false;p.cd.kill+=S(20);p.form={ci:T.look.ci,name:T.look.name};change(p,p.form);note(p,`새 껍데기를 얻었습니다. 이제 당신은 ${T.look.name}입니다.`,'good')}else{p.may={ci:T.look.ci,name:T.look.name,until:G.clock+S(16)};if(p.bot)p.ai.morph=Math.random()<.6}fx('eat',T);fx('grab',p,{how:'eat'});note(T,'도플갱어가 당신을 삼켰습니다.','bad')}
 else{T.fate='살해됨';G.bodies[T.sid]={id:T.sid,...s,ci:T.look.ci,name:T.look.name,t:G.clock,yaw:T.yaw};fx('kill',T);fx('grab',p,{how:'kill'});note(T,'도플갱어에게 당했습니다.','bad')}
 judge()}

/* ---------- 층 완료, 탈출, 승패 ---------- */
function check(){const G=HOST.G;if(G.fin||G.result)return;
 if(!G.lit||Object.values(G.devs).some(v=>!v)||G.bio.done<G.bio.need||G.rig)return;
 if(G.fi<G.fl.length-1){floor(G.fi+1);G.sealAt=G.clock+S(50);alertAll(`계단 셔터가 열렸습니다. ${FN[G.f]} ${FT[G.f]}으로 올라가세요. 50초 뒤 이 층은 봉쇄됩니다.`,'good');return}
 const h=humans().length;for(const id in G.sab)mend(id);for(const p of alive())p.gas=0;G.fin={open:G.clock+S(G.N<6?10:15),until:G.clock+S(90),need:Math.max(1,Math.ceil(h*.5)),esc:0};G.end=Math.max(G.end,G.fin.until);G.bodies={};
 for(const p of alive())if(p.dop){if(p.duct){const v=FI[G.f].filter(i=>i.type==='vent').sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];tp(p,v.x,v.z,p.yaw)}p.stun=G.clock+S(4);p.cd.kill=G.clock+S(5);p.may=null}
 alertAll('출구가 열리기 시작했다! 도플갱어가 본모습을 드러낸다. 조금만 버티고 출구로 뛰세요!','bad')}
function judge(){const G=HOST.G;if(G.result||G.fin&&Object.values(G.bodies).some(b=>b.eat>G.clock))return; // 잡아먹는 중에는 끝까지 보여 준다
 const h=humans().length,d=alive().length-h;
 if(!d)return end('human','도플갱어를 모두 찾아냈습니다. 남은 사람들은 무사히 1층으로 올라갔습니다.');
 if(G.fin){const f=G.fin;if(f.esc+h<f.need)return end('dop','남은 사람은 거의 없습니다. 도플갱어가 사람의 얼굴을 하고 바깥세상으로 걸어 나갔습니다.');if(!h||f.until<=G.clock)return f.esc>=f.need?end('human',`${f.esc}명이 탈출했고, 출구가 닫혔습니다. 도플갱어는 지하에 갇혔습니다.`):end('dop','사람들이 나오지 못한 채 출구가 닫히고 있습니다. 마지막으로 빠져나온 것은 사람이 아니었습니다.');return}
 if(!h)return end('none','살아 있는 사람이 없습니다. 출구를 열 사람도 없어, 도플갱어도 지하에 갇혔습니다.')}
function end(win,why){const G=HOST.G;if(G.result)return;G.run=false;G.meet=null;
 const rows=all().map(p=>({sid:p.sid,ci:p.own.ci,name:p.own.name,dop:p.dop,last:p.look.ci!==p.own.ci?p.look.name:null,fate:p.fate||(p.dop?win==='dop'?'탈출':'갇힘':win==='human'&&!G.fin?'생존':'갇힘'),...p.st,win:win==='human'?!p.dop:win==='dop'?p.dop:false})).sort((a,b)=>b.dop-a.dop||b.win-a.win||b.fix+b.bio-a.fix-a.bio);
 G.result={win,why,rows,time:G.clock};HOST.dirty=true;send()}
export function backToLobby(){const G=HOST.G,l=HOST.lobby;if(!G)return;const keep=all().filter(p=>p.bot||p.on).map(p=>({sid:p.sid,net:p.net,name:p.own.name,bot:p.bot,rank:p.rank}));l.players=[...keep,...l.players.filter(p=>!p.bot&&!keep.some(k=>k.net===p.net))].slice(0,20);HOST.G=null;castLobby()}

/* ---------- 대화 ---------- */
// 봇이 대답을 생각하는 동안 들을 수 있는 사람에게 말줄임표를 띄운다
const hears=(p,q)=>{const d=dist(p,q);return d<=16&&onF(p)===onF(q)&&(d<=7||los(p.x,p.z,q.x,q.z))};
export function typing(p){for(const q of all())if(!q.bot&&q.on&&(HOST.G.meet||!q.alive||hears(p,q)))deliver(q.net,{t:'typing',sid:p.sid,name:p.look.name})}
export function say(p,text){const G=HOST.G;if(p.goo&&p.alive)return note(p,'점액 상태에서는 말할 수 없습니다.','bad');if(p.duct&&p.alive&&!G.meet)return note(p,'환풍구 안에서 말하면 들킵니다.','bad');text=String(text||'').replace(/\s+/g,' ').trim().slice(0,120);if(!text)return;
 for(const q of all()){if(!p.alive&&q.alive)continue;if(p.alive&&q.alive&&!G.meet&&!hears(p,q))continue;
  if(q.bot)continue;if(q.on)deliver(q.net,{t:'say',sid:p.sid,ci:p.look.ci,name:p.look.name,text,gh:!p.alive})}if(p.alive&&!p.bot){if(G.meet)botMeetHeard(p,text);heard(p,text)}}

/* ---------- 회의 ---------- */
function startMeet(type,by,b){const G=HOST.G;if(G.meet||G.result||G.fin)return;
 if(b){const r=G.roster.find(r=>r.ci===b.ci);r.st='dead'}
 const here=new Set(alive().map(p=>p.look.ci)),miss=[],back=[];for(const r of G.roster)if(r.st==='miss'&&here.has(r.ci)){r.st='ok';back.push({ci:r.ci,name:r.name})}else if(r.st==='ok'&&!here.has(r.ci)){r.st='miss';miss.push(r.name)}
 for(const p of alive()){p.stun=0;if(!p.goo)p.drip=0;p.may=null;p.gas=0}for(const id in G.sab)if(!['pow','com'].includes(ITEM[id].type))mend(id);G.bodies={};G.run=false;G.prev=-1;seatAll();
 G.meet={type,by:by.look.name,victim:b?.name,ci:b?.ci,room:b&&roomName(roomAt(b.x,b.z)),at:b&&{x:b.x,z:b.z},miss,back,gone:G.roster.filter(r=>r.st==='miss').map(r=>r.name),stage:'talk',until:now()+S(G.N>8?85:70)/SPEED,votes:{},ready:{},id:G.seq++};botMeeting(G);HOST.dirty=true}
function checkMeet(){const G=HOST.G,m=G?.meet;if(!m)return;const V=alive().filter(p=>!p.goo&&(p.bot||p.on)),H=V.filter(p=>!p.bot);if(m.stage==='talk'&&H.length&&H.every(p=>m.ready[p.sid]))m.until=Math.min(m.until,now()+1200);if(m.stage==='vote'&&V.every(p=>m.votes[p.sid]!==undefined))m.until=Math.min(m.until,now()+800);HOST.dirty=true}
function stepMeet(){const G=HOST.G,m=G.meet;if(now()<m.until)return;HOST.dirty=true;
 if(m.stage==='talk'){m.stage='vote';m.until=now()+S(30)/SPEED;return}
 if(m.stage==='vote'){const cnt={};for(const v of Object.values(m.votes))cnt[v]=(cnt[v]||0)+1;const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]);const o=top.length&&top[0][0]!=='skip'&&top[0][1]>(top[1]?.[1]||0)?G.P[top[0][0]]:null;
  for(const [s,v] of Object.entries(m.votes))if(v!=='skip')G.P[v].dop?G.P[s].st.vote++:G.P[s].st.bad++;
  m.res={cnt,out:o?.sid||null,ci:o?.look.ci,name:o?.look.name,dop:o?.dop,goo:!!o&&disguised(o),left:o?.dop?alive().filter(p=>p.dop).length-1:null};m.stage='result';m.until=now()+S(9)/SPEED;botAfter(G);return}
 const o=m.res.out&&G.P[m.res.out];G.meet=null;G.run=true;G.meetCd=G.clock+S(45);for(const p of all()){p.cd.kill=Math.max(p.cd.kill,G.clock+S(22));p.cd.sabo=Math.max(p.cd.sabo,G.clock+S(20))}
 if(o&&disguised(o))return shed(o);
 if(o){o.alive=false;o.fate='격리됨';G.roster.find(r=>r.ci===o.look.ci).st='out';note(o,'투표로 격리되었습니다.','bad');judge()}}

// 변신한 채로 뽑히면 껍데기만 잃고, 검은 점액이 되어 환풍구로 달아난다. 사람을 삼켜야 다시 사람 모습이 된다
const disguised=o=>o.dop&&o.look.ci!==o.own.ci;
function shed(o){const G=HOST.G,name=o.look.name,h=hallC(G.f),v=FI[G.f].filter(i=>i.type==='vent').sort((a,b)=>Math.hypot(b.x-h.x,b.z-h.z)-Math.hypot(a.x-h.x,a.z-h.z))[0];
 G.roster.find(r=>r.ci===o.look.ci).st='out';G.sheds=(G.sheds||0)+1;G.slime.push({x:+o.x.toFixed(1),z:+o.z.toFixed(1),f:G.f,r:1.1});o.goo=true;o.look={ci:-1,name:'검은 점액'};o.form=o.may=o.part=null;o.drip=1e15;tp(o,v.sx,v.sz,o.yaw);o.duct=true;o.nx=o.dx=v.sx;o.nz=o.dz=v.sz;o.cd.kill=Math.max(o.cd.kill,G.clock+S(50));
 note(o,'껍데기를 잃고 환풍구 안으로 달아났습니다. 내려가서 혼자 있는 사람을 삼켜 새 모습을 얻으세요.','bad');alertAll(`${name}의 껍데기만 남았다! 도플갱어는 검은 점액이 되어 달아났다. 혼자 다니지 마세요.`,'bad')}

/* ---------- 매 틱 ---------- */
let seenAt=0;
function tick(){const t=now(),real=Math.min(t-last,3000);last=t;const G=HOST.G;if(!G||G.result)return;
 for(const p of alive())if(!p.bot&&!p.on&&t-p.offAt>65000){p.alive=false;p.fate='떠남';judge();if(G.result)return}
 if(G.meet)stepMeet();
 if(G.run){const dt=real*SPEED;G.clock+=dt;const c=G.clock;
  if(G.fin){if(G.fin.until<=c)judge()}else if(c>=G.end)end('none','시간이 다 되어 시설이 통째로 소각되었습니다. 사람도, 도플갱어도 나오지 못했습니다.');
  if(G.result)return;
  if(G.rig&&G.rig.at<c){G.devs[G.rig.id]=0;botSee.rig(G,G.rig.id);const i=ITEM[G.rig.id];G.rig=null;alertAll(`${roomName(i.room)}의 ${josa(i.n,'이/가')} 다시 고장 났습니다. 누가 고쳤더라?`,'bad')}
  if(G.fin)leaps(dt);if(G.result)return;
  if(!G.fin)air(dt);if(G.result||G.meet)return;
  if(!G.fin&&(G.prev<0||G.sealAt<c))for(const p of alive())if(onF(p)!==G.f)climb(p);
  if(G.prev>=0&&G.sealAt<c){for(const k in G.bodies)if(G.bodies[k].f===G.prev)delete G.bodies[k];G.prev=-1;HOST.dirty=true}
  if(!G.fin&&G.bio.done<G.bio.need){const h=humans(),e=h.filter(p=>!p.rest&&!G.bio.by.includes(p.sid)).length;if(G.bio.done+e<G.bio.need){if(G.bio.done){G.bio.need=G.bio.done+e;check()}else if(h.length){for(const p of h)p.rest=false;G.bio.need=Math.min(G.bio.need,h.length)}HOST.dirty=true}}
  for(const p of alive()){if(p.stun&&p.stun<=c){p.stun=0;HOST.dirty=true}if(p.may&&p.may.until<c){p.may=null;HOST.dirty=true}
   if(p.duct&&Math.hypot(p.x-p.nx,p.z-p.nz)>4.5){p.nx=p.x;p.nz=p.z;fx('duct',p);botSee.duct(G,p)}
   if(!p.duct&&p.drip>c&&Math.hypot(p.x-p.dx,p.z-p.dz)>2.2){p.dx=p.x;p.dz=p.z;G.slime.push({x:+p.x.toFixed(1),z:+p.z.toFixed(1),f:onF(p),r:.32});if(G.slime.length>70)G.slime.shift();HOST.dirty=true}}
  if(c-seenAt>900||seenAt>c){seenAt=c;sight()}
  chatter(G);tickBots(G,dt/1000)}
 if(t-lastBots>110){lastBots=t;const d={};let n=0;for(const p of alive())if(p.bot){d[p.sid]=[+p.x.toFixed(2),+p.z.toFixed(2),+p.yaw.toFixed(2),p.mv,0,...glance(G,p)];n++}if(n){HOST.net.send({t:'b',d});HOST.toMe({t:'b',d})}}
 if(HOST.dirty||t-lastSend>2500)send()}
function sight(){const G=HOST.G,A=alive();for(const a of A){if(!a.bot)continue;const r=roomAt(a.x,a.z);if(r>=0&&ROOMS[r].x0!=null)a.room=r;if(a.duct)continue;const V=[];for(const b of A)if(a!==b&&!b.duct&&dist(a,b)<11&&see(a.x,a.z,b.x,b.z)){a.seen[b.look.ci]={r:roomAt(b.x,b.z),t:G.clock,name:b.look.name,x:b.x,z:b.z};V.push(b)}botSee.crowd(G,a,V)}}

/* ---------- 각자에게 보낼 화면 정보 ---------- */
function send(){const G=HOST.G,t=now();if(t-lastSend<140&&!G.result)return;lastSend=t;HOST.dirty=false;const m=G.meet,A=alive();
 const pub={clock:G.clock,run:G.run,speed:SPEED,end:G.end,fl:G.fl,fi:G.fi,f:G.f,prev:G.prev,sealAt:G.sealAt,lit:G.lit,devs:G.devs,sab:Object.fromEntries(Object.entries(G.sab).map(([k,v])=>[k,v.t])),lock:G.lock||0,bio:{need:G.bio.need,done:G.bio.done},items:G.items,bodies:G.bodies,slime:G.slime,fin:G.fin,alerts:G.alerts.slice(-6),meetCd:G.meetCd,roster:G.roster.map(r=>r.st==='miss'?{...r,st:'ok'}:r),
  players:all().map(p=>({sid:p.sid,net:p.net,name:p.look.name,ci:p.look.ci,on:p.on||p.bot,v:p.alive?1:0,esc:p.esc,m:G.fin&&p.dop&&p.alive?1:0,s:p.goo&&!G.fin?1:0,d:p.duct?1:0,ice:p.ice>G.clock?1:0})),
  meet:m?{id:m.id,type:m.type,by:m.by,victim:m.victim,ci:m.ci,room:m.room,stage:m.stage,left:Math.max(0,m.until-t),voted:Object.keys(m.votes),res:m.res}:null,result:G.result};
 const H=A.filter(p=>!p.dop).length;
 for(const p of all()){if(p.bot||!p.on)continue;const k=p.dop||!p.alive;
  deliver(p.net,{t:'state',pub,me:{sid:p.sid,dop:p.dop,alive:p.alive,esc:p.esc,fate:p.fate,name:p.look.name,ci:p.look.ci,own:p.own.name,goo:!!p.goo&&!G.fin,part:p.part,ext:p.ext,rest:p.rest,scan:G.bio.by.includes(p.sid),meets:p.meets,cd:p.cd,stun:p.stun,bite:p.bite||0,gas:p.gas||0,ice:p.ice>G.clock,may:p.may,form:p.form?(q=>({...q,gone:G.roster.find(r=>r.ci===q.ci).st!=='ok'}))(p.look.ci===p.own.ci?p.form:p.own):null,duct:!!p.duct,tp:p.tp,mates:k?all().filter(q=>q.dop&&q!==p).map(q=>q.sid):[],hum:k?H:null,log:p.plog.slice(-20),st:p.st}})}}

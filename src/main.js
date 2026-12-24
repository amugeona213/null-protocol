import * as THREE from 'three';
import {$,$$,Q,DEV,esc,fmt,rid,codeOf,clamp,josa,rnd,RANKS,rankOf,COLORS,GLYPHS,QUICK,INTRO,LOGS} from './data.js';
import {CW,FN,FS,FT,ROOMS,FI,ITEM,PARTS,SABO,SN,inCloud,cloudR,setShut,FLOORS,DUCT,grid,GW,org,hallC,floorAt,roomName,los,slide,slideDuct,blockedAt,near} from './map.js';
import {World,makeAgent,makeMonster,makeSlime,makeBody,animBody,animAgent,freeAgent,DUCT_EYE} from './world.js';
import {Net} from './net.js';
import {voiceSetup,startMic,stopMic,releaseMic,micOn,micLevel,mix,setVoice,getVoice} from './voice.js';
import {HOST,initLobby,addBot,removePlayer,setMode,setLv,setSide,stageBody,onPeerMsg,onPeerLeave,hostPos,startGame,backToLobby,CHOKE,LOCK,LEAP,leapAt,act as hostAct} from './host.js';
import {initAudio,audio,sfx,setVol,getVol} from './audio.js';
import {music,sting,startMusic,setMus,getMus,musicState} from './music.js';
import {ROLES,TONE,TONES} from './roles.js';
import {EVENTS} from './events.js';
import {tut,startTut,tutTick,tutView,endTut} from './tutor.js';
import {GAMES} from './games.js';
import {ic,mask} from './icons.js';
import {an,after,pop,tap,shake,flash,cascade,burst,fly,count,stampIn,tilt,SPRING} from './motion.js';
import {drawScreen,fitScreen,moveHandheld,dressHandheld} from './handheld.js';

/* ---------- 상태 ---------- */
let touch=matchMedia('(pointer:coarse)').matches||!!Q.get('touch');
let net,isHost=false,hostNet=null,L=null,S=null,P=null,ME=null,mySid=null,recvAt=0,world,screen='home',err='',panel=null,saved=false;
const H0=hallC(0),me={x:H0.x,z:H0.z+5,yaw:0,pitch:-.03,mv:false,tpn:-1};
const ag=new Map(); // sid -> 다른 사람의 3D 모습
let think=null,lastSay=null,bubbles={},chatLog=[],alertSeen=0,logSeen=0,meetSeen=0,fSeen=-1,wasLit=true,wasFin=false,wasAlive=true,wasDuct=false,wasLock=false,flick=0;
const PROF=Object.assign({name:'',xp:0,games:0,wins:0},(()=>{try{return JSON.parse(localStorage.getItem('np_profile')||'{}')}catch(e){return {}}})());
const saveProf=()=>{try{localStorage.setItem('np_profile',JSON.stringify(PROF))}catch(e){}};
let sens=+(localStorage.getItem('np_sens')||1),big=+(localStorage.getItem('np_big')||1),padOn=localStorage.getItem('np_pad')==='1';
// 이 층의 이상 현상인지. 회의 중에는 멈춘다
const ev=k=>!!P?.ev&&P.ev.k===k&&!P.meet&&myF()===P.f;
const litNow=()=>P.lit&&!(P.ev?.dark>clock());
const clock=()=>P?P.clock+(P.run?(performance.now()-recvAt)*(P.speed||1):0):0;
const inGame=()=>!!P&&!P.result;
const pl=sid=>P?.players.find(p=>p.sid===sid);
const myF=()=>floorAt(me.x,me.z);
// 지금 층에서 고장 난 설비의 id (없으면 null), 가스나 증기 속인지
const down=k=>P&&P.sab?.[k+P.f]!=null?k+P.f:null,noCom=()=>!!down('com')&&!P.fin,inFog=k=>{const id=down(k);return !!id&&!P.meet&&!ME.duct&&inCloud(id,k,clock()-P.sab[id],me.x,me.z)};
const act=a=>{sendPos(true);if(isHost)hostAct(mySid,a);else net.send({t:'act',a},hostNet)};
// 내용이 바뀔 때만, 그리고 누르고 있지 않을 때만 다시 그린다
const held=new Map();
addEventListener('pointerdown',e=>{if(e.target.closest?.('button,input,label'))held.set(e.pointerId,e.target);if(!Q.get('touch'))setTouch(e.pointerType!=='mouse')},true);
for(const t of ['pointerup','pointercancel'])addEventListener(t,e=>setTimeout(()=>{if(held.delete(e.pointerId))render()},0),true);addEventListener('blur',()=>held.clear());
const pressed=e=>{for(const t of held.values())if(e.contains(t))return true;return false};
// 남은 시간의 숫자만 바뀐 것은 다시 그리지 않는다 (숫자는 loop에서 고친다). 그래야 움직이던 것이 끊기지 않는다
const still=h=>h.replace(/(<(?:span|b) data-(?:exp|meet)[^>]*>)[^<]*/g,'$1');
const html=(s,h)=>{const e=typeof s==='string'?$(s):s;if(!e)return;const k=still(h);if(e._h!==k&&(!e._h||!pressed(e))){e._h=k;const t=e.scrollTop;e.innerHTML=h;e.scrollTop=t}};
const cd=(t,pre='',post='')=>`<span data-exp="${t}">${pre}${Math.max(0,Math.ceil((t-clock())/1000))}${post}</span>`;
const av=p=>`<i class="av" style="--c:${COLORS[p.ci%20]};font-style:normal">${GLYPHS[p.ci%10]}</i>`;
const rng=(id,n,i,a,b,st,v,o)=>`<label class="sl"><span>${ic(i)}${n}</span><input type="range" id="${id}" min="${a}" max="${b}" step="${st}" value="${v}" style="--v:${(v-a)/(b-a)*100}%"><output>${o}</output></label>`;
// 계급과 다음 계급까지의 경험치
const xpBar=(x,plus=0)=>{const w=rankOf(x),a=RANKS[w],b=RANKS[w+1],q=v=>b?Math.max(0,Math.min(100,(v-a.xp)/(b.xp-a.xp)*100)):100;return `<div class="xp"><b>${ic('star')}${a.k}</b><span>${b?`${b.k}까지 ${b.xp-x}`:'가장 높은 계급'}</span><i><u class="nw" style="width:${q(x)}%"></u><u style="width:${q(x-plus)}%"></u></i></div>`};

/* ---------- 네트워크 메시지 ---------- */
function onMsg(m,from){
 if(!m||typeof m!=='object')return;
 if(m.t==='p'){if(isHost)onPeerMsg(m,from);const p=P?.players.find(x=>x.net===from),a=p&&ag.get(p.sid);if(a&&Array.isArray(m.d)&&m.d.slice(0,4).every(Number.isFinite))move(a,m.d);return}
 if(isHost&&from!==net.id)return onPeerMsg(m,from);
 if(!isHost){if(!hostNet&&(m.t==='lobby'||m.t==='state')){hostNet=from;found()}if(m.t==='bye'&&from===hostNet)return fail('방장이 방을 닫아서 게임이 끝났어요.');if(from!==hostNet&&m.t!=='reject')return}
 if(m.t==='b'){if(m.d.mob&&P?.ev&&world.clues.mob)world.clues.to=m.d.mob;for(const s in m.d){const a=ag.get(s);if(a)move(a,m.d[s])}}
 else if(m.t==='lobby'){const n0=L&&screen==='lobby'?L.players.length:99;L=m.lobby;mySid=m.you;if(P){P=ME=S=null;reset()}screen='lobby';render();if(L.players.length>n0){const e=$$('.pl>div')[L.players.length-1];pop(e,.6);flash(e,'rgba(143,224,138,.4)')}}
 else if(m.t==='reject'){if((L||P)&&from!==hostNet)return;fail(m.reason)}
 else if(m.t==='state')onState(m);
 else if(m.t==='say')onSay(m);
 else if(m.t==='typing'){think={n:m.name,until:performance.now()+3200};if(!P?.meet)bubbles[m.sid]={t:'· · ·',until:think.until};drawChat()}
 else if(m.t==='fx'){if(m.s)motion(m);const d=Math.hypot(m.x-me.x,m.z-me.z),v=clamp(1-d/(m.k==='kill'||m.k==='eat'?15:m.k==='pounce'||m.k==='maul'?26:18),0,1);if(m.k==='knock'&&v>0)flick=performance.now()+900;if(v>0&&(d<6||!ev('silence')))sfx[m.k==='pounce'?'lunge':m.k]?.(v)}}
// 한 번 하고 끝나는 동작: 덮치기, 물어뜯기, 기침, 죽이기
const ACT={pounce:1.7,bite:2.5,cough:1.2,kill:.8,eat:1.7};let leap=null,bitten=null,selfM=null;
function motion(m){const k=m.k==='maul'?'bite':m.k==='grab'?m.how:m.k,n=performance.now();if(!ACT[k])return;const a=ag.get(m.s);if(a){a.act={k,at:n};if(m.yaw!=null)a.yaw=m.yaw}
 if(k==='pounce'&&m.s===mySid)leap={at:n,yaw:m.yaw};if(k==='bite'){if(m.v===mySid)bitten={at:n,by:m.s};if(m.s===mySid)leap={at:n,yaw:m.yaw,bite:1}}}
const actOf=a=>{if(!a.act)return null;const t=(performance.now()-a.act.at)/1000*(P?.speed||1);if(t>ACT[a.act.k]){a.act=null;return null}return {k:a.act.k,t}};
function reset(){evSeen='';was=null;ready={};wind=1;tired=false;leap=bitten=null;clearAgents();closePanel();html('#meet','');$('#meet').classList.remove('on');logSeen=alertSeen=meetSeen=0;fSeen=-1;chatLog=[];saved=false;wasLit=true;wasFin=false;wasAlive=true;wasLock=wasDuct=world.duct=false;world.slime.clear();world.sk='';world.bodies.clear();world.bk={};world.eye=false}
const move=(a,d)=>{if(Math.hypot(d[0]-a.x,d[1]-a.z)>5)a.g.position.set(d[0],0,d[1]);a.x=d[0];a.z=d[1];a.yaw=d[2];a.mv=d[3]|0;a.pit=Number.isFinite(d[5])?clamp(d[5],-1.35,1.35):0;a.off=Number.isFinite(d[6])?d[6]:null}; // d: x, z, 몸 방향, 움직임, 순간 이동 번호, 위아래 시선, (봇만) 고개를 돌린 각도
function clearAgents(){for(const a of ag.values())freeAgent(a.g);ag.clear();$('#tags').innerHTML='';for(const k in tags)delete tags[k]}
// 모습(ci)이 바뀌거나 본모습을 드러내면 3D 모델을 바꾼다
function ensureAgent(sid,ci,mon,goo){let a=ag.get(sid);const k=mon?'m':goo?'g':ci;if(!a){a={x:H0.x,z:H0.z,yaw:0,mv:false};ag.set(sid,a)}if(a.k!==k){const o=a.g,g=mon?makeMonster():goo?makeSlime():makeAgent(ci);g.rotation.order='YXZ';if(o){g.position.copy(o.position);g.rotation.y=o.rotation.y;freeAgent(o)}else g.position.set(a.x,0,a.z);world.s.add(g);a.g=g;a.k=k}return a}
function onState(m){
 const first=!P;S=m;P=m.pub;ME=m.me;mySid=ME.sid;recvAt=performance.now();
 if(first){screen='game';reset();P.players.forEach((p,i)=>{if(p.sid!==mySid){const a=ensureAgent(p.sid,p.ci),t=i/P.players.length*6.283,h=hallC(P.f);move(a,[h.x+Math.sin(t)*5,h.z+Math.cos(t)*5,t,0])}})}
 const gray=P.ev?.k==='uniform'&&!P.meet&&ME.alive;for(const p of P.players)if(p.sid!==mySid){const a=ensureAgent(p.sid,!p.v&&ME.alive?8:gray?8:p.ci,p.m,p.s||p.d);a.on=p.on;a.s=p.s;a.d=p.d;a.v=p.v;a.esc=p.esc;a.ice=p.ice}
 if(ME.tp&&ME.tp.n!==me.tpn){Object.assign(me,{tpn:ME.tp.n,x:ME.tp.x,z:ME.tp.z,yaw:ME.tp.yaw,pitch:-.05,mv:false});sendPos(true)}
 {const k=(P.lock||0)>P.clock&&!P.meet;setShut(k?P.f:-1);if(k&&!wasLock&&!first)sfx.slam();wasLock=k}
 if(ME.duct!==wasDuct){wasDuct=ME.duct;if(ME.duct)closePanel()}world.duct=ME.duct&&ME.alive;
 world.eye=ME.dop||!ME.alive;world.noTorch=ME.dop&&(!!P.fin||ME.goo)&&!ME.duct;
 for(const a of P.alerts)if(a.id>alertSeen){alertSeen=a.id;if(!first&&a.k!=='ev')feed(a.m,a.k,a.k==='bad'?5600:5000)}
 for(const l of ME.log)if(l.id>logSeen){logSeen=l.id;if(!first){feed(l.m,'me '+l.k,4200);l.k==='good'?sfx.ok():l.k==='bad'?sfx.bad():sfx.note()}}
 if(P.f!==fSeen){if(fSeen>=0)sfx.phase();fSeen=P.f}
 {const l=litNow();if(!l&&wasLit&&!first)sfx.dark();wasLit=l}
 {const k=P.ev?.k||'';if(k!==evSeen){evSeen=k;if(k){const e=EVENTS[k],b=$('#evb');b.innerHTML=`${ic(e.i)}<div><small>이상 현상</small><h3>${e.n}</h3><p>${e.t}</p></div>`;b.classList.remove('on');void b.offsetWidth;b.classList.add('on');if(!P.meet)sfx.creak(),sfx.phase()}}}
 if(P.fin&&!wasFin){closePanel();sfx.roar();flick=performance.now()+1600}wasFin=!!P.fin;
 if(!ME.alive&&wasAlive){closePanel();if(!ME.esc){$('#fx').classList.add('hit');setTimeout(()=>$('#fx').classList.remove('hit'),120)}deadAt=performance.now()+(bitten?LEAP.bite:0)}wasAlive=ME.alive;if(panel?.can)missionGone();
 if(P.meet){if(P.meet.id!==meetSeen){meetSeen=P.meet.id;closePanel();chatLog=[];html('#ml','');if(!sting('body',P.meet.type==='body'?1:.55))sfx.meet();unlock()}P.meet.end=performance.now()+P.meet.left}
 if(first&&!P.result&&P.clock<9000&&!P.tut){open('role');sfx.alarm()}
 if(P.result&&!saved){saved=true;closePanel();unlock();const r=P.result.rows.find(r=>r.sid===mySid);PROF.last=10+(r.win?40:0)+Math.min(30,r.fix*4+r.bio*5+r.vote*8+r.kill*5+(r.fate==='탈출'&&!r.dop?15:0));PROF.old=PROF.xp;PROF.xp+=PROF.last;PROF.games++;if(r.win)PROF.wins++;saveProf();screen='result';if(!sting(r.win?'win':'lose'))r.win?sfx.phase():sfx.alarm();render();return showResult(r.win)}
 render()}
// 결과: 이긴 쪽, 까닭, 경험치, 사람들 차례로 하나씩 보여 준다
function showResult(win){const R=$('.res');if(!R)return;const m=R.querySelector('.mask');an(m,[{opacity:0,transform:'perspective(600px) rotateY(-95deg) scale(.8)'},{opacity:1,transform:'perspective(600px) rotateY(16deg) scale(1.05)',offset:.65},{opacity:1,transform:'none'}],520);after(530,()=>tilt(R));
 cascade(R.querySelectorAll('.rh h1,.rh p'),{gap:110,delay:260});if(win)after(480,()=>burst(m,'#f0c069',16));cascade(R.querySelectorAll('.xpw'),{delay:720});
 const u=R.querySelectorAll('.xpw u'),nw=u[0],od=u[1];an(nw,[{width:od.style.width},{width:nw.style.width}],800,{delay:900,fill:'backwards',easing:'cubic-bezier(.65,0,.35,1)'});after(900,()=>count(R.querySelector('.gain'),PROF.last,800,'+'));const up=R.querySelector('.up');if(up){an(up,[{opacity:0},{opacity:1}],200,{delay:1700,fill:'backwards'});after(1700,()=>{pop(R.querySelector('.xp b'),1.4);burst(up,'#f0c069',14);sfx.ok()})}
 cascade(R.querySelectorAll('.rows>*'),{gap:26,y:8,ms:200,delay:1050})}
function onSay(m){
 if(think?.n===m.name)think=null;
 if(m.sid&&!m.gh)talk={sid:m.sid,until:performance.now()+Math.max(4500,m.text.length*170)};if(m.sid&&m.sid!==mySid){lastSay=m.sid;bubbles[m.sid]={t:m.text,until:performance.now()+Math.max(4500,m.text.length*170)};sfx.msg()}
 chatLog.push({n:m.name+(m.gh?' (유령)':''),c:m.gh?'#7d8a94':COLORS[m.ci%20],x:m.text,at:performance.now()});if(chatLog.length>60)chatLog.shift();drawChat()}
function feed(t,k='',ms=4500){const f=$('#feed');if([...f.children].some(x=>x.textContent===t))return;const d=document.createElement('div'),bad=/\bbad\b/.test(k),good=/\bgood\b/.test(k);d.className=k;d.innerHTML=(bad?ic('warn'):good?ic('check'):'')+'<span></span>';d.lastChild.textContent=t;f.append(d);while(f.children.length>3)f.firstChild.remove();an(d,[{opacity:0,transform:'translateY(-10px) scale(.96)'},{opacity:1,transform:'none'}],200,{easing:SPRING});if(bad||good)pop(d.firstChild,2.2);if(bad)after(120,()=>shake(d,.6));setTimeout(()=>{const m=an(d,[{opacity:1},{opacity:0,transform:'translateY(-6px)'}],160,{easing:'ease-in'});m?m.onfinish=()=>d.remove():d.remove()},ms)}
function fail(t){err=t;found();net?.close();releaseMic();net=null;isHost=false;hostNet=null;L=P=ME=S=null;clearInterval(helloIv);clearAgents();closePanel();$('#meet').classList.remove('on');screen='home';unlock();render()}

/* ---------- 방 만들기 / 들어가기 ---------- */
let helloIv,lostIv,joinArg;
const hi=()=>{if(!isHost&&!hostNet&&net?.id)net.send({t:'hello',name:joinArg[2],rank:rankOf(PROF.xp)})};
function newNet(){const x=new Net();x.hostId=()=>hostNet;x.on('msg',(m,f)=>x===net&&onMsg(m,f));x.on('join',()=>x===net&&hi());x.on('leave',id=>{if(x!==net)return;if(isHost)onPeerLeave(id);else if(id===hostNet)lost()});return x}
// 방장과 끊기면(전화가 오거나 앱을 바꾼 경우 등) 저절로 다시 붙는다
function lost(){if(!L&&!P)return fail('방장과 연결이 끊겼어요.');hostNet=null;const t0=Date.now();let n=0;$('#lost').hidden=false;hi();clearInterval(lostIv);
 lostIv=setInterval(async()=>{const t=Date.now()-t0;if(hostNet||!net)return found();if(t>60000){found();return fail('방장과 연결이 끊겼어요. 방 코드로 다시 들어가 보세요.')}
  if(t>8000+n*16000){n++;const old=net;old.close();const x=net=newNet();try{await x.connect(joinArg[0],joinArg[1])}catch(e){return}}hi()},2000)}
const found=()=>{clearInterval(lostIv);$('#lost').hidden=true};
addEventListener('pagehide',()=>{if(isHost)net?.send({t:'bye'})});
async function begin(code,host,local,after){
 initAudio();const n=($('#nm')?.value??PROF.name).trim().slice(0,10);if(!n){err='이름을 먼저 적어 주세요.';render();oops('#nm');return}
 PROF.name=n;saveProf();err='';screen='wait';render();
 isHost=host;hostNet=null;joinArg=[code,local,n];const my=net=newNet();
 try{await net.connect(code,local)}catch(e){console.error(e);return fail('연결을 시작하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.')}
 if(host){initLobby(net,code,n,rankOf(PROF.xp),m=>onMsg(m,net.id));HOST.lobby.lv=soloLv;HOST.lobby.side=soloSide;hostNet=net.id;L={code,mode:6,lv:soloLv,side:soloSide,players:[{sid:'P1',name:n,bot:false,rank:rankOf(PROF.xp)}]};mySid='P1';screen='lobby';after?.();render()}
 else{hi();clearInterval(helloIv);const t0=Date.now();helloIv=setInterval(()=>{if(net!==my||L||P)return clearInterval(helloIv);if(Date.now()-t0>35000)return fail('방을 찾지 못했어요. 방 코드가 맞는지, 방장이 방을 열어 두었는지 확인해 주세요. 회사·학교 인터넷에서는 막힐 수 있어요.');hi()},3000)}}
const invite=()=>location.origin+location.pathname+'?room='+L.code+(net.local?'&local=1':'')+(Q.get('relay')?'&relay='+encodeURIComponent(Q.get('relay')):'');

/* ---------- 큰 화면들 ---------- */
let deadAt=0;
function render(){
 const s=$('#screen'),show=screen!=='game';s.classList.toggle('on',show);$('#hud').hidden=screen!=='game';$('#tags').hidden=screen==='home'||screen==='wait'||screen==='result';
 if(screen==='home')html(s,homeHtml());
 else if(screen==='wait')html(s,`<div class="home"><div><h1>연결하는 중</h1><div class="wait"><i></i><p class="sub">다른 사람의 컴퓨터를 찾고 있어요. 길면 30초쯤 걸립니다.</p></div><button class="b" data-a="leave">취소</button></div></div>`);
 else if(screen==='lobby')html(s,lobbyHtml());
 else if(screen==='result')html(s,resultHtml());
 else s._h=null;
 if(P&&screen==='game'){hud();meetUI()}if(panel)drawPanel();
 if(L&&screen==='lobby'&&world){const N=Math.max(L.players.length,6);L.players.forEach((p,i)=>{const a=ensureAgent(p.sid,i),t=2.6+i/N*3.6;a.on=true;a.v=1;a.name=p.name;move(a,[H0.x+Math.sin(t)*4,H0.z+Math.cos(t)*4,t,0])});for(const [k,a] of ag)if(!L.players.some(p=>p.sid===k)){freeAgent(a.g);ag.delete(k);tags[k]?.remove();delete tags[k]}}}
function homeHtml(){const c=(Q.get('room')||'').toUpperCase();
 return `<div class="home"><div><h1>NULL<span>PROTOCOL</span></h1><p class="sub">연구시설에서 도플갱어가 탈출했다. 지하 5층에서 1층까지, 고치고 의심하며 올라가라.</p>${err?`<div class="err">${esc(err)}</div>`:''}
 <div class="box"><label>내 이름<input id="nm" maxlength="10" value="${esc(PROF.name)}" placeholder="10자까지" autocomplete="off"></label>
 ${c?`<button class="b main big" data-a="join" data-v="${esc(c)}">${esc(c.slice(0,3)+' '+c.slice(3))} 방에 들어가기</button>`:''}
 <button class="b ${c?'line':'main big'}" data-a="create">친구들과 할 방 만들기</button>
 ${c?'':`<div class="join"><input id="jc" maxlength="300" value="${esc(joinTxt)}" placeholder="받은 방 코드" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="방 코드"><button class="b" data-a="join">들어가기</button></div>`}
 <div class="alone"><button class="b" data-a="bots">혼자서 봇과 게임하기</button></div></div>
 <button class="tutb" data-a="tut" data-v="hum">${ic('star')}<span><b>튜토리얼</b><small>처음이라면 여기서 배우세요. 5분이면 됩니다</small></span>${ic('go')}</button>
 <div class="foot"><button data-a="how">${ic('help')}게임 방법</button><button data-a="set">${ic('gear')}설정</button><button data-a="classic">${ic('log')}예전 규칙</button></div>${PROF.games?`<div class="me">${xpBar(PROF.xp)}<p>${PROF.games}판 가운데 ${PROF.wins}번 이겼습니다</p></div>`:''}</div></div>`}
// 방 코드는 두 덩이로 끊어 보여 준다. 부르고 받아 적기 쉽다
const codeHtml=c=>`<span>${esc(c.slice(0,3))}</span><span>${esc(c.slice(3))}</span>`;
const ro=w=>{const c=(w.charCodeAt(w.length-1)-0xac00)%28;return w+(c>0&&c!==8?'으로':'로')};
const sidePick=(v,k='')=>`<div class="pick ${k}" role="group" aria-label="맡을 쪽">${[['','아무거나'],['hum','연구원'],['dop','도플갱어']].map(([i,n])=>`<button class="${v===i?'on':''}" data-a="side" data-v="${i}">${n}</button>`).join('')}</div>`;
let joinTxt='',soloSide=localStorage.getItem('np_side')||'';
const LVN=['','초급','중급','고급'],LVD=['','느낌대로 움직이고 투표합니다. 처음 하는 사람에게 알맞습니다.','본 것을 기억해 의심하고, 도플갱어는 환풍구로 다니며 목격자를 피합니다.','거짓말을 가려내고 뭉쳐 다닙니다. 도플갱어는 알리바이를 만들고 의심을 떠넘깁니다.'];
const lvPick=v=>`<div><h3>봇 실력</h3><div class="pick">${[1,2,3].map(i=>`<button class="${v===i?'on':''}" data-a="lv" data-v="${i}">${LVN[i]}</button>`).join('')}</div><p class="mut" style="margin-top:6px">${LVD[v]}</p></div>`;
let soloLv=+(localStorage.getItem('np_lv')||1);
function lobbyHtml(){const n=L.players.length;
 return `<div class="lob"><div><div class="cd"><div><p class="mut">방 코드</p><div class="code">${codeHtml(L.code)}</div></div><button class="b" data-a="copy">${ic('copy')}초대 링크 복사</button></div>
 <div><h3>모인 사람 ${n}명</h3><div class="pl ${n>4?'two':''}">${L.players.map((p,i)=>`<div data-sid="${p.sid}">${av({ci:i})}<b>${esc(p.name)}</b>${p.bot?'':ic('mic')}<small>${p.sid===mySid?'나':p.bot?'봇':RANKS[p.rank].k}${p.sid==='P1'&&p.sid!==mySid?', 방장':''}</small>${isHost&&p.sid!=='P1'?`<button data-a="kick" data-v="${p.sid}" aria-label="${esc(p.name)} 내보내기" title="내보내기">${ic('x')}</button>`:''}</div>`).join('')}${isHost&&n<20?`<button class="add" data-a="bot">${ic('plus')}봇 추가</button>`:''}</div><p class="mut" style="margin-top:8px">이 가운데 <b class="rd">${n<=8?1:n<=14?2:3}명</b>이 도플갱어가 됩니다.</p></div>
 ${L.players.filter(p=>!p.bot).length>1?`<div class="vs"><button class="b line mk" data-a="mic">${ic('mic')}<b>음성 켜기</b></button><p class="mut"></p></div>`:''}
 ${isHost?`<div><h3>올라갈 층</h3><div class="pick">${[[6,'6개 층 전부','약 15분'],[4,'짧게 4개 층','약 10분']].map(([m,t,u])=>`<button class="${L.mode===m?'on':''}" data-a="mode" data-v="${m}">${t} <small>${u}</small></button>`).join('')}</div></div>${lvPick(L.lv||1)}${L.players.filter(p=>!p.bot).length===1?`<div><h3>내가 맡을 쪽</h3>${sidePick(L.side||'')}</div>`:''}
 <div class="sp"></div><button class="b main big" data-a="start" ${n<3?'disabled':''}>${n<3?`시작하려면 ${3-n}명이 더 필요해요`:'게임 시작'}</button>`:`<div class="wait"><i></i><p>방장이 시작하기를 기다리는 중입니다.<br><span class="mut">${L.mode===4?'짧은 게임(4개 층)':'6개 층 전부'}, 봇 실력 ${LVN[L.lv||1]}</span></p></div><div class="sp"></div>`}
 <div class="foot"><button data-a="how">${ic('help')}게임 방법</button><button data-a="set">${ic('gear')}설정</button><button data-a="leave">${ic('leave')}나가기</button></div></div></div>`}
function resultHtml(){const R=P.result,r=R.rows.find(r=>r.sid===mySid),o=rankOf(PROF.old||0),w=rankOf(PROF.xp);
 return `<div class="res ${R.win==='human'?'ok':''}"><div><div class="rh">${mask(COLORS[r.ci%20],r.dop)}<div><h1>${R.win==='human'?'연구원 승리':R.win==='dop'?'도플갱어 승리':'아무도 나오지 못했다'}</h1>
 <p>${R.why}</p><p class="mine"><b>${r.win?'이겼습니다.':'졌습니다.'}</b> 나는 ${r.dop?'도플갱어':'연구원'}였습니다.</p></div></div>
 <div class="xpw">${xpBar(PROF.xp,w>o?PROF.xp-RANKS[w].xp:PROF.last)}<p>경험치 <b class="gain">+${PROF.last}</b>${w>o?` <b class="up">${josa(RANKS[w].k,'으로/로')} 올랐습니다!</b>`:''}</p></div>
 <div class="rows"><div class="hd"><span>사람</span><span>결말</span><span>고친 장치</span><span>생체 인증</span><span>해친 사람</span><span>맞힌 투표</span></div>${[1,0].map(d=>{const G=R.rows.filter(x=>!!x.dop===!!d);return !G.length?'':`<p class="gp">${d?'도플갱어':'연구원'} ${G.length}명</p>`+G.map(x=>`<div class="${x.sid===mySid?'win':''} ${x.dop?'dop':''}"><span class="nm">${av(x)}<b>${esc(x.name)}</b>${x.sid===mySid?'<em class="i">나</em>':''}${x.role?`<small>${ROLES[x.role].n}${x.help?`, 유령으로 ${x.help}번 도움`:''}</small>`:''}${x.last?`<small>마지막 모습 ${esc(x.last)}</small>`:''}</span><span class="ft">${x.fate}</span><span data-l="장치">${x.fix}</span><span data-l="인증">${x.bio}</span><span data-l="해침">${x.kill||0}</span><span data-l="투표">${x.vote||0}</span></div>`).join('')}).join('')}</div>
 <div class="row">${isHost?(only()?'<button class="b main big" data-a="fresh">한 판 더</button><button class="b line" data-a="again">대기실로</button>':'<button class="b main big" data-a="again">대기실로 돌아가기</button>'):'<p>방장이 대기실로 돌아가면 이어서 할 수 있어요.</p>'}<button class="b line" data-a="leave">나가기</button></div></div></div>`}

/* ---------- 지금 할 일 ---------- */
let todo=null;
const broken=()=>Object.keys(P.devs).filter(k=>!P.devs[k]).map(k=>ITEM[k]);
function nextGoal(){
 const f=myF(),c=clock(),nr=(t,ok)=>near(f,t,me.x,me.z,ok);
 if(ME.esc)return {t:'탈출했습니다. 남은 사람들을 지켜보세요.'};if(!ME.alive){if(ME.dop||P.fin)return {t:'당신은 유령입니다. 벽 너머로 끝까지 지켜볼 수 있습니다.'};const L=[...SABO.filter(k=>k!=='lock').map(down).filter(Boolean).map(i=>ITEM[i]),...broken()].sort((x,y)=>(SABO.includes(y.type)-SABO.includes(x.type))||Math.hypot(x.x-me.x,x.z-me.z)-Math.hypot(y.x-me.x,y.z-me.z)),w=Math.ceil(((ME.cd.help||0)-c)/1000);return !L.length?{t:'유령도 미션을 도울 수 있습니다. 지금은 고칠 것이 없습니다.'}:w>0?{t:`${w}초 뒤에 다시 미션을 도울 수 있습니다. 다음은 ${L[0].n||SN[L[0].type]}입니다.`,i:L[0]}:{t:`유령의 힘으로 ${josa(L[0].n||SN[L[0].type],'을/를')} 고쳐 산 사람들을 도우세요. 부품은 필요 없습니다.`,i:L[0]}}
 if(P.fin){if(ME.dop)return {t:`탈출하려는 사람을 막으세요. ${P.fin.need}명이 나가면 집니다.`};const e=nr('exit');return P.fin.open>c?{t:`출구가 열릴 때까지 ${Math.ceil((P.fin.open-c)/1000)}초 버티세요!`,i:e}:{t:'출구로 뛰어 탈출하세요!',i:e}}
 if(ME.duct)return {t:'환풍구 안입니다. 빠르게 움직일 수 있지만, 기어가는 소리가 아래로 들립니다. 주황색 구멍으로 내려가세요.'};
 if(ME.goo&&f!==P.prev)return {t:ME.cd.kill>c?'숨어서 기다리세요. 곧 사람을 삼킬 수 있습니다.':'혼자 있는 사람을 삼켜 새 모습을 얻으세요.'};
 if(f===P.prev)return {t:`계단으로 올라가세요. ${Math.max(0,Math.ceil((P.sealAt-c)/1000))}초 뒤 봉쇄됩니다.`,i:ITEM['up'+f]};
 if(inFog('gas'))return {t:'독가스입니다! 가스가 없는 곳으로 나가세요!'};
 if(down('pow'))return {t:`부서진 주 전원기를 고치세요. (${ROOMS[ITEM['pow'+f].room].n})`,i:ITEM['pow'+f]};
 if(noCom())return {t:`통신이 끊겼습니다. 통신 중계기를 고치세요. (${ROOMS[ITEM['com'+f].room].n})`,i:ITEM['com'+f]};
 if(!P.lit)return {t:'차단기를 올려 이 층의 전원을 켜세요.',i:ITEM['br'+f]};
 const b=broken();if(ME.part!=null){const d=nr('dev',i=>i.k===ME.part&&P.devs[i.id]===0);if(d)return {t:`${josa(PARTS[ME.part].n,'으로/로')} ${josa(d.n,'을/를')} 고치세요.`,i:d}}
 const own=!ME.dop&&!ME.rest&&!ME.scan&&P.bio.done<P.bio.need;
 if(b.length){if(ME.role==='engineer'&&!ME.used&&!ME.dop){const d=b.sort((x,y)=>Math.hypot(x.x-me.x,x.z-me.z)-Math.hypot(y.x-me.x,y.z-me.z))[0];return {t:`설계자의 솜씨로 ${josa(d.n,'을/를')} 부품 없이 고칠 수 있습니다.`,i:d}}const d=b.sort((x,y)=>Math.hypot(x.x-me.x,x.z-me.z)-Math.hypot(y.x-me.x,y.z-me.z))[0];return {t:`${josa(PARTS[d.k].n,'을/를')} 찾아 ${josa(d.n,'을/를')} 고치세요.`,i:nr('box',i=>i.k===d.k||ME.role==='pioneer'&&!ME.dop)}}
 if(own)return {t:'중앙 홀에서 생체 인증을 하세요.',i:ITEM['bio'+f]};
 if(P.bio.done<P.bio.need)return {t:ME.dop?'당신은 인증할 수 없습니다. 사람이 인증하게 만드세요.':'다른 사람이 생체 인증을 하도록 지켜 주세요.',i:ITEM['bio'+f]};
 return {t:'계단이 곧 열립니다.'}}
const WARN={pow:'주 전원기 고장',gas:'독가스 새는 중',steam:'증기 배관 터짐',com:'통신 두절',lock:'방화문 닫힘'};
// 바뀐 순간에만 움직인다. 처음 볼 때와 회의 뒤에는 조용히 시작한다
let was=null,ready={};
const noDigits=t=>t.replace(/\d+/g,'');
function moves(){
 const D=Object.values(P.devs).filter(Boolean).length,n={f:P.f,fi:P.fi,lit:P.lit,dev:D,bio:P.bio.done,esc:P.fin?.esc||0,part:ME.part,ext:ME.ext,fix:ME.st.fix,my:ME.st.bio,todo:noDigits(todo.t),meet:!!P.meet,alive:ME.alive},o=was;was=n;
 const cell=i=>()=>$$('#tl .sys div')[i],hit=(i,c)=>{const e=cell(i)();pop(e);flash(e,c);burst(e?.querySelector('.ico'),c,8,24)};
 if(!o||n.meet||o.meet||o.alive!==n.alive)return;
 if(o.fi!==n.fi){const e=$('#tl .lift .on');an(e,[{transform:'translateX(-104%)'},{transform:'translateX(-40%) scaleX(1.5)',offset:.45},{transform:'translateX(4%) scaleX(.92)',offset:.8},{transform:'none'}],420);return}
 if(o.f!==n.f)return;
 const G='rgba(143,224,138,.6)';if(n.lit&&!o.lit)hit(0,G);
 if(n.dev>o.dev)n.fix>o.fix?fly(ic('wrench'),'#8fe08a',cell(1),()=>hit(1,G)):hit(1,G);
 if(n.bio>o.bio)n.my>o.my?fly(ic('print'),'#8fe08a',cell(2),()=>hit(2,G)):hit(2,G);
 if(n.esc>o.esc)hit(0,G);
 const got=()=>{const e=$('#tr .part');pop(e);flash(e)};if(n.part!=null&&n.part!==o.part)fly('',PARTS[n.part].c,()=>$('#tr .part'),got);if(n.ext&&!o.ext)fly('','#3f7fd1',()=>[...$$('#tr .part')].pop(),got);
 if(n.todo!==o.todo&&n.part===o.part)flash($('#tr .todo'),'rgba(217,169,78,.42)',900)}
// 기다리던 능력을 다시 쓸 수 있게 되면 버튼이 튀어 알려 준다
function readies(){const n={};for(const e of $$(touch?'#tb .pw':'#keys .pw')){const k=noDigits(e.textContent).replace(/초|가능/g,'').trim(),on=touch?!e.disabled:e.classList.contains('on');n[k]=on;if(on&&ready[k]===false){pop(e,1.2);flash(e,'rgba(255,190,170,.6)')}}ready=n}
function hud(){
 const cell=(i,l,v,k)=>`<div class="${k}">${ic(i)}<b>${v}</b><span>${l}</span></div>`,c=clock(),fin=P.fin,D=Object.values(P.devs),df=D.filter(Boolean).length;todo=nextGoal();{const v=tutView();tutCard(v);if(v)todo={t:v.t,i:v.i}}const E=P.ev,evl=E&&!P.meet?{purge:E.over?'시간을 놓침':cd(E.until,'','초 안에 끝내기'),rollcall:E.done?'점호 끝':`홀에 ${E.n}/${E.need}명, ${cd(E.until,'','초')}`,radiation:ROOMS[E.room]?.n,reserve:`${E.n}/2 고침`,blackout:E.dark>c?'정전 중':''}[E.k]:'';
 html('#tl',fin?`<div class="ph"><span>1층 탈출</span><b data-exp="${fin.open>c?fin.open:fin.until}" data-f="m">${fmt((fin.open>c?fin.open:fin.until)-c)}</b></div><div class="lbl"><span>${fin.open>c?'출구가 열리는 중':'출구가 닫히기까지'}</span></div><div class="sys">${cell('leave','탈출한 사람',`${fin.esc}<s>/${fin.need}명</s>`,'ok')}</div>`
  :`<div class="ph"><span>${FT[P.f]}</span><b data-exp="${P.end}" data-f="m">${fmt(P.end-c)}</b></div><div class="lift">${P.fl.map((f,i)=>`<i class="${i<P.fi?'done':i===P.fi?'on':''}">${FS[f]}</i>`).join('')}</div><div class="sys">${cell('bolt','전원',P.lit?'켜짐':'꺼짐',P.lit?'ok':'no')}${cell('wrench','고친 장치',`${df}<s>/${D.length}</s>`,df>=D.length?'ok':'')}${cell('print','생체 인증',`${P.bio.done}<s>/${P.bio.need}</s>`,P.bio.done>=P.bio.need?'ok':'')}</div>${P.meet?'':SABO.filter(down).map(k=>`<div class="warn">${WARN[k]}${k==='lock'?` (${cd(P.lock,'','초')})`:k==='pow'||k==='com'?'':`: ${ROOMS[ITEM[down(k)].room].n}`}</div>`).join('')}${E&&!P.meet?`<div class="evl">${ic(EVENTS[E.k].i)}<b>${EVENTS[E.k].n}</b>${evl?`<span>${evl}</span>`:''}</div>`:''}`);
 const kills=ME.dop&&ME.alive,du=ME.duct;
 const life=ME.dop&&ME.alive&&!fin&&!ME.goo&&!tut()?`<p class="k life ${ME.name!==ME.own?'on':''}">${ME.name!==ME.own?'변신 중: 들켜도 한 번 더 삽니다':'본래 모습: 투표로 뽑히면 끝'}</p>`:'';
 html('#tr',`<h3 class="${ME.dop&&ME.alive?'dp':''}">${ic(ME.dop?'eat':ME.alive?'person':ME.esc?'leave':'eye')}${ME.alive?ME.dop?'도플갱어':'연구원':ME.esc?'탈출':'유령'}${ME.role&&ME.alive?`<em>${ROLES[ME.role].n}</em>`:''}</h3><p class="${ME.dop?'k':''}">${!ME.alive?esc(ME.fate):ME.dop?`지금 모습: ${esc(ME.name)}${ME.name!==ME.own?` (원래 ${esc(ME.own)})`:''} · 남은 사람 ${ME.hum}명${!P.fin&&ME.hum<=2?' <b style="color:#ff9d8c">다 죽으면 출구를 열 사람이 없습니다!</b>':''}`:ROLES[ME.role]?.t||'사람 사이에 도플갱어가 숨어 있습니다.'}</p>${life}${evTired()}${ME.part!=null&&ME.alive?`<p class="part" style="--c:${PARTS[ME.part].c}">손에 든 것: ${PARTS[ME.part].n}</p>`:''}${ME.ext&&ME.alive?'<p class="part" style="--c:#3f7fd1">냉각 소화기</p>':''}<div class="todo">${ic('go')}<span>${todo.t}</span></div>`);
 const mb=ME.may&&ME.may.until>c?`<div class="o"><b>${esc(ME.may.name)}</b>의 모습을 빼앗을 수 있습니다. (${cd(ME.may.until,'','초')})<span class="mut"><br>빼앗으면 지금 모습인 ${josa(esc(ME.name),'은/는')} ${ME.name===ME.own?'숨겨지고, 나중에 변신을 풀 수 있습니다':'버려집니다'}.</span><br><b class="lf">변신해 두면 투표로 들켜도 한 번 더 삽니다.</b>${ME.eye?.n?`<br><b class="wt">${ic('eye')} 지금 ${ME.eye.n}명이 볼 수 있습니다!</b>`:''}<div class="row"><button class="b main" data-a="morph" data-v="1">${touch?'':'<kbd>C</kbd> '}변신하기</button><button class="b line" data-a="morph" data-v="">그대로 있기</button></div></div>`:'';html('#offer',P.meet?'':mb||ghostBox());eyeUI();
 const pb=(k,key,n,t,off,i)=>touch?`<button class="pw" data-a="${k}" ${t>c||off?'disabled':''}>${t>c?'':ic(i||k)}${n}${t>c?`<br><span data-exp="${t}">0초</span>`:''}</button>`:`<span class="pw ${t>c||off?'':'on'}"><kbd>${key}</kbd>${n} ${t>c?cd(t,'','초'):''}</span>`,busy=ME.cd.kill;
 const pw=!ME.alive?(ME.esc?'':pb('knock','Q','두드리기',ME.cd.knock||0)+pb('visit','C','사람 보기',0,0,'eye')):kills?(ME.goo||du?'':pb('kill','Q',fin?'덮치기':'죽이기',busy))+(fin?'':(du?'':pb('eat','F','삼키기',busy))+(touch?'':`<span class="pw ${ME.cd.sabo>c?'':'on'}">설비 부수기 ${ME.cd.sabo>c?cd(ME.cd.sabo,'','초'):'가능'}</span>`)+(ME.form&&!mb?pb('form','C',ME.name===ME.own?'다시 변신':'변신 풀기',ME.cd.form||0):'')):ME.ext&&fin?pb('spray','Q','소화기',0):'',RO=ROLES[ME.role],sk=ME.alive&&!fin&&!du&&!ME.goo&&RO?.a&&!(ME.role==='guardian'&&ME.used)?pb('skill','G',RO.a,ME.cd.skill||0,0,RO.i):'';
 const go=ME.alive||!ME.esc,kk=(key,n,on)=>`<span class="${on?'on':''}"><kbd>${key}</kbd>${n}</span>`,tk=(a,n,on,off)=>`<button data-a="${a}" class="${on?'on':''}" ${off?'disabled':''}>${ic(a)}${n}</button>`;
 if(!touch)html('#keys',(pw||sk?`<div class="pws">${sk}${pw}</div>`:'')+`<div class="ks">${go?kk('Shift','뛰기',keys.ShiftLeft||keys.ShiftRight):''}${canPad()?kk('R','단말기',padOn):''}${kk('Tab','수첩')}${kk('M','지도')}${kk('T','말하기')}${kk('V',micOn()?'마이크 켜짐':'마이크',micOn())}</div>`);
 if(touch)html('#tb',`<div class="pws">${sk}${pw}</div><div class="ar"><button data-a="run" class="rn ${runOn?'on':''}" aria-pressed="${runOn}">${ic('run')}뛰기</button><button class="act" data-a="act" id="ab">가까이 가세요</button></div>${tk('pad','단말기',padOn&&canPad(),!canPad())}${tk('note','수첩')}${tk('map','지도')}${tk('talk','말하기')}${tk('mic',micOn()?'켜짐':'음성',micOn())}`);
 const d=$('#down'),gone=!ME.alive&&performance.now()-deadAt<6500&&performance.now()>=deadAt&&!P.meet,ice=ME.alive&&ME.stun>c&&P.fin&&(ME.ice||c<P.fin.until-85000);d.className=gone||ice?(ME.esc||ice?'on q':'on'):'';html(d,gone?(ME.esc?'<div><h2>탈출했습니다</h2><p>바깥 공기가 느껴집니다.</p></div>':`<div><h2>${ME.fate==='격리됨'?'투표로 격리되었습니다':ME.fate==='잡아먹힘'?'도플갱어에게 잡아먹혔습니다':ME.fate==='독가스'?'독가스에 쓰러졌습니다':ME.fate==='삼켜짐'?'도플갱어에게 삼켜졌습니다':ME.fate==='떠남'?'시설을 떠났습니다':'살해당했습니다'}</h2><p>${ME.dop?'이제 유령이 되어 끝까지 지켜볼 수 있습니다.':'이제 유령입니다. 고장 난 장치를 고쳐 산 사람들을 도울 수 있습니다.'}</p></div>`):ice?`<div><h2>${!ME.ice?'본모습을 드러내는 중':'얼어붙었습니다'}</h2></div>`:'');moves();readies()}
/* ---------- 죽은 뒤 ---------- */
// 살아 있는 사람이 봇뿐이면 빨리 감거나, 나 혼자 하던 판이면 바로 새 판을 시작할 수 있다
let freshAt=0;const only=()=>isHost&&!tut()&&P.players.every(p=>p.sid===mySid||!p.net||!p.on),sure=()=>performance.now()<freshAt;
const ffBtns=k=>{const [n,of]=P.ff.split('/'),one=of==='1',K=x=>touch?'':`<kbd>${x}</kbd> `;return `<button class="b main ${ME.ff?'on':''}" data-a="ff">${k?K('F'):''}${P.ffon?'원래 빠르기로':ME.ff&&!one?`기다리는 중 ${n}/${of}`:'빨리 감기'}${!P.ffon&&!ME.ff&&!one?` ${n}/${of}`:''}</button>${only()?`<button class="b line ${sure()?'sure':''}" data-a="fresh">${k?K('N'):''}${sure()?'한 번 더 누르면 시작':'새 판 시작'}</button>`:''}`};
const ghostBox=()=>ME.alive||!P.ff||P.result?'':`<div class="o gb"><b>${P.ffon?'5배 빠르게 보는 중입니다':'살아 있는 사람은 봇뿐입니다'}</b>${P.ffon||P.ff.endsWith('/1')?'':'<br><span class="mut">모두 누르면 빨라집니다.</span>'}<div class="row">${ffBtns(1)}</div></div>`;
// 다음 산 사람 곁으로 옮겨 가서 지켜본다
let visitI=0;function visit(){if(!inGame()||ME.alive||ME.esc||P.meet||panel)return;const L=P.players.filter(p=>p.sid!==mySid&&p.v&&!p.esc&&ag.get(p.sid)&&!p.d);if(!L.length)return;const p=L[visitI++%L.length],a=ag.get(p.sid);let x=a.x,z=a.z;for(const d of [2.6,1.8,1]){const X=a.x+Math.sin(a.yaw)*d,Z=a.z+Math.cos(a.yaw)*d;if(los(a.x,a.z,X,Z)){x=X;z=Z;break}}Object.assign(me,{x,z,yaw:a.yaw,pitch:-.05});sendPos(true);sfx.click();feed(`${p.name} 곁으로 왔습니다.`,'me',1600)}
/* ---------- 보는 눈 ---------- */
// 도플갱어가 무언가 하려는 순간에만, 지금 몇 명이 볼 수 있는지 조준점 위에 띄운다
function eyeUI(){const e=ME.eye,k=!P.meet&&ME.alive&&e&&!panel&&!ME.may&&(e.t||aim?.i&&(aim.i.type==='vent'||SABO.includes(aim.i.type)&&!down(aim.i.type)));html('#eye',k?`<span class="${e.n?'bad':'ok'}">${ic('eye')}${e.n?`${e.n}명이 볼 수 있습니다`:'지금 보는 사람이 없습니다'}</span>`:'')}
// 숨이 찰 때(산소 부족)와 몸이 느려졌을 때
const evTired=()=>ME.alive&&ME.slow?`<p class="slow">${ev('cold')?'몸이 얼어 느려졌습니다':'몸이 무겁습니다'}</p>`:ev('thin')&&ME.alive&&!ME.duct?`<p class="air"><i style="width:${Math.round(wind*100)}%"></i><span>${tired?'숨이 찹니다. 잠시 걸으세요':'숨'}</span></p>`:'';
// 튜토리얼 안내
function tutCard(v){const e=$('#tut');e.classList.toggle('on',!!v);if(!v)return;html(e,`<div class="th"><b>${v.t}</b><span>${v.n}/${v.m}</span></div><p>${v.done?`${ic('check')} 잘했습니다!`:v.d}</p>${v.last?`<div class="row">${v.kind==='hum'?'<button class="b main" data-a="tut" data-v="dop">도플갱어 편 배우기</button>':'<button class="b main" data-a="solo">봇과 게임하기</button>'}<button class="b line" data-a="leave">처음 화면으로</button></div>`:`<div class="bar"><u style="width:${v.n/v.m*100}%"></u></div><button class="sk" data-a="leave">그만하기</button>`}`);e.classList.toggle('ok',v.done);if(v.last&&!e._l){e._l=1;unlock()}if(!v.last)e._l=0}
function drawChat(){
 if(P?.meet){const m=$('#ml');html(m,(chatLog.map(l=>`<div><b style="color:${['#2d4f8f','#30343a','#5e6b2d','#7a5539','#a3324f','#1f7a6b'].includes(l.c)?({'#2d4f8f':'#7f9fdc','#30343a':'#a9b0b8','#5e6b2d':'#a5b566','#7a5539':'#c79a76','#a3324f':'#dd7390','#1f7a6b':'#5fc0ae'})[l.c]:l.c}">${esc(l.n)}</b>${esc(l.x)}</div>`).join('')||'<p class="mut">먼저 말을 꺼내 보세요. 누가 어디에 있었는지부터 맞춰 보면 좋아요. 이름을 부르며 물어보면 그 사람이 대답합니다.</p>')+(think&&think.until>performance.now()?`<div class="mut">${josa(esc(think.n),'이/가')} 생각하는 중...</div>`:''));m.scrollTop=1e6}
 const now=performance.now();html('#log',chatLog.filter(l=>now-l.at<14000||chatting).slice(-6).map(l=>`<div><b>${esc(l.n)}</b>${esc(l.x)}</div>`).join(''))}


/* ---------- 회의 ---------- */
let myVote=null,readyId=0;
function meetUI(){
 const m=P.meet,el=$('#meet');el.classList.toggle('on',!!m);el.dataset.stage=m?.stage||'';$('#hud').hidden=!!m;if(!m){myVote=null;el._k=null;return}
 if(!el._k){el._k=1;an(el,[{transform:innerWidth<=620&&innerHeight>innerWidth?'translateY(60px)':'translateX(60px)',opacity:0},{transform:'none',opacity:1}],220);after(90,()=>{pop($('#mh h2'),1.4);cascade($$('#mh p,#ml,#mv,#mf'),{gap:40})});el.innerHTML=`<div id="mh"></div><div id="ml"></div><div id="mv"></div><div id="vn"></div><form id="mf"><button type="button" class="b line mk" data-a="mic" aria-label="음성 켜고 끄기" title="음성 켜고 끄기${touch?'':' (V)'}">${ic('mic')}</button><input id="mi" maxlength="120" autocomplete="off" placeholder="모두에게 말하기 (예: 누구 봤어요?)"><button class="b">보내기</button></form>`;drawChat()}
 if(el._g!==m.stage){el._g=m.stage;if(m.stage==='vote')after(0,()=>cascade($$('#mv .g button'),{gap:18,y:8,ms:160}))}const why=m.type==='body'?`${josa(esc(m.by),'이/가')} ${m.room}에서 ${esc(m.victim)}의 시체를 발견했습니다.`:`${josa(esc(m.by),'이/가')} 비상 회의를 열었습니다.`;
 if(m.stage==='result'){const r=m.res,fresh=el._r!==m.id;el._r=m.id;
  html('#mh','<h2>투표 결과</h2>');html('#mv',`<div class="stamp ${r.out&&r.dop&&!r.goo?'ok':''}">${r.goo?`${esc(r.name)}, 껍데기만 남았다<br>본체는 달아났다!`:r.out?`${esc(r.name)} 격리<br>${r.dop?'도플갱어였다!':'사람이었다'}`:'아무도 격리하지 않음'}</div><p class="mut" style="padding-bottom:10px">${Object.entries(r.cnt).sort((a,b)=>b[1]-a[1]).map(([s,n])=>`${s==='skip'?'건너뛰기':esc(pl(s)?.name)} ${n}표`).join(', ')||'투표한 사람이 없습니다'}.${r.goo?' 도플갱어가 검은 점액이 되어 환풍구로 달아났습니다. 사람을 삼키기 전에는 사람 모습으로 돌아오지 못합니다.':''}${r.out&&r.dop&&!r.goo&&r.left?` 아직 도플갱어가 ${r.left}명 남았습니다.`:''}${r.out&&!r.dop?' 도플갱어는 아직 우리 사이에 있습니다.':''}</p>`);
  // 도장을 먼저 찍고, 설명은 그 뒤에 보여 준다
  if(fresh){stampIn($('#mv .stamp'),()=>{sfx.slam();shake(el,.5);navigator.vibrate?.(30)});cascade($$('#mv p'),{delay:560})}return}
 const gh=!ME.alive||ME.goo;el.classList.toggle('goo',!!ME.goo);
 html('#mh',`<h2>${m.type==='body'?'시체 발견':'비상 회의'}</h2><p>${why}</p><i class="tbar"><u></u></i><div class="tm"><b data-meet>${fmt(m.end-performance.now())}</b> ${gh?ME.goo?'점액 상태라 지켜볼 수만 있습니다':P.ff?`<span class="sp"></span>${ffBtns(1)}`:'유령은 지켜볼 수만 있습니다':m.stage==='talk'?`<span>${m.soon?'곧 투표로 넘어갑니다. 할 말이 있으면 지금 하세요':'이야기할 시간'}</span><span class="sp"></span><button class="b line" data-a="ready" ${readyId===m.id?'disabled':''}>투표로 넘어가기${m.rdy?.[1]>1?` ${m.rdy[0]}/${m.rdy[1]}`:''}</button>`:`<span>도플갱어라고 생각하는 사람에게 투표하세요${ME.role==='judge'?' (내 표는 두 표)':''}</span>`}</div>`);
 html('#mv',m.stage==='talk'||gh?'':`<div class="g ${myVote?'done':''}">${P.players.filter(p=>p.sid!==mySid&&p.v&&!p.s&&p.on).map(p=>`<button class="${myVote===p.sid?'on':''}" data-a="vote" data-v="${p.sid}" ${myVote?'disabled':''}>${av(p)}<b>${esc(p.name)}</b>${m.voted.includes(p.sid)?`<em>${ic('check')}투표함</em>`:''}</button>`).join('')}<button class="sk ${myVote==='skip'?'on':''}" data-a="vote" data-v="skip" ${myVote?'disabled':''}>건너뛰기</button></div>`)}

/* ---------- 창 ---------- */
let stopGame=null,openAt=0;
function open(k,o={}){stopGame?.();stopGame=null;panel={k,...o};unlock();held.clear();sfx.click();$('#panel').innerHTML='';$('#panel')._h=null;openAt=performance.now();drawPanel();const e=$('#panel');e.classList.add('on');if(!['note','map','cctv','game'].includes(k)&&o.move!==false){e.classList.add('fresh');after(k==='role'?1100:420,()=>e.classList.remove('fresh'))}if(k==='role')tilt(e.firstChild)}
function closePanel(){if(!panel)return;stopGame?.();stopGame=null;panel=null;$('#panel').classList.remove('on','fresh');$('#panel').innerHTML='';$('#panel')._h=null}
const shut=`<button class="x" data-a="close" aria-label="닫기">${ic('x')}</button>`;
const frame=(t,b,{x=true,k='',tabs='',i=''}={})=>`<div class="card ${k}" role="dialog" aria-label="${t.replace(/<[^>]*>/g,'').trim()}"><header>${i?ic(i):''}<h2>${t}</h2>${x?shut:''}</header>${tabs}<div class="bd">${b}</div>${x?'<button class="b shut" data-a="close">닫기</button>':''}</div>`;
const tabsOf=(p,L)=>`<div class="tabs">${L.map(([k,n])=>`<button class="${p.tab===k?'on':''}" data-a="ptab" data-v="${k}">${n}</button>`).join('')}</div>`;
// 미션 창: 고치는 기계의 앞판
function missionPanel(p,el){const g=GAMES[p.g],I=ITEM[p.item],nm=I?(I.n||SN[I.type]||{breaker:'차단기함',bio:'생체 인증기',exit:'출구 인증기'}[I.type]||''):'';
 html(el,`<div class="card mach m-${p.g}" role="dialog" aria-label="${g.t}"><header><i class="led"></i><div><h2>${g.t}</h2>${nm?`<p>${nm}${I.room!=null?', '+ROOMS[I.room].n:''}</p>`:''}</div>${shut}</header><div class="lcd"><span>${g.d}</span><b></b></div><div class="bd"><div class="mg"></div></div></div>`);
 const card=el.firstChild,L=el.querySelector('.lcd span'),S=el.querySelector('.lcd b');let tm;
 const ui={say:(t,k='')=>{L.textContent=t;L.parentNode.className='lcd '+k},step:(n,m)=>{S.innerHTML=Array.from({length:m},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('');if(n>(S._n||0))pop(S.children[n-1],3);S._n=n},bad:(t,back)=>{ui.say(t,'bad');L.insertAdjacentHTML('afterbegin',ic('warn'));pop(L.firstChild,2.4);shake(card);flash(card,'rgba(226,65,45,.3)',420);navigator.vibrate?.(35);clearTimeout(tm);tm=setTimeout(()=>{if(back&&L.textContent===t)ui.say(back);else L.parentNode.classList.remove('bad')},1300)}};
 stopGame=g.run(el.querySelector('.mg'),()=>{if(p.won)return;p.won=1;sfx.ok();clearTimeout(tm);ui.say(p.g==='smash'?'부서졌습니다':'정상으로 돌아왔습니다','ok');if(p.g==='palm')ui.say('다 읽었습니다','ok');if(p.g==='order')ui.say('전원이 들어옵니다','ok');card.classList.add('won');navigator.vibrate?.([12,40,12]);pop(card,.35);burst(card.querySelector('.led'),'#8fe08a',10,34);pop(card.querySelector('.lcd'),.4);after(300,()=>an(card,[{opacity:1,transform:'none'},{opacity:0,transform:'scale(.94)'}],130,{easing:'ease-in',fill:'forwards'}));setTimeout(()=>{if(panel!==p)return;closePanel();p.fin();relock()},430)},ui)}
function playGame(g,item,fin){open('game',{g,item,fin,can:1})}
// 하는 동안 남이 먼저 끝냈거나 전원이 나가면, 헛수고하지 않게 알리고 닫는다
function missionGone(){const p=panel;if(!p?.can||p.won)return;const i=ITEM[p.item],x=ME.alive&&aimText({i}),off=ME.alive?!x||x[0].includes('<em>')||p.g==='smash'&&down(i.type)===i.id:i.type==='dev'?P.devs[i.id]!==0:down(i.type)!==i.id;if(!off)return;const t=x?x[0].replace(/<[^>]*>/g,''):'정상';closePanel();sfx.nope();feed(/정상$|완료$/.test(t)?'다른 사람이 먼저 끝냈습니다.':`작업이 멈췄습니다: ${t}`,'me bad',3200);relock()}
function setBody(h){const p=$('#panel'),o=p.querySelector('.bd'),t=o?.scrollTop||0;html(p,h);const n=p.querySelector('.bd');if(n&&t)n.scrollTop=t}
const HOW={base:()=>`<p>${INTRO.slice(0,3).join(' ')}</p><ol><li><b>한 층씩 고치며 올라가세요.</b> 차단기를 올려 전원을 켜고, 부품을 찾아 고장 난 장치를 고치고, 중앙 홀에서 생체 인증을 하면 위층 계단이 열립니다.</li><li><b>우리 중 누군가는 도플갱어입니다.</b> 혼자 있는 사람을 죽여 시체를 남기거나, 통째로 삼켜 그 모습을 빼앗습니다. 삼킨 자리에는 검은 점액이 남습니다.</li><li><b>믿었던 사람도 다시 의심하세요.</b> 도플갱어가 모습을 바꾸면 쓰던 모습은 사라지고, 변신을 풀면 다시 나타납니다. 누가 사라졌는지, 언제 당했는지는 아무도 알려 주지 않습니다. 회의에 모인 얼굴을 보고 직접 추리하세요. 천장에서 소리가 나면 누군가 환풍구를 지나가는 중입니다.</li><li><b>단서를 찾으세요.</b> 시체에서 이어지는 <b>발자국</b>은 범인이 달아난 쪽을, <b>찢어진 옷 조각</b>은 범인의 옷 색을 알려 줍니다. 중앙 홀 벽의 <b>출입 기록기</b>에는 어떤 색 옷이 언제 어느 방에 들어갔는지 남습니다. 환풍구로 드나들면 남지 않습니다.</li><li><b>도플갱어는 생체 인증을 통과하지 못합니다.</b> 하지만 사람도 가끔 인식 오류가 나고, 인증한 사람은 한 층을 쉬어야 합니다.</li><li><b>시체를 보면 신고하세요.</b> 모두 모여 이야기하고, 투표로 한 명을 격리합니다. 격리된 사람은 돌아오지 못합니다. 죽은 연구원은 <b>유령이 되어 고장 난 장치를 고치며</b> 산 사람들을 돕습니다. 하지만 <b>변신한 도플갱어를 뽑으면 껍데기만 남고</b>, 본체는 검은 점액이 되어 달아납니다. 다른 사람을 삼키기 전까지는 사람인 척할 수 없으니 뭉쳐 다니세요.</li><li><b>1층 출구가 열리면 도플갱어가 본모습을 드러냅니다.</b> 정해진 수만큼 탈출하면 연구원이 이기고, 막아 내면 도플갱어가 혼자 빠져나갑니다. 본모습은 <b>웅크렸다가 앞으로 몸을 던져 덮칩니다.</b> 웅크리는 순간 옆으로 피하면 놓칩니다.</li></ol>`,dop:()=>`<ul><li><b>사람을 다 죽이면 안 됩니다.</b> 생체 인증을 할 사람이 있어야 출구가 열립니다. 고치는 척, 겁먹은 척하며 1층까지 함께 올라가세요.</li><li><b>처음에는 죽이기보다 삼키기가 안전합니다.</b> 시체가 남지 않고, 삼킨 사람으로 변신해 두면 투표로 들켜도 한 번 더 삽니다.</li><li><b>누가 볼 수 있는지 확인하세요.</b> 공격할 수 있을 만큼 다가가면 조준점 위에 보는 사람 수가 나옵니다. 붉은색이면 기다리세요.</li><li><b>천장 환풍구로 다닐 수 있습니다.</b> 환풍구 아래에서 올라가면 통로를 기어 빠르게 옮겨 다니고, 안에서는 아무에게도 보이지 않습니다. 다만 기어가는 소리가 아래로 들리고, 드나드는 모습을 들키면 끝입니다.</li><li><b>변신은 언제든 풀고 다시 할 수 있습니다.</b> 하지만 그 자리에 점액이 남고, 누가 보면 들킵니다.</li><li><b>변신한 채로 투표에 뽑히면 죽지 않습니다.</b> 점액이 되어 달아나고, 혼자 있는 사람을 삼키면 그 모습으로 돌아옵니다. 원래 모습으로 뽑히면 그대로 격리됩니다.</li><li><b>마지막에 본모습이 되면 덮치기를 씁니다.</b> 바라보는 쪽으로 6미터쯤 날아가 닿은 사람을 잡아먹습니다. 놓치면 잠깐 비틀거립니다.</li></ul>`,
 sabo:()=>`<p>층마다 다섯 가지가 있습니다. 도플갱어가 앞까지 가서 직접 부숴야 하고, 누구나 고칠 수 있습니다.</p><ul><li><b>주 전원기:</b> 층 전체가 정전됩니다. 전원기를 고쳐야 불이 들어옵니다.</li><li><b>독가스 탱크:</b> 가스가 퍼지고, 모두 20초 마시면 죽습니다. 밸브를 잠그거나 멀리 피하세요. 도플갱어도 기침은 하지만 죽지 않습니다.</li><li><b>증기 배관:</b> 하얀 증기로 앞이 보이지 않습니다.</li><li><b>통신 중계기:</b> 지도와 CCTV, 비상 회의를 쓸 수 없습니다.</li><li><b>방화문 제어반:</b> 방문이 모두 닫혀 14초 동안 갇힙니다.</li></ul>`,
 role:()=>`<p>판마다 직책을 하나씩 받습니다. 누가 어떤 직책인지는 스스로 말하기 전에는 알 수 없고, 도플갱어는 다른 직책이라고 거짓말할 수 있습니다.${touch?'':' 능력은 <kbd>G</kbd> 키로 씁니다.'}</p>${[0,1].map(d=>`<h3>${d?'도플갱어':'연구원'}</h3><ul class="rl">${Object.values(ROLES).filter(r=>!!r.d===!!d).map(r=>`<li>${ic(r.i)}<div><b>${r.n}</b>${r.t}</div></li>`).join('')}</ul>`).join('')}`,
 ev:()=>`<p>지하 5층을 뺀 층마다 이상 현상이 하나씩 벌어집니다. 판마다 아래 ${Object.keys(EVENTS).length}가지 가운데 겹치지 않게 정해집니다.</p><ul class="rl">${Object.values(EVENTS).map(e=>`<li>${ic(e.i)}<div><b>${e.n}</b>${e.t}</div></li>`).join('')}</ul>`,
 key:()=>touch?`<dl><dt>걷기</dt><dd>왼쪽 아래 아무 곳이나 대고 밉니다. 손가락 자리에 동그라미가 생깁니다.</dd><dt>뛰기</dt><dd><b>뛰기</b> 버튼을 한 번 누르면 계속 뛰고, 다시 누르면 걷습니다. 뛰면 발소리가 커집니다.</dd><dt>둘러보기</dt><dd>오른쪽을 밉니다. 버튼 위에서 밀어도 됩니다.</dd><dt>조사하기</dt><dd>사람이나 장치에 가까이 가면 큰 버튼이 노랗게 켜지고 할 수 있는 일이 나옵니다.</dd><dt>직책의 능력</dt><dd>쓸 수 있는 직책이면 오른쪽 위에 버튼이 나옵니다.</dd><dt>단말기</dt><dd>지도와 갈 곳이 나오는 단말기를 꺼내거나 넣습니다.</dd><dt>말하기</dt><dd>가까운 사람에게 말합니다. 봇도 알아듣고 대답합니다.</dd><dt>음성</dt><dd>마이크를 켜고 끕니다. 가까운 사람에게 들리고, 회의에서는 모두에게 들립니다.</dd></dl><p class="mut">시선 속도와 버튼 크기는 설정에서 바꿀 수 있습니다. 휴대폰은 가로로 돌리면 더 넓게 보입니다.</p>`:`<dl>${[['W A S D','걷기'],['Shift','누르고 있는 동안 뛰기. 발소리가 커집니다'],['마우스','둘러보기'],['E','조사하기, 고치기, 신고하기'],['R','단말기 꺼내기, 넣기'],['Tab','수첩'],['M','지도'],['T','가까운 사람에게 말하기. 봇도 알아듣고 대답합니다'],['V','음성 켜고 끄기. 회의에서는 모두에게 들립니다'],['Q','도플갱어: 죽이기, 덮치기 / 연구원: 소화기 뿌리기'],['F','도플갱어: 삼키기'],['G','직책의 능력 쓰기'],['C','도플갱어: 변신하기, 풀기'],['Esc','설정, 게임에서 나가기']].map(([k,t])=>`<dt>${k.split(' ').map(x=>`<kbd>${x}</kbd>`).join('')}</dt><dd>${t}</dd>`).join('')}</dl>`};
function drawPanel(){
 const p=panel;if(!p)return;const el=$('#panel');
 if(p.k==='game'){if(!el._h)missionPanel(p,el);return}
 if(p.k==='how'){p.tab=p.tab||'base';return setBody(frame('게임 방법',`<div class="how">${HOW[p.tab]()}</div>`,{i:'help',tabs:tabsOf(p,[['base','기본'],['key','조작'],['role','직책'],['ev','현상'],['dop','도플갱어'],['sabo','설비']])}))}
 if(p.k==='set')return setBody(frame('설정',`${rng('vol','효과음','sound',0,1,.05,getVol(),Math.round(getVol()*100))}${rng('mus','배경 음악','star',0,1,.05,getMus(),Math.round(getMus()*100))}${rng('voi','목소리','mic',0,1,.05,getVoice(),Math.round(getVoice()*100))}${rng('sen','시선 속도','eye',.3,2.5,.1,sens,Math.round(sens*100))}${touch?rng('big','버튼 크기','size',.8,1.3,.05,big,Math.round(big*100)):''}${!document.fullscreenEnabled&&touch?'<p class="mut" style="margin-top:14px">아이폰에서 넓게 보려면 사파리의 공유 버튼에서 "홈 화면에 추가"를 누른 뒤 그 아이콘으로 여세요.</p>':''}<div class="row" style="margin-top:20px">${document.fullscreenEnabled?`<button class="b line" data-a="full">${ic('full')}전체 화면</button>`:''}<button class="b line" data-a="how">${ic('help')}게임 방법</button>${inGame()?`<button class="b line" data-a="leave">${ic('leave')}게임에서 나가기</button>`:''}</div>`,{i:'gear'}));
 if(p.k==='bots')return setBody(frame('봇과 게임하기',`<h3>봇 실력</h3><div class="pick eq">${[1,2,3].map(i=>`<button class="${soloLv===i?'on':''}" data-a="lv" data-v="${i}">${LVN[i]}</button>`).join('')}</div><p class="mut lvd">${LVD[soloLv]}</p><h3>내가 맡을 쪽</h3>${sidePick(soloSide,'eq')}<button class="b main big go botgo" data-a="solo">봇 7명과 시작하기</button>`,{i:'person'}));
 if(!P)return;
 if(p.k==='role')return setBody(frame(ME.dop?'당신은 도플갱어입니다':'당신은 연구원입니다',`${mask(COLORS[ME.ci%20],ME.dop)}<div class="intro"><p>${INTRO.join(' ')}</p></div>${ME.dop?`<p><b>사람인 척하세요.</b> 혼자 있는 사람을 죽이거나 삼키고, 삼킨 사람의 모습을 빼앗을 수 있습니다. 하지만 생체 인증은 사람만 통과합니다. 1층 출구가 열릴 때까지 몇 명은 살려 두고, 마지막에 혼자 빠져나가세요.</p><ul class="tips"><li>${ic('eye')}<span>누가 보는 앞에서 공격하면 바로 들킵니다. 조준점 위의 <b>보는 사람 수</b>를 확인하세요.</span></li><li>${ic('eat')}<span><b>삼키고 변신해 두면</b> 투표로 들켜도 한 번은 달아나 다시 기회를 얻습니다.</span></li></ul>${ME.mates.length?`<p style="margin-top:10px"><b>같은 편: ${ME.mates.map(s=>esc(pl(s).name)).join(', ')}</b></p>`:''}`:`<p><b>시설을 고치며 1층까지 올라가 탈출하세요.</b> 우리 중 ${P.players.length<=8?'한 명':P.players.length<=14?'두 명':'세 명'}은 도플갱어입니다. 혼자 다니지 말고, 누가 사라지는지 살펴보세요.</p>`}${roleCard()}<button class="b main big go" style="width:100%;margin-top:16px" data-a="close">시작하기</button>`,{x:false,k:'role '+(ME.dop?'dp':'')}));
 if(p.k==='rec'){const R=ME.rec,c=clock();return setBody(frame('출입 기록',`<p style="margin-bottom:10px">문이 스스로 남긴 기록입니다. 이름은 없고 옷 색의 계열만 남습니다. 환풍구로 들어온 사람은 찍히지 않습니다.</p>${!litNow()||noCom()?`<b>${noCom()?'통신이 끊겨':'전원이 꺼져'} 기록을 볼 수 없습니다.</b>`:R?.L.length?`<ol class="rc">${[...R.L].reverse().map(q=>`<li><time>${Math.max(1,Math.round((c-q.t)/1000))}초 전</time><b>${ROOMS[q.r].n}</b><span class="tn t${q.w}">${TONE(q.w)}</span></li>`).join('')}</ol>`:'<p class="mut">아직 이 층의 방에 들어간 사람이 없습니다.</p>'}<p class="mut" style="margin-top:12px">따뜻한 색: ${TONES[1]}<br>차가운 색: ${TONES[0]}</p>`,{i:'log'}))}
 if(p.k==='log'){const [t,b]=LOGS[p.item];return setBody(frame(t,`<p style="font-size:17px;line-height:1.7">${b}</p>`,{k:'paper',i:'log'}))}
 if(p.k==='fake')return setBody(frame('어떻게 할까요?',`<div class="jobs"><button data-a="fix" data-v="">${ic('wrench')}<h3>진짜로 고치기</h3><p>출구가 가까워지고, 의심도 덜 받습니다.</p></button><button data-a="fix" data-v="1">${ic('eat')}<h3>고치는 척하기</h3><p>잠시 뒤 다시 고장 납니다. 누가 고쳤는지 본 사람이 있다면 의심받습니다.</p></button></div>`));
 if(p.k==='test'){const I=ITEM[p.item],T=P.players.filter(x=>x.sid!==mySid&&x.v&&!x.s&&!x.d&&x.on&&(a=>a&&Math.hypot(a.x-I.x,a.z-I.z)<6.5)(ag.get(x.sid)));return setBody(frame('점액 검사기',`<p style="margin-bottom:12px">시약이 <b>한 번</b> 쓸 만큼만 남았습니다. 검사기 가까이 있는 사람 가운데 한 명을 고르세요. 결과는 나만 볼 수 있습니다.</p><div class="pick">${T.map(x=>`<button data-a="test" data-v="${x.sid}">${av(x)} ${esc(x.name)}</button>`).join('')||'<b>가까이에 아무도 없습니다. 검사할 사람을 데려오세요.</b>'}</div>`))}
 if(p.k==='cctv'){if(!el._h)html(el,frame(`${FN[P.f]} CCTV`,`<p style="margin-bottom:10px">점 하나가 한 사람입니다. 누구인지는 알 수 없습니다.</p><div class="map"><canvas width="930" height="750"></canvas></div>`,{i:'cam',k:'wide'}));return}
 if(p.k==='map'){if(!el._h)html(el,frame(`${FN[myF()]} ${FT[myF()]} 지도`,`<div class="map"><canvas width="930" height="750"></canvas></div><div class="leg"><span><i class="l-me"></i>나</span><span><i class="l-go"></i>갈 곳</span><span><i class="l-dev"></i>고장 난 장치</span>${PARTS.map(q=>`<span><i style="background:${q.c}"></i>${q.n}</span>`).join('')}${ME.dop?'<span><i class="l-duct"></i>환풍구 통로</span><span><i class="l-sab"></i>부술 수 있는 설비</span>':''}</div>`,{i:'map',k:'wide'}));return}
 if(p.k==='note'){p.tab=p.tab||'ppl';const ST={ok:['','확인된 것 없음'],dead:['dead','사망 확인'],out:['out','격리됨']};let b='';
  if(p.tab==='ppl')b=`<div class="ppl">${P.roster.map(r=>`<div class="${ST[r.st][0]}">${av(r)}<b>${esc(r.name)}${r.ci===ME.ci?' (나)':''}</b><span>${ST[r.st][1]}</span></div>`).join('')}</div><p class="mut" style="margin-top:12px">누가 사라졌는지, 누가 다시 나타났는지는 적혀 있지 않습니다. 회의에 모인 얼굴을 직접 살펴보세요.</p>`;
  if(p.tab==='log')b=ME.log.length?`<ol class="lg">${[...ME.log].reverse().map(l=>`<li class="${l.k||''}"><time>${fmt(l.t)}</time>${esc(l.m)}</li>`).join('')}</ol>`:'<p class="mut">아직 기록이 없습니다. 내가 한 일과 본 일이 여기에 적힙니다.</p>';
  if(p.tab==='me')b=`<div class="who">${mask(COLORS[ME.ci%20],ME.dop)}<div><h3>${ME.dop?'도플갱어':'연구원'}</h3><p>${ME.dop?'생체 인증을 할 수 없습니다.':ME.scan?'이 층의 생체 인증을 마쳤습니다.':ME.rest?'아래층에서 인증해서 이번 층은 쉬어야 합니다.':'이 층에서 생체 인증을 할 수 있습니다.'}</p></div></div><div class="stat">${[['고친 장치',ME.st.fix],['생체 인증',ME.st.bio],...(ME.dop?[['해친 사람',ME.st.kill]]:[]),['남은 비상 회의',ME.meets]].map(([n,v])=>`<div><b>${v}</b>${n}</div>`).join('')}</div>${roleCard()}<div class="row" style="margin-top:18px"><button class="b line" data-a="how">${ic('help')}게임 방법</button><button class="b line" data-a="set">${ic('gear')}설정</button></div>`;
  return setBody(frame('수첩',b,{i:'note',tabs:tabsOf(p,[['ppl','사람'],['log','기록'],['me','나']])}))}}

/* ---------- 버튼 ---------- */
// 직책 설명
function roleCard(){const r=ROLES[ME.role];if(!r)return '';const c=ME.dop&&ROLES[ME.cover];return `<div class="rcard">${ic(r.i)}<div><small>내 직책</small><h3>${r.n}</h3><p>${r.t}${r.a&&!touch?` <kbd>G</kbd>`:''}</p>${c?`<p class="cv">누가 물으면 <b>${josa(c.n,'이라고/라고')}</b> 하세요. 이번 판에 아무도 받지 않은 직책입니다.</p>`:''}</div></div>`}
let formAsk=0;
// 단말기를 꺼내고 넣는다. 유령, 환풍구 안, 본모습일 때는 손에 들 수 없다
const canPad=()=>inGame()&&!P.meet&&ME.alive&&!ME.duct&&!(P.fin&&ME.dop)&&!ME.goo;
function togglePad(){if(!canPad())return;padOn=!padOn;try{localStorage.setItem('np_pad',padOn?'1':'0')}catch(e){}sfx.click();hud()}
let runOn=false;
// 빠진 칸을 붉게 흔들어 알려 준다
function oops(q){sfx.bad();setTimeout(()=>{const e=$(q);e?.classList.add('no');e?.focus();shake(e,.7);shake($('.err'),.4);e?.addEventListener('input',()=>e.classList.remove('no'),{once:true})},20)}
// 할 수 없는 일을 눌렀을 때: 까닭이 적힌 글이 고개를 젓는다
let nopeAt=0;function nope(e){const n=performance.now();if(!e||n-nopeAt<280)return;nopeAt=n;sfx.nope();shake(e,.8);flash(e,'rgba(226,96,79,.5)',360);navigator.vibrate?.(20)}
const A={
 pad:()=>togglePad(),run:()=>{runOn=!runOn;sfx.click();hud()},
 create:()=>begin(rid(5),true,!!Q.get('local')),bots:()=>{err='';render();open('bots')},solo:()=>{closePanel();const go=()=>{for(let i=HOST.lobby.players.length;i<8;i++)addBot();setLv(soloLv);HOST.lobby.side=soloSide;startGame()};if(tut()&&isHost){endTut();backToLobby();setTimeout(go,60)}else begin(rid(5),true,true,go)},side:v=>{soloSide=v||'';try{localStorage.setItem('np_side',soloSide)}catch(e){}if(isHost&&L)setSide(soloSide);else render()},
 tut:v=>{const go=()=>{for(let i=HOST.lobby.players.length;i<6;i++)addBot();HOST.lobby.lv=1;startGame({tut:{},side:v,role:v==='dop'?'forger':'analyst'});startTut(v,{me,touch:()=>touch,pad:()=>padOn||panel?.k==='map',said:()=>saidN})};if(tut()&&isHost){endTut();backToLobby();setTimeout(go,60)}else begin(rid(5),true,true,go)},
 skill:()=>doSkill(),lv:v=>{soloLv=+v;try{localStorage.setItem('np_lv',v)}catch(e){}if(isHost&&L)setLv(+v);else render()},classic:()=>location.href=location.origin+location.pathname.replace(/[^/]*$/,'')+'classic.html',
 join:v=>{const c=codeOf(v||$('#jc')?.value);if(c.length<4){err=c?'방 코드가 짧습니다. 받은 코드를 다시 확인해 주세요.':'방 코드를 적어 주세요.';render();oops('#jc');return}begin(c,false,!!Q.get('local'))},
 how:()=>open('how'),full:()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})},set:()=>open('set'),close:()=>{closePanel();relock()},leave:()=>{if(isHost)net?.send({t:'bye'});setTimeout(()=>location.href=location.origin+location.pathname+(Q.get('dev')?'?dev=1':''),isHost?250:0)},
 copy:async()=>{const u=invite();try{await navigator.clipboard.writeText(u);const b=$('[data-a=copy]');b.innerHTML=ic('check')+'복사했어요. 붙여넣어 보내세요';b.classList.add('did');pop(b,.7);burst(b,'#8fe08a',12);setTimeout(()=>{$('#screen')._h=null;render()},2200)}catch(e){prompt('이 링크를 복사해 보내세요',u)}},
 kick:v=>removePlayer(v),mode:v=>setMode(+v),bot:()=>addBot(),start:()=>startGame(),again:()=>backToLobby(),ff:()=>{if(!ME||ME.alive||!P.ff)return;act({type:'ff'})},visit:()=>visit(),
 fresh:()=>{if(!P||!only()||ME.alive&&!P.result)return;if(!P.result&&!sure()){freshAt=performance.now()+4000;return P.meet?meetUI():hud()}freshAt=0;backToLobby();setTimeout(()=>startGame(),60)},
 ptab:v=>{panel.tab=v;drawPanel();const b=$('#panel .bd');if(b)b.scrollTop=0},fix:v=>{const item=panel.item;closePanel();act({type:'fix',item,fake:!!v});relock()},test:v=>{act({type:'test',item:panel.item,to:v});closePanel();relock()},
 morph:v=>ME?.may&&act({type:'morph',yes:!!v}),form:()=>{if(!ME?.form||!ME.alive||P.fin||P.meet||panel||ME.cd.form>clock())return;const f=ME.form,n=performance.now();if(f.gone&&n>formAsk){formAsk=n+6000;return feed(`${josa(f.name,'은/는')} 지난 회의에 없던 얼굴이라 의심받을 수 있습니다. 그래도 바꾸려면 한 번 더 누르세요.`,'me bad',6000)}formAsk=0;act({type:'form'})},kill:()=>doPower('kill'),eat:()=>doPower('eat'),spray:()=>doPower('kill'),knock:()=>act({type:'knock'}),
 ready:()=>{act({type:'ready'});readyId=P.meet.id;meetUI()},vote:v=>{myVote=v;act({type:'vote',to:v});meetUI()},
 note:()=>open('note'),map:()=>open('map'),talk:()=>openChat(),mic:()=>toggleMic(),act:()=>doAct(),more:()=>{$('#qk')._h=null;quick(99);$('#ci').focus({preventScroll:true})},say:v=>{saidN++;act({type:'say',text:v});closeChat()}};let saidN=0;
// 누른 것이 골라졌으면 그 버튼이 튄다. 화면을 다시 그렸을 수 있어 새로 찾는다
function press(b){const {a,v}=b.dataset;initAudio();A[a]?.(v);if(['lv','side','mode','vote','run','pad','mic'].includes(a)){setTimeout(()=>pop($$(`[data-a="${a}"]`).find(x=>x.dataset.v===v&&x.classList.contains('on')),a==='vote'?.6:.8),20)}else if(b.closest('#tb')&&b.isConnected)tap(b)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled)return press(b);if(e.target.id==='panel'&&panel&&!['role','game'].includes(panel.k))A.close()});
document.addEventListener('input',e=>{if(e.target.type==='range'){const q=e.target,v=+q.value,o=q.nextElementSibling;q.style.setProperty('--v',(v-q.min)/(q.max-q.min)*100+'%');if(o?.tagName==='OUTPUT')o.textContent=Math.round(v*100)}if(e.target.id==='nm')PROF.name=e.target.value.slice(0,10);if(e.target.id==='jc')joinTxt=e.target.value;if(e.target.id==='mi')holdOn();if(e.target.id==='vol')setVol(+e.target.value);if(e.target.id==='mus')setMus(+e.target.value);if(e.target.id==='voi')setVoice(+e.target.value);if(e.target.id==='sen'){sens=+e.target.value;localStorage.setItem('np_sens',sens)}if(e.target.id==='big'){big=+e.target.value;localStorage.setItem('np_big',big);fitUi()}});
// 버튼이 화면 밖으로 나가지 않는 만큼만 키운다
const fitUi=()=>{const w=innerWidth,h=innerHeight,p=w>=700&&h>=600;document.body.style.setProperty('--ui',Math.min(big,(w-28)/(p?424:326),h/(p?330:270)))};addEventListener('resize',fitUi);fitUi();
document.addEventListener('submit',e=>{e.preventDefault();const i=e.target.querySelector('input');if(i.value.trim()){saidN++;act({type:'say',text:i.value})}i.value='';if(e.target.id==='cf')closeChat()});

/* ---------- 말하기와 음성 ---------- */
let chatting=false;
const quick=n=>html('#qk',QUICK.slice(0,n).map(q=>`<button type="button" data-a="say" data-v="${q}">${q}</button>`).join('')+(n<QUICK.length?`<button type="button" data-a="more">${ic('plus')}다른 말</button>`:''));
function openChat(){if(!inGame()||P.meet)return;unlock();chatting=true;document.body.classList.add('chatting');quick(4);$('#cf').hidden=false;drawChat();$('#ci').focus({preventScroll:true})}
function closeChat(){if(!chatting)return;chatting=false;document.body.classList.remove('chatting');$('#cf').hidden=true;$('#ci').blur();drawChat();relock()}
// 말하기 말고 목소리: 켜고 끄기, 알림, 거리에 따른 크기
const inApp=/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|Line\//i.test(navigator.userAgent);
const micErr=e=>!navigator.mediaDevices?.getUserMedia||inApp?'이 앱 안에서는 마이크를 쓸 수 없어요. 주소를 복사해 크롬이나 사파리에서 열어 주세요.':e?.name==='NotFoundError'?'마이크를 찾지 못했어요. 마이크나 이어폰이 꽂혀 있는지 확인해 주세요.':e?.name==='NotReadableError'?'다른 앱이 마이크를 쓰고 있어요. 통화나 녹음 앱을 닫고 다시 눌러 주세요.':/iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform)?'마이크 권한이 꺼져 있어요. 주소창의 버튼을 누르고 웹 사이트 설정에서 마이크를 허용한 뒤 새로 고쳐 주세요.':'마이크 권한이 꺼져 있어요. 주소창 왼쪽의 버튼을 눌러 마이크를 허용한 뒤 다시 눌러 주세요.';
let vsT;function vsay(t,k='',ms=5200){const e=$('#vt');clearTimeout(vsT);e.textContent=t;e.className=t?'on '+k:'';if(t&&ms)vsT=setTimeout(()=>e.className='',ms)}
voiceSetup({ctx:audio,tell:k=>k==='tap'?vsay('화면을 한 번 누르면 다른 사람의 목소리가 들립니다','tap',0):k==='cut'?vsay('마이크가 끊겼어요. 음성 버튼을 다시 눌러 주세요.','bad'):vsay('')});
async function toggleMic(){if(!net)return;if(micOn()){stopMic();vsay('마이크를 껐습니다.','',1800)}else try{await startMic();quiet=0;vsay(screen==='lobby'?'마이크를 켰습니다. 방에 있는 모두에게 들립니다.':ME?.dop?'마이크를 켰습니다. 모습을 바꿔도 목소리는 그대로이니 조심하세요.':'마이크를 켰습니다. 가까이 있는 사람에게 들립니다. 회의에서는 모두에게 들립니다.')}catch(e){console.warn('mic',e?.name);vsay(micErr(e),'bad',8000)}if(P&&screen==='game')hud();voiceUI()}
// 살아 있는 사람에게는 가까운 사람의 목소리만, 죽은 사람끼리는 서로 들린다. 대기실, 회의, 결과 화면에서는 모두 들린다
const volOf=id=>{if(!inGame())return 1;const p=P.players.find(x=>x.net===id);if(!p||!p.v&&ME.alive||p.s||p.d)return 0;if(!p.v||P.meet)return 1;const a=ag.get(p.sid);if(!a)return 0;
 const d=Math.hypot(a.x-me.x,a.z-me.z),near=ev('silence')?1.5:4,end=ev('silence')?5:18;return clamp(1-(d-near)/(end-near),0,1)*(los(a.x,a.z,me.x,me.z)?1:.5)};
const talking=p=>!!p&&(p.sid===mySid?micOn()&&micLevel()>.06:!!p.net&&!!net?.voice?.talking(p.net));
let quiet=0,holdT=0;
// 회의에서 글을 쓰거나 말하는 동안에는 투표로 넘어가지 않게 방장에게 알린다
function holdOn(){const n=performance.now();if(P?.meet?.stage!=='talk'||!ME.alive||n-holdT<1500)return;holdT=n;act({type:'hold'})}
function voiceUI(){const v=net?.voice,o=micOn(),l=o?micLevel():0;if(l>.12)holdOn();document.body.style.setProperty('--mic',l.toFixed(2));
 for(const b of $$('.mk'))b.classList.toggle('on',o);
 // 마이크를 켰는데 아무 소리도 들어오지 않을 때 한 번만 알린다
 if(o&&audio()?.state==='running'&&quiet>=0){quiet=l>0?-1:quiet+1;if(quiet>40){quiet=-1;vsay('마이크에서 아무 소리도 들어오지 않아요. 기기에서 마이크가 꺼져 있지 않은지 확인해 주세요.','bad',8000)}}
 if(screen==='lobby'&&L){const n=L.players.filter(p=>!p.bot).length-1,e=$('.vs p');if(e){const r=Math.min(n,v?.reach()||0),t=net.local?'같은 컴퓨터의 창끼리는 음성을 쓸 수 없습니다.':!o?'켜면 방에 있는 사람들과 말로 이야기할 수 있습니다.':!n?'아직 들을 사람이 없습니다.':r<n?`${n}명 가운데 ${r}명에게 연결됐습니다. 나머지를 잇는 중입니다.`:`${n}명 모두에게 들립니다.`;if(e.textContent!==t)e.textContent=t;const b=$('.vs b');b.textContent=o?'음성 켜짐':'음성 켜기'}
  for(const p of L.players){const e=$(`.pl [data-sid="${p.sid}"]`);if(e){e.classList.toggle('mic',p.sid===mySid?o:!!v?.isOn(p.net));e.classList.toggle('talk',talking(p))}}}
 const e=$('#vn');if(e&&P?.meet){const t=P.players.filter(p=>talking(p)).map(p=>p.name).join(', ');if(e.textContent!==t)e.textContent=t;e.classList.toggle('on',!!t)}}
setInterval(()=>{if(net){mix(volOf);voiceUI()}},150);

/* ---------- 조작 ---------- */
const keys={};const look={x:0,y:0};let stick={x:0,y:0},runK=.45;const sv={x:0,y:0};const cv=$('#cv');
const locked=()=>document.pointerLockElement===cv;
let mine=false;
// 게임 중에 Esc를 누르면 다른 게임처럼 설정과 나가기가 있는 창이 뜬다
const menu=()=>{if(inGame()&&!panel&&!P.meet&&!chatting&&!touch)open('set')};
const unlock=()=>{if(locked()){mine=true;document.exitPointerLock()}for(const k in keys)keys[k]=false};
const relock=()=>{if(!touch&&inGame()&&!panel&&!P.meet&&!chatting)try{cv.requestPointerLock()?.catch?.(()=>{})}catch(e){}};
addEventListener('keydown',e=>{
 const typing=/INPUT|TEXTAREA/.test(document.activeElement?.tagName)&&document.activeElement.type!=='range';
 if(e.code==='Escape'){if(performance.now()-openAt<250)return;if(chatting)closeChat();else if(panel){if(panel.k!=='role')closePanel()}else menu();return}
 if(e.code==='Enter'&&!e.isComposing&&['jc','nm'].includes(document.activeElement?.id)){const c=Q.get('room');if(document.activeElement.id==='jc'||c){e.preventDefault();A.join(c||undefined)}return}
 if(!typing&&screen==='lobby'&&!panel&&e.code==='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)return void toggleMic();
 if(typing||!inGame())return;
 if(e.code==='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){toggleMic();return}
 if(panel){if(e.code==='Tab'&&panel.k==='note'||e.code==='KeyM'&&panel.k==='map'||e.code==='KeyE'&&!['role','game'].includes(panel.k)){e.preventDefault();A.close()}return}
 if(e.ctrlKey||e.metaKey||e.altKey)return;if(!ME.alive&&P.ff&&!e.repeat){if(e.code==='KeyF')return A.ff();if(e.code==='KeyN')return A.fresh()}
 if(P.meet)return;
 keys[e.code]=true;if(e.repeat)return;
 switch(e.code){case 'KeyE':doAct();break;case 'KeyQ':doPower('kill');break;case 'KeyF':doPower('eat');break;case 'KeyG':doSkill();break;case 'KeyC':!ME.alive?visit():ME.may?A.morph('1'):A.form();break;case 'Tab':e.preventDefault();open('note');break;case 'KeyR':togglePad();break;case 'KeyM':open('map');break;case 'KeyT':case 'Enter':e.preventDefault();openChat();break;}
 if(/^Arrow|Space/.test(e.code))e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});addEventListener('resize',()=>view=-1);
let drag=null;
cv.addEventListener('pointerdown',e=>{if(!inGame())return;initAudio();if(e.pointerType==='mouse'&&!touch){relock();if(!locked())drag={id:e.pointerId,x:e.clientX,y:e.clientY};return}if(drag&&!drag.b)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp};cv.setPointerCapture(e.pointerId)});
// 버튼에 올린 손가락도 옆으로 밀면 둘러보기가 된다
const SLOP=18;$('#tb').addEventListener('pointerdown',e=>{if(!drag&&e.pointerType!=='mouse')drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,b:1}});
// 천천히 밀면 섬세하게, 빠르게 밀면 많이 돈다
function swipe(e){let dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(drag.b){if(Math.hypot(dx,dy)<=SLOP)return;drag.b=0;dx=dy=0}const v=Math.hypot(dx,dy)/Math.max(4,e.timeStamp-drag.t),k=.0056*sens*clamp(.72+v*.5,.72,1.75);look.x+=dx*k;look.y+=dy*k*.8;drag.x=e.clientX;drag.y=e.clientY;drag.t=e.timeStamp}
let lockAt=0;document.addEventListener('pointerlockchange',()=>{lockAt=performance.now();if(locked()){mine=false;return}const m=mine;mine=false;if(!m&&document.hasFocus())menu()});
addEventListener('pointermove',e=>{if(locked()){if(performance.now()-lockAt<120||Math.abs(e.movementX)+Math.abs(e.movementY)>350)return;me.yaw-=e.movementX*.0021*sens;me.pitch=clamp(me.pitch-e.movementY*.0021*sens,-1.35,1.35)}else if(drag&&e.pointerId===drag.id){if(e.pointerType==='touch')return swipe(e);const k=.004*sens;me.yaw-=(e.clientX-drag.x)*k;me.pitch=clamp(me.pitch-(e.clientY-drag.y)*k,-1.35,1.35);drag.x=e.clientX;drag.y=e.clientY}});
for(const t of ['pointerup','pointercancel'])addEventListener(t,e=>{if(drag?.id===e.pointerId)drag=null});
// 왼쪽 아래 어디를 짚어도 그 자리가 걷기 동그라미가 되고, 손가락이 멀어지면 동그라미가 따라온다
{const s=$('#stick'),k=s.firstElementChild,z=$('#walk');let id=null,hx,hy,ox,oy,R=48;
 const end=()=>{id=null;stick={x:0,y:0};k.style.transform='';s.style.translate='';s.classList.remove('on')};
 const mv=e=>{if(e.pointerId!==id)return;let x=e.clientX-ox,y=e.clientY-oy,l=Math.hypot(x,y);if(l>R*1.15){const m=1-R*1.15/l;ox+=x*m;oy+=y*m;x-=x*m;y-=y*m;l=R*1.15}
  s.style.translate=`${ox-hx}px ${oy-hy}px`;l/=R;const u=l?1/(l*R):0,c=Math.min(1,l),g=c<.14?0:(c-.14)/.86;stick={x:x*u*g,y:y*u*g};k.style.transform=`translate(${x*u*c*38}px,${y*u*c*38}px)`};
 z.addEventListener('pointerdown',e=>{if(id!=null||!inGame())return;initAudio();id=e.pointerId;z.setPointerCapture(id);s.style.translate='';s.classList.add('on');const r=s.getBoundingClientRect();hx=r.left+r.width/2;hy=r.top+r.height/2;R=r.width*.39;const d=Math.hypot(e.clientX-hx,e.clientY-hy);
  // 동그라미의 가장자리를 짚으면 그쪽으로 바로 걷는다
  const h=d>R*.6&&d<R*1.3;ox=h?hx:e.clientX;oy=h?hy:e.clientY;mv(e)});
 z.addEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel','lostpointercapture'])z.addEventListener(t,e=>{if(e.pointerId===id)end()});addEventListener('blur',end)}
// 화면 가장자리를 밀 때 뒤로 가기나 확대가 끼어들지 않게 한다
for(const e of [cv,$('#walk')])e.addEventListener('touchstart',v=>{if(inGame()&&!chatting&&v.cancelable)v.preventDefault()},{passive:false});
function setTouch(v){if(touch===v&&document.body.classList.contains('touch')===v)return;touch=v;document.body.classList.toggle('touch',v);if(v)unlock();if(P&&screen==='game')hud()}
document.body.classList.toggle('touch',touch);
for(const t of ['pointerdown','touchend','keydown'])addEventListener(t,()=>initAudio(),{capture:true,passive:true});
// 두 손가락을 함께 쓰면 브라우저가 클릭을 만들어 주지 않으므로, 손을 떼는 순간 직접 처리한다
const starts={};
document.addEventListener('touchstart',e=>{for(const t of e.changedTouches)starts[t.identifier]=[t.clientX,t.clientY]},{passive:true,capture:true});
document.addEventListener('touchend',e=>{const b=e.target.closest?.('[data-a]');for(const t of e.changedTouches){const o=starts[t.identifier];delete starts[t.identifier];if(!b||!o||t.target!==e.target)continue;if(e.cancelable)e.preventDefault();if(Math.hypot(t.clientX-o[0],t.clientY-o[1])>(b.closest('#tb')?SLOP:14))continue;if(b.disabled){if(b.closest('#tb'))nope(b);continue}if(b.closest('#tb'))navigator.vibrate?.(9);press(b)}},{passive:false});
for(const t of ['gesturestart','dblclick','contextmenu'])document.addEventListener(t,e=>e.preventDefault());
// 화면 키보드가 올라오면 입력칸을 그 위로 올린다
const vv=window.visualViewport;const kb=()=>{const k=Math.max(0,innerHeight-vv.height-vv.offsetTop),on=k>90;document.body.style.setProperty('--kb',(on?k:0)+'px');document.body.classList.toggle('kb',on);if(on&&vv.offsetTop)scrollTo(0,0)};if(vv){vv.addEventListener('resize',kb);vv.addEventListener('scroll',kb)}
// 게임 중에는 화면이 저절로 꺼지지 않게 한다
let wl=null;const wake=async()=>{if(!navigator.wakeLock||wl||document.hidden||!(L||P))return;try{wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>wl=null)}catch(e){}};document.addEventListener('visibilitychange',wake);setInterval(wake,5000);

/* ---------- 바라보는 대상 ---------- */
let aim=null;
// 유령은 벽 너머라도 가까운 고장을 고칠 수 있다
function ghostAim(){if(ME.dop||ME.esc||P.fin)return null;let b=null,bd=3.6;for(const i of FI[P.f]){if(!(i.type==='dev'&&P.devs[i.id]===0||SABO.includes(i.type)&&down(i.type)===i.id))continue;const d=Math.hypot(i.x-me.x,i.z-me.z);if(d<bd){bd=d;b={i}}}return b}
// 바로 앞에 있는 사람
function facing(bd=5.5){let t=null;const fx=-Math.sin(me.yaw),fz=-Math.cos(me.yaw);for(const p of P.players){const a=ag.get(p.sid);if(!a||!p.v||p.d||p.s)continue;const dx=a.g.position.x-me.x,dz=a.g.position.z-me.z,d=Math.hypot(dx,dz);if(d<bd&&(dx*fx+dz*fz)/(d||1)>(touch?.45:.6)&&los(me.x,me.z,a.g.position.x,a.g.position.z)){bd=d;t=p}}return t}
function doSkill(){const r=ROLES[ME?.role];if(!inGame()||!r?.a||!ME.alive||ME.duct||ME.goo||P.fin||P.meet||panel)return;if((ME.cd.skill||0)>clock()||ME.role==='guardian'&&ME.used)return;
 if(ME.role==='recorder'){act({type:'rec'});return open('rec')}
 if(ME.role==='analyst'){let b=null,d=4.8;for(const k in P.bodies){const q=P.bodies[k],e=Math.hypot(q.x-me.x,q.z-me.z);if(q.f===myF()&&e<d){d=e;b=q}}return b?act({type:'skill',to:b.id}):feed('시체 앞에서 쓸 수 있습니다.','me bad',2200)}
 if(ME.role==='forger')return act({type:'skill'});const t=facing();if(!t&&ME.role==='watcher')return feed('바로 앞에 사람이 있어야 합니다.','me bad',2200);act({type:'skill',to:t?.sid})}
function findAim(){
 if(!inGame()||P.meet||panel||ME.stun>clock())return null;if(!ME.alive)return ghostAim();const fx=-Math.sin(me.yaw),fz=-Math.cos(me.yaw),f=myF();let best=null,bs=9;
 const test=(x,z,max,min,bias,o)=>{const dx=x-me.x,dz=z-me.z,d=Math.hypot(dx,dz);if(d>max)return;const dot=d<.5?1:(dx*fx+dz*fz)/d;if(dot<min)return;const s=d-dot*2+bias;if(s<bs&&los(me.x,me.z,x,z)){bs=s;best=o}};
 if(ME.duct){for(const i of FI[f])if(i.type==='vent'&&Math.hypot(i.x-me.x,i.z-me.z)<1.5)return {i};return null}
 for(const i of FI[f]){if(i.type==='vent'){if((ME.dop||ev('vents'))&&!P.fin){const d=Math.hypot(i.x-me.x,i.z-me.z);if(d<1.7&&d-(me.pitch>.5?4:.6)<bs){bs=d-(me.pitch>.5?4:.6);best={i}}}continue}if(ME.goo&&i.type!=='stair'&&!SABO.includes(i.type))continue;test(i.type==='stair'?i.sx:i.x,i.type==='stair'?i.sz:i.z,i.type==='table'?3.9:i.type==='stair'||i.type==='exit'?3.4:2.7,i.type==='stair'?-1:touch?.15:.5,i.type==='table'?1.4:0,{i})}
 if(!P.fin&&!ME.goo)for(const k in P.bodies){const b=P.bodies[k];if(b.f===f)test(b.x,b.z,4.2,touch?0:.3,-1.6,{b})}
 if(!ME.goo)for(const q of P.clues)if(q.k==='cloth'&&q.f===f&&!seenC.has(q.id))test(q.x,q.z,3,touch?.2:.55,me.pitch<-.35?-2.6:-.2,{c:q})
 return best}
const seenC=new Set();
function aimText(a){
 if(!a)return null;const c=clock(),k=touch?'':'<kbd>E</kbd>',no=t=>[`<em>${t}</em>`];if(a.c)return [k+'찢어진 옷 조각 살펴보기'];if(!ME.alive){const n=a.i.n||SN[a.i.type];return (ME.cd.help||0)>c?no(cd(ME.cd.help,n+' 고치기까지 ','초')):[k+n+' 몰래 고치기']}if(a.i&&SABO.includes(a.i.type)){const i=a.i,n=SN[i.type];return down(i.type)===i.id?[k+n+' 고치기']:ME.dop&&!P.fin&&i.f===P.f?ME.cd.sabo>c?no(cd(ME.cd.sabo,n+' 부수기까지 ','초')):[k+n+' 부수기']:no(n+' 정상')}if(a.b)return [`${k}${esc(a.b.name)}의 시체 신고하기`];const i=a.i,cur=i.f===P.f;
 switch(i.type){
 case 'dev':return !cur||P.devs[i.id]!==0?no(i.n+' 정상'):ME.part===i.k?[k+i.n+' 고치기']:ME.role==='engineer'&&!ME.used?[k+i.n+' 부품 없이 고치기']:no(`${i.n} 고장: ${PARTS[i.k].n} 필요`);
 case 'box':return !cur?no('빈 상자'):ME.part===i.k?no(`${PARTS[i.k].n} 이미 들고 있음`):[`${k}${PARTS[i.k].n} 챙기기`];
 case 'breaker':return !cur||P.lit?no('차단기 정상'):down('pow')?no('주 전원기부터 고쳐야 함'):[k+'차단기 올리기'];
 case 'bio':return !cur||P.bio.done>=P.bio.need?no('생체 인증 완료'):!litNow()?no('전원이 필요한 인증기'):ME.scan?no('이미 인증했음'):ME.rest&&!ME.dop?no('아래층에서 인증한 사람은 한 층 쉼'):[k+(ME.dop?ME.role==='trickster'&&!ME.used?'인증 통과한 것처럼 속이기':'인증하는 척하기 (실패음이 납니다)':'생체 인증하기')];
 case 'stair':return !i.up?no('봉쇄된 계단'):i.f===P.prev?[k+'위층으로 올라가기']:no('셔터가 닫혀 있음');
 case 'vent':return P.fin?null:[k+(ME.duct?`${ro(ROOMS[i.room].n)} 내려가기`:'천장 환풍구로 올라가기')];case 'log':return [k+'기록 읽기'];case 'rec':return noCom()?no('통신이 끊긴 출입 기록기'):litNow()?[k+'출입 기록 보기']:no('전원이 필요한 출입 기록기');case 'cctv':return noCom()?no('통신이 끊긴 CCTV'):litNow()?[k+'CCTV 보기']:no('전원이 필요한 CCTV');
 case 'test':return P.items[i.id]?no('시약을 다 쓴 검사기'):!litNow()||!cur?no('전원이 필요한 검사기'):[k+'점액 검사하기'];
 case 'ext':return P.items[i.id]?null:ME.dop?no('차가워서 만질 수 없음'):ME.ext?no('이미 소화기를 들고 있음'):[k+'냉각 소화기 챙기기'];
 case 'exit':return !P.fin?no('봉쇄된 출구'):ME.dop?no('마지막에 혼자 나갈 문'):P.fin.open>c?no(cd(P.fin.open,'문이 열리기까지 ','초')):[k+'탈출하기'];
 case 'table':return P.fin?null:ME.meets<1?no('비상 회의를 이미 열었음'):noCom()?no('통신이 끊겨 회의를 열 수 없음'):P.meetCd>c?no(cd(P.meetCd,'비상 회의까지 ','초')):[k+'비상 회의 열기']}}
function doAct(){const a=aim,x=aimText(a);if(P&&!ME.alive&&!a)return A.knock();if(!a||!x)return;const pr=touch?$('#ab'):$('#prompt div');if(x[0].includes('<em>'))return nope(pr);tap(pr);if(a.c){seenC.add(a.c.id);return act({type:'clue',id:a.c.id})}if(!ME.alive){const i=a.i;return playGame(i.type==='dev'?['wire','seq','timing'][i.k]:{pow:'wire',gas:'valve',steam:'valve',com:'wave',lock:'seq'}[i.type],i.id,()=>act({type:'gfix',item:i.id}))}if(a.b)return act({type:'report',to:a.b.id});
 const i=a.i,go=(t,o)=>act({type:t,item:i.id,...o});
 if(SABO.includes(i.type))return down(i.type)===i.id?playGame({pow:'wire',gas:'valve',steam:'valve',com:'wave',lock:'seq'}[i.type],i.id,()=>go('mend')):playGame('smash',i.id,()=>go('smash'));
 switch(i.type){
 case 'dev':return playGame(['wire','seq','timing'][i.k],i.id,()=>ME.dop?open('fake',{item:i.id}):go('fix'));
 case 'breaker':return playGame('order',i.id,()=>go('power'));case 'bio':return playGame('palm',i.id,()=>go('bio'));case 'exit':return playGame('palm',i.id,()=>go('esc'));
 case 'rec':go('rec');return open('rec');case 'log':go('log');return open('log',{item:i.id});case 'cctv':return open('cctv',{item:i.id});case 'test':return open('test',{item:i.id});
 case 'table':return go('meeting');default:return go(i.type)}}
function doPower(type){if(inGame()&&!ME.alive&&type==='kill')return A.knock();if(!inGame()||ME.duct||!ME.alive||P.meet||panel||ME.goo&&type==='kill')return;const spray=!ME.dop&&ME.ext&&P.fin;if(!spray&&(!ME.dop||ME.cd.kill>clock()))return ME.dop?nope($$('.pws .pw').find(e=>/죽이기|덮치기/.test(e.textContent)===(type==='kill')&&/죽이기|덮치기|삼키기/.test(e.textContent))):null;if(ME.dop&&P.fin)return type==='kill'&&!(ME.stun>clock())?act({type:'pounce',yaw:me.yaw}):null;let t=null,bd=spray?6:3.3;const fx=-Math.sin(me.yaw),fz=-Math.cos(me.yaw);
 for(const p of P.players){const a=ag.get(p.sid);if(!a||!p.v||p.d||ME.mates.includes(p.sid))continue;const dx=a.g.position.x-me.x,dz=a.g.position.z-me.z,d=Math.hypot(dx,dz);if(d<bd&&(dx*fx+dz*fz)/(d||1)>(touch?.2:.4)){bd=d;t=p}}
 t?act({type:spray?'spray':type,to:t.sid}):feed('바로 앞에 사람이 있어야 합니다.','me bad',2200)}

/* ---------- 지도 그리기 ---------- */
const bases={},MK=30; // 지도 그림: 1칸 30점
function baseMap(f,bare){const id=bare?'b'+f:f;if(bases[id])return bases[id];const s=MK,F=FLOORS[f],b=bases[id]=document.createElement('canvas'),[ox,oy]=org(f);b.width=F.w*s;b.height=F.h*s;const g=b.getContext('2d');if(!bare){g.fillStyle='#0b0f10';g.fillRect(0,0,b.width,b.height)}for(let y=0;y<F.h;y++)for(let x=0;x<F.w;x++){const r=grid[(y+oy)*GW+x+ox];if(r<0)continue;g.fillStyle=ROOMS[r].x0==null?'#30393b':'#59625f';g.fillRect(x*s,y*s,s+.5,s+.5)}
 ROOMS.forEach(r=>{if(r.x0==null||r.f!==f)return;const x=(r.x0-ox)*s,y=(r.y0-oy)*s,w=(r.x1-r.x0+1)*s,h=(r.y1-r.y0+1)*s;g.fillStyle=r.col;g.fillRect(x,y,w,9);if(bare){g.strokeStyle='#a9b8b0';g.lineWidth=3;g.strokeRect(x+1.5,y+1.5,w-3,h-3);return}g.fillStyle='#e3e6dd';let z=w<140?25:31;const ft=()=>g.font=`700 ${z}px "IBM Plex Sans KR","Malgun Gothic",sans-serif`;ft();while(g.measureText(r.n).width>w-8&&z>14){z--;ft()}g.textAlign='center';g.fillText(r.n,x+w/2,y+h/2+12)});
 for(const i of FI[f])if(i.type==='stair'){const [a,c]=i.shaft;g.fillStyle='#a5532a';g.fillRect((a-ox)*s,(c-oy)*s,60,60);g.fillStyle='#fff';g.font='700 22px "IBM Plex Sans KR","Malgun Gothic",sans-serif';g.textAlign='center';g.fillText(i.up?'위로':'아래',(a-ox)*s+30,(c-oy)*s+38)}return b}
// 도플갱어에게만 보이는 환풍구 통로
const ducts={};function ductMap(f){if(ducts[f])return ducts[f];const s=MK,F=FLOORS[f],[ox,oy]=org(f),b=ducts[f]=document.createElement('canvas');b.width=F.w*s;b.height=F.h*s;const g=b.getContext('2d');g.strokeStyle='rgba(230,150,60,.8)';g.lineWidth=7;g.lineCap='round';g.beginPath();for(let y=0;y<F.h;y++)for(let x=0;x<F.w;x++){const m=DUCT[(y+oy)*GW+x+ox],X=(x+.5)*s,Y=(y+.5)*s;if(m&2){g.moveTo(X,Y);g.lineTo(X,Y+s)}if(m&8){g.moveTo(X,Y);g.lineTo(X+s,Y)}}g.stroke();for(const i of FI[f])if(i.type==='vent'){const X=(i.cx-ox+.5)*s,Y=(i.cy-oy+.5)*s;g.fillStyle='#0b0f10';g.fillRect(X-13,Y-13,26,26);g.fillStyle='#ffb04a';g.fillRect(X-10,Y-10,20,20);g.fillStyle='#0b0f10';for(const d of [-6,-1,4])g.fillRect(X-10,Y+d,20,2.5)}return b}
function dots(c,f,k,ox,oz){for(const i of FI[f]){const x=(i.x-ox)*k,y=(i.z-oz)*k;if(i.type==='box'&&f===P.f){c.fillStyle=PARTS[i.k].c;c.strokeStyle='#0b0f10';c.lineWidth=2.5;c.beginPath();c.arc(x,y,8,0,7);c.fill();c.stroke()}if(i.type==='dev'&&P.devs[i.id]===0){c.fillStyle='#d0402f';c.fillRect(x-10,y-10,20,20);c.fillStyle=PARTS[i.k].c;c.fillRect(x-4,y-4,8,8)}const S=SABO.includes(i.type),b=S&&down(i.type)===i.id;if(b||S&&ME.dop&&!P.fin&&f===P.f){const r=b?14+Math.sin(performance.now()/150)*3:9;c.fillStyle=b?'#ff5a3c':'#ff9a3a';c.strokeStyle='#0b0f10';c.lineWidth=2.5;c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.fill();c.stroke()}}}
// 지도 위의 단서와 신호. k: 1m의 점 수
function signs(c,f,k,ox,oz){const n=clock(),dot=(x,z,r,col)=>{c.fillStyle=col;c.strokeStyle='#0b0f10';c.lineWidth=2.5;c.beginPath();c.arc((x-ox)*k,(z-oz)*k,r,0,7);c.fill();c.stroke()};
 if(ME.role==='seeker'&&!ME.dop&&ME.alive)for(const q of P.clues)if(q.f===f){if(q.k==='foot')dot(q.x,q.z,3.5,'#e8e2d0');else dot(q.x,q.z,9,q.w?'#e07a4a':'#5f9fd8')}
 const E=P.ev;if(E&&f===P.f&&!P.meet){if(E.k==='pulse'&&E.show>n)for(const [x,z] of E.dots)dot(x,z,8,'#ffc65a');if(E.k==='radiation'){const R=ROOMS[E.room];c.fillStyle='rgba(70,220,60,.28)';c.fillRect((R.x0*CW-ox)*k,(R.y0*CW-oz)*k,(R.x1-R.x0+1)*CW*k,(R.y1-R.y0+1)*CW*k)}}
 const t=ME.track;if(t&&t.f===f&&t.until>n){dot(t.x,t.z,10,COLORS[t.ci%20]);c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.arc((t.x-ox)*k,(t.z-oz)*k,14+Math.sin(performance.now()/160)*3,0,7);c.stroke()}}
// 통신 두절: 지직거리는 화면
function noise(g,W,Hh,t){g.setTransform(1,0,0,1,0,0);g.fillStyle='#0a0e0f';g.fillRect(0,0,W,Hh);for(let i=0;i<220;i++){g.fillStyle=`rgba(170,190,185,${Math.random()*.3})`;g.fillRect(Math.random()*W,Math.random()*Hh,2+Math.random()*W*.08,1+Hh*.006)}g.fillStyle='#d0402f';g.font=`700 ${t}px "IBM Plex Sans KR",sans-serif`;g.textAlign='center';g.fillText('신호 없음',W/2,Hh/2)}
function drawMap(c,cctv){const f=cctv?P.f:myF(),[a,b]=org(f),k=MK/CW,ox=a*CW,oz=b*CW,W=FLOORS[f].w*MK,Hh=FLOORS[f].h*MK;if(c.canvas.width!==W||c.canvas.height!==Hh){c.canvas.width=W;c.canvas.height=Hh}if(noCom())return noise(c,W,Hh,54);c.drawImage(baseMap(f),0,0);
 if(cctv){if(!litNow()){c.fillStyle='rgba(4,6,7,.93)';c.fillRect(0,0,W,Hh);c.fillStyle='#d0402f';c.font='700 44px "IBM Plex Sans KR",sans-serif';c.textAlign='center';c.fillText('신호 없음: 정전',W/2,Hh/2);return}
  for(const p of P.players){const q=p.sid===mySid?me:ag.get(p.sid);if(!q||!p.v||p.s||p.d||!p.on||floorAt(q.x,q.z)!==f)continue;c.fillStyle='#d0402f';c.beginPath();c.arc((q.x-ox)*k,(q.z-oz)*k,10,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke()}return}
 if((ME.dop||ev('vents'))&&!P.fin)c.drawImage(ductMap(f),0,0);dots(c,f,k,ox,oz);signs(c,f,k,ox,oz);if(todo?.i&&todo.i.f===f){c.strokeStyle='#e8b860';c.lineWidth=5;c.beginPath();c.arc((todo.i.x-ox)*k,(todo.i.z-oz)*k,20+Math.sin(performance.now()/200)*3,0,7);c.stroke()}
 c.save();c.translate((me.x-ox)*k,(me.z-oz)*k);c.rotate(-me.yaw);c.fillStyle='#d0402f';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(0,-20);c.lineTo(13,13);c.lineTo(0,6);c.lineTo(-13,13);c.closePath();c.fill();c.stroke();c.restore()}
// 손에 든 단말기의 화면
let padAt=0,padKey='';
const padMode=()=>P.fin||SABO.some(k=>k!=='lock'&&k!=='pow'&&down(k))||P.lock>clock()||inFog('gas')?'bad':litNow()?'ok':'dark';
function padMap(){const n=performance.now(),key=[me.x,me.z,me.yaw].map(v=>v.toFixed(2)).join();if(n-padAt<(key===padKey?200:66))return;padAt=n;padKey=key;
 const u=world.pad.userData;fitScreen(u,innerHeight*world.ratio*(u.zoom||1));const f=myF(),[a,b]=org(f),k=MK/CW,c=clock(),D=Object.values(P.devs),i=todo?.i&&todo.i.f===f?todo.i:null,w=SABO.map(q=>[q,down(q)]).filter(x=>x[1]).map(([q,id])=>q==='lock'?`방화문 닫힘 ${Math.max(0,Math.ceil((P.lock-c)/1000))}초`:q==='gas'?`독가스: ${ROOMS[ITEM[id].room].n}`:WARN[q]);
 const where=i&&(i.type==='spot'?i.n:i.type==='stair'?'계단':i.type==='exit'?'출구':ROOMS[i.room].n),left=P.fin?Math.max(0,Math.ceil(((P.fin.open>c?P.fin.open:P.fin.until)-c)/1000)):0;
 drawScreen(u.ctx,{mode:padMode(),floor:P.fin?'탈출':FS[f],name:P.fin?(P.fin.open>c?`출구 열림 ${left}초`:`닫힘까지 ${left}초`):FT[f],com:!noCom(),blink:n%800<480,yaw:me.yaw,zoom:.95,reach:litNow()||P.fin?150:62,gx:(me.x-a*CW)*k,gz:(me.z-b*CW)*k,
  alert:inFog('gas')?'독가스! 밖으로 나가세요':w.length?w[Math.floor(n/1800)%w.length]:'',goal:i?{t:where,d:Math.round(Math.hypot(i.x-me.x,i.z-me.z))+'m',x:(i.x-me.x)*k,y:(i.z-me.z)*k}:{t:P.fin?'살아서 버티세요':ME.dop?'정체를 들키지 마세요':'주변을 살피세요'},
  sub:P.fin?[['탈출',`${P.fin.esc}/${P.fin.need}명`,'#ffc65a']]:[['전원',P.lit?'켜짐':'꺼짐',P.lit?'#7fe3a0':'#ff7a5a'],['장치',`${D.filter(Boolean).length}/${D.length}`,'#ffc65a'],['인증',`${P.bio.done}/${P.bio.need}`,'#7fc4f5']],
  labels:ROOMS.filter(r=>r.x0!=null&&r.f===f).map(r=>[r.n,((r.x0+r.x1+1)/2*CW-me.x)*k,((r.y0+r.y1+1)/2*CW-me.z)*k]),
  map:g=>{g.drawImage(baseMap(f,1),(a*CW-me.x)*k,(b*CW-me.z)*k);if((ME.dop||ev('vents'))&&!P.fin)g.drawImage(ductMap(f),(a*CW-me.x)*k,(b*CW-me.z)*k);
   const q=ITEM[down('gas')];if(q){g.fillStyle='rgba(170,215,50,.3)';g.beginPath();g.arc((q.x-me.x)*k,(q.z-me.z)*k,cloudR('gas',c-P.sab[q.id])*k,0,7);g.fill()}dots(g,f,k,me.x,me.z);signs(g,f,k,me.x,me.z)}});u.map.needsUpdate=true}

/* ---------- 매 프레임 ---------- */
let last=performance.now(),posAt=0,uiAt=0,bob=0,stepAcc=0,camY=1.62,view=0,heartAt=0,creakAt=0;const tags={},v3=new THREE.Vector3();
let posKey='';
// 고개는 보는 쪽으로 먼저 돌고, 몸은 고개가 많이 돌아갔거나 시선이 멈췄을 때 따라 돈다. 회의에서는 말하는 사람을 본다
let talk=null;
function lookOf(sid,a,T,dt,still,mv,ac){const g=a.g,d=wrap(T.yaw-g.rotation.y);let y=T.yaw+(a.off||0),p=a.pit||0,rate=11,on=!still;
 a.idle=Math.abs(wrap(T.yaw-(a.y0??T.yaw)))>.02?0:(a.idle||0)+dt;a.y0=T.yaw;
 if(still||mv||ac||a.off!=null||a.k==='g')a.turn=0;else{if(Math.abs(d)>.9||a.idle>1.2&&Math.abs(d)>.15)a.turn=1;else if(Math.abs(d)<.05)a.turn=0;rate=a.turn?Math.abs(d)>1.2?11:5:0}
 if(P?.meet&&screen==='game'){const s=talk&&talk.until>performance.now()&&talk.sid!==sid?talk.sid===mySid?world.cam.position:ag.get(talk.sid)?.g.position:null;if(s){y=Math.atan2(-(s.x-g.position.x),-(s.z-g.position.z));p=0;on=true}}
 g.rotation.y+=d*(1-Math.exp(-dt*rate));
 const w=1-Math.exp(-dt*(still?4+(g.userData.ph%3):a.off!=null?7:16)),ty=on?clamp(wrap(y-g.rotation.y),-1.2,1.2):0,tp=on?clamp(p,-.8,.65):0;a.hy=(a.hy||0)+(ty-(a.hy||0))*w;a.hp=(a.hp||0)+(tp-(a.hp||0))*w;a.on=(a.on||0)+((on?1:0)-(a.on||0))*w;
 return a.on>.02?{y:a.hy,p:a.hp}:null}
function sendPos(force){const n=performance.now();if(!net||!P||(!force&&n-posAt<95))return;const d=[+me.x.toFixed(2),+me.z.toFixed(2),+me.yaw.toFixed(2),me.mv|0,me.tpn,+me.pitch.toFixed(2)],k=d.join();if(!force&&k===posKey&&n-posAt<900)return;posAt=n;posKey=k;if(isHost)hostPos(d);net.send({t:'p',d})}
// 회의 자리: 양옆 사람까지 모두 한 화면에 들어오도록 맞은편으로 모아 앉힌다
let seatK=1;const seatFit=()=>{const w=innerWidth,h=innerHeight,m=$('#meet'),t=Math.tan(43*Math.PI/180)*(view===2?w/h:(w-m.offsetWidth)/h)*.88,my=ME.alive&&!ME.goo?ME.tp.yaw:0,c=hallC(P.f);let far=.1;for(const [sid,a] of ag)if(a.v&&!a.s)far=Math.max(far,Math.abs(wrap(Math.atan2(a.x-c.x,a.z-c.z)-my-Math.PI)));let f=2.2;while(f>.5&&5.3*Math.sin(f)/(6.6+5*Math.cos(f))>t)f-=.05;seatK=Math.min(1,f/far)};
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),seatAt=a=>{const c=hallC(P.f),my=ME.alive&&!ME.goo?ME.tp.yaw:0,q=my+Math.PI+wrap(Math.atan2(a.x-c.x,a.z-c.z)-my-Math.PI)*seatK;let r=5;while(r>3&&blockedAt(c.x+Math.sin(q)*r,c.z+Math.cos(q)*r))r-=.2;return {x:c.x+Math.sin(q)*r,z:c.z+Math.cos(q)*r,yaw:q}};
const seeable=(sid,a)=>!a.v&&ME?.alive&&P&&ev('ghosts')&&Math.hypot(a.x-me.x,a.z-me.z)<11||a.on!==false&&!a.esc&&!(a.s&&P?.meet)&&!(a.d&&!ME?.duct&&ME?.alive)&&(a.v||(P&&!ME.alive&&!P.meet));
function loop(t){
 requestAnimationFrame(loop);const dt=Math.min(.06,(t-last)/1000);last=t;const game=P&&screen==='game';
 if(game){
  const c=clock(),gh=!ME.alive,hold=ME.stun>c;let f=0,s=0;
  // 손가락의 떨림은 거르고, 멈추고 출발하는 것은 부드럽게 잇는다
  {const q=1-Math.exp(-dt*32),w=1-Math.exp(-dt*18),x=look.x*q,y=look.y*q;look.x-=x;look.y-=y;if(!leap?.bite&&!bitten&&!P.meet){me.yaw-=x;me.pitch=clamp(me.pitch-y,-1.35,1.35)}sv.x+=(stick.x-sv.x)*w;sv.y+=(stick.y-sv.y)*w;if(!stick.x&&!stick.y&&Math.hypot(sv.x,sv.y)<.06)sv.x=sv.y=0}
  if(!P.meet&&!hold&&!panel&&!chatting&&!leap&&!bitten){f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-sv.y;s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+sv.x}
  // 기본은 걷기, 컴퓨터는 Shift를 누르고 있는 동안, 터치는 뛰기 버튼을 켜 두면 뛴다
  const l=Math.hypot(f,s),run=(keys.ShiftLeft||keys.ShiftRight||touch&&runOn)&&!tired;{const th=ev('thin')&&!gh&&!ME.duct;if(th&&run&&l>.1){wind-=dt/6;if(wind<=0){wind=0;tired=true;sfx.pant()}}else wind=Math.min(1,wind+dt/(th?5:2));if(tired&&(wind>.55||!th))tired=false}runK+=((run||gh?1:.45)-runK)*(touch?1-Math.exp(-dt*12):1);$('#stick').classList.toggle('run',!!run);me.mv=l>.1?run?2:1:panel?.k==='game'?panel.g==='smash'?4:3:0;
  if(l>.1){const v=(gh?6:ME.duct?6.6:P.fin&&ME.dop?4.6:4)*(gh||ME.duct?1:(ME.slow?.62:1)*(run&&ev('flood')?.74:1))*runK*Math.min(1,run&&!touch?1:l*1.05)*dt/l,sn=Math.sin(me.yaw),cs=Math.cos(me.yaw),ox=me.x,oz=me.z,dx=(-sn*f+cs*s)*v,dz=(-cs*f-sn*s)*v;
   if(gh){const [a,b]=org(P.f);me.x=clamp(me.x+dx,(a+2)*CW,(a+FLOORS[P.f].w-2)*CW);me.z=clamp(me.z+dz,(b+1)*CW,(b+FLOORS[P.f].h-1)*CW)}else if(ME.duct)slideDuct(me,dx,dz);else slide(me,dx,dz);const m=Math.hypot(me.x-ox,me.z-oz);if(!gh)bob+=m;stepAcc+=m;if(stepAcc>(run?1.75:1.05)){stepAcc=0;if(ME.duct&&!gh)sfx.duct(run?.7:.3);else if(!gh)ev('flood')?sfx.splash(run?.9:.45):sfx.step(run?.85:.3)}}
  // 덮치는 동안에는 몸이 앞으로 날아간다
  if(leap&&!leap.bite){const e=(performance.now()-leap.at)*(P.speed||1);if(!ME.alive||e>1700||ME.ice)leap=null;else if(!hold){const v=leapAt(e)-(leap.d||0);leap.d=(leap.d||0)+v;if(v)slide(me,-Math.sin(leap.yaw)*v,-Math.cos(leap.yaw)*v);if(e>LEAP.wind&&e<LEAP.wind+LEAP.air)me.mv=2}}
  if(leap?.bite&&(performance.now()-leap.at)*(P.speed||1)>LEAP.bite)leap=null;
  if(gh&&myF()!==P.f){const h=hallC(P.f);me.x=h.x;me.z=h.z+3}
  sendPos();world.setFloor(P.meet?P.f:myF());
  {const w=innerWidth,h=innerHeight,k=P.meet?(w<=620&&h>w?2:1):0;if(k!==view){view=k;world.cam.fov=k?86:w<h?86:72;world.cam.updateProjectionMatrix();if(!k)world.cam.clearViewOffset();else world.cam.setViewOffset(w,h,k===1?$('#meet').offsetWidth/2:0,k===2?h*.33:0,w,h)}world.holo.visible=!k}
  const eye=gh?2.3:ME.duct?DUCT_EYE:P.fin&&ME.dop?2.15:ME.goo?.8:1.62;camY+=(eye-camY)*Math.min(1,dt*5);
  if(P.meet){const h=hallC(P.f),st=ME.alive&&!ME.goo,y=st?ME.tp.yaw:0,b=st?6.6:7.2;world.cam.position.set(h.x+Math.sin(y)*b,1.85,h.z+Math.cos(y)*b);if(!st){me.yaw=0;me.pitch=-.05}}else world.cam.position.set(me.x,camY+Math.sin(bob*3.6)*.028,me.z);world.cam.rotation.set(me.pitch,me.yaw,0);
  if(!P.meet){const n=performance.now(),C=world.cam,k=P.speed||1;
   if(leap){const e=(n-leap.at)*k/1000;if(leap.bite){const w=Math.min(1,e*6)*(1-clamp((e-1.6)*5,0,1)),j=Math.max(0,Math.sin(e*10.4))*w;C.position.y+=(-1.0-.12*j)*w+.1*clamp((e-1.6)*4,0,1);C.rotation.x+=(-.95-.18*j)*w+.3*clamp((e-1.65)*5,0,1)*(1-clamp((e-2.2)*4,0,1));C.rotation.z=Math.sin(e*31)*.07*w;C.rotation.y=leap.yaw+Math.sin(e*31)*.05*w;me.yaw=leap.yaw}
    else{const w=clamp(e/.2,0,1),a=clamp((e-.3)/.15,0,1),o=1-clamp((e-1.1)/.5,0,1);C.position.y+=(-.65*w*(1-a)+(Math.sin(clamp((e-.33)/.54,0,1)*Math.PI)*.35-.35)*a)*o;C.rotation.x+=(.12*w*(1-a)-.1*a)*o;C.fov=(innerWidth<innerHeight?86:72)+16*a*o;C.updateProjectionMatrix();view=-1}}
   // 잡아먹히는 사람의 눈: 뒤로 넘어가 덮친 괴물의 입을 올려다본다
   if(bitten){const e=(n-bitten.at)*k/1000,q=ag.get(bitten.by);if(e*1000>LEAP.bite||!q)bitten=null;else{const w=clamp(e/.28,0,1),G=q.g.position,dx=me.x-G.x,dz=me.z-G.z,yw=Math.atan2(dx,dz),sh=Math.sin(e*37)*.045+Math.sin(e*23)*.03;C.position.set(me.x+dx*.35*w,1.62-(1.62-.3)*w*w,me.z+dz*.35*w);C.rotation.set((e<1.6?.62:.8)*w+sh,yw+sh*.8,.16*w+sh)}}
   $('#fx').classList.toggle('blood',!!bitten);document.body.classList.toggle('bitten',!!bitten);const mb=world.bk[mySid];if(mb)mb.visible=!bitten}
  const own=leap&&ME.alive&&!P.meet&&P.fin;if(own){if(!selfM){selfM=makeMonster();selfM.rotation.order='YXZ';world.s.add(selfM);selfM.userData.J.H.scale.setScalar(.001)}const e=(performance.now()-leap.at)*(P.speed||1)/1000,B=leap.bite?-.12:-.3;selfM.position.set(me.x-Math.sin(leap.yaw)*B,leap.bite?-.1:0,me.z-Math.cos(leap.yaw)*B);selfM.rotation.y=leap.yaw;world.shade(selfM);animAgent(selfM,dt,0,0,false,{k:leap.bite?'bite':'pounce',t:e})}else if(selfM){freeAgent(selfM);selfM=null}
  world.pad.visible=canPad()&&(padOn||(world.pad.userData.low??1)<.97);if(!world.pad.visible)world.pad.userData.low=1;else{dressHandheld(world.pad,ME.ci);world.shade(world.hand);moveHandheld(world.pad,{dt,yaw:me.yaw,pitch:me.pitch,bob,low:!padOn||!!panel||touch&&chatting,narrow:innerWidth<innerHeight,touch,small:Math.min(innerWidth,innerHeight)<600,mode:padMode(),com:!noCom()});padMap()}
  // 마지막 추격에서는 도플갱어가 가까울수록 심장이 빨리 뛴다
  if(P.fin&&!ME.dop&&!gh){let d=99;for(const p of P.players)if(p.m){const a=ag.get(p.sid);if(a)d=Math.min(d,Math.hypot(a.x-me.x,a.z-me.z))}if(d<26&&t>heartAt){heartAt=t+clamp(d*45,330,1100);sfx.heart(clamp(1.3-d/26,.2,1))}}
  if(!P.fin&&!P.meet&&t>creakAt){if(creakAt)sfx.creak();creakAt=t+9000+Math.random()*16000}
 }else{if(view){view=0;world.holo.visible=true;world.cam.clearViewOffset();world.resize()}world.setFloor(0);world.duct=false;world.eye=false;world.noTorch=false;const a=t/16000,L2=screen==='lobby'||screen==='result';world.pad.visible=false;world.cam.position.set(L2?H0.x+3.2:H0.x+Math.sin(a)*4.6,L2?1.75:1.9,L2?H0.z+5.4:H0.z+Math.cos(a)*4.6);world.cam.lookAt(L2?H0.x+1.4:H0.x-Math.sin(a)*2,1.25,L2?H0.z:H0.z-Math.cos(a)*2)}
 const mf=game?P.meet?P.f:myF():0,mtg=game&&P.meet&&view>0;if(mtg)seatFit();
 for(const [sid,a] of ag){const g=a.g,k=1-Math.exp(-dt*11);g.visible=screen!=='home'&&seeable(sid,a)&&(!game||floorAt(a.x,a.z)===mf);const T=mtg&&a.v?seatAt(a):a,dx=T.x-g.position.x,dz=T.z-g.position.z;g.position.x+=dx*k;g.position.z+=dz*k;g.position.y=game&&a.d?DUCT_EYE-.62:game&&!a.v?.35:0;const still=!game||!!P.meet,mv=still?0:a.mv||(Math.hypot(dx,dz)>.35?1:0),ac=actOf(a),see=lookOf(sid,a,T,dt,still,mv,ac);animAgent(g,dt,mv,g.userData.monster?a.ice:0,still,ac,see,a.turn);world.shade(g);
  if((a.mv===1||a.mv===2)&&game&&!P.meet&&a.v&&!a.d&&g.visible){a.st=(a.st||0)+dt;const r=a.mv>1,W=ev('flood'),D=ev('silence')?4.5:(r?14:7)*(W?1.4:1);if(a.st>(r?.42:.58)){a.st=0;const d=Math.hypot(a.x-me.x,a.z-me.z);if(d<D)sfx[W?'splash':'step']((r?.65:.32)*(1-d/D)*(a.k==='m'?1.8:1))}}}
 const fog=game&&!P.meet&&ME.alive?inFog('steam')?'steam':inFog('gas')?'gas':ev('spores')&&!ME.duct?'spore':ev('cold')?'cold':null:null;if(game){choke(t,dt,fog);odd(t)}
 world.frame(dt,game?(!litNow()||!!P.fin)&&!P.meet:screen==='home',!!P?.fin&&game,flick-t,fog);
 drawTags(t);
 if(game){
  aim=findAim();const x=aimText(aim);html('#prompt',touch?'':x?x.map(y=>`<div>${y}</div>`).join(''):locked()||panel||chatting?'':'<div><em>화면을 누르면 마우스로 둘러볼 수 있습니다</em></div>');$('#cross').classList.toggle('hit',!!x&&!x[0].includes('<em>'));$('#cross').style.opacity=panel||touch&&padOn&&world.pad.visible?0:aim?1:.55;
  if(touch){const b=$('#ab');if(b){const y=x?.[0].replace(/<[^>]+>/g,'')||'가까이 가세요';if(b.textContent!==y)b.textContent=y;b.disabled=!x||x[0].includes('<em>')}}
  if(panel&&(panel.k==='map'||panel.k==='cctv')){const c=$('#panel canvas');if(c)drawMap(c.getContext('2d'),panel.k==='cctv')}
  if(t-uiAt>200){uiAt=t;if(tut()&&tutTick())sfx.ok();world.setState(P,clock());hud();if(panel&&!['game','role','fake'].includes(panel.k))drawPanel();drawChat();for(const e of $$('[data-exp]')){const r=+e.dataset.exp-clock();const w=e.dataset.f?fmt(r):e.textContent.replace(/\d+(?=\D*$)/,Math.max(0,Math.ceil(r/1000)));if(e.textContent!==w)e.textContent=w}const m=$('[data-meet]');if(m&&P.meet){const l=P.meet.end-performance.now(),k=P.meet.id+P.meet.stage,e=$('#meet'),b=$('.tbar u');if(e._s!==k){e._s=k;e._t=Math.max(l,1)}m.textContent=fmt(l);if(b)b.style.width=Math.max(0,Math.min(100,l/e._t*100))+'%';m.parentNode.classList.toggle('hot',l<10000)}}}
 marker();if(t-bgmAt>250){bgmAt=t;bgm(t)}}
// 이상 현상이 나에게만 들리고 보이는 것
let evSeen='',wind=1,tired=false,oddAt=0,radAt=0;
function odd(t){const b=document.body.classList,here=ME.alive&&!P.meet;b.toggle('frost',here&&ev('cold')&&!!ME.slow);const R=here&&ev('radiation')&&!ME.duct?ROOMS[P.ev.room]:null,on=!!R&&me.x>R.x0*CW&&me.x<(R.x1+1)*CW&&me.z>R.y0*CW&&me.z<(R.y1+1)*CW;b.toggle('irr',on);if(on&&t>radAt){radAt=t+330;sfx.rad(.8)}
 if(here&&ev('voices')&&t>oddAt){if(oddAt){const v=.35+Math.random()*.4,r=Math.random();if(r<.4)for(let i=0;i<5;i++)setTimeout(()=>sfx.step(.3+i*.14),i*330);else if(r<.6)sfx.duct(v);else if(r<.75)sfx.vent(v);else if(r<.88)sfx.knock(v);else sfx.kill(v*.6)}oddAt=t+7000+Math.random()*11000}}
// 배경 음악: 내가 보고 아는 것만으로 긴장을 정한다. 숨은 도플갱어가 가까이 있다고 음악이 알려 주지는 않는다
let bgmAt=0,tens=0;
function bgm(t){startMusic();if(screen!=='game')return music('play',screen==='result'?.1:0);if(P.meet)return music('meet');if(P.fin&&!P.result)return music('chase');
 let v=.12+.4*P.fi/Math.max(1,P.fl.length-1);if(!litNow())v+=.55;if(P.ev)v+=.15;for(const k of ['gas','steam','com'])if(down(k))v+=k==='gas'?.5:.25;if(P.lock>clock())v+=.35;if(ME.alive&&inFog('gas'))v+=.8;
 for(const k in P.bodies){const b=P.bodies[k];if(b.f===myF()&&Math.hypot(b.x-me.x,b.z-me.z)<12&&los(me.x,me.z,b.x,b.z)){v+=1;break}}
 if(ME.dop&&ME.alive&&!P.fin&&(ME.stun>clock()||ME.goo))v+=.7;if(P.end-clock()<150000&&!P.tut)v+=.6;if(P.tut)v=Math.min(v,1.1);v=clamp(v,0,2);tens+=(v-tens)*(v>tens?.45:.03);music('play',tens)}
// 독가스를 마신 시간: 방장이 보낸 값에서 이어서 센다
let choked=0,leakAt=0;
function choke(t,dt,fog){const CK=ME.role==='survivor'?CHOKE*2:CHOKE;const on=ME.alive&&!P.meet&&inFog('gas')&&!ME.goo,G=(ME.gas||0)+(on?1:-.6)*(P.run?(performance.now()-recvAt)*(P.speed||1):0),v=ME.alive&&!P.meet?clamp(G,0,CK):0,e=$('#air');choked=v;
 const o=v>300||on?.28+(ME.dop?.2:.72)*v/CK:0;if(Math.abs(o-(e._o??-1))>.02){e._o=o;e.style.opacity=o.toFixed(2)}e.classList.toggle('on',on);if(on){const s=ME.dop?'독가스입니다. 당신은 죽지 않지만, 오래 버티면 의심받습니다.':`독가스! ${Math.max(0,Math.ceil((CK-v)/1000))}초 안에 벗어나세요`,p=e.firstChild;if(p.textContent!==s)p.textContent=s}
 if(t>leakAt&&!P.meet){leakAt=t+950;for(const k of ['gas','steam']){const id=down(k);if(!id)continue;const d=Math.hypot(ITEM[id].x-me.x,ITEM[id].z-me.z);if(d<15)sfx.leak((1-d/15)*(k==='gas'?.7:1))}}}
function project(x,y,z){v3.set(x,y,z).project(world.cam);return {x:(v3.x+1)/2*innerWidth,y:(1-v3.y)/2*innerHeight,f:v3.z<1}}
function drawTags(t){
 const game=screen==='game',box=$('#tags'),mt=!!P?.meet;
 for(const [sid,a] of ag){let e=tags[sid];const p=pl(sid),b=bubbles[sid],d=Math.hypot(a.g.position.x-world.cam.position.x,a.g.position.z-world.cam.position.z),nm=p?p.name:a.name,gh=game&&!ME.alive;
  const base=a.g.visible&&!world.duct&&a.k!=='m'&&a.k!=='g'&&!a.d&&(screen==='lobby'||game),sight=game&&(gh||los(me.x,me.z,a.g.position.x,a.g.position.z));
  let vis=base&&(screen==='lobby'&&ag.size<=10||mt||(sight&&d<(gh?10:down('steam')&&(inFog('steam')||inCloud(down('steam'),'steam',clock()-P.sab[down('steam')],a.x,a.z))?2.6:P&&litNow()?ev('uniform')?3.4:ev('spores')?6.5:10:3.4))&&(gh||mt||!ev('nameless')&&!(game&&!a.v)));const say=b&&b.until>t&&(!mt||sid===lastSay)&&(vis||(base&&d<14&&sight));vis=vis||say;
  let q;if(vis){q=project(a.g.position.x,2.12+a.g.position.y,a.g.position.z);vis=q.f}
  if(!vis){if(e)e.style.display='none';continue}
  if(!e){e=tags[sid]=document.createElement('div');e.className='tag';box.append(e)}
  const mate=game&&ME.mates.includes(sid);html(e,`${say?`<p>${esc(b.t)}</p>`:''}<span${mate?' style="color:#ff9d8c"':''}>${talking(p||L?.players.find(x=>x.sid===sid))?ic('mic'):''}${esc(nm)}</span>${mt&&P.meet.stage==='vote'&&P.meet.voted.includes(sid)?'<small>투표함</small>':mate?'<small>도플갱어</small>':game&&!a.v?'<small>유령</small>':''}`);e.style.display='';e.style.transform=`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;e.style.fontSize=d>7?'12px':'14px';
  // 말풍선이 화면 밖으로 잘리지 않게 안쪽으로 민다
  if(say){const k=e.firstChild.offsetWidth/2+8,R=innerWidth-(mt&&$('#meet').offsetWidth<innerWidth?$('#meet').offsetWidth:0);e.style.setProperty('--sh',(clamp(q.x,k,Math.max(k,R-k))-q.x).toFixed(0)+'px')}}}
function marker(){const m=$('#mark'),i=todo?.i;if(!P||noCom()||screen!=='game'||!i||P.meet||panel||touch&&padOn&&world.pad.visible||!ME.alive&&(ME.dop||ME.esc)||i.f!==myF()||Math.hypot(i.x-me.x,i.z-me.z)<2.6){m.style.display='none';return}
 const q=project(i.x,1.7,i.z);let x=q.x,y=q.y;const w=innerWidth,h=innerHeight;if(!q.f){x=w-x;y=h*.8}const mx=Math.max(w*.08,54),top=h*.24,bot=h*(touch?.52:.72);if(!q.f)x=x<w/2?mx:w-mx;x=clamp(x,mx,w-mx);y=clamp(y,top,bot);m.style.display='block';m.style.transform=`translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;const s=(i.type==='spot'?i.n:i.type==='stair'?'계단':i.type==='exit'?'출구':ROOMS[i.room].n)+' '+Math.round(Math.hypot(i.x-me.x,i.z-me.z))+'m',e=m.lastElementChild;if(e.textContent!==s)e.textContent=s}

/* ---------- 시작 ---------- */
(async()=>{
 render();$('#screen').classList.add('on');
 const txt=''+ROOMS.map(r=>r.n).join('')+PARTS.map(p=>p.n).join('')+'상자배전반제어장치펌프생체인증전원차단기기록점액검사기냉각소화기출구위층계단내려가는CCTV로아래1';
 try{await Promise.race([document.fonts.load('700 40px "IBM Plex Sans KR"',txt),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 try{world=new World(cv);world.onSpark=d=>sfx.zap(clamp(1-d/14,0,1))}catch(e){console.error(e);html('#screen','<div class="home"><div><h1>3D를 켤 수 없어요</h1><p class="sub">이 브라우저에서 3D 그래픽이 꺼져 있습니다. 최신 크롬이나 엣지, 사파리로 열어 주세요.</p></div></div>');return}
 if(DEV)window.__np={volOf,talking,mk:{animBody,makeAgent,makeMonster,makeSlime,animAgent,makeBody},ROOMS,HOST,hostAct,ITEM,me,ag,act,open,A,LOGK:Object.keys(LOGS)[0],world,get P(){return P},get ME(){return ME},get todo(){return todo},get L(){return L},floorAt,hallC,FI,get net(){return net},get aim(){return aim},get panel(){return panel},get tut(){return tut()},hit:blockedAt,los,stageBody,musicState,get tens(){return tens},HOSTM:()=>HOST.G};
 document.body.dataset.ready=1;requestAnimationFrame(loop)})();

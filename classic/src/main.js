import * as THREE from 'three';
import {$,$$,Q,DEV,SPEED,esc,fmt,rid,clamp,josa,rnd,SYS,PHASES,CLASSES,JOB_CATS,RANKS,rankOf,ACT_TYPES,COLORS,GLYPHS,QUICK} from './data.js';
import {CW,GW,GH,ROOMS,ITEMS,ITEM,TERMS,TABLE,QUAR,HALL,grid,roomAt,los,slide,DOORS} from './map.js';
import {World,makeAgent,animAgent} from './world.js';
import {Net} from './net.js';
import {voiceSetup,startMic,stopMic,releaseMic,micOn,mix} from '../../src/voice.js';
import {HOST,initLobby,addBot,removePlayer,setMode,onPeerMsg,onPeerLeave,hostPos,startGame,backToLobby,act as hostAct} from './host.js';
import {initAudio,sfx,setVol,getVol} from './audio.js';
import {GAMES} from './games.js';

/* ---------- 상태 ---------- */
let touch=matchMedia('(pointer:coarse)').matches||!!Q.get('touch');
let net,isHost=false,hostNet=null,L=null,S=null,P=null,ME=null,mySid=null,recvAt=0,world,screen='home',err='',panel=null,saved=false;
const me={x:41,z:36.2,yaw:0,pitch:-.03,mv:false,tpn:-1};
const ag=new Map(); // sid -> 다른 사람의 3D 모습
let lastSay=null,bubbles={},chatLog=[],alertSeen=0,logSeen=0,meetSeen=0,phSeen=-1,wasDark=false,wasLeak=false,wasStun=false;
const PROF=Object.assign({name:'',xp:0,games:0,wins:0,success:0},(()=>{try{return JSON.parse(localStorage.getItem('np_profile')||'{}')}catch(e){return {}}})());
const saveProf=()=>{try{localStorage.setItem('np_profile',JSON.stringify(PROF))}catch(e){}};
let sens=+(localStorage.getItem('np_sens')||1);
const clock=()=>P?P.clock+(P.run?(performance.now()-recvAt)*(P.speed||1):0):0;
const inGame=()=>!!P&&!P.result;
const pl=sid=>P?.players.find(p=>p.sid===sid);
const act=a=>{if(isHost)hostAct(mySid,a);else net.send({t:'act',a},hostNet)};
// 내용이 바뀔 때만, 그리고 누르고 있지 않을 때만 다시 그린다
const held=new Map();
addEventListener('pointerdown',e=>{if(e.target.closest?.('button,input,label'))held.set(e.pointerId,e.target);if(!Q.get('touch'))setTouch(e.pointerType!=='mouse')},true);
for(const t of ['pointerup','pointercancel'])addEventListener(t,e=>setTimeout(()=>{if(held.delete(e.pointerId))render()},0),true);addEventListener('blur',()=>held.clear());
const pressed=e=>{for(const t of held.values())if(e.contains(t))return true;return false};
const html=(s,h)=>{const e=typeof s==='string'?$(s):s;if(e&&e._h!==h&&(!e._h||!pressed(e))){e._h=h;const t=e.scrollTop;e.innerHTML=h;e.scrollTop=t}};
const cd=(t,pre='',post='')=>`<span data-exp="${t}">${pre}${Math.max(0,Math.ceil((t-clock())/1000))}${post}</span>`;
const av=p=>`<i class="av" style="--c:${COLORS[p.ci%20]};font-style:normal">${GLYPHS[p.ci%10]}</i>`;

/* ---------- 카드 표시 ---------- */
const known=c=>P.open.find(o=>o.s===c.s&&o.q===c.q);
const filled=c=>P.sys[c.s]?.slots[c.q]!=null;
function cardHtml(c,{btn,sel,extra=''}={}){
 const o=known(c),st=[c.enc?'암호 걸림':c.ver===true?'<b>검증됨</b>':c.ver===false?'<span class="r">거짓</span>':'미검증'];
 if(c.core)st.push('핵심');if(o&&!c.enc)st.push(o.v===c.v?'<b>공개값과 같음</b>':'<span class="r">공개값과 다름</span>');if(filled(c))st.push('복구 끝난 칸');
 return `<${btn?'button':'div'} class="ic ${sel?'sel':''} ${filled(c)?'f':''}" style="--c:${SYS[c.s].col}" ${btn?`data-a="${btn}" data-v="${c.id}"`:''}><span class="h">${SYS[c.s].n} ${c.q+1}번</span><span class="v">${c.enc?'?':c.v}</span><span class="s">${st.join(' · ')}<br>${c.from?esc(c.from)+'에게 받음':c.k==='term'?'단말기에서 찾음':c.k==='recv'?'빼앗음':'처음 받음'}</span>${extra}</${btn?'button':'div'}>`}
const sorted=()=>[...ME.cards].sort((a,b)=>filled(a)-filled(b)||a.s-b.s||a.q-b.q);

/* ---------- 네트워크 메시지 ---------- */
function onMsg(m,from){
 if(!m||typeof m!=='object')return;
 if(m.t==='p'){if(isHost)onPeerMsg(m,from);const p=P?.players.find(x=>x.net===from),a=p&&ag.get(p.sid);if(a&&Array.isArray(m.d)&&m.d.slice(0,4).every(Number.isFinite))move(a,m.d);return}
 if(isHost&&from!==net.id)return onPeerMsg(m,from);
 if(!isHost){if(!hostNet&&(m.t==='lobby'||m.t==='state')){hostNet=from;found()}if(m.t==='bye'&&from===hostNet)return fail('방장이 방을 닫아서 게임이 끝났어요.');if(from!==hostNet&&m.t!=='reject')return}
 if(m.t==='b'){for(const s in m.d){const a=ag.get(s);if(a)move(a,m.d[s])}}
 else if(m.t==='lobby'){L=m.lobby;mySid=m.you;if(P){P=ME=S=null;clearAgents();closePanel();html('#meet','');$('#meet').classList.remove('on');logSeen=alertSeen=meetSeen=0;phSeen=-1;chatLog=[];saved=false}screen='lobby';render()}
 else if(m.t==='reject'){if((L||P)&&from!==hostNet)return;fail(m.reason)}
 else if(m.t==='state')onState(m);
 else if(m.t==='say')onSay(m);
 else if(m.t==='fx'){const d=Math.hypot(m.x-me.x,m.z-me.z),v=clamp(1-d/17,0,1);if(v>0)sfx[m.k]?.(v)}}
const move=(a,d)=>{if(Math.hypot(d[0]-a.x,d[1]-a.z)>5)a.g.position.set(d[0],0,d[1]);a.x=d[0];a.z=d[1];a.yaw=d[2];a.mv=!!d[3]};
function clearAgents(){for(const a of ag.values())world.s.remove(a.g);ag.clear();$('#tags').innerHTML='';for(const k in tags)delete tags[k]}
function ensureAgent(sid,ci){let a=ag.get(sid);if(!a){const g=makeAgent(ci);g.rotation.order='YXZ';world.s.add(g);a={g,x:41,z:26,yaw:0,mv:false};ag.set(sid,a)}return a}
function onState(m){
 const first=!P;S=m;P=m.pub;ME=m.me;mySid=ME.sid;recvAt=performance.now();
 if(first){screen='game';clearAgents();saved=false;const n=P.players.length;P.players.forEach((p,i)=>{if(p.sid===mySid)return;const a=ensureAgent(p.sid,p.ci),t=i/n*Math.PI*2;move(a,[TABLE.x+Math.sin(t)*5.2,TABLE.z+Math.cos(t)*5.2,t,0]);a.g.position.set(a.x,0,a.z)})}
 for(const p of P.players)if(p.sid!==mySid){const a=ensureAgent(p.sid,p.ci);a.down=p.stun;a.on=p.on||p.bot}
 if(ME.tp&&ME.tp.n!==me.tpn){Object.assign(me,{tpn:ME.tp.n,x:ME.tp.x,z:ME.tp.z,yaw:ME.tp.yaw,pitch:-.08});sendPos(true)}
 // 알림
 for(const a of P.alerts)if(a.id>alertSeen){alertSeen=a.id;if(!first)feed(a.m,a.k,a.k==='bad'?5200:4600)}
 for(const l of ME.log)if(l.id>logSeen){logSeen=l.id;if(!first){feed(l.m,'me '+l.k,3600);l.k==='good'?sfx.ok():l.k==='bad'?sfx.bad():sfx.note()}}
 if(P.ph!==phSeen){phSeen=P.ph;if(P.ph>0)sfx.phase()}
 if(P.ev.dark&&!wasDark)sfx.dark();if(P.ev.leak&&!wasLeak)sfx.alarm();wasDark=P.ev.dark;wasLeak=P.ev.leak;
 const st=ME.stun>P.clock&&!P.meet;if(st&&!wasStun){closePanel();$('#fx').classList.add('hit');setTimeout(()=>$('#fx').classList.remove('hit'),90)}wasStun=st;
 if(P.meet){if(P.meet.id!==meetSeen){meetSeen=P.meet.id;closePanel();chatLog=[];html('#ml','');sfx.meet();unlock()}P.meet.end=performance.now()+P.meet.left}
 if(P.ph===0&&ME.choices&&!panel&&!P.result)open('job');if(panel?.k==='job'&&!ME.choices)closePanel();
 if(P.result&&!saved){saved=true;closePanel();unlock();const i=P.result.rows.findIndex(r=>r.sid===mySid),r=P.result.rows[i];P.gain=Math.max(5,r.score)+(P.result.success?20:0)+(P.result.success&&i===0?30:0);PROF.old=PROF.xp;PROF.xp+=P.gain;PROF.last=P.gain;PROF.games++;if(P.result.success){PROF.success++;if(i===0)PROF.wins++}saveProf();screen='result';P.result.success?sfx.phase():sfx.alarm()}
 render()}
function onSay(m){
 if(m.sid&&m.sid!==mySid){lastSay=m.sid;bubbles[m.sid]={t:m.text,until:performance.now()+Math.max(4500,m.text.length*170)};sfx.msg()}
 const p=pl(m.sid);chatLog.push({n:m.name,c:p?COLORS[p.ci%20]:'#888',x:m.text,at:performance.now(),p});if(chatLog.length>60)chatLog.shift();drawChat()}
function feed(t,k='',ms=4500){const f=$('#feed');if([...f.children].some(x=>x.textContent===t))return;const d=document.createElement('div');d.className=k;d.textContent=t;f.append(d);while(f.children.length>3)f.firstChild.remove();setTimeout(()=>d.remove(),ms)}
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
 initAudio();const n=($('#nm')?.value??PROF.name).trim().slice(0,10);if(!n){err='이름을 먼저 적어 주세요.';render();$('#nm')?.focus();return}
 PROF.name=n;saveProf();err='';screen='wait';render();
 isHost=host;hostNet=null;joinArg=[code,local,n];const my=net=newNet();
 try{await net.connect(code,local)}catch(e){console.error(e);return fail('연결을 시작하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.')}
 if(host){initLobby(net,code,n,rankOf(PROF.xp),m=>onMsg(m,net.id));hostNet=net.id;L={code,mode:15,players:[{sid:'P1',name:n,bot:false,rank:rankOf(PROF.xp)}]};mySid='P1';screen='lobby';after?.();render()}
 else{hi();clearInterval(helloIv);const t0=Date.now();helloIv=setInterval(()=>{if(net!==my||L||P)return clearInterval(helloIv);if(Date.now()-t0>35000)return fail('방을 찾지 못했어요. 방 코드가 맞는지, 방장이 방을 열어 두었는지 확인해 주세요. 회사·학교 인터넷에서는 막힐 수 있어요.');hi()},3000)}}
const invite=()=>location.origin+location.pathname+'?room='+L.code+(net.local?'&local=1':'')+(Q.get('relay')?'&relay='+encodeURIComponent(Q.get('relay')):'');

/* ---------- 큰 화면들 ---------- */
function render(){
 const s=$('#screen'),show=screen!=='game';s.classList.toggle('on',show);$('#hud').hidden=screen!=='game';$('#tags').hidden=screen==='home'||screen==='wait'||screen==='result';
 if(screen==='home')html(s,homeHtml());
 else if(screen==='wait')html(s,`<div class="home"><div><h1>연결하는 중</h1><p class="sub">다른 사람의 컴퓨터를 찾고 있어요. 길면 30초쯤 걸립니다.</p><button class="b" data-a="leave">취소</button></div></div>`);
 else if(screen==='lobby')html(s,lobbyHtml());
 else if(screen==='result')html(s,resultHtml());
 else s._h=null;
 if(P&&screen==='game'){hud();meetUI();drawPanel()}
 if(L&&screen==='lobby'){const N=Math.max(L.players.length,6);L.players.forEach((p,i)=>{const a=ensureAgent(p.sid,i),t=2.6+i/N*3.6;a.on=true;a.down=false;a.name=p.name;move(a,[TABLE.x+Math.sin(t)*4,TABLE.z+Math.cos(t)*4,t,0])});for(const [k,a] of ag)if(!L.players.some(p=>p.sid===k)){world.s.remove(a.g);ag.delete(k);tags[k]?.remove();delete tags[k]}}}
function homeHtml(){const r=rankOf(PROF.xp),c=(Q.get('room')||'').toUpperCase();
 return `<div class="home"><div><h1>NULL<span>PROTOCOL</span></h1><p class="sub">무너져 가는 지하 시설. 함께 복구해야 살지만, 모두가 비밀을 하나씩 숨기고 있다.</p>${err?`<div class="err">${esc(err)}</div>`:''}
 <div class="box"><label>내 이름<input id="nm" maxlength="10" value="${esc(PROF.name)}" placeholder="10자까지" autocomplete="off"></label>
 ${c?`<button class="b main big" data-a="join" data-v="${esc(c)}">${esc(c)} 방에 들어가기</button>`:''}
 <button class="b ${c?'':'main big'}" data-a="create">친구들과 할 방 만들기</button>
 ${c?'':`<div class="join"><input id="jc" maxlength="8" placeholder="방 코드" autocomplete="off" aria-label="방 코드"><button class="b" data-a="join">들어가기</button></div>`}
 <button class="b line" data-a="solo">혼자 연습하기 (봇 7명)</button></div>
 <div class="foot"><button data-a="how">게임 방법</button><button data-a="set">설정</button>${touch&&document.fullscreenEnabled?'<button data-a="full">전체 화면</button>':''}</div><p class="sub" style="font-size:14px;margin:4px 0">${RANKS[r].n} ${RANKS[r].k} · 경험치 ${PROF.xp} · ${PROF.games}판 ${PROF.wins}승</p></div></div>`}
function lobbyHtml(){const n=L.players.length;
 return `<div class="lob"><div><div><p class="mut">방 코드</p><div class="code">${L.code}</div></div>
 <button class="b" data-a="copy">초대 링크 복사</button>
 <div><h3 style="margin-bottom:8px">모인 사람 ${n}명</h3><div class="pl ${n>7?'two':''}">${L.players.map((p,i)=>`<div>${av({ci:i})}${esc(p.name)}${p.sid===mySid?' (나)':''} <small>${p.bot?'봇':RANKS[p.rank].n}${p.sid==='P1'?' · 방장':''}</small>${isHost&&p.sid!=='P1'?`<button data-a="kick" data-v="${p.sid}">내보내기</button>`:''}</div>`).join('')}</div></div>
 ${isHost?`<div><h3 style="margin-bottom:8px">게임 길이</h3><div class="pick">${[10,15,20].map(m=>`<button class="${L.mode===m?'on':''}" data-a="mode" data-v="${m}">${m}분</button>`).join('')}</div><p class="mut" style="margin-top:6px">회의하는 동안에는 시간이 멈춥니다.</p></div>
 <button class="b line" data-a="bot" ${n>=20?'disabled':''}>봇 추가</button><div class="sp"></div><button class="b main big" data-a="start" ${n<3?'disabled':''}>${n<3?`시작하려면 ${3-n}명이 더 필요해요`:'게임 시작'}</button>`:`<p>${L.mode}분 게임입니다. 방장이 시작하면 바로 시설로 들어갑니다.</p><div class="sp"></div>`}
 <div class="row"><button class="b line" data-a="how">게임 방법</button><button class="b line" data-a="set">설정</button><button class="b line" data-a="leave">나가기</button></div></div></div>`}
function resultHtml(){const R=P.result,i=R.rows.findIndex(r=>r.sid===mySid),r=R.rows[i],W=R.rows[0],o=rankOf(PROF.old||0),w=rankOf(PROF.xp);
 return `<div class="res ${R.success?'ok':''}"><div><h1>${R.success?`${esc(W.name)}, 최후의 1인`:'시설 붕괴. 전원 패배'}</h1>
 <p>${R.success?`시설은 복구되었고, 가장 높은 점수를 얻은 ${josa(esc(W.name),'이/가')} 이겼습니다.`:R.integ<=0?'내구도가 바닥나 시설이 무너졌습니다.':`시간 안에 ${P.k}개 시스템 중 ${R.done}개만 복구했습니다.`} 나는 ${i+1}위, ${r.score}점입니다. 경험치 +${PROF.last}${w>o?` · 계급이 ${RANKS[w].n}(으)로 올랐습니다!`:''}</p>
 <div class="tw"><table><tr><th>순위</th><th>이름</th><th>비밀 직책</th><th>목표</th><th>복구</th><th>오입력</th><th>위조</th><th>기습</th><th>방해</th><th>점수</th></tr>${R.rows.map((x,k)=>`<tr class="${x.sid===mySid?'win':''}"><td class="n">${k+1}</td><td><b>${av(x)} ${esc(x.name)}</b></td><td><b>${x.job}</b>${x.dec?' <span style="color:var(--red);font-weight:700">기만</span>':''}<br><span class="mut">${esc(x.desc)}</span></td><td><b>${x.ok?'달성':Math.round(x.v*100)+'%'}</b></td><td class="n">${x.valid}</td><td class="n">${x.wrong}</td><td class="n">${x.forged}</td><td class="n">${x.emps}</td><td class="n">${x.sabo}</td><td class="n"><b>${x.score}</b></td></tr>`).join('')}</table></div>
 <div class="row">${isHost?'<button class="b main big" data-a="again">대기실로 돌아가기</button>':'<p>방장이 대기실로 돌아가면 이어서 할 수 있어요.</p>'}<button class="b line" data-a="leave">나가기</button></div></div></div>`}

/* ---------- 게임 중 상태 표시 ---------- */
let todo=null;
function nextGoal(){
 const c=clock(),near=l=>l.filter(Boolean).sort((a,b)=>Math.hypot(a.x-me.x,a.z-me.z)-Math.hypot(b.x-me.x,b.z-me.z))[0];
 if(ME.quar>c)return {t:'격리가 풀릴 때까지 기다리세요.'};
 if(P.ph===0)return ME.job?{t:'시설을 둘러보세요. 곧 단말기가 켜집니다.'}:{t:'직책을 고르세요.'};
 if(P.ev.dark)return {t:'전력실에서 차단기를 올리세요.',i:ITEM.breaker};if(P.ev.leak)return {t:'냉각실에서 밸브를 잠그세요.',i:ITEM.valve};
 if(P.success)return {t:'복구 끝! 남은 시간에 내 목표를 마무리하세요.'};
 const live=ME.cards.filter(x=>!filled(x)&&x.ver!==false);
 if(P.ph>=2){const g=live.filter(x=>x.ver===true||known(x)?.v===x.v);if(g.length){const i=near(g.map(x=>ITEM['con'+x.s]));return {t:`${SYS[i.sys].n} 콘솔에 검증된 코드를 입력하세요.`,i}}}
 const u=live.filter(x=>x.enc||x.ver==null);if(u.length)return {t:'분석실에서 카드가 진짜인지 확인하세요.',i:near([ITEM.lab1,ITEM.lab2])};
 const t=near(TERMS.filter(t=>(P.items[t.id]||0)<=c));return t?{t:'단말기를 조사해 새 정보를 찾으세요.',i:t}:{t:'사람을 만나 정보를 교환하세요.'}}
function hud(){
 const end=P.ends[Math.min(P.ph,3)],w=clamp(P.integ,0,100);todo=nextGoal();
 html('#tl',`<div class="ph">${PHASES[P.ph].n}<b data-exp="${end}" data-f="m">${fmt(end-clock())}</b></div><div class="lbl"><span>시설 내구도</span><span>${w}%</span></div><div class="bar ${w<40?'low':''}"><i style="width:${w}%"></i></div><div class="sys">${P.sys.map((s,i)=>`<div style="--c:${SYS[i].col}">${SYS[i].n}<u>${s.slots.map(v=>v==null?'–':`<b>${v}</b>`).join('')}</u></div>`).join('')}</div>`);
 html('#tr',`${ME.job?`<h3>${ME.job.n}${ME.dec?' <span style="color:#ff9d8c">기만</span>':''}</h3><p>${esc(ME.job.d)}</p><div class="lbl" style="margin-top:5px"><span>내 비밀 목표</span><span>${Math.round(ME.job.v*100)}%</span></div><div class="bar" style="margin-bottom:0"><i style="width:${ME.job.v*100}%"></i></div>`:'<h3>직책을 고르세요</h3>'}<div class="todo">${todo.t}</div>`);
 html('#offer',P.meet?'':ME.offers.map(o=>o.out?`<div class="o">${esc(o.name)}의 답을 기다리는 중 (${cd(o.exp,'','초')})<div class="row"><button class="b line" data-a="ocancel" data-v="${o.id}">취소</button></div></div>`:`<div class="o"><b>${esc(o.name)}</b>의 거래 제안<br>${o.label} 카드 ↔ ${o.want==null?'아무 카드':SYS[o.want].n+' 카드'} (${cd(o.exp,'','초')})<div class="row"><button class="b" data-a="oview" data-v="${o.id}">${touch?'':'<kbd>Y</kbd> '}받기</button><button class="b line" data-a="ono" data-v="${o.id}">${touch?'':'<kbd>N</kbd> '}거절</button></div></div>`).join(''));
 const c=clock(),pw=ME.dec&&P.ph>0?`<span class="pw ${ME.cd.emp<=c?'on':''}"><kbd>Q</kbd>기습 ${ME.cd.emp>c?cd(ME.cd.emp,'','초'):''}</span><span class="pw ${ME.cd.sabo<=c?'on':''}"><kbd>X</kbd>방해 ${ME.cd.sabo>c?cd(ME.cd.sabo,'','초'):''}</span>`:'';
 html('#keys',pw+`<span><kbd>Tab</kbd>수첩</span><span><kbd>M</kbd>지도</span><span><kbd>T</kbd>말하기</span><span><kbd>V</kbd>${micOn()?'마이크 켜짐':'마이크'}</span>`);
 if(touch)html('#tb',`${ME.dec&&P.ph>0?`<button class="pw" data-a="emp" ${ME.cd.emp>c?'disabled':''}>기습</button><button class="pw" data-a="sabo" ${ME.cd.sabo>c?'disabled':''}>방해</button>`:'<i></i><i></i>'}<button class="act" data-a="act" id="ab">조사</button><button data-a="note">수첩</button><button data-a="map">지도</button><button data-a="talk">말하기</button><button data-a="mic">${micOn()?'음성<br>켜짐':'음성'}</button>`);
 const st=ME.stun>c&&!P.meet,q=ME.quar>c&&!P.meet,d=$('#down');d.className=st?'on':q?'on q':'';html(d,st?`<div><h2>기습당했습니다</h2><p>누군가 일으켜 주거나 ${cd(ME.stun,'','초')} 뒤에 일어납니다.</p></div>`:q?`<div><h2>격리 중</h2><p>${cd(ME.quar,'','초')} 뒤에 문이 열립니다.</p></div>`:'')}
function drawChat(){
 if(P?.meet){const m=$('#ml');html(m,chatLog.map(l=>`<div><b style="color:${l.c==='#f0e2c0'||l.c==='#b7d04a'?'#6d6a3a':l.c}">${esc(l.n)}</b>${esc(l.x)}</div>`).join('')||'<p class="mut">먼저 말을 꺼내 보세요. 누가 어디에 있었는지부터 맞춰 보면 좋아요.</p>');m.scrollTop=1e6}
 const now=performance.now();html('#log',chatLog.filter(l=>now-l.at<14000||chatting).slice(-6).map(l=>`<div><b>${esc(l.n)}</b>${esc(l.x)}</div>`).join(''))}

/* ---------- 회의 ---------- */
let myVote=null,readyId=0;
function meetUI(){
 const m=P.meet,el=$('#meet');el.classList.toggle('on',!!m);el.dataset.stage=m?.stage||'';$('#hud').hidden=!!m;if(!m){myVote=null;el._k=null;return}
 if(!el._k){el._k=1;el.innerHTML='<div id="mh"></div><div id="ml"></div><div id="mv"></div><form id="mf"><button type="button" class="b line mk" data-a="mic">마이크</button><input id="mi" maxlength="120" autocomplete="off" placeholder="모두에게 말하기"><button class="b">보내기</button></form>';drawChat()}
 const why=m.type==='body'?`${josa(esc(m.by),'이/가')} ${m.room}에 쓰러진 ${josa(esc(m.victim),'을/를')} 발견했습니다.`:m.type==='call'?`${josa(esc(m.by),'이/가')} 비상 회의를 열었습니다.`:'최종 경쟁을 앞둔 마지막 회의입니다.';
 const left=`<b data-meet>${fmt(m.end-performance.now())}</b>`;
 if(m.stage==='result'){const r=m.res;
  html('#mh','<h2>투표 결과</h2>');html('#mv',`<div class="stamp ${r.out&&r.guilty?'ok':''}">${r.out?`${esc(r.name)} 격리<br>${r.guilty?'기만의 흔적이 나왔다':'아무 흔적도 없었다'}`:'아무도 격리하지 않음'}</div><p class="mut" style="padding-bottom:10px">${Object.entries(r.cnt).sort((a,b)=>b[1]-a[1]).map(([s,n])=>`${s==='skip'?'건너뛰기':esc(pl(s)?.name)} ${n}표`).join(', ')||'투표한 사람이 없습니다'}.${r.out&&!r.guilty?' 무고한 사람을 가둬 내구도가 6% 떨어졌습니다.':''}</p>`);return}
 html('#mh',`<h2>${m.type==='body'?'기습 피해자 발견':m.type==='call'?'비상 회의':'최종 회의'}</h2><p>${why}</p><div class="tm">${left} ${m.stage==='talk'?`이야기할 시간<span class="sp"></span><button class="b line" data-a="ready" ${readyId===m.id?'disabled':''}>투표로 넘어가기</button>`:'격리할 사람에게 투표하세요'}</div>`);
 html('#mv',m.stage==='talk'?'':`<div class="g">${P.players.filter(p=>p.sid!==mySid&&(p.on||p.bot)).map(p=>`<button class="${myVote===p.sid?'on':''}" data-a="vote" data-v="${p.sid}" ${myVote?'disabled':''}>${av(p)}${esc(p.name)}${m.voted.includes(p.sid)?'<em>투표함</em>':''}</button>`).join('')}<button class="${myVote==='skip'?'on':''}" data-a="vote" data-v="skip" ${myVote?'disabled':''}>건너뛰기</button></div>`)}

/* ---------- 창 ---------- */
let stopGame=null;
function open(k,o={}){stopGame?.();stopGame=null;panel={k,...o};unlock();held.clear();sfx.click();$('#panel').innerHTML='';$('#panel')._h=null;drawPanel();$('#panel').classList.add('on')}
function closePanel(){if(!panel)return;stopGame?.();stopGame=null;panel=null;$('#panel').classList.remove('on');$('#panel').innerHTML='';$('#panel')._h=null}
const frame=(t,b,{x=true,c='',tabs=''}={})=>`<div class="card" role="dialog" aria-label="${t.replace(/<[^>]*>/g,'').trim()}" style="--c:${c||'var(--teal)'}"><header><h2>${t}</h2>${x?'<button class="x" data-a="close" aria-label="닫기">✕</button>':''}</header>${tabs}<div class="bd">${b}</div></div>`;
function playGame(g,item,fin){open('game',{g,item,fin})}
function setBody(h){const p=$('#panel'),o=p.querySelector('.bd'),t=o?.scrollTop||0;html(p,h);const n=p.querySelector('.bd');if(n&&t)n.scrollTop=t}
function drawPanel(){
 const p=panel;if(!p)return;const el=$('#panel');
 if(p.k==='game'){if(el._h)return;const g=GAMES[p.g];html(el,frame(g.t,`<p style="margin-bottom:12px">${g.d}</p><div class="mg"></div>`));stopGame=g.run(el.querySelector('.mg'),()=>{if(p.won)return;p.won=1;sfx.ok();setTimeout(()=>{if(panel!==p)return;closePanel();p.fin();relock()},260)});return}
 if(p.k==='how')return setBody(frame('게임 방법',`<div class="how"><ol><li><b>시설을 살리세요.</b> 시스템마다 코드 네 자리가 비어 있습니다. 시간 안에 모두 채우지 못하면 전원 패배입니다.</li><li><b>돌아다니며 단서를 모으세요.</b> 단말기를 조사하면 코드 카드가 나오는데, 거짓도 섞여 있습니다. 분석실에서 진짜인지 확인할 수 있어요.</li><li><b>사람을 만나 거래하세요.</b> 상대에게 다가가면 카드를 주거나 바꿀 수 있습니다. 숫자를 위조해서 넘길 수도 있으니, 받은 카드는 의심하세요.</li><li><b>기습을 조심하세요.</b> 기만 계열 직책은 혼자 있는 사람을 쓰러뜨려 카드를 빼앗고, 정전을 일으킵니다. 탈락하지는 않습니다.</li><li><b>쓰러진 사람을 보면 보고하세요.</b> 모두 중앙 홀에 모여 이야기하고, 수상한 사람을 투표로 격리합니다.</li><li><b>승자는 한 명입니다.</b> 복구에 성공하면, 비밀 직책의 목표를 이루고 점수가 가장 높은 사람이 이깁니다.</li></ol><h3>조작</h3>${touch?'<p>왼쪽 동그라미로 걷고, 화면 아무 곳이나 밀어 둘러봅니다. 사람이나 장치에 가까이 가면 큰 버튼에 할 수 있는 일이 나옵니다. 휴대폰은 가로로 돌리면 더 넓게 보입니다.</p>':'<p><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> 걷기 · <kbd>Shift</kbd> 천천히 걷기 · 마우스 둘러보기 · <kbd>E</kbd> 조사하기, 말 걸기 · <kbd>Tab</kbd> 수첩 · <kbd>M</kbd> 지도 · <kbd>T</kbd> 말하기 · <kbd>V</kbd> 마이크 · <kbd>Esc</kbd> 마우스 풀기</p>'}</div>`));
 if(p.k==='set')return setBody(frame('설정',`<label class="sl">소리 크기<input type="range" id="vol" min="0" max="1" step=".05" value="${getVol()}"></label><label class="sl">시선 속도<input type="range" id="sen" min=".3" max="2.5" step=".1" value="${sens}"></label>${document.fullscreenEnabled?'<button class="b line" style="margin-top:14px" data-a="full">전체 화면 켜고 끄기</button>':touch?'<p class="mut" style="margin-top:14px">아이폰에서 넓게 보려면 사파리의 공유 버튼에서 "홈 화면에 추가"를 누른 뒤 그 아이콘으로 여세요.</p>':''}${inGame()?'<div class="row" style="margin-top:18px"><button class="b line" data-a="how">게임 방법</button><button class="b line" data-a="leave">게임에서 나가기</button></div>':''}`));
 if(!P)return;const I=ITEM[p.item],c=clock();
 if(p.k==='job'){if(!ME.choices)return;const cl=CLASSES[ME.cls];return setBody(frame('비밀 직책을 고르세요',`<p style="margin-bottom:14px">고른 직책은 나만 볼 수 있습니다. 이 목표를 이루면 큰 점수를 얻습니다.</p><div class="jobs">${ME.choices.map((j,i)=>`<button data-a="pick" data-v="${i}"><small>${j.c}</small><h3>${j.n}</h3><p>${esc(j.d)}</p></button>`).join('')}</div>${ME.dec?'<p style="margin-top:14px;color:var(--red);font-weight:600">당신은 기만 계열입니다. 혼자 있는 사람을 기습하고 시설을 방해할 수 있습니다. 하지만 시설이 무너지면 당신도 집니다.</p>':''}<p style="margin-top:12px"><b>특기: ${cl.n}</b><br>${cl.d}</p>`,{x:false,c:'var(--red)'}))}
 if(p.k==='lab'){const L=sorted().filter(x=>!filled(x));return setBody(frame(I?'분석기':'휴대용 검증기',p.wait?`<p>분석하는 중입니다…</p><div class="bar" style="height:14px;margin-top:14px"><i style="width:100%;transition:width 2.6s linear" class="go"></i></div>`:`<p style="margin-bottom:12px">카드를 눌러 확인하세요. 암호 카드는 먼저 풀어야 숫자가 보입니다.</p><div class="cards">${L.map(x=>cardHtml(x,{btn:x.ver==null&&(I||!x.enc)?'lab':'',extra:x.enc?'<span class="s"><b>눌러서 암호 풀기</b></span>':x.ver==null?'<span class="s"><b>눌러서 검증</b></span>':''})).join('')||'<p>확인할 카드가 없습니다.</p>'}</div>`))}
 if(p.k==='con'){const s=P.sys[I.sys],sy=SYS[I.sys],L=sorted().filter(x=>x.s===I.sys&&!filled(x)),b=P.items[I.id]>c,sel=L.find(x=>x.id===p.sel);
  return setBody(frame(sy.n+' 콘솔',`<div class="slots">${s.slots.map((v,i)=>`<div class="${v!=null?'f':''}">${v??'–'}<small>${i+1}번</small></div>`).join('')}</div>${s.done?'<div class="stamp ok">복구 완료</div>':P.ph<2?`<p style="margin-top:12px">시설 복구 단계가 되면 입력할 수 있습니다. ${cd(P.ends[1],'','초')} 남았습니다.</p>`:`<h3>넣을 카드</h3><div class="cards">${L.map(x=>cardHtml(x,{btn:x.enc?'':'csel',sel:x.id===p.sel})).join('')||`<p style="grid-column:1/-1">가진 ${sy.n} 카드가 없습니다. 단말기를 찾거나 다른 사람과 바꿔 보세요.</p>`}</div>${sel?`<div class="row" style="margin-top:14px"><button class="b main big" data-a="csub" ${b?'disabled':''}>${b?cd(P.items[I.id],'콘솔 재부팅 ','초'):`${sel.q+1}번 칸에 ${sel.v} 입력`}</button><span class="mut">${sel.ver?'검증된 카드입니다.':`틀리면 내구도가 ${P.ph===3?12:8}% 떨어지고, 카드는 사라집니다.`}</span></div>`:''}`}`,{c:sy.col}))}
 if(p.k==='cctv'){if(!el._h)html(el,frame('보안실 CCTV',`<p style="margin-bottom:10px">${ME.cls==='WATCHER'?'감시관의 눈에는 이름까지 보입니다.':'점 하나가 한 사람입니다. 누구인지는 알 수 없습니다.'}</p><div class="map"><canvas width="1230" height="930"></canvas></div>`,{c:'#a8443a'}));return}
 if(p.k==='map'){if(!el._h)html(el,frame('시설 지도',`<div class="map"><canvas width="1230" height="930"></canvas></div><p class="mut" style="margin-top:8px">화살표가 나, 작은 네모가 단말기입니다. 불이 꺼진 단말기는 다시 켜지는 중입니다.</p>`));return}
 if(p.k==='trace')return setBody(frame('기록 조회기',`<h3>카드가 거쳐 온 길</h3><div class="cards">${sorted().map(x=>cardHtml(x,{btn:x.path?'':'trace',extra:`<span class="s"><b>${x.path?esc(x.path):'눌러서 추적'}</b></span>`})).join('')||'<p>가진 카드가 없습니다.</p>'}</div><h3>시설 기록</h3>${ME.conlog?.length?`<table>${[...ME.conlog].reverse().map(l=>`<tr><td>${Math.max(0,Math.round((c-l.t)/1000/5)*5)}초 전</td><td>${l.m}</td><td>${l.names?'그 방에 있던 사람: '+l.names.map(esc).join(', '):`그 방에 ${l.n}명 있었음`}</td></tr>`).join('')}</table>`:'<p class="mut">아직 기록이 없습니다.</p>'}`,{c:'#8a6a45'}));
 if(p.k==='board'){const o=p.o||(p.o=[]);return setBody(frame('상황판',`<h3>올라온 복구 순서</h3>${P.orders.length?`<table>${P.orders.map(x=>`<tr><td><b>${esc(x.n)}</b></td><td>${x.o.map(i=>SYS[i].n).join(' → ')}</td></tr>`).join('')}</table>`:'<p class="mut">아직 아무도 올리지 않았습니다.</p>'}<h3>내 제안: ${o.map(i=>SYS[i].n).join(' → ')||'순서대로 누르세요'}</h3><div class="pick">${P.sys.map((_,i)=>`<button class="${o.includes(i)?'on':''}" data-a="ord" data-v="${i}">${SYS[i].n}</button>`).join('')}</div><button class="b" style="margin-top:12px" data-a="osend" ${o.length<2?'disabled':''}>상황판에 올리기</button>`,{c:'#76659e'}))}
 if(p.k==='sabo')return setBody(frame('방해 공작',`<div class="jobs"><button data-a="sdo" data-v="dark"><h3>정전</h3><p>시설 전체의 불을 끕니다. 누군가 차단기를 올릴 때까지 이어집니다.</p></button><button data-a="sdo" data-v="leak"><h3>냉각수 누출</h3><p>밸브를 잠글 때까지 내구도가 떨어집니다. 사람들이 냉각실로 몰립니다.</p></button></div>`,{c:'var(--red)'}));
 if(p.k==='ppl')return drawPpl(p);
 if(p.k==='offer'){const o=ME.offers.find(x=>x.id===p.id);if(!o)return closePanel();const L=sorted().filter(x=>!filled(x)&&(o.want==null||x.s===o.want)),s=L.find(x=>x.id===p.sel);
  return setBody(frame(esc(o.name)+'의 제안',`<p><b>${o.label}</b> 카드를 줄 테니 <b>${o.want==null?'아무 카드':SYS[o.want].n+' 카드'}</b>를 달라고 합니다. 진짜인지는 알 수 없습니다.</p><h3>내가 줄 카드</h3><div class="cards">${L.map(x=>cardHtml(x,{btn:'sel',sel:x.id===p.sel})).join('')||'<p style="grid-column:1/-1">줄 수 있는 카드가 없습니다.</p>'}</div>${s?forgeHtml(s,p):''}<div class="row" style="margin-top:14px"><button class="b main" data-a="oyes" ${s?'':'disabled'}>바꾸기</button><button class="b line" data-a="ono" data-v="${o.id}">거절</button></div>`))}
 if(p.k==='note')return drawNote(p)}
const forgeHtml=(s,p)=>ME.forge<1?'<p class="mut" style="margin-top:12px">위조할 수 있는 횟수를 모두 썼습니다.</p>':s.enc?'<p class="mut" style="margin-top:12px">암호 카드는 위조할 수 없습니다.</p>':`<h3>건넬 숫자 <span class="mut" style="font-family:var(--t)">${p.val==null||p.val===s.v?'그대로 줍니다':`${s.v}을 ${p.val}(으)로 위조합니다`} · 위조 ${ME.forge}번 남음</span></h3><div class="pick">${Array.from({length:10},(_,i)=>`<button class="dig ${(p.val??s.v)===i?'on':''}" data-a="val" data-v="${i}">${i}</button>`).join('')}</div>`;
function drawPpl(p){const T=pl(p.sid);if(!T)return closePanel();const L=sorted().filter(x=>!filled(x)),s=L.find(x=>x.id===p.sel),bl=ME.blocked.includes(p.sid);
 const tab=(k,n)=>`<button class="${p.tab===k?'on':''}" data-a="ptab" data-v="${k}">${n}</button>`;p.tab=p.tab||'trade';let b='';
 if(p.tab!=='etc')b=P.ph<1?'<p>정보 교환은 탐색 단계부터 할 수 있습니다.</p>':`<p style="margin-bottom:10px">${p.tab==='trade'?'내놓을 카드를 고르세요. 상대가 받아들이면 서로 바꿉니다.':'그냥 건네줄 카드를 고르세요. 내 카드도 그대로 남습니다.'}</p><div class="cards">${L.map(x=>cardHtml(x,{btn:'sel',sel:x.id===p.sel})).join('')||'<p style="grid-column:1/-1">가진 카드가 없습니다. 단말기를 먼저 조사하세요.</p>'}</div>${s?forgeHtml(s,p)+(p.tab==='trade'?`<h3>받고 싶은 카드</h3><div class="pick"><button class="${p.want==null?'on':''}" data-a="want" data-v="">아무거나</button>${P.sys.map((_,i)=>`<button class="${p.want===i?'on':''}" data-a="want" data-v="${i}">${SYS[i].n}</button>`).join('')}</div>`:'')+`<button class="b main" style="margin-top:14px" data-a="psend">${p.tab==='trade'?'거래 제안하기':'건네주기'}</button>`:''}`;
 else b=`<h3>다음 행동 예측</h3><p class="mut" style="margin-bottom:8px">${ME.pred?`${esc(pl(ME.pred.to)?.name)}의 다음 행동을 "${ACT_TYPES[ME.pred.what]}"(으)로 예측해 두었습니다.`:josa(esc(T.name),'이/가')+' 다음에 무엇을 할지 맞혀 보세요.'}</p>${ME.pred?'':`<div class="pick">${Object.entries(ACT_TYPES).map(([k,n])=>`<button data-a="pred" data-v="${k}">${n}</button>`).join('')}</div>`}<h3>관계</h3><button class="b line" data-a="block">${bl?'다시 거래하기':'관계 끊기 (서로 거래할 수 없게 됩니다)'}</button>`;
 setBody(frame(`${av(T)} ${esc(T.name)}`,b,{c:COLORS[T.ci%20],tabs:`<div class="tabs">${tab('trade','거래')}${tab('give','건네기')}${tab('etc','예측·관계')}</div>`}))}
function drawNote(p){p.tab=p.tab||'cards';const tab=(k,n)=>`<button class="${p.tab===k?'on':''}" data-a="ptab" data-v="${k}">${n}</button>`;let b='';
 if(p.tab==='cards')b=`${ME.cls==='VERIFIER'?`<button class="b" style="margin-bottom:12px" data-a="plab" ${ME.cd.lab>clock()?'disabled':''}>휴대용 검증기 ${ME.cd.lab>clock()?cd(ME.cd.lab,'','초'):'쓰기'}</button>`:''}<div class="cards">${sorted().map(x=>cardHtml(x)).join('')||'<p>가진 카드가 없습니다.</p>'}</div>`;
 if(p.tab==='code')b=`<p style="margin-bottom:8px">내가 가진 정보를 칸마다 모았습니다. 값이 갈리면 누군가의 정보가 거짓입니다.</p><table><tr><th>시스템</th>${Array.from({length:P.q},(_,i)=>`<th>${i+1}번</th>`).join('')}</tr>${P.sys.map((s,i)=>`<tr><td><b>${SYS[i].n}</b></td>${s.slots.map((v,j)=>`<td class="n">${v!=null?`<b style="color:var(--teal)">${v} 완료</b>`:(o=>o?`<b>${o.v} 공개</b>`:[...new Set(ME.cards.filter(c=>c.s===i&&c.q===j&&!c.enc).map(c=>c.ver===false?`<s>${c.v}</s>`:c.ver?`<b>${c.v}</b>`:c.v+'?'))].join(', ')||'–')(P.open.find(o=>o.s===i&&o.q===j))}</td>`).join('')}</tr>`).join('')}</table>`;
 if(p.tab==='ppl')b=`<table><tr><th>이름</th><th>믿음</th><th>근거</th></tr>${P.players.filter(x=>x.sid!==mySid).map(x=>{const t=ME.trust[x.sid];return `<tr><td>${av(x)} <b>${esc(x.name)}</b>${x.on||x.bot?'':' (나감)'}${ME.blocked.includes(x.sid)?' (끊음)':''}</td><td class="n"><b>${t.s}</b></td><td class="mut">${[t.ok&&`진짜 정보 ${t.ok}번`,t.bad&&`<span style="color:var(--red)">거짓 정보 ${t.bad}번</span>`,t.tr&&`거래 ${t.tr}번`,t.br&&'관계를 끊음'].filter(Boolean).join(', ')||'아직 모름'}</td></tr>`}).join('')}</table><p class="mut" style="margin-top:8px">내가 겪은 일만으로 계산한 값이라 사실과 다를 수 있습니다.</p>`;
 if(p.tab==='log')b=`<table>${[...ME.log].reverse().map(l=>`<tr><td class="n mut">${fmt(l.t)}</td><td>${esc(l.m)}</td></tr>`).join('')||'<tr><td>아직 기록이 없습니다.</td></tr>'}</table>`;
 if(p.tab==='me')b=`<h3>${ME.job?.n||''}</h3><p>${esc(ME.job?.d||'')}</p><p class="mut">목표 ${Math.round((ME.job?.v||0)*100)}% · 복구 ${ME.valid}번 · 입력 오류 ${ME.wrong}번</p><h3>특기: ${CLASSES[ME.cls].n}</h3><p>${CLASSES[ME.cls].d}</p><div class="row" style="margin-top:16px"><button class="b line" data-a="how">게임 방법</button><button class="b line" data-a="set">설정</button></div>`;
 setBody(frame('수첩',b,{tabs:`<div class="tabs">${tab('cards','카드')}${tab('code','코드 정리')}${tab('ppl','사람')}${tab('log','기록')}${tab('me','나')}</div>`}))}

/* ---------- 버튼 ---------- */
const A={
 create:()=>begin(rid(5),true,!!Q.get('local')),solo:()=>begin(rid(5),true,true,()=>{for(let i=0;i<7;i++)addBot();startGame()}),
 join:v=>{const c=(v||$('#jc')?.value||'').trim().toUpperCase();if(c.length<4){err='방 코드를 적어 주세요.';return render()}begin(c,false,!!Q.get('local'))},
 how:()=>open('how'),full:()=>{document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{})},set:()=>open('set'),close:()=>{closePanel();relock()},leave:()=>{if(isHost)net?.send({t:'bye'});setTimeout(()=>location.href=location.origin+location.pathname+(Q.get('dev')?'?dev=1':''),isHost?250:0)},
 copy:async()=>{const u=invite();try{await navigator.clipboard.writeText(u);const b=$('[data-a=copy]');b.textContent='복사했어요. 친구에게 붙여넣어 보내세요';setTimeout(()=>{$('#screen')._h=null;render()},2200)}catch(e){prompt('이 링크를 복사해 보내세요',u)}},
 kick:v=>removePlayer(v),mode:v=>setMode(+v),bot:()=>addBot(),start:()=>startGame(),again:()=>backToLobby(),
 pick:v=>{act({type:'pick',i:+v});closePanel();relock()},
 lab:v=>{const c=ME.cards.find(x=>x.id===v),item=panel.item,o=panel;if(!c||o.wait)return;o.wait=1;drawPanel();requestAnimationFrame(()=>{const b=$('#panel .go');if(b){b.style.width='0';b.offsetWidth;b.style.width='100%'}});setTimeout(()=>{if(panel!==o)return;act({type:'lab',item,card:v,op:c.enc?'decrypt':'verify'});if(!item)return closePanel();o.wait=0;setTimeout(drawPanel,60)},2600)},
 plab:()=>open('lab'),csel:v=>{panel.sel=v;drawPanel()},csub:()=>{act({type:'submit',item:panel.item,card:panel.sel});panel.sel=null},trace:v=>act({type:'trace',item:panel.item,card:v}),
 ord:v=>{const o=panel.o,i=o.indexOf(+v);i<0?o.push(+v):o.splice(i,1);drawPanel()},osend:()=>{act({type:'order',item:panel.item,order:panel.o});panel.o=[]},
 sabo:()=>ME.dec&&ME.cd.sabo<=clock()&&open('sabo'),sdo:v=>{act({type:'sabo',what:v});closePanel();relock()},
 ptab:v=>{panel.tab=v;panel.sel=null;panel.val=null;drawPanel()},sel:v=>{panel.sel=v;panel.val=null;drawPanel()},val:v=>{panel.val=+v;drawPanel()},want:v=>{panel.want=v===''?null:+v;drawPanel()},
 psend:()=>{const p=panel;act({type:p.tab==='trade'?'offer':'give',to:p.sid,card:p.sel,val:p.val??null,want:p.want??null});closePanel();relock()},
 pred:v=>act({type:'predict',to:panel.sid,what:v}),block:()=>act({type:'block',to:panel.sid}),
 oview:v=>open('offer',{id:v}),ono:v=>{act({type:'respond',id:v,yes:false});if(panel?.k==='offer'){closePanel();relock()}},ocancel:v=>act({type:'cancel',id:v}),oyes:()=>{act({type:'respond',id:panel.id,yes:true,card:panel.sel,val:panel.val??null});closePanel();relock()},
 ready:()=>{act({type:'ready'});readyId=P.meet.id;meetUI()},vote:v=>{myVote=v;act({type:'vote',to:v});meetUI()},
 note:()=>open('note'),map:()=>open('map'),talk:()=>openChat(),mic:()=>toggleMic(),emp:()=>doEmp(),act:()=>doAct(),help:()=>doHelp(),say:v=>{act({type:'say',text:v});closeChat()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&!b.disabled){initAudio();A[b.dataset.a]?.(b.dataset.v);return}if(e.target.id==='panel'&&panel&&!['job','game'].includes(panel.k))A.close()});
document.addEventListener('input',e=>{if(e.target.id==='vol')setVol(+e.target.value);if(e.target.id==='sen'){sens=+e.target.value;localStorage.setItem('np_sens',sens)}});
document.addEventListener('submit',e=>{e.preventDefault();const i=e.target.querySelector('input');if(i.value.trim())act({type:'say',text:i.value});i.value='';if(e.target.id==='cf')closeChat()});

/* ---------- 말하기와 음성 ---------- */
let chatting=false;
function openChat(){if(!inGame()||P.meet)return;unlock();chatting=true;document.body.classList.add('chatting');html('#qk',QUICK.map(q=>`<button type="button" data-a="say" data-v="${q}">${q}</button>`).join(''));$('#cf').hidden=false;drawChat();$('#ci').focus({preventScroll:true})}
function closeChat(){if(!chatting)return;chatting=false;document.body.classList.remove('chatting');$('#cf').hidden=true;$('#ci').blur();drawChat();relock()}
// 말하기 말고 목소리: 켜고 끄기, 알림, 거리에 따른 크기
const inApp=/KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(|Line\//i.test(navigator.userAgent);
const micErr=e=>!navigator.mediaDevices?.getUserMedia||inApp?'이 앱 안에서는 마이크를 쓸 수 없어요. 주소를 복사해 크롬이나 사파리에서 열어 주세요.':e?.name==='NotFoundError'?'마이크를 찾지 못했어요. 마이크나 이어폰이 꽂혀 있는지 확인해 주세요.':e?.name==='NotReadableError'?'다른 앱이 마이크를 쓰고 있어요. 통화나 녹음 앱을 닫고 다시 눌러 주세요.':/iPhone|iPad|Macintosh.*Mobile/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform)?'마이크 권한이 꺼져 있어요. 주소창의 버튼을 누르고 웹 사이트 설정에서 마이크를 허용한 뒤 새로 고쳐 주세요.':'마이크 권한이 꺼져 있어요. 주소창 왼쪽의 버튼을 눌러 마이크를 허용한 뒤 다시 눌러 주세요.';
let vsT;function vsay(t,k='',ms=5200){const e=$('#vt');clearTimeout(vsT);e.textContent=t;e.className=t?'on '+k:'';if(t&&ms)vsT=setTimeout(()=>e.className='',ms)}
voiceSetup({ctx:()=>null,tell:k=>k==='tap'?vsay('화면을 한 번 누르면 다른 사람의 목소리가 들립니다','tap',0):k==='cut'?vsay('마이크가 끊겼어요. 음성 버튼을 다시 눌러 주세요.','bad'):vsay('')});
async function toggleMic(){if(!net)return;if(micOn()){stopMic();vsay('마이크를 껐습니다.','',1800)}else try{await startMic();vsay('마이크를 켰습니다. 가까이 있는 사람에게 들립니다. 회의에서는 모두에게 들립니다.')}catch(e){vsay(micErr(e),'bad',8000)}if(P)hud()}
const volOf=id=>{if(!inGame()||P.meet)return 1;const p=P.players.find(x=>x.net===id),a=p&&ag.get(p.sid);if(!a||p.stun)return 0;const d=Math.hypot(a.x-me.x,a.z-me.z);return clamp(1-(d-4)/14,0,1)*(los(a.x,a.z,me.x,me.z)?1:.5)};
setInterval(()=>{if(net){mix(volOf);for(const b of $$('.mk'))b.classList.toggle('on',micOn())}},150);

/* ---------- 조작 ---------- */
const keys={};let look={x:0,y:0},stick={x:0,y:0};const cv=$('#cv');
const locked=()=>document.pointerLockElement===cv;
const unlock=()=>{if(locked())document.exitPointerLock();for(const k in keys)keys[k]=false};
const relock=()=>{if(!touch&&inGame()&&!panel&&!P.meet&&!chatting)try{cv.requestPointerLock()?.catch?.(()=>{})}catch(e){}};
addEventListener('keydown',e=>{
 const typing=/INPUT|TEXTAREA/.test(document.activeElement?.tagName)&&document.activeElement.type!=='range';
 if(e.code==='Escape'){if(chatting)closeChat();else if(panel&&panel.k!=='job'){closePanel()}return}
 if(typing||!inGame())return;
 if(e.code==='KeyV'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){toggleMic();return}
 if(panel){if(e.code==='Tab'&&panel.k==='note'||e.code==='KeyM'&&panel.k==='map'||e.code==='KeyE'&&!['job','game'].includes(panel.k)){e.preventDefault();A.close()}return}
 if(P.meet)return;if(e.ctrlKey||e.metaKey||e.altKey)return;
 keys[e.code]=true;if(e.repeat)return;
 const of=ME.offers.find(o=>!o.out);
 switch(e.code){case 'KeyE':doAct();break;case 'KeyR':doHelp();break;case 'KeyQ':doEmp();break;case 'KeyX':A.sabo();break;case 'Tab':e.preventDefault();open('note');break;case 'KeyM':open('map');break;case 'KeyT':case 'Enter':e.preventDefault();openChat();break;case 'KeyY':of&&A.oview(of.id);break;case 'KeyN':of&&A.ono(of.id);break}
 if(/^Arrow|Space/.test(e.code))e.preventDefault()});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false});addEventListener('resize',()=>view=-1);
let drag=null;
cv.addEventListener('pointerdown',e=>{if(!inGame())return;initAudio();if(e.pointerType==='mouse'&&!touch){relock();if(!locked())drag={id:e.pointerId,x:e.clientX,y:e.clientY};return}drag={id:e.pointerId,x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)});
let lockAt=0;document.addEventListener('pointerlockchange',()=>lockAt=performance.now());
addEventListener('pointermove',e=>{if(locked()){if(performance.now()-lockAt<120||Math.abs(e.movementX)+Math.abs(e.movementY)>350)return;me.yaw-=e.movementX*.0021*sens;me.pitch=clamp(me.pitch-e.movementY*.0021*sens,-1.35,1.35)}else if(drag&&e.pointerId===drag.id){const k=(e.pointerType==='touch'?.0056:.004)*sens;me.yaw-=(e.clientX-drag.x)*k;me.pitch=clamp(me.pitch-(e.clientY-drag.y)*k,-1.35,1.35);drag.x=e.clientX;drag.y=e.clientY}});
for(const t of ['pointerup','pointercancel'])addEventListener(t,e=>{if(drag?.id===e.pointerId)drag=null});
{const s=$('#stick'),k=s.firstElementChild;let id=null;s.style.pointerEvents='auto';s.style.touchAction='none';const mv=e=>{if(e.pointerId!==id)return;const r=s.getBoundingClientRect();let x=(e.clientX-r.left-62)/48,y=(e.clientY-r.top-62)/48;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}stick={x,y};k.style.transform=`translate(${x*38}px,${y*38}px)`};
 s.addEventListener('pointerdown',e=>{id=e.pointerId;s.setPointerCapture(id);mv(e)});s.addEventListener('pointermove',mv);for(const t of ['pointerup','pointercancel'])s.addEventListener(t,()=>{id=null;stick={x:0,y:0};k.style.transform=''})}
function setTouch(v){if(touch===v&&document.body.classList.contains('touch')===v)return;touch=v;document.body.classList.toggle('touch',v);if(v)unlock();if(P&&screen==='game')hud()}
document.body.classList.toggle('touch',touch);
// 두 손가락을 함께 쓰면 브라우저가 클릭을 만들어 주지 않으므로, 손을 떼는 순간 직접 처리한다
const starts={};
document.addEventListener('touchstart',e=>{for(const t of e.changedTouches)starts[t.identifier]=[t.clientX,t.clientY]},{passive:true,capture:true});
document.addEventListener('touchend',e=>{const b=e.target.closest?.('[data-a]');for(const t of e.changedTouches){const o=starts[t.identifier];delete starts[t.identifier];if(!b||!o||t.target!==e.target)continue;if(e.cancelable)e.preventDefault();if(b.disabled||Math.hypot(t.clientX-o[0],t.clientY-o[1])>14)continue;initAudio();A[b.dataset.a]?.(b.dataset.v)}},{passive:false});
for(const t of ['gesturestart','dblclick','contextmenu'])document.addEventListener(t,e=>e.preventDefault());
// 화면 키보드가 올라오면 입력칸을 그 위로 올린다
const vv=window.visualViewport;const kb=()=>{const k=Math.max(0,innerHeight-vv.height-vv.offsetTop),on=k>90;document.body.style.setProperty('--kb',(on?k:0)+'px');document.body.classList.toggle('kb',on);if(on&&vv.offsetTop)scrollTo(0,0)};if(vv){vv.addEventListener('resize',kb);vv.addEventListener('scroll',kb)}
// 게임 중에는 화면이 저절로 꺼지지 않게 한다
let wl=null;const wake=async()=>{if(!navigator.wakeLock||wl||document.hidden||!(L||P))return;try{wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>wl=null)}catch(e){}};document.addEventListener('visibilitychange',wake);setInterval(wake,5000);

/* ---------- 바라보는 대상 ---------- */
let aim=null;
function findAim(){
 if(!inGame()||P.meet||panel||ME.stun>clock())return null;const fx=-Math.sin(me.yaw),fz=-Math.cos(me.yaw);let best=null,bs=9;
 const test=(x,z,max,min,bias,o)=>{const dx=x-me.x,dz=z-me.z,d=Math.hypot(dx,dz);if(d>max)return;const dot=d<.5?1:(dx*fx+dz*fz)/d;if(dot<min)return;const s=d-dot*2+bias;if(s<bs&&los(me.x,me.z,x,z)){bs=s;best=o}};
 for(const i of ITEMS)test(i.x,i.z,i.type==='meeting'?3.9:2.7,.5,i.type==='meeting'?1.4:0,{i});
 for(const p of P.players){if(p.sid===mySid)continue;const a=ag.get(p.sid);if(!a||!a.on)continue;test(a.g.position.x,a.g.position.z,p.stun?4.2:3,p.stun?.35:.78,p.stun?-1.5:-.3,{p})}
 return best}
function aimText(a){
 if(!a)return null;const c=clock(),k=touch?'':'<kbd>E</kbd>';
 if(a.p){if(a.p.stun)return [`${k}쓰러진 ${esc(a.p.name)} 보고하기`,`${touch?'':'<kbd>R</kbd>'}일으키기`];return [`${k}${josa(esc(a.p.name),'과/와')} 이야기하기`]}
 const i=a.i,no=t=>[`<em>${t}</em>`];
 if(ME.quar>c&&i.type!=='term')return no('격리 중에는 쓸 수 없음');
 switch(i.type){
 case 'term':return P.ph<1?no('아직 꺼져 있는 단말기'):P.items[i.id]>c?no(cd(P.items[i.id],'다시 켜지기까지 ','초')):[k+'단말기 조사하기'];
 case 'console':return P.sys[i.sys]?[k+SYS[i.sys].n+' 콘솔 쓰기']:no('전원이 끊긴 콘솔');
 case 'lab':return [k+'카드 분석하기'];case 'cctv':return [k+'CCTV 보기'];case 'trace':return [k+'기록 조회하기'];case 'board':return [k+'상황판 보기'];
 case 'breaker':return P.ev.dark?[k+'차단기 올리기']:no('차단기 정상');case 'valve':return P.ev.leak?[k+'밸브 잠그기']:no('밸브 정상');
 case 'meeting':return P.ph<1?null:ME.meets<1?no('비상 회의는 한 번만 열 수 있음'):P.meetCd>c?no(cd(P.meetCd,'비상 회의까지 ','초')):[k+'비상 회의 열기']}}
function doAct(){const a=aim;if(!a)return;const c=clock();
 if(a.p)return a.p.stun?act({type:'report',to:a.p.sid}):open('ppl',{sid:a.p.sid});
 const i=a.i;if(ME.quar>c&&i.type!=='term')return;
 if(i.type==='term'){if(P.ph<1||P.items[i.id]>c)return;return playGame(['wave','timing','seq'][rnd(3)],i.id,()=>act({type:'term',item:i.id}))}
 if(i.type==='breaker')return P.ev.dark&&playGame('order',i.id,()=>act({type:'fix',item:i.id}));if(i.type==='valve')return P.ev.leak&&playGame('timing',i.id,()=>act({type:'fix',item:i.id}));
 if(i.type==='meeting')return act({type:'meeting',item:i.id});
 if(i.type==='console'&&!P.sys[i.sys])return;
 open({console:'con',lab:'lab',cctv:'cctv',trace:'trace',board:'board'}[i.type],{item:i.id});if(i.type==='cctv')act({type:'cctv',item:i.id});if(i.type==='trace')act({type:'conlog',item:i.id})}
const doHelp=()=>aim?.p?.stun&&act({type:'help',to:aim.p.sid});
function doEmp(){if(!inGame()||!ME.dec||ME.cd.emp>clock()||P.meet||panel)return;let t=null,bd=3;const fx=-Math.sin(me.yaw),fz=-Math.cos(me.yaw);
 for(const p of P.players){const a=ag.get(p.sid);if(!a||p.stun||p.quar)continue;const dx=a.g.position.x-me.x,dz=a.g.position.z-me.z,d=Math.hypot(dx,dz);if(d<bd&&(dx*fx+dz*fz)/d>.5){bd=d;t=p}}
 t?act({type:'emp',to:t.sid}):feed('바로 앞에 있는 사람만 기습할 수 있습니다.','me bad',2200)}

/* ---------- 지도 그리기 ---------- */
let base=null;
function drawMap(c,cctv){
 const W=1230,s=30;if(!base){base=document.createElement('canvas');base.width=W;base.height=930;const g=base.getContext('2d');g.fillStyle='#16211e';g.fillRect(0,0,W,930);for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const r=grid[y*GW+x];if(r<0)continue;g.fillStyle=r===11?'#46544f':'#d9d3c0';g.fillRect(x*s,y*s,s+.5,s+.5)}
  ROOMS.forEach(r=>{if(r.x0==null)return;const w=(r.x1-r.x0+1)*s,h=(r.y1-r.y0+1)*s;g.fillStyle=r.col;g.fillRect(r.x0*s,r.y0*s,w,8);g.fillStyle='#1d2422';g.font='34px "Black Han Sans","Malgun Gothic",sans-serif';g.textAlign='center';g.fillText(r.n,r.x0*s+w/2,r.y0*s+h/2+12)})}
 c.drawImage(base,0,0);const t=clock(),k=s/CW;

 if(cctv){if(P.ev.dark){c.fillStyle='rgba(10,14,13,.92)';c.fillRect(0,0,W,930);c.fillStyle='#ec6250';c.font='44px "Black Han Sans",sans-serif';c.textAlign='center';c.fillText('신호 없음: 정전',W/2,470);return}
  for(const p of P.players){const a=p.sid===mySid?me:ag.get(p.sid);if(!a||!(p.on||p.bot))continue;const nm=ME.cls==='WATCHER';c.fillStyle=nm?COLORS[p.ci%20]:'#c8352b';c.beginPath();if(p.stun)c.rect(a.x*k-14,a.z*k-5,28,10);else c.arc(a.x*k,a.z*k,11,0,7);c.fill();c.strokeStyle='#fff';c.lineWidth=3;c.stroke();if(nm){c.font='700 24px "IBM Plex Sans KR","Malgun Gothic",sans-serif';c.textAlign='center';c.lineWidth=6;c.strokeStyle='#e9e4d4';c.strokeText(p.name,a.x*k,a.z*k-18);c.fillStyle='#1d2422';c.fillText(p.name,a.x*k,a.z*k-18)}}return}
 for(const i of TERMS){c.fillStyle=P.ph>0&&!(P.items[i.id]>t)?'#2f9d7c':'#8d8778';c.fillRect(i.x*k-9,i.z*k-9,18,18)}
 if(todo?.i){c.strokeStyle='#c8352b';c.lineWidth=5;c.beginPath();c.arc(todo.i.x*k,todo.i.z*k,20+Math.sin(performance.now()/200)*3,0,7);c.stroke()}
 c.save();c.translate(me.x*k,me.z*k);c.rotate(-me.yaw);c.fillStyle='#c8352b';c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.moveTo(0,-20);c.lineTo(13,13);c.lineTo(0,6);c.lineTo(-13,13);c.closePath();c.fill();c.stroke();c.restore()}


function padMap(){const g=world.padCtx;if(!base){const c=document.createElement('canvas').getContext('2d');drawMap(c)}const k=15,z=.62;g.setTransform(1,0,0,1,0,0);g.fillStyle='#16211e';g.fillRect(0,0,200,250);g.translate(100,150);g.rotate(me.yaw);g.scale(z,z);g.drawImage(base,-me.x*k,-me.z*k);
 for(const i of TERMS){g.fillStyle=P.ph>0&&!(P.items[i.id]>clock())?'#2f9d7c':'#8d8778';g.fillRect((i.x-me.x)*k-8,(i.z-me.z)*k-8,16,16)}
 if(todo?.i){g.strokeStyle='#c8352b';g.lineWidth=7;g.beginPath();g.arc((todo.i.x-me.x)*k,(todo.i.z-me.z)*k,17,0,7);g.stroke()}
 g.setTransform(1,0,0,1,100,150);g.fillStyle='#c8352b';g.strokeStyle='#fff';g.lineWidth=2.5;g.beginPath();g.moveTo(0,-13);g.lineTo(9,9);g.lineTo(-9,9);g.closePath();g.fill();g.stroke();world.padTex.needsUpdate=true}

/* ---------- 매 프레임 ---------- */
let last=performance.now(),posAt=0,uiAt=0,bob=0,stepAcc=0,camY=1.62,roll=0,view=0;const tags={},v3=new THREE.Vector3();
let posKey='';
function sendPos(force){const n=performance.now();if(!net||!P||(!force&&n-posAt<95))return;const d=[+me.x.toFixed(2),+me.z.toFixed(2),+me.yaw.toFixed(2),me.mv?1:0,me.tpn],k=d.join();if(!force&&k===posKey&&n-posAt<900)return;posAt=n;posKey=k;if(isHost)hostPos(d);net.send({t:'p',d})}
function loop(t){
 requestAnimationFrame(loop);const dt=Math.min(.06,(t-last)/1000);last=t;
 if(P&&screen==='game'){
  const c=clock(),stun=ME.stun>c&&!P.meet;let f=0,s=0;
  if(!P.meet&&!stun&&!panel&&!chatting){f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-stick.y;s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+stick.x}
  const l=Math.hypot(f,s);me.mv=l>.1;
  if(me.mv){const v=(ME.cls==='SCOUT'?4.7:4)*(keys.ShiftLeft?.45:1)*Math.min(1,l)*dt/l,sn=Math.sin(me.yaw),cs=Math.cos(me.yaw),ox=me.x,oz=me.z;slide(me,(-sn*f+cs*s)*v,(-cs*f-sn*s)*v);if(ME.quar>c&&roomAt(me.x,me.z)!==QUAR){me.x=ox;me.z=oz}const m=Math.hypot(me.x-ox,me.z-oz);bob+=m;stepAcc+=m;if(stepAcc>1.75){stepAcc=0;if(!keys.ShiftLeft)sfx.step(.8)}}
  sendPos();
  {const w=innerWidth,h=innerHeight,k=P.meet?(w<=620&&h>w?2:1):0;if(k!==view){view=k;world.cam.fov=k?86:w<h?86:72;world.cam.updateProjectionMatrix();world.holo.visible=!k;if(!k)world.cam.clearViewOffset();else world.cam.setViewOffset(w,h,k===1?$('#meet').offsetWidth/2:0,k===2?h*.33:0,w,h)}}
  camY+=((stun?.45:1.62)-camY)*Math.min(1,dt*7);roll+=((stun?.55:0)-roll)*Math.min(1,dt*7);
  {const b=P.meet?1.7:0;world.cam.position.set(me.x+Math.sin(ME.tp.yaw)*b,camY+Math.sin(bob*3.6)*.028+b*.12,me.z+Math.cos(ME.tp.yaw)*b)}world.cam.rotation.set(me.pitch,me.yaw,roll);
  world.pad.visible=!P.meet&&!stun&&!touch;world.pad.position.y=-.29+Math.sin(bob*1.8)*.008-(panel?.2:0);world.pad.position.x=innerWidth<innerHeight?.17:.34;
  world.gate.visible=P.players.some(p=>p.quar);
 }else{if(view){view=0;world.holo.visible=true;world.cam.clearViewOffset();world.resize()}const a=t/16000,L2=screen==='lobby'||screen==='result';world.pad.visible=false;world.cam.position.set(L2?41+3.2:41+Math.sin(a)*8.6,L2?1.75:2.1,L2?31+6.6:31+Math.cos(a)*6.6);world.cam.lookAt(L2?42.4:41-Math.sin(a)*2,1.25,L2?31:31-Math.cos(a)*2)}
 for(const [sid,a] of ag){const g=a.g,k=1-Math.exp(-dt*11);g.visible=a.on!==false;const dx=a.x-g.position.x,dz=a.z-g.position.z;g.position.x+=dx*k;g.position.z+=dz*k;let dy=a.yaw-g.rotation.y;g.rotation.y+=Math.atan2(Math.sin(dy),Math.cos(dy))*k;animAgent(g,dt,a.mv||Math.hypot(dx,dz)>.35,a.down&&!P?.meet);
  if(a.mv&&P&&!P.meet){a.st=(a.st||0)+dt;if(a.st>.44){a.st=0;const d=Math.hypot(a.x-me.x,a.z-me.z);if(d<12)sfx.step(.55*(1-d/12))}}}
 world.frame(dt,!!P?.ev.dark&&!P.meet&&screen==='game',!!P?.ev.leak&&screen==='game');
 drawTags(t);
 if(P&&screen==='game'){
  aim=findAim();const x=aimText(aim);html('#prompt',touch?(x?.[1]?'<button class="b main" data-a="help">일으키기</button>':''):x?x.map(y=>`<div>${y}</div>`).join(''):locked()||touch||panel||chatting?'':'<div><em>화면을 누르면 마우스로 둘러볼 수 있습니다</em></div>');$('#cross').style.opacity=panel?0:aim?1:.55;
  if(touch){const b=$('#ab');if(b){const y=x?.[0].replace(/<[^>]+>/g,'')||'가까이 가세요';if(b.textContent!==y)b.textContent=y;b.disabled=!x||x[0].includes('<em>')}}
  if(panel&&(panel.k==='map'||panel.k==='cctv')){const c=$('#panel canvas');if(c)drawMap(c.getContext('2d'),panel.k==='cctv')}
  if(t-uiAt>200){uiAt=t;padMap();world.setState(P,clock());hud();if(panel&&panel.k!=='game')drawPanel();drawChat();for(const e of $$('[data-exp]')){const r=+e.dataset.exp-clock();const w=e.dataset.f?fmt(r):e.textContent.replace(/\d+/,Math.max(0,Math.ceil(r/1000)));if(e.textContent!==w)e.textContent=w}const m=$('[data-meet]');if(m&&P.meet)m.textContent=fmt(P.meet.end-performance.now())}}
 marker()}
function project(x,y,z){v3.set(x,y,z).project(world.cam);return {x:(v3.x+1)/2*innerWidth,y:(1-v3.y)/2*innerHeight,f:v3.z<1}}
function drawTags(t){
 const show=screen==='game'||screen==='lobby',box=$('#tags'),mt=!!P?.meet;
 for(const [sid,a] of ag){let e=tags[sid];const p=pl(sid),b=bubbles[sid],d=Math.hypot(a.g.position.x-world.cam.position.x,a.g.position.z-world.cam.position.z),nm=p?.name??a.name;
  let vis=show&&a.on!==false&&(screen==='lobby'&&ag.size<=10||mt||(screen==='game'&&d<(P?.ev.dark?4:10)&&los(me.x,me.z,a.g.position.x,a.g.position.z)));const say=b&&b.until>t&&(!mt||sid===lastSay)&&(vis||(d<14&&los(me.x,me.z,a.g.position.x,a.g.position.z)));vis=vis||say;
  let q;if(vis){q=project(a.g.position.x,a.down&&!mt?.75:2.12,a.g.position.z);vis=q.f}
  if(!vis){if(e)e.style.display='none';continue}
  if(!e){e=tags[sid]=document.createElement('div');e.className='tag';box.append(e)}
  const h=`${say?`<p>${esc(b.t)}</p>`:''}${esc(nm)}${mt&&P.meet.stage==='vote'&&P.meet.voted.includes(sid)?'<small>투표함</small>':a.down&&!mt?'<small>쓰러짐</small>':''}`;html(e,h);e.style.display='';e.style.transform=`translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-100%)`;e.style.fontSize=d>7?'12px':'14px'}}
function marker(){const m=$('#mark'),i=todo?.i;if(!P||screen!=='game'||!i||P.meet||panel||ME.stun>clock()||Math.hypot(i.x-me.x,i.z-me.z)<2.6){m.style.display='none';return}
 const q=project(i.x,1.7,i.z);let x=q.x,y=q.y;const w=innerWidth,h=innerHeight;if(!q.f){x=w-x;y=h*.8}const mx=w*.08,top=h*.24,bot=h*(touch?.52:.72);if(!q.f)x=x<w/2?mx:w-mx;x=clamp(x,mx,w-mx);y=clamp(y,top,bot);m.style.display='block';m.style.transform=`translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;const s=ROOMS[i.room].n+' '+Math.round(Math.hypot(i.x-me.x,i.z-me.z))+'m',e=m.lastElementChild;if(e.textContent!==s)e.textContent=s}

/* ---------- 시작 ---------- */
(async()=>{
 render();$('#screen').classList.add('on');
 const txt=ROOMS.map(r=>r.n).join('')+SYS.map(s=>s.n).join('')+'콘솔분석기록조회상황판차단기냉각밸브CCTV';
 try{await Promise.race([document.fonts.load('40px "Black Han Sans"',txt),new Promise(r=>setTimeout(r,2500))])}catch(e){}
 try{world=new World(cv)}catch(e){console.error(e);html('#screen','<div class="home"><div><h1>3D를 켤 수 없어요</h1><p class="sub">이 브라우저에서 3D 그래픽이 꺼져 있습니다. 최신 크롬이나 엣지, 사파리로 열어 주세요.</p></div></div>');return}
 if(DEV)window.__np={HOST,ITEM,me,ag,act,open,A,world,get P(){return P},get ME(){return ME},get L(){return L},get net(){return net},get aim(){return aim},get panel(){return panel}};
 document.body.dataset.ready=1;requestAnimationFrame(loop)})();

// 목소리: 마이크를 잡고, 사람마다 보내고, 제대로 들리는지 서로 확인하고, 거리에 맞게 들려준다
// 마이크는 하나뿐이라 다시 연결되어 Net이 새로 생겨도 그대로 이어진다
let mic=null,on=false,busy=null,meter=null,ctx=()=>null,tell=()=>{};const links=new Set(),T=()=>performance.now();
export const voiceSetup=o=>{ctx=o.ctx;tell=o.tell};
export const micOn=()=>on;
const live=()=>mic&&mic.readyState==='live';
async function grab(){
 const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}),t=s.getAudioTracks()[0];
 if(mic){mic.onended=null;mic.stop()}mic=t;t.enabled=on;
 // 이어폰이 빠지거나 전화가 와서 마이크가 끊기면 다시 잡는다
 t.onended=()=>{if(mic===t)regrab()};
 meter?.src?.disconnect();meter={s,peak:0};for(const l of links)l.fresh()}
async function regrab(){if(!on){mic=null;return}try{await (busy=busy||grab())}catch(e){on=false;mic=null;for(const l of links)l.state();tell('cut')}finally{busy=null}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&on)setTimeout(()=>{if(on&&(!live()||mic.muted))regrab()},900)});
export async function startMic(){on=true;try{if(!live()||mic.muted)await (busy=busy||grab());mic.enabled=on}catch(e){on=false;throw e}finally{busy=null}for(const l of links)l.state()}
export function stopMic(){on=false;if(mic)mic.enabled=false;for(const l of links)l.state()}
export function releaseMic(){on=false;if(mic){mic.onended=null;mic.stop();mic=null}meter?.src?.disconnect();meter=null}
// 마이크로 들어오는 소리의 크기 0~1
export function micLevel(){if(!on||!meter)return 0;const A=ctx();if(!A||A.state!=='running')return 0;
 if(!meter.an){try{meter.src=A.createMediaStreamSource(meter.s);meter.an=A.createAnalyser();meter.an.fftSize=512;meter.buf=new Uint8Array(512);meter.src.connect(meter.an)}catch(e){meter.an=null;return 0}}
 meter.an.getByteTimeDomainData(meter.buf);let q=0;for(const v of meter.buf)q+=(v-128)**2;return Math.min(1,Math.sqrt(q/512)/128*5)}

/* ---------- 듣기 ---------- */
const out=new Map();let master=+(localStorage.getItem('np_voice')??1),blocked=false;
export const setVoice=v=>{master=v;try{localStorage.setItem('np_voice',v)}catch(e){}},getVoice=()=>master;
// 아이폰은 소리 크기를 코드로 바꿀 수 없어서, 멀면 소리 길을 끊는다
const fixed=(()=>{try{const a=new Audio();a.volume=.5;return a.volume!==.5}catch(e){return false}})();
const go=o=>{o.at=T();const p=o.a.play();p?.then(()=>{if(blocked&&![...out.values()].some(x=>x.a.paused)){blocked=false;tell('')}}).catch(e=>{if(e.name==='NotAllowedError'&&!blocked){blocked=true;tell('tap')}})};
function play(id,s){let o=out.get(id);if(!o){const a=document.createElement('audio');a.autoplay=true;a.setAttribute('playsinline','');a.hidden=true;document.body.append(a);out.set(id,o={a,v:-1})}
 if(o.a.srcObject!==s){o.a.srcObject=s;o.v=-1}go(o)}
function drop(id){const o=out.get(id);if(!o)return;out.delete(id);o.a.srcObject=null;o.a.remove()}
// 브라우저가 소리를 막아 두었으면 화면을 누르는 순간 다시 튼다
for(const e of ['pointerup','touchend','click','keydown'])addEventListener(e,()=>{for(const o of out.values())if(o.a.paused)go(o)},{capture:true,passive:true});
export function mix(vol){for(const [id,o] of out){const v=Math.max(0,Math.min(1,vol(id)*master));if(o.v!==v){o.v=v;if(fixed)for(const t of o.a.srcObject?.getAudioTracks()||[])t.enabled=v>=.08;else o.a.volume=v}if(o.a.paused&&!blocked&&T()-o.at>1000)go(o)}}

/* ---------- 연결 ---------- */
// 사람마다 3초에 한 번 '마이크를 켰는지, 누구와 이어졌는지, 누구 목소리가 들어오는지'를 알린다.
// 켰는데 상대에게 안 들어가면 다시 보내고, 둘이 직접 이어지지 못했으면 방장이 대신 전해 준다.
export class Link{
 constructor(net){this.net=net;this.t0=new Map();this.sent=new Map();this.inn=new Map();this.st=new Map();this.rel=new Map();links.add(this);this.n=0;this.iv=setInterval(()=>this.tick(),1500)}
 close(){links.delete(this);clearInterval(this.iv);for(const id of this.inn.keys())drop(id);this.inn.clear()}
 get host(){return !!this.net.id&&this.net.hostId?.()===this.net.id}
 join(id){this.t0.set(id,T());if(live())this.send(id);this.state(id)}
 leave(id){this.t0.delete(id);this.sent.delete(id);this.st.delete(id);for(const [f,e] of this.inn)if(f===id&&!e.via||e.via===id){this.inn.delete(f);drop(f)}for(const k of [...this.rel.keys()])if(k.split('>').includes(id))this.unrelay(k)}
 add(s,o){return this.net.room.addStream(s,o)}
 send(id){const old=this.sent.get(id),s=new MediaStream([mic]),e={s,at:T(),n:(old?.n||0)+1};if(old)this.net.room.removeStream(old.s,{target:id});this.sent.set(id,e);this.add(s,{target:id}).catch(()=>{})}
 fresh(){for(const id of this.net.peers){const o=this.sent.get(id);if(o)o.n=0;this.send(id)}}
 state(to){if(this.net.room&&this.net.id)this.net.send({t:'~v',on,ids:[...this.net.peers],hear:[...this.inn.keys()].filter(id=>this.hears(id))},to)}
 recv(d,id){const L=a=>Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,40):[];const was=this.st.get(id);this.st.set(id,{on:!!d.on,ids:L(d.ids),hear:L(d.hear),at:T()});if(!was)this.state(id)}
 stream(s,c){const f=typeof c.metadata?.f==='string'?c.metadata.f:null;if(f&&(c.peerId!==this.net.hostId?.()||f===this.net.id))return;const id=f||c.peerId,cur=this.inn.get(id);
  if(f&&cur&&!cur.via&&cur.t?.readyState==='live'&&this.net.peers.has(id))return;this.inn.set(id,{s,t:s.getAudioTracks()[0],via:f?c.peerId:null,last:0});play(id,s)}
 rx(id){const e=this.inn.get(id);if(!e?.t)return null;if(!e.r)e.r=this.net.room.getPeers()[e.via||id]?.connection?.getReceivers().find(r=>r.track===e.t);return e.r}
 // 소리가 지금도 도착하고 있는지. 브라우저는 끊긴 뒤에도 10초쯤 옛 값을 돌려주므로 시각이 바뀌는지를 본다
 pulse(id){const e=this.inn.get(id),q=this.rx(id)?.getSynchronizationSources?.()[0];if(q&&q.timestamp!==e.ts){e.ts=q.timestamp;e.seen=T()}return q&&T()-e.seen<1200?q:null}
 hears(id){const e=this.inn.get(id);if(!e?.t||e.t.readyState!=='live')return false;return this.rx(id)?.getSynchronizationSources?!!this.pulse(id):!e.t.muted}
 isOn(id){return !!this.st.get(id)?.on}
 talking(id){const e=this.inn.get(id);if(!e||!((out.get(id)?.v??0)>=(fixed?.08:.02)))return false;const l=this.pulse(id)?.audioLevel;if(l>.012)e.last=T();return e.last>0&&T()-e.last<450}
 // 내 목소리가 도착하는 사람 수
 reach(){let n=0;for(const s of this.st.values())if(s.hear.includes(this.net.id))n++;return n}
 linked(a,b){const x=this.st.get(a),y=this.st.get(b);return !x||!y||x.ids.includes(b)&&y.ids.includes(a)}
 // 이 사람과 직접 이어지지 못한 사람들
 far(id){return [...this.net.peers].filter(a=>a!==id&&!this.linked(a,id))}
 unrelay(k){const r=this.rel.get(k);if(!r)return;this.rel.delete(k);try{this.net.room.removeStream(r.s,{target:k.split('>')[1]})}catch(e){}r.s.getTracks().forEach(t=>t.stop())}
 relay(a,b){const k=a+'>'+b,n=(this.rel.get(k)?.n||0)+1,src=this.inn.get(a);this.unrelay(k);const s=new MediaStream([src.t.clone()]);s.getTracks().forEach(t=>t.enabled=true);this.rel.set(k,{s,src:src.s,at:T(),n});this.add(s,{target:b,metadata:{f:a}}).catch(()=>{})}
 tick(){if(!this.net.room||!this.net.id)return;const t=T(),me=this.net.id;if(++this.n%2===0)this.state();
  for(const [f,e] of this.inn)if(e.via&&e.t?.readyState!=='live'){this.inn.delete(f);drop(f)}
  const late=(o,s,id)=>s.at>o.at+4000&&!s.hear.includes(id)&&t-o.at>5000*Math.min(o.n,6);
  if(on&&live())for(const id of this.net.peers){const o=this.sent.get(id),s=this.st.get(id);if(!o)this.send(id);else if(s){if(s.hear.includes(me))o.n=1;else if(late(o,s,me))this.send(id)}}
  if(this.host)for(const a of this.net.peers)for(const b of this.net.peers){if(a===b)continue;const k=a+'>'+b,r=this.rel.get(k),A=this.st.get(a),B=this.st.get(b);if(!A||!B)continue;
   if(this.linked(a,b)||!A.on){if(r&&(this.linked(a,b)||!A.on&&t-r.at>60000))this.unrelay(k)}
   else if(t-Math.max(this.t0.get(a)||0,this.t0.get(b)||0)>6000&&this.hears(a)&&(!r||r.src!==this.inn.get(a).s||late(r,B,a)))this.relay(a,b)}}
}

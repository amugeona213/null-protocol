// 네트워크: Trystero(P2P) 또는 같은 브라우저 탭끼리(BroadcastChannel)
import {joinRoom} from 'trystero';
import {Q,rid} from './data.js';
const APP_ID='null-protocol.game.v2';
export class Net{
 constructor(){this.h={msg:[],join:[],leave:[],stream:[]};this.id=null;this.peers=new Set()}
 on(e,f){this.h[e].push(f)}
 emit(e,...a){for(const f of this.h[e]){try{f(...a)}catch(err){console.error(err)}}}
 async connect(code,local){
  this.local=local;
  const add=id=>{if(!this.peers.has(id)){this.peers.add(id);this.emit('join',id)}},del=id=>{if(this.peers.delete(id))this.emit('leave',id)};
  if(local){
   this.id=rid(10);this.bc=new BroadcastChannel('nullproto2-'+code);
   this.bc.onmessage=({data:m})=>{if(!m||m.from===this.id||(m.to&&m.to!==this.id))return;
    if(m.k==='hello'){add(m.from);this.bc.postMessage({k:'here',from:this.id,to:m.from})}
    else if(m.k==='here')add(m.from);else if(m.k==='bye')del(m.from);else if(m.k==='d')this.emit('msg',m.d,m.from)};
   addEventListener('pagehide',()=>this.bc.postMessage({k:'bye',from:this.id}));
   this.bc.postMessage({k:'hello',from:this.id});return}
  const relay=Q.get('relay');
  this.room=joinRoom({appId:APP_ID,identity:'none',...(relay?{relayConfig:{urls:[relay]}}:{})},'np-'+code);
  this.act=this.room.makeAction('np');
  this.act.onMessage((d,c)=>this.emit('msg',d,c.peerId));
  this.room.onPeerJoin(c=>{add(c.peerId);if(this.mic)this.room.addStream(this.mic,{target:c.peerId}).catch(()=>{})});
  this.room.onPeerLeave(c=>del(c.peerId));
  this.room.onPeerStream((s,c)=>this.emit('stream',s,c.peerId));
  this.room.onError(e=>console.warn('room',e.code||e));
  this.id=(await this.room.getSelf()).peerId;
 }
 send(d,to){
  if(this.local){this.bc?.postMessage({k:'d',from:this.id,to:to||null,d});return}
  if(this.act)this.act.send(d,to?{target:to}:undefined).catch(()=>{})}
 async startMic(){
  if(!this.mic){this.mic=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
   if(this.room)await this.room.addStream(this.mic).catch(()=>{})}
  this.mic.getAudioTracks().forEach(t=>t.enabled=true)}
 stopMic(){this.mic?.getAudioTracks().forEach(t=>t.enabled=false)}
}

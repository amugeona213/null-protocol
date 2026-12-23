// 배경 음악: art/music/compose.py가 실제 악기 녹음으로 만든 곡을 틀고, 긴장에 따라 섞는다.
// 잔잔한 곡, 불안한 곡, 위급한 곡은 빠르기와 화음이 같아서 한꺼번에 흐르게 두고 크기만 바꾼다. 그래서 곡이 끊기지 않고 분위기만 바뀐다.
import calm from './assets/bgm/calm.mp3';
import tense from './assets/bgm/tense.mp3';
import danger from './assets/bgm/danger.mp3';
import meet from './assets/bgm/meet.mp3';
import chase from './assets/bgm/chase.mp3';
import win from './assets/bgm/win.mp3';
import lose from './assets/bgm/lose.mp3';
import body from './assets/bgm/body.mp3';
import {audio} from './audio.js';
const RAW={calm,tense,danger,meet,chase,win,lose,body},LEN={calm:64,tense:64,danger:64,meet:32,chase:32},PAD=.25,LOAD=['calm','body','tense','meet','danger','chase','win','lose'];
const LOUD={calm:1.5,tense:1.05,danger:.8,meet:.95,chase:.85,win:1,lose:1,body:1};
const buf={},on={},key='np_mus';let out,duck,base=0,busy=false,mode='',lv=0;
export const getMus=()=>+(localStorage.getItem(key)??.6);
export const setMus=v=>{try{localStorage.setItem(key,v)}catch(e){}const A=audio();if(out)out.gain.setTargetAtTime(v,A.currentTime,.05)};
// 낮은 표본 속도로 풀어서 휴대폰의 메모리를 아낀다. 안 되는 브라우저에서는 그대로 푼다
const SLOW=matchMedia('(pointer:coarse)').matches?24000:32000;
function decode(A,u){const b=u.buffer.slice(u.byteOffset,u.byteOffset+u.byteLength),go=c=>new Promise((y,n)=>{const p=c.decodeAudioData(b.slice(0),y,n);p?.catch?.(()=>{})});let c=null;try{c=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(2,1,SLOW)}catch(e){}return c?go(c).catch(()=>go(A)):go(A)}
async function load(A){if(busy)return;busy=true;for(const k of LOAD){if(buf[k])continue;try{buf[k]=await decode(A,RAW[k])}catch(e){console.warn('bgm',k,e);continue}apply(.8)}}
export function startMusic(){const A=audio();if(!A||out)return;out=A.createGain();out.gain.value=getMus();duck=A.createGain();duck.connect(out);out.connect(A.destination);base=A.currentTime+.15;load(A)}
// 음마다 크기: 긴장 0~2
function want(k){if(k===mode)return k==='calm'?0:LOUD[k];if(mode!=='play')return 0;const c=(a,b)=>Math.max(0,Math.min(1,(lv-a)/(b-a)));return LOUD[k]*(k==='calm'?1-.55*c(.8,2):k==='tense'?c(.15,1):k==='danger'?c(1,1.8):0)}
function apply(t){const A=audio();if(!A||!out)return;const n=A.currentTime;
 for(const k in LEN){const v=want(k),o=on[k];if(v>.01&&!o&&buf[k]){const s=A.createBufferSource(),g=A.createGain();s.buffer=buf[k];s.loop=true;s.loopStart=PAD;s.loopEnd=PAD+LEN[k];g.gain.value=0;s.connect(g).connect(duck);const lay=LEN[k]===64,at=Math.max(n,lay?base:n);s.start(at,PAD+(lay?(at-base)%64:0));g.gain.setTargetAtTime(v,at,t);on[k]={s,g,v}}
  else if(o&&Math.abs(o.v-v)>.02){o.v=v;o.g.gain.cancelScheduledValues(n);o.g.gain.setTargetAtTime(v,n,t);if(v<=.01&&LEN[k]!==64){const q=o;on[k]=null;q.s.stop(n+t*6)}}}}
// m: 'play' 층에서(긴장 l에 따라 섞인다), 'meet' 회의, 'chase' 마지막 추격, '' 조용히
export function music(m,l=0){if(!out)return;const ch=m!==mode,q=Math.round(l*20)/20;if(!ch&&q===lv)return;const up=q>lv;mode=m;lv=q;apply(ch?m==='chase'?.25:.6:up?1.1:3)}
// 한 번만 울리는 곡. 그동안 배경 음악은 물러난다
export function sting(k,v=1){const A=audio();if(!A||!out||!buf[k])return false;const n=A.currentTime,s=A.createBufferSource(),g=A.createGain();s.buffer=buf[k];g.gain.value=LOUD[k]*v;s.connect(g).connect(out);s.start(n);const d=k==='body'?3.2:9;duck.gain.cancelScheduledValues(n);duck.gain.setTargetAtTime(.12,n,.12);duck.gain.setTargetAtTime(1,n+d,1.2);return true}
export const musicState=()=>({mode,lv,ready:Object.keys(buf),on:Object.fromEntries(Object.entries(on).filter(x=>x[1]).map(([k,o])=>[k,+o.g.gain.value.toFixed(2)]))});

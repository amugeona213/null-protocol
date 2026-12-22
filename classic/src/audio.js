// 소리: 파일 없이 전부 합성한다
let A=null,out,noiseB;
export function initAudio(){
 if(A){A.resume?.();return}
 try{A=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 out=A.createGain();out.gain.value=+(localStorage.getItem('np_vol')??.6);out.connect(A.destination);
 noiseB=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noiseB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 // 시설의 낮은 웅웅거림
 const h=A.createGain();h.gain.value=.05;h.connect(out);for(const f of [49,73.6,98.4]){const o=A.createOscillator();o.type='sine';o.frequency.value=f;o.connect(h);o.start()}
 const n=A.createBufferSource();n.buffer=noiseB;n.loop=true;const l=A.createBiquadFilter();l.type='lowpass';l.frequency.value=210;const g=A.createGain();g.gain.value=.09;n.connect(l).connect(g).connect(out);n.start()}
export const setVol=v=>{localStorage.setItem('np_vol',v);if(out)out.gain.value=v};
export const getVol=()=>+(localStorage.getItem('np_vol')??.6);
function tone(f,t,d,v=.2,type='triangle',to){if(!A)return;const o=A.createOscillator(),g=A.createGain(),s=A.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.012);g.gain.exponentialRampToValueAtTime(.0006,s+d);o.connect(g).connect(out);o.start(s);o.stop(s+d+.02)}
function hiss(t,d,v,f,q=1,type='bandpass'){if(!A)return;const n=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain(),s=A.currentTime+t;n.buffer=noiseB;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.0006,s+d);n.connect(b).connect(g).connect(out);n.start(s,Math.random());n.stop(s+d+.02)}
export const sfx={
 step:(v=1)=>hiss(0,.09,.16*v,190+Math.random()*90,1.2),
 click:()=>tone(660,0,.05,.09,'square'),
 ok:()=>{tone(523,0,.16);tone(784,.1,.3)},
 bad:()=>{tone(196,0,.22,.2,'sawtooth',120)},
 msg:()=>tone(880,0,.09,.07),
 note:()=>{tone(620,0,.1,.1);tone(740,.07,.13,.1)},
 emp:(v=1)=>{hiss(0,.5,.55*v,2400,.7);tone(1400,0,.4,.25*v,'sawtooth',60)},
 give:(v=1)=>hiss(0,.12,.16*v,3200,.8),
 err:(v=1)=>{for(let i=0;i<3;i++)tone(330,i*.16,.12,.16*v,'square')},
 fix:(v=1)=>{hiss(0,.25,.3*v,500);tone(120,.05,.7,.25*v,'sine',240)},
 help:(v=1)=>{tone(392,0,.14,.14*v);tone(587,.1,.24,.14*v)},
 dark:()=>{tone(180,0,1.3,.35,'sawtooth',28);hiss(0,.3,.3,900)},
 alarm:()=>{for(let i=0;i<3;i++){tone(520,i*.5,.24,.16,'square');tone(390,i*.5+.25,.24,.16,'square')}},
 meet:()=>{tone(110,0,1.6,.4,'sawtooth',55);for(const f of [220,233,330])tone(f,.02,1.4,.13,'square');hiss(0,.7,.3,1200)},
 phase:()=>{tone(294,0,.5,.16);tone(370,.18,.5,.16);tone(440,.36,.8,.16)}};

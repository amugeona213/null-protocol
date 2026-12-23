// 효과음: 파일 없이 전부 합성한다. 배경 음악은 music.js
let A=null,out,noiseB;
export const audio=()=>A;
// 다른 앱으로 넘어가면 소리를 멈춘다
document.addEventListener('visibilitychange',()=>{if(A)document.hidden?A.suspend?.():A.resume?.()});
export function initAudio(){
 if(A){A.resume?.();return}
 try{A=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 out=A.createGain();out.gain.value=+(localStorage.getItem('np_vol')??.6);out.connect(A.destination);
 noiseB=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noiseB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 // 시설의 낮은 웅웅거림
 const h=A.createGain();h.gain.value=.02;h.connect(out);for(const f of [49,73.6,98.4]){const o=A.createOscillator();o.type='sine';o.frequency.value=f;o.connect(h);o.start()}
 const n=A.createBufferSource();n.buffer=noiseB;n.loop=true;const l=A.createBiquadFilter();l.type='lowpass';l.frequency.value=210;const g=A.createGain();g.gain.value=.05;n.connect(l).connect(g).connect(out);n.start()}
export const setVol=v=>{localStorage.setItem('np_vol',v);if(out)out.gain.value=v};
export const getVol=()=>+(localStorage.getItem('np_vol')??.6);
function tone(f,t,d,v=.2,type='triangle',to){if(!A)return;const o=A.createOscillator(),g=A.createGain(),s=A.currentTime+t;o.type=type;o.frequency.setValueAtTime(f,s);if(to)o.frequency.exponentialRampToValueAtTime(to,s+d);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(v,s+.012);g.gain.exponentialRampToValueAtTime(.0006,s+d);o.connect(g).connect(out);o.start(s);o.stop(s+d+.02)}
function hiss(t,d,v,f,q=1,type='bandpass'){if(!A)return;const n=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain(),s=A.currentTime+t;n.buffer=noiseB;b.type=type;b.frequency.value=f;b.Q.value=q;g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.0006,s+d);n.connect(b).connect(g).connect(out);n.start(s,Math.random());n.stop(s+d+.02)}
export const sfx={
 step:(v=1)=>hiss(0,.09,.16*v,190+Math.random()*90,1.2),
 click:()=>tone(660,0,.05,.09,'square'),
 ok:()=>{tone(523,0,.16);tone(784,.1,.3)},
 bad:()=>{tone(196,0,.22,.2,'sawtooth',120)},
 nope:()=>{tone(170,0,.07,.1,'triangle',150);tone(150,.08,.09,.1,'triangle',130)},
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
 knock:(v=1)=>{for(let i=0;i<3;i++)hiss(i*.28,.12,.7*v,140,2)},
 kill:(v=1)=>{hiss(0,.3,.6*v,700,.6);tone(240,0,.7,.35*v,'sawtooth',45);hiss(.15,.6,.3*v,240,2)},
 eat:(v=1)=>{for(let i=0;i<6;i++)hiss(i*.16,.2,.45*v,150+Math.random()*180,4);tone(90,0,1.3,.4*v,'sine',38)},
 vent:(v=1)=>{hiss(0,.25,.4*v,1600,3);tone(170,0,.2,.2*v,'square',90)},
 duct:(v=1)=>{hiss(0,.16,.3*v,420+Math.random()*160,5);tone(96+Math.random()*30,.02,.3,.2*v,'triangle',60);hiss(.1,.1,.12*v,1500,6)},
 spray:(v=1)=>hiss(0,.9,.6*v,4200,.5),
 lunge:(v=1)=>{tone(120,0,.55,.5*v,'sawtooth',260);tone(88,.05,.6,.35*v,'square',170);hiss(.3,.5,.5*v,700,.7)},
 maul:(v=1)=>{hiss(0,.25,.8*v,260,.8);tone(62,0,.5,.6*v,'sine',30);for(let i=0;i<7;i++){hiss(.28+i*.19,.13,.5*v,500+Math.random()*700,2.5);tone(70+Math.random()*45,.3+i*.19,.16,.22*v,'sawtooth',44)}for(let i=0;i<3;i++)hiss(1.75+i*.14,.16,.45*v,170,4);tone(105,2.15,.7,.35*v,'sawtooth',48)},
 roar:()=>{tone(95,0,2.2,.5,'sawtooth',38);tone(142,.05,1.9,.3,'square',52);hiss(0,1.8,.4,420,.8)},
 splash:(v=1)=>{hiss(0,.22,.34*v,900+Math.random()*500,.8);hiss(.05,.3,.16*v,2600,1)},
 shield:(v=1)=>{tone(880,0,.5,.3*v,'triangle',1320);hiss(0,.3,.4*v,3000,1)},
 ghost:(v=1)=>{tone(330,0,1.1,.16*v,'sine',495);tone(660,.12,.9,.08*v,'sine',990);hiss(.1,.3,.14*v,500)},
 scan:(v=1)=>{for(let i=0;i<3;i++)tone(1180,i*.11,.06,.07*v,'sine')},
 rad:(v=1)=>{for(let i=0;i<6;i++)hiss(Math.random()*.8,.012,.34*v,4200,1)},
 pant:()=>{for(const t of [0,.55]){hiss(t,.34,.2,900,1.4);hiss(t+.3,.22,.1,520,1.4)}},
 heart:(v=1)=>{tone(58,0,.13,.6*v,'sine',42);tone(52,.19,.15,.45*v,'sine',38)},
 smash:(v=1)=>{hiss(0,.35,.8*v,1700,.6);tone(210,0,.5,.4*v,'sawtooth',52);for(let i=0;i<5;i++)hiss(.12+i*.07,.06,.3*v,2600+Math.random()*2400,4);tone(820,.05,.35,.1*v,'square',240)},
 cough:(v=1)=>{const f=420+Math.random()*260;for(const t of [0,.24]){hiss(t,.15,.55*v,f,1.6);tone(150+Math.random()*50,t,.13,.16*v,'sawtooth',92)}},
 slam:()=>{tone(70,0,1.1,.6,'sine',30);hiss(0,.5,.5,320,.7);tone(182,.02,.9,.16,'square',88);hiss(.1,1,.18,1900,.8)},
 leak:(v=1)=>hiss(0,1.15,.26*v,3600,.6),
 zap:(v=1)=>{for(let i=0;i<3;i++)hiss(i*.05+Math.random()*.03,.04,.32*v,4200,1.5);tone(98,0,.13,.12*v,'square')},
 creak:()=>{const r=Math.random();if(r<.35)tone(130+Math.random()*60,0,1.4,.05,'sawtooth',90);else if(r<.7)for(let i=0;i<4;i++)hiss(i*.21,.07,.06,300,3);else hiss(0,1.6,.05,240,6)},
 phase:()=>{tone(294,0,.5,.16);tone(370,.18,.5,.16);tone(440,.36,.8,.16)}};

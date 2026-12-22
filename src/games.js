// 장치를 다룰 때의 짧은 손 작업 4가지. 성공하면 done()을 부른다.
import {rnd,shuffle} from './data.js';
import {sfx} from './audio.js';
export const GAMES={
 wave:{t:'신호 맞추기',d:'두 손잡이를 움직여 노란 파형을 점선에 겹치세요.',run(el,done){
  el.innerHTML='<canvas width="560" height="200"></canvas><label class="sl">주파수<input type="range" min="0" max="100" value="50"></label><label class="sl">세기<input type="range" min="0" max="100" value="50"></label>';
  const c=el.querySelector('canvas').getContext('2d'),[a,b]=el.querySelectorAll('input');let ta,tb;do{ta=10+rnd(80);tb=20+rnd(75)}while(Math.abs(ta-50)<18||Math.abs(tb-50)<14);let ok=0,raf,t=0;
  const wv=(f,m,col,dash)=>{c.beginPath();c.setLineDash(dash);c.strokeStyle=col;c.lineWidth=4;for(let x=0;x<=560;x+=4){const y=100+Math.sin(x*(.012+f*.0005)+t)*(12+m*.75);x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.setLineDash([])};
  const f=()=>{t+=.03;c.fillStyle='#16211e';c.fillRect(0,0,560,200);const near=Math.abs(a.value-ta)<6&&Math.abs(b.value-tb)<8;wv(ta,tb,'#8fb7a9',[10,9]);wv(+a.value,+b.value,near?'#8fe08a':'#f2c14e',[]);ok=near?ok+1:0;if(ok>28)return done();raf=requestAnimationFrame(f)};f();return()=>cancelAnimationFrame(raf)}},
 timing:{t:'압력 조절',d:'바늘이 초록 구간에 있을 때 누르세요. 3번 성공하면 됩니다.',run(el,done){
  el.innerHTML='<canvas width="560" height="120"></canvas><button class="b big" data-g>지금! <kbd>Space</kbd></button>';
  const c=el.querySelector('canvas').getContext('2d');let x=0,d=1,n=0,z=.3+Math.random()*.4,raf,last=performance.now(),w=.2;
  const hit=()=>{if(Math.abs(x-z)<w/2){n++;sfx.ok();if(n>=3){cancelAnimationFrame(raf);return done()}z=.12+Math.random()*.76;w-=.03}else{sfx.bad();n=Math.max(0,n-1)}};
  el.querySelector('[data-g]').onpointerdown=hit;const key=e=>{if(e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)hit()}};addEventListener('keydown',key,true);
  const f=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;x+=d*dt*(.55+n*.12);if(x>1){x=1;d=-1}if(x<0){x=0;d=1}c.fillStyle='#16211e';c.fillRect(0,0,560,120);c.fillStyle='#2f6f68';c.fillRect(20+520*(z-w/2),30,520*w,60);c.fillStyle='#f2c14e';c.fillRect(17+520*x,18,6,84);for(let i=0;i<3;i++){c.fillStyle=i<n?'#8fe08a':'#4b5a55';c.fillRect(240+i*30,6,20,8)}raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f);
  return()=>{cancelAnimationFrame(raf);removeEventListener('keydown',key,true)}}},
 seq:{t:'순서 기억',d:'불이 켜지는 순서를 기억했다가 그대로 누르세요.',run(el,done){
  el.innerHTML='<div class="pad9">'+Array.from({length:9},(_,i)=>`<button data-n="${i}" aria-label="${i+1}번 버튼"></button>`).join('')+'</div>';
  const B=[...el.querySelectorAll('button')],s=shuffle([0,1,2,3,4,5,6,7,8]).slice(0,4);let at=-1,ts=[];
  const show=()=>{at=-1;s.forEach((n,i)=>{ts.push(setTimeout(()=>{B[n].className='on';sfx.click()},500+i*520),setTimeout(()=>B[n].className='',870+i*520))});ts.push(setTimeout(()=>at=0,600+s.length*520))};show();
  B.forEach((b,i)=>b.onclick=()=>{if(at<0)return;if(s[at]===i){b.className='ok';sfx.click();if(++at>=s.length)done()}else{sfx.bad();B.forEach(x=>x.className='');show()}});return()=>ts.forEach(clearTimeout)}},
 order:{t:'차단기 올리기',d:'1번부터 6번까지 순서대로 스위치를 올리세요.',run(el,done){
  const o=shuffle([1,2,3,4,5,6]);el.innerHTML='<div class="sw">'+o.map(n=>`<button data-n="${n}"><i></i>${n}</button>`).join('')+'</div>';let at=1;const B=[...el.querySelectorAll('button')];
  B.forEach(b=>b.onclick=()=>{if(+b.dataset.n===at){b.className='up';sfx.click();if(++at>6)done()}else{sfx.bad();at=1;B.forEach(x=>x.className='')}});return()=>{}}}};

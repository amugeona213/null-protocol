// 장치를 다룰 때의 짧은 손 작업. 성공하면 done()을 부른다. ui: say(글, 모양) 안내창, step(몇, 전체) 진행 표시등, bad() 틀렸을 때 흔들림
import {rnd,shuffle} from './data.js';
import {sfx} from './audio.js';
import {pop,burst} from './motion.js';
const PI=Math.PI,cvs=(el,w,h)=>{const c=el.querySelector('canvas'),k=2;c.width=w*k;c.height=h*k;const g=c.getContext('2d');g.scale(k,k);return g};
// 꾹 누르고 있기: paint(찬 정도, 누르는 중)
function hold(b,sec,paint,done){let v=0,on=false,raf,last=performance.now(),end=false;
 b.onpointerdown=e=>{on=true;try{b.setPointerCapture(e.pointerId)}catch(_){}};const off=()=>on=false,kd=e=>{if(e.code==='Space'||e.code==='KeyE'){e.preventDefault();e.stopPropagation();on=e.type==='keydown'}};b.onpointerup=b.onpointercancel=off;addEventListener('keydown',kd,true);addEventListener('keyup',kd,true);
 const f=t=>{const dt=(t-last)/1000;last=t;v=Math.max(0,Math.min(1,v+(on?dt/sec:-dt)));paint(v,on,t);b.classList.toggle('dn',on);if(v>=1&&!end){end=true;return done()}raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f);
 return()=>{cancelAnimationFrame(raf);removeEventListener('keydown',kd,true);removeEventListener('keyup',kd,true)}}
const HAND='<path d="M75 104L69 47M97 99V33M119 101l7-57M138 113l17-42M74 134L43 104" stroke-width="19" stroke-linecap="round" fill="none"/><path d="M66 100c0-9 7-13 16-13h40c12 0 21 6 21 18 0 26-4 38-12 51-5 8-10 11-20 11H95c-11 0-18-6-23-17-5-13-6-30-6-50z" stroke="none"/>';
// 바늘이 도는 압력계
const gauge=(turn)=>(el,done,ui)=>{
 el.innerHTML=`<div class="gau"><canvas></canvas><button class="hit ${turn?'whl':''}" data-g>${turn?'<svg viewBox="0 0 100 100"><g fill="none" stroke="currentColor"><circle cx="50" cy="50" r="39" stroke-width="11"/><path d="M50 50V14M50 50l31 18M50 50L19 68" stroke-width="9"/></g><circle cx="50" cy="50" r="12"/></svg>':''}<b>${turn?'돌리기':'지금!'}</b><kbd>Space</kbd></button></div>`;
 const c=cvs(el,560,262),b=el.querySelector('[data-g]'),wh=b.querySelector('svg');let x=0,ph=0,d=1,n=0,z=.3+Math.random()*.4,raf,last=performance.now(),w=.2,fl=0,fc='';
 const A=v=>PI*(1.07+.86*v),X=280,Y=244,arc=(r,a,e,col,lw)=>{c.beginPath();c.arc(X,Y,r,A(a),A(e));c.strokeStyle=col;c.lineWidth=lw;c.stroke()};
 const hit=()=>{if(n>=3)return;fl=1;if(Math.abs(x-z)<w/2){n++;fc='#8fe08a';sfx.ok();burst(b,'#8fe08a',10);ui.step(n,3);if(wh)wh.style.transform=`rotate(${n*140}deg)`;if(n>=3){cancelAnimationFrame(raf);draw();return done()}z=.12+Math.random()*.76;w-=.03;ui.say(`좋습니다. ${3-n}번 더`,'ok')}else{fc='#ff6a4f';sfx.bad();n=Math.max(0,n-1);ui.step(n,3);ui.bad((z-x)*d>0?'너무 일렀습니다':'조금 늦었습니다')}};
 b.onpointerdown=e=>{e.preventDefault();hit()};const key=e=>{if(e.code==='Space'){e.preventDefault();e.stopPropagation();if(!e.repeat)hit()}};addEventListener('keydown',key,true);
 const draw=()=>{c.clearRect(0,0,560,262);c.lineCap='butt';arc(196,-.05,1.05,'#0b0f10',62);arc(196,-.04,1.04,'#e4dfcd',52);arc(174,0,1,'#b9b29b',3);
  c.lineCap='butt';arc(209,Math.max(0,z-w/2),Math.min(1,z+w/2),'#2f9a62',24);
  c.fillStyle='#23292b';for(let i=0;i<=40;i++){const a=A(i/40),l=i%5?8:17;c.save();c.translate(X+Math.cos(a)*178,Y+Math.sin(a)*178);c.rotate(a);c.fillRect(0,-1,l,i%5?1.6:3);c.restore()}
  if(fl>0){c.globalAlpha=fl*.6;arc(196,-.04,1.04,fc,52);c.globalAlpha=1;fl-=.05}
  const a=A(x);c.save();c.translate(X,Y);c.rotate(a);c.fillStyle='rgba(0,0,0,.3)';c.beginPath();c.moveTo(-20,3);c.lineTo(214,5);c.lineTo(-20,13);c.fill();c.fillStyle='#c8301f';c.beginPath();c.moveTo(-28,-7);c.lineTo(216,-1.4);c.lineTo(216,1.4);c.lineTo(-28,7);c.closePath();c.fill();c.restore();
  c.fillStyle='#15191a';c.beginPath();c.arc(X,Y,34,0,7);c.fill();c.fillStyle='#4d595c';c.beginPath();c.arc(X,Y,25,0,7);c.fill();c.fillStyle='#8c999b';c.beginPath();c.arc(X-6,Y-8,9,0,7);c.fill()};
 const f=t=>{const dt=Math.min(.05,(t-last)/1000);last=t;ph+=dt*(1.3+n*.27);x=(1-Math.cos(ph))/2;d=Math.sin(ph)<0?-1:1;draw();raf=requestAnimationFrame(f)};ui.step(0,3);raf=requestAnimationFrame(f);
 return()=>{cancelAnimationFrame(raf);removeEventListener('keydown',key,true)}};
export const GAMES={
 wire:{t:'전선 잇기',d:'왼쪽 전선을 끌어서 같은 색 단자에 꽂으세요',run(el,done,ui){
  const col=['#d9483b','#3f86e0','#e8b23a','#4fb062'],mk=['●','■','▲','◆'],L=shuffle([0,1,2,3]),R=shuffle([0,1,2,3]),btn=(k,i,n)=>`<button data-${k}="${i}" style="--c:${col[i]}" aria-label="${k==='l'?'왼쪽':'오른쪽'} ${n+1}"><i>${mk[i]}</i></button>`;
  el.innerHTML=`<div class="wire"><div class="wl">${L.map((i,n)=>btn('l',i,n)).join('')}</div><svg></svg><div class="wr">${R.map((i,n)=>btn('r',i,n)).join('')}</div></div>`;
  const svg=el.querySelector('svg'),W=el.querySelector('.wire'),B=[...el.querySelectorAll('button')],ok=[];let on=-1,n=0,drag=null,back=null,raf=0;ui.step(0,4);
  const cord=(x1,y1,x2,y2,c)=>{const s=Math.min(46,16+Math.abs(x2-x1)*.12),m=Math.max(24,Math.abs(x2-x1)*.45),p=`M${x1} ${y1}C${x1+m} ${y1+s} ${x2-m} ${y2+s} ${x2} ${y2}`;return `<path d="${p}" stroke="rgba(0,0,0,.5)" stroke-width="15" transform="translate(0 5)"/><path d="${p}" stroke="${c}" stroke-width="11"/><path d="${p}" stroke="rgba(0,0,0,.28)" stroke-width="4" transform="translate(0 3)"/><path d="${p}" stroke="rgba(255,255,255,.4)" stroke-width="2.5" transform="translate(0 -3)"/>`};
  const y=a=>i=>{const r=svg.getBoundingClientRect(),b=el.querySelector(`[data-${a}="${i}"]`).getBoundingClientRect();return b.top+b.height/2-r.top};
  const draw=()=>{const r=svg.getBoundingClientRect(),yl=y('l'),yr=y('r');let h='';for(const i of L){if(ok.includes(i))h+=cord(0,yl(i),r.width,yr(i),col[i]);else if(drag&&i===on){const X=drag.x-r.left,Y=drag.y-r.top;h+=cord(0,yl(i),X,Y,col[i])+`<circle cx="${X}" cy="${Y}" r="9" fill="#d9a766" stroke="#5b3d1c" stroke-width="3"/>`}else{const q=back?.i===i?back:{x:0,y:0},X=34+q.x,Y=yl(i)+22+q.y;h+=cord(0,yl(i),X,Y,col[i])+`<circle cx="${X+2}" cy="${Y+1}" r="7" fill="#d9a766" stroke="#5b3d1c" stroke-width="2.500"/>`}}svg.innerHTML=h};
  const snap=(i,x,y0)=>{const r=svg.getBoundingClientRect(),X=x-r.left-34,Y=y0-r.top-y('l')(i)-22,t0=performance.now();cancelAnimationFrame(raf);(function f(t){const u=(t-t0)/260;if(u>=1||!svg.isConnected){back=null;return draw()}const k=Math.exp(-5*u)*Math.cos(u*9);back={i,x:X*k,y:Y*k};draw();raf=requestAnimationFrame(f)})(t0)};
  const mark=()=>B.forEach(x=>{const i=+(x.dataset.l??x.dataset.r);x.className=ok.includes(i)?'ok':x.dataset.l&&i===on?'on':''});
  const pick=i=>{if(ok.includes(i))return;on=i;mark()},join=i=>{if(on<0||ok.includes(i))return;if(i!==on){const o=on,g=drag;on=-1;drag=null;if(g)snap(o,g.x,g.y);sfx.bad();ui.bad('색이 다릅니다');mark();return draw()}ok.push(on);on=-1;drag=null;sfx.zap(.35);mark();draw();{const e=el.querySelector(`[data-r="${i}"] i`);pop(e,1.6);burst(e,col[i],8)}ui.step(++n,4);n>3?done():ui.say(`${4-n}개 남았습니다`,'ok')};
  B.forEach(b=>{const l=b.dataset.l;b.onclick=()=>{l?(pick(+l),sfx.click()):join(+b.dataset.r)};
   if(l){let st=null;b.addEventListener('pointerdown',e=>{if(ok.includes(+l))return;st=[e.clientX,e.clientY];pick(+l);try{b.setPointerCapture(e.pointerId)}catch(_){}});
    b.addEventListener('pointermove',e=>{if(!st||on!==+l)return;if(!drag&&Math.hypot(e.clientX-st[0],e.clientY-st[1])<8)return;drag={x:e.clientX,y:e.clientY};draw();const h=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-r]');B.forEach(x=>x.classList.toggle('hov',x===h))});
    const up=e=>{if(!st)return;st=null;if(!drag)return;const h=e.type==='pointerup'&&document.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-r]');if(h)join(+h.dataset.r);else{const o=on,g=drag;on=-1;drag=null;mark();snap(o,g.x,g.y)}};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)}});
  const ro=new ResizeObserver(draw);ro.observe(W);draw();return()=>{ro.disconnect();cancelAnimationFrame(raf)}}},
 palm:{t:'손바닥 인증',d:'손바닥을 대고 다 읽을 때까지 떼지 마세요',run(el,done,ui){
  el.innerHTML=`<button class="palm" aria-label="손바닥 대기"><svg viewBox="0 0 200 200"><defs><clipPath id="pf"><rect x="0" y="200" width="200" height="200"/></clipPath></defs><g class="h0">${HAND}</g><g class="h1" clip-path="url(#pf)">${HAND}</g><path class="ln" d="M14 0H186"/></svg><b>꾹 누르기</b></button>`;
  const b=el.querySelector('button'),r=b.querySelector('#pf rect'),l=b.querySelector('.ln'),t=b.querySelector('b');let was=false;
  return hold(b,2.2,(v,on,T)=>{const y=182-v*164;r.setAttribute('y',y);l.setAttribute('transform',`translate(0 ${on||v?y:100+Math.sin(T/700)*78})`);t.textContent=v?Math.floor(v*100)+'%':'꾹 누르기';if(on!==was){was=on;on?(sfx.click(),ui.say('읽는 중입니다. 떼지 마세요','ok')):v<1&&ui.say('손을 떼면 처음으로 돌아갑니다','bad')}},done)}},
 smash:{t:'설비 부수기',d:'다 찰 때까지 떼지 마세요. 누가 보면 바로 들킵니다',run(el,done,ui){
  const cr=['M100 96L82 74 88 52 66 30 58 8','M100 96l26-14 4-24 28-16 12-26','M100 96L70 104 52 92 24 104 4 98','M100 96l18 22-6 26 20 22 4 26','M100 96l-22 30 4 24-26 18-10 26','M100 96l34 6 22-10 40 14','M82 74L52 66 30 70','M126 82l20 10','M112 144l-24 16','M70 104l-8 26-30 14'];
  el.innerHTML=`<button class="palm brk" aria-label="부수기"><svg viewBox="0 0 200 200"><path class="pl" d="M12 12h176v176H12z"/><path class="vt" d="M40 44h120M40 58h120M40 142h120M40 156h120"/><g class="rv"><circle cx="24" cy="24" r="5"/><circle cx="176" cy="24" r="5"/><circle cx="24" cy="176" r="5"/><circle cx="176" cy="176" r="5"/></g><ellipse class="dn1" cx="100" cy="98" rx="0" ry="0"/>${cr.map(d=>`<path class="cr" pathLength="1" d="${d}"/>`).join('')}</svg><b>꾹 눌러 부수기</b></button>`;
  const b=el.querySelector('button'),C=[...b.querySelectorAll('.cr')],s=b.querySelector('svg'),e=b.querySelector('.dn1'),t=b.querySelector('b');let k=0;
  return hold(b,2.2,(v,on)=>{C.forEach((c,i)=>c.style.strokeDashoffset=1-Math.max(0,Math.min(1,v*1.9-i*.1)));e.setAttribute('rx',v*46);e.setAttribute('ry',v*40);t.textContent=v?Math.floor(v*100)+'%':'꾹 눌러 부수기';s.style.transform=on?`translate(${(Math.random()-.5)*7*v}px,${(Math.random()-.5)*7*v}px)`:'';if(on&&v>k+.24){k=v;sfx.zap(.3)}if(!v)k=0},done)}},
 wave:{t:'신호 맞추기',d:'두 손잡이를 움직여 노란 선을 점선에 겹치세요',run(el,done,ui){
  el.innerHTML='<canvas></canvas><div class="mt"><span>겹친 정도</span><i><u></u></i><b>0%</b></div><label class="sl"><span>물결 간격</span><input type="range" min="0" max="100" value="50" style="--v:50%"></label><label class="sl"><span>물결 높이</span><input type="range" min="0" max="100" value="50" style="--v:50%"></label>';
  const c=cvs(el,560,200),[a,b]=el.querySelectorAll('input'),u=el.querySelector('u'),pc=el.querySelector('.mt b');let ta,tb;do{ta=10+rnd(80);tb=20+rnd(75)}while(Math.abs(ta-50)<18||Math.abs(tb-50)<14);let ok=0,raf,t=0,was=false;
  const wv=(f,m,col,dash,lw)=>{c.beginPath();c.setLineDash(dash);c.strokeStyle=col;c.lineWidth=lw;for(let x=0;x<=560;x+=4){const y=100+Math.sin(x*(.012+f*.0005)+t)*(12+m*.75);x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke();c.setLineDash([])};
  const f=()=>{t+=.03;c.fillStyle='#07130f';c.fillRect(0,0,560,200);c.strokeStyle='rgba(110,190,150,.13)';c.lineWidth=1;c.beginPath();for(let x=20;x<560;x+=40){c.moveTo(x,0);c.lineTo(x,200)}for(let y=20;y<200;y+=40){c.moveTo(0,y);c.lineTo(560,y)}c.stroke();c.strokeStyle='rgba(110,190,150,.3)';c.beginPath();c.moveTo(0,100);c.lineTo(560,100);c.moveTo(280,0);c.lineTo(280,200);c.stroke();
   const da=Math.abs(a.value-ta),db=Math.abs(b.value-tb),near=da<6&&db<8,m=near?100:Math.max(0,Math.min(97,Math.round(100-Math.max(0,da-5)*1.5-Math.max(0,db-7)*1.1)));wv(ta,tb,'#8fc9b4',[10,9],3);const k=near?'143,224,138':'242,193,78';wv(+a.value,+b.value,`rgba(${k},.2)`,[],13);wv(+a.value,+b.value,`rgb(${k})`,[],4);
   u.style.width=m+'%';u.className=near?'ok':'';pc.textContent=m+'%';if(near!==was){was=near;near?ui.say('맞았습니다. 그대로 두세요','ok'):ui.say('조금 벗어났습니다')}ok=near?ok+1:0;if(ok>28)return done();raf=requestAnimationFrame(f)};f();return()=>cancelAnimationFrame(raf)}},
 timing:{t:'압력 조절',d:'바늘이 초록 칸에 들어왔을 때 누르세요',run:gauge(0)},
 seq:{t:'순서 기억',d:'불이 켜지는 순서를 잘 보세요',run(el,done,ui){
  el.innerHTML='<div class="pad9">'+Array.from({length:9},(_,i)=>`<button data-n="${i}" aria-label="${i+1}번 버튼"></button>`).join('')+'</div>';
  const G=el.firstChild,B=[...el.querySelectorAll('button')],s=shuffle([0,1,2,3,4,5,6,7,8]).slice(0,4);let at=-1,ts=[];
  const show=(w=500)=>{at=-1;G.classList.add('look');ui.step(0,4);s.forEach((n,i)=>{ts.push(setTimeout(()=>{B[n].className='on';sfx.click()},w+i*520),setTimeout(()=>B[n].className='',w+370+i*520))});ts.push(setTimeout(()=>{at=0;G.classList.remove('look');ui.say('이제 같은 순서로 누르세요','ok')},w+100+s.length*520))};show();
  B.forEach((b,i)=>b.onclick=()=>{if(at<0)return;if(s[at]===i){b.className='ok';pop(b,.7);sfx.click();ui.step(++at,4);if(at>=s.length){at=-1;done()}}else{sfx.bad();at=-1;b.className='no';ui.bad('틀렸습니다. 다시 보여 드립니다');ts.push(setTimeout(()=>B.forEach(x=>x.className=''),420));show(1100)}});return()=>ts.forEach(clearTimeout)}},
 order:{t:'차단기 올리기',d:'1번부터 6번까지 차례로 올리세요',run(el,done,ui){
  const o=shuffle([1,2,3,4,5,6]);el.innerHTML='<div class="sw">'+o.map(n=>`<button data-n="${n}" style="--i:${o.indexOf(n)}" aria-label="${n}번 차단기"><u></u><i></i><b>${n}</b></button>`).join('')+'</div>';let at=1;const B=[...el.querySelectorAll('button')];ui.step(0,6);
  B.forEach(b=>b.onclick=()=>{if(b.className==='up')return;if(+b.dataset.n===at){b.className='up';b.parentNode.classList.remove('fall');pop(b.querySelector('u'),3);sfx.click();ui.step(at,6);if(++at>6)done();else ui.say(`다음은 ${at}번`,'ok')}else{sfx.bad();at=1;ui.step(0,6);ui.bad('모두 떨어졌습니다. 1번부터 다시');B[0].parentNode.classList.add('fall');B.forEach(x=>x.className='')}});return()=>{}}}};
// 같은 손 작업을 다른 이름으로 쓴다
GAMES.valve={t:'밸브 잠그기',d:'바늘이 초록 칸에 들어왔을 때 돌리세요',run:gauge(1)};

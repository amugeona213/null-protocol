// 화면의 움직임. 화면을 다시 그려도 끊기지 않도록, 값이 바뀐 순간에 한 번만 불러 쓴다.
// 자주 쓰는 것은 움직이지 않고, 나머지는 0.3초 안에 끝낸다. 한 판에 한두 번뿐인 장면만 조금 더 길다.
export const calm=matchMedia('(prefers-reduced-motion:reduce)');
export const OUT='cubic-bezier(.2,.8,.2,1)',INOUT='cubic-bezier(.65,0,.35,1)',SPRING='cubic-bezier(.3,1.5,.5,1)';
export const an=(e,k,ms,o={})=>calm.matches||!e||!e.animate?null:e.animate(k,{duration:ms,easing:OUT,...o});
const wait=(ms,f)=>calm.matches?f():setTimeout(f,ms);
export {wait as after};
// 눌린 만큼 납작해졌다가 늘어나며 제자리로 온다. base: 원래 걸려 있는 변형
export const pop=(e,p=1,base='')=>an(e,[{transform:`${base} scale(1)`},{transform:`${base} scale(${1+.09*p},${1-.13*p})`,offset:.22},{transform:`${base} scale(${1-.05*p},${1+.09*p})`,offset:.55},{transform:`${base} scale(1)`}],260);
export const tap=e=>an(e,[{transform:'scale(1)'},{transform:'scale(.95,.88)',offset:.35},{transform:'scale(1)'}],130);
// 안 된다는 뜻으로 고개를 젓는다
export const shake=(e,p=1)=>an(e,[0,-9,8,-6,4,0].map(x=>({transform:`translateX(${x*p}px)`})),260,{easing:'ease-out'});
// 바뀐 자리가 한 번 밝아진다
export const flash=(e,c='rgba(217,169,78,.55)',ms=700)=>an(e,[{boxShadow:`0 0 0 2px ${c},inset 0 0 0 999px ${c}`},{boxShadow:'0 0 0 7px transparent,inset 0 0 0 999px transparent'}],ms);
// 차례로 나타난다. 앞의 것을 다 본 뒤에 다음 것이 온다
export const cascade=(L,{gap=45,y=12,ms=240,delay=0}={})=>[...L].forEach((e,i)=>an(e,[{opacity:0,transform:`translateY(${y}px)`},{opacity:1,transform:'none'}],ms,{delay:delay+i*gap,fill:'backwards'}));
const layer=()=>{let l=document.getElementById('mo');if(!l){l=document.createElement('div');l.id='mo';document.body.append(l)}return l};
const mid=e=>{const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r]};
// 둘레로 짧은 빛줄기가 튄다
export function burst(e,c='#8fe08a',n=10,r=0){if(calm.matches||!e)return;const [x,y,b]=mid(e);if(!b.width)return;const R=r||Math.min(90,Math.max(b.width,b.height)/2+6);
 for(let i=0;i<n;i++){const s=document.createElement('i'),a=i/n*360+(i%2?9:0),q=`translate(${x}px,${y}px) rotate(${a}deg)`;s.style.background=c;layer().append(s);
  const m=an(s,[{transform:`${q} translateX(${R*.55}px) scaleX(.2)`,opacity:0},{transform:`${q} translateX(${R*.9}px) scaleX(1)`,opacity:1,offset:.35},{transform:`${q} translateX(${R*1.35}px) scaleX(.1)`,opacity:0}],i%2?380:300);m?m.onfinish=()=>s.remove():s.remove()}}
// 얻은 것이 뒤로 살짝 물러났다가 곡선을 그리며 제자리로 날아간다. 닿으면 그 자리가 눌린다
export function fly(html,color,to,done){const t=typeof to==='function'?to():to;if(calm.matches||!t)return done?.();const [x1,y1,b]=mid(t);if(!b.width)return done?.();
 const x0=innerWidth/2,y0=innerHeight*.56,cx=x0+(x1-x0)*.12,cy=Math.min(y0,y1)-innerHeight*.06,d=document.createElement('b');d.innerHTML=html;d.style.background=color;layer().append(d);
 const dx=x1-x0,dy=y1-y0,l=Math.hypot(dx,dy)||1,bx=x0-dx/l*16,by=y0-dy/l*16,P=(x,y,s,r=0)=>`translate(${x}px,${y}px) translate(-50%,-50%) rotate(${r}deg) scale(${s})`,K=[{transform:P(x0,y0,.3),opacity:0},{transform:P(x0,y0,1.12),opacity:1,offset:.16},{transform:P(bx,by,1.05,-8),opacity:1,offset:.3}];
 for(let i=1;i<=12;i++){const u=i/12,e=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2,q=1-e;K.push({transform:P(q*q*bx+2*q*e*cx+e*e*x1,q*q*by+2*q*e*cy+e*e*y1,1.05-.5*e,-8+22*e),opacity:i===12?.6:1,offset:.3+.7*u})}
 const m=an(d,K,620,{easing:'linear'});if(!m){d.remove();return done?.()}m.onfinish=m.oncancel=()=>{d.remove();done?.()}}
// 숫자가 빠르게 올라가다 천천히 멈춘다
export function count(e,to,ms=700,pre=''){if(!e)return;if(calm.matches)return void(e.textContent=pre+to);const t0=performance.now();(function f(t){const u=Math.min(1,Math.max(0,(t-t0)/ms));e.textContent=pre+Math.round(to*(1-Math.pow(1-u,3)));if(u<1&&e.isConnected)requestAnimationFrame(f)})(t0)}
// 도장: 높이 들었다가 내리찍고, 찌그러졌다 돌아온다
export const stampIn=(e,hit)=>{const r='rotate(-2deg)';const m=an(e,[{transform:`${r} scale(1.5)`,opacity:0},{transform:'rotate(1deg) scale(1.72)',opacity:.75,offset:.45,easing:'cubic-bezier(.7,0,1,.6)'},{transform:`${r} scale(1.05,.86)`,opacity:1,offset:.66},{transform:`${r} scale(.97,1.05)`,opacity:1,offset:.82},{transform:r,opacity:1}],520,{fill:'backwards'});m?setTimeout(hit,340):hit?.()};
// 사진이 손을 따라 기울어진다
export function tilt(root){const s=root?.querySelector('.mask');if(!s||calm.matches)return;const mv=e=>{const [x,y]=mid(s),k=v=>Math.max(-1,Math.min(1,v));s.style.transform=`perspective(600px) rotateY(${k((e.clientX-x)/260)*16}deg) rotateX(${-k((e.clientY-y)/260)*13}deg)`};root.addEventListener('pointermove',mv);root.addEventListener('pointerleave',()=>s.style.transform='')}

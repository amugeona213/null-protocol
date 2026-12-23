// 연구시설 지도: 지하 5층부터 1층까지 6개 층. 모든 층을 하나의 큰 격자에 떨어뜨려 놓고, 계단으로 오간다. (1칸=2m)
export const CW=2,GAP=12,NF=6,MW=45,MH=39; // MW·MH: 가장 큰 층(1층)이 들어갈 자리
export const GW=3*MW+2*GAP+2,GH=2*MH+GAP+2;
export const FN=['지하 5층','지하 4층','지하 3층','지하 2층','지하 1층','1층'],FS=['B5','B4','B3','B2','B1','1층'];
export const FT=['실험체 격리층','설비층','연구층','생활층','관리층','지상층'];
export const org=f=>[(f%3)*(MW+GAP)+1,Math.floor(f/3)*(MH+GAP)+1];
export const grid=new Int16Array(GW*GH).fill(-1);
export const ROOMS=[],DOORS=[],ITEMS=[],PROPS=[],FLOORS=[];
let seed=20261;const rng=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=n=>Math.floor(rng()*n);
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
/* 층 설계도. 위에서 아래로 띠를 쌓고, 띠 사이마다 가로 복도가 지나간다. 위층일수록 폭이 넓고 띠가 많다.
   방: [이름, 색, 용도, 폭]  '|' 세로 복도  'H' 중앙 홀  '+' 옆방과 통하는 문  숫자: 막힌 벽 */
const CFG=[
 {W:17,hall:['중앙 홀','#7d3a34',7],corr:'#5d4644',bands:[[4,['배양실','#4a7a62','tank',8],'+',['격리 실험실','#8f3430','cell',8]],[7,['표본 보관실','#5b6c74','shelf',4],'H',['제어실','#655a80','desk',4]],[4,['소각로실','#96582a','gen',9],7]]},
 {W:21,hall:['중앙 홀','#94702c',7],corr:'#4f6963',bands:[[4,['발전실','#a67c28','gen',10],['냉각실','#437f88','tank',10]],[7,['정비 창고','#666a6b','crate',4],'|','H',['펌프실','#41668f','gen',5]],[4,['공조실','#55763f','rack',10],'+',['보일러실','#8d4f33','gen',10]]]},
 {W:25,hall:['중앙 홀','#377464',7],corr:'#416b72',bands:[[4,['점액 연구실','#365f55','tank',12],'+',['분석실','#37796b','lab',12]],[7,['시약실','#74517f','shelf',4],'|','H','|',['관찰실','#5a6470','desk',6]],[4,['냉동 보관실','#4f8299','rack',7],['동물 실험실','#85663c','cell',9],'+',['암실','#4a4158','lab',7]]]},
 {W:29,hall:['중앙 홀','#96562f',9],corr:'#68664d',bands:[[5,['식당','#96592f','canteen',11],'+',['주방','#8c4334','kitchen',7],['세탁실','#577690','wash',9]],[7,['의무실','#4e8672','ward',5],'|','H','|',['휴게실','#7d6a45','lounge',7]],[5,['숙소','#655985','bunk',10],['샤워실','#4f8189','locker',7],['온실','#55763f','plant',10]]]},
 {W:31,hall:['중앙 홀','#41668f',9],corr:'#4d5e70',bands:[[4,['보안실','#8a3a33','desk',9],['통신실','#41668f','rack',10],'+',['서버실','#42527f','rack',10]],[7,['기록실','#735a3c','shelf',5],'|','H','|',['사무실','#7f7249','desk',9]],[5,['회의실','#6b4a44','meet',9],'|',['소장실','#6d5a34','lounge',7],'|',['자재실','#5f6a5c','crate',7]],[4,['창고','#666a6b','crate',10],'+',['배전실','#94702c','gen',9],['배관실','#456f74','gen',10]]]},
 {W:37,hall:['로비','#375f78',11],corr:'#5c6a70',bands:[[5,['차량 출구','#666a6b','garage',9],['하역장','#7a6238','crate',8],'+',['안내 데스크','#375f78','desk',8],['경비실','#8a3a33','locker',9]],[9,['제독실','#437f88','tank',6],'|','H','|',['전시실','#5e5276','exhibit',12]],[5,['대기실','#7d6a45','lounge',9],'|',['검색대','#4e6f86','lab',12],'|',['응접실','#735a3c','lounge',8]],[5,['정비 차고','#5f6a5c','crate',11],['정문','#9c4d27','lobby',13],['관리실','#55763f','desk',11]]]}];
const fill=(x0,y0,x1,y1,v)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(grid[y*GW+x]<0)grid[y*GW+x]=v};
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
CFG.forEach((c,f)=>{const [ox,oy]=org(f),F=FLOORS[f]={rooms:[],hc:[],vc:[],w:c.W+8,h:0},B=c.bands,Y=[];let y=1;
 const R=(n,col,th,x0,y0,x1,y1)=>{ROOMS.push({n,col,f,th,x0:ox+x0,y0:oy+y0,x1:ox+x1,y1:oy+y1});fill(ox+x0,oy+y0,ox+x1,oy+y1,ROOMS.length-1);return ROOMS.length-1};
 const L=B.map(([h,...T],bi)=>{Y.push(y);const o=[];let x=4;for(const t of T){if(t==='+'){o.at(-1).plus=1;continue}if(t==='|'){o.push({t:'|',x0:x,x1:x+1});x+=3;continue}if(typeof t==='number'){x+=t+1;continue}
   const H=t==='H',[n,col,th,w]=H?[c.hall[0],c.hall[1],'hall',c.hall[2]]:t,id=R(n,col,th,x,y,x+w-1,y+h-1);if(H)F.hall=id;else F.rooms.push(id);o.push({t:H?'H':'R',id,w,x0:x,x1:x+w-1,h});x+=w+1}
  y+=h+1;if(bi<B.length-1){F.hc.push(y);y+=3}return o});F.h=y+1;
 ROOMS.push({n:'복도',col:c.corr,f});F.corr=ROOMS.length-1;for(const v of F.hc)fill(ox+4,oy+v,ox+3+c.W,oy+v+1,F.corr);
 const D=(r,r2,x0,y0,x1,y1,ax,dir)=>{const d={f,r,r2:r2??F.corr,x0:ox+x0,y0:oy+y0,x1:ox+x1,y1:oy+y1,ax,dir};DOORS.push(d);fill(d.x0,d.y0,d.x1,d.y1,F.corr)};
 L.forEach((T,bi)=>{const h=B[bi][0],y0=Y[bi],top=bi===0,bot=bi===B.length-1,m=y0+(h>>1);
  const ns=(o,dir)=>{const wall=dir>0?y0-1:y0+h,w=o.w,k=o.t==='H'?3:w>=6?2:1,xs=w>=11&&o.t!=='H'?[o.x0+2,o.x1-3]:[o.x0+((w-k)>>1)];for(const x of xs)D(o.id,null,x,wall,x+k-1,wall,'y',dir)};
  T.forEach((o,i)=>{const p=T[i-1],n=T[i+1];
   if(o.t==='|'){F.vc.push([o.x0,y0-1,y0+h]);fill(ox+o.x0,oy+y0-1,ox+o.x1,oy+y0+h,F.corr);return}
   if(top)ns(o,-1);else if(bot)ns(o,1);else if(o.t==='H'){ns(o,1);ns(o,-1);if(p)D(o.id,p.t==='|'?null:p.id,o.x0-1,m,o.x0-1,m,'x',1);if(n)D(o.id,n.t==='|'?null:n.id,o.x1+1,m,o.x1+1,m,'x',-1)}
   else{if(p?.t==='|')D(o.id,null,o.x0-1,m,o.x0-1,m,'x',1);if(n?.t==='|')D(o.id,null,o.x1+1,m,o.x1+1,m,'x',-1);if(p?.t!=='|'&&n?.t!=='|'||o.w>=6){ns(o,1);if(o.w<11)ns(o,-1)}}
   if(o.plus&&n)D(o.id,n.id,o.x1+1,y0+1,o.x1+1,y0+1,'x',-1)})});
 // 계단: 위층으로 가는 계단은 층마다 오른쪽 위/왼쪽 아래로 번갈아 놓인다
 const st=(up,ne)=>{const y=ne?F.hc[0]:F.hc.at(-1),s0=ne?4+c.W:2,wx=(ox+4+(ne?c.W:0))*CW,z=(oy+y+1)*CW,d=ne?-1:1;fill(ox+s0,oy+y,ox+s0+1,oy+y+1,F.corr);
  ITEMS.push({id:(up?'up':'dn')+f,type:'stair',up,f,side:ne?'E':'W',x:wx+d*.1,z,sx:wx+d*1.3,sz:z,ax:wx+d*2.6,az:z,yaw:ne?Math.PI/2:-Math.PI/2,room:F.corr,cx:ox+(ne?3+c.W:4),cy:oy+y,shaft:[ox+s0,oy+y,ox+s0+1,oy+y+1]})};
 if(f<5)st(true,f%2===0);if(f>0)st(false,(f-1)%2===0)});
/* 천장등: x,z(미터), 색, 세기(0이면 꺼진 등), 깜빡임 */
const LC=['#b4d6c4','#e6bd86','#c6e0ea','#ecca98','#ccd6ea','#a9c0de'];
export const LAMPS=Array.from({length:NF},(_,f)=>{const L=[],[ox,oy]=org(f),F=FLOORS[f],add=(x,z,must,cor)=>{const k=rng();L.push({x:x*CW,z:z*CW,c:LC[f],i:must?1:k<.2?0:k<.45?.6:1,fl:!must&&cor&&k>.86?1:0})};
 ROOMS.forEach((r,i)=>{if(r.x0==null||r.f!==f)return;const w=r.x1-r.x0+1,h=r.y1-r.y0+1,nx=Math.max(1,Math.round(w/4)),ny=Math.max(1,Math.round(h/4.4));for(let a=0;a<nx;a++)for(let b=0;b<ny;b++)add(r.x0+(a+.5)*w/nx,r.y0+(b+.5)*h/ny,a===(nx>>1)&&b===(ny>>1)||r.th==='hall')});
 for(const y of F.hc)for(let x=6.5,n=0;x<F.w-4;x+=4.5,n++)add(ox+x,oy+y+1,n%3===0,1);for(const [x,y0,y1] of F.vc)add(ox+x+1,oy+(y0+y1+1)/2,1,1);return L});
export const cellAt=(x,z)=>cell(Math.floor(x/CW),Math.floor(z/CW));
export const roomAt=cellAt;
export const floorAt=(x,z)=>Math.min(2,Math.floor((x/CW-1+GAP/2)/(MW+GAP)))+(z/CW-1>MH+GAP/2?3:0);
export const hallC=f=>{const q=ROOMS[FLOORS[f].hall];return {x:(q.x0+q.x1+1)/2*CW,z:(q.y0+q.y1+1)/2*CW}};
export const TR=1.5;
export const roomName=r=>r<0?'':FN[ROOMS[r].f]+' '+ROOMS[r].n;

/* ---------- 벽에 붙는 장치와 가구 자동 배치 (모두 같은 씨앗값이라 누구에게나 같은 지도) ---------- */
const DIR={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]};
const isDoor=(x,y)=>DOORS.some(d=>x>=d.x0&&x<=d.x1&&y>=d.y0&&y<=d.y1);
const used=new Set();
function walls(r){const q=ROOMS[r],o=[];for(let y=q.y0;y<=q.y1;y++)for(let x=q.x0;x<=q.x1;x++)for(const s in DIR){const [a,b]=DIR[s];if(cell(x+a,y+b)>=0)continue;if(used.has(x+','+y))continue;if(['N','S','E','W'].some(k=>isDoor(x+DIR[k][0],y+DIR[k][1])))continue;o.push([x,y,s])}return mix(o)}
export const PARTS=[{n:'퓨즈',c:'#f2c14e'},{n:'회로판',c:'#5aa9e6'},{n:'배관',c:'#7ac96a'}];
const DEVN=['배전반','제어 장치','펌프'];
// 도플갱어가 부술 수 있는 설비: n 이름, r 고장 났을 때 할 일
export const SABO=['pow','gas','steam','com','lock'],SN={pow:'주 전원기',gas:'독가스 탱크',steam:'증기 배관',com:'통신 중계기',lock:'방화문 제어반'};
function put(id,type,r,x){const w=walls(r);if(!w.length)throw Error('no wall '+id);const c=w.find(([a,b])=>['N','S','E','W'].every(k=>!used.has((a+DIR[k][0])+','+(b+DIR[k][1]))))||w[0];const [cx,cy,side]=c,[a,b]=DIR[side];used.add(cx+','+cy);
 const px=(cx+.5)*CW,pz=(cy+.5)*CW;const i={id,type,cx,cy,side,f:ROOMS[r].f,room:r,x:px+a*.62,z:pz+b*.62,sx:px-a*.45,sz:pz-b*.45,...x};ITEMS.push(i);return i}
for(let f=0;f<NF;f++){const F=FLOORS[f],R=mix([...F.rooms]),h=hallC(f),by=n=>F.rooms.find(r=>ROOMS[r].n===n);
 ITEMS.push({id:'tb'+f,type:'table',f,x:h.x,z:h.z,sx:h.x,sz:h.z+2.6,room:F.hall});
 if(f===5){const g=by('정문'),v=by('차량 출구');for(const [id,r,cx,cy,s] of [['ex0',g,(ROOMS[g].x0+ROOMS[g].x1)>>1,ROOMS[g].y1,'S'],['ex1',v,ROOMS[v].x0,ROOMS[v].y0+2,'W']]){const [a,b]=DIR[s],px=(cx+.5)*CW,pz=(cy+.5)*CW;for(let k=-1;k<=1;k++)used.add((cx+(b?k:0))+','+(cy+(a?k:0)));ITEMS.push({id,type:'exit',cx,cy,side:s,f,room:r,x:px+a*.7,z:pz+b*.7,sx:px-a*.4,sz:pz-b*.4})}
  put('xt0','ext',by('경비실'));put('xt1','ext',by('제독실'));put('xt2','ext',F.hall)}
 if(f===4)put('cctv','cctv',by('보안실'));if(f===3)put('log1','log',by('숙소'));if(f===1)put('log0','log',by('정비 창고'));if(f===4)put('log2','log',by('기록실'));
 if(f===2)put('test0','test',by('분석실'));if(f===4)put('test1','test',by('통신실'));
 put('bio'+f,'bio',F.hall);put('br'+f,'breaker',R[0]);
 for(let i=0;i<6;i++)put(`d${f}_${i}`,'dev',R[(i+1)%R.length],{k:i%3,n:DEVN[i%3]});
 SABO.forEach((k,i)=>put(k+f,k,R[(i*2+3)%R.length]));
 const nb=R.length>7?9:6;for(let i=0;i<nb;i++)put(`b${f}_${i}`,'box',i===5?F.hall:R[(i+3)%R.length],{k:i%3})}
// 가구: [종류, x0, z0, x1, z1, 높이, 층] (미터)
const TH={cell:['bed','rack','slime'],tank:['tank','tank','rack','barrel'],shelf:['shelf','shelf','crate'],desk:['rack','shelf','desk','locker'],gen:['gen','barrel','gen','crate'],crate:['crate','crate','shelf','barrel'],rack:['rack','rack','crate'],canteen:['shelf','fridge','crate'],kitchen:['counter','fridge','counter','shelf'],wash:['washer','washer','locker'],ward:['bed','shelf','bed'],bunk:['bunk','locker','bunk'],lounge:['sofa','shelf','plant'],locker:['locker','locker','crate'],lab:['counter','rack','shelf','tank'],meet:['shelf','sofa'],garage:['barrel','crate','locker','shelf'],exhibit:['tank','plant','tank'],plant:['plant','plant','crate'],lobby:['sofa','plant','locker'],hall:['plant']};
const SZ={bed:[1.7,.95,.6],bunk:[1.9,.9,1.8],rack:[1.6,.6,2.3],slime:[1.2,1.2,.1],tank:[1.3,1.3,2.5],shelf:[1.7,.5,2.3],crate:[1.1,1,1.2],barrel:[1.3,.7,.95],gen:[1.4,1.4,2.3],desk:[1.7,.75,.95],plant:[1.7,.7,1],locker:[1.6,.5,2],fridge:[1,.75,2.1],counter:[1.8,.65,.95],washer:[1.6,.7,1.05],sofa:[1.8,.8,.8]};
// 방 가운데에 놓는 것: [종류, 폭, 깊이, 높이]
const MID={desk:['desk',3.4,.8,.95],canteen:['table',3.4,.9,.78],cell:['pod',2,2,2.9],lab:['counter',3.2,.8,.95],gen:['engine',3.2,1.5,1.6],crate:['crate',1.5,1.3,1.5],meet:['table',5,1.4,.78],garage:['truck',5.2,2.2,2.5],exhibit:['case',1.4,1.4,2.2],rack:['rack',3,.6,2.3],shelf:['shelf',3,.5,2.3],ward:['bed',1.7,.95,.6],lounge:['table',1.4,.8,.45],tank:['tank',1.5,1.5,2.6],kitchen:['counter',3,.8,.95]};
const clear=(x0,z0,x1,z1)=>!ITEMS.some(i=>i.sx>x0-.6&&i.sx<x1+.6&&i.sz>z0-.6&&i.sz<z1+.6&&i.type!=='table');
ROOMS.forEach((q,r)=>{if(!q.th)return;const cw=q.x1-q.x0+1,ch=q.y1-q.y0+1,w=walls(r),n=Math.min(w.length,q.th==='hall'?2:3+Math.round(cw*ch/14)),T=TH[q.th];let k=0;
 for(const [cx,cy,s] of w){if(k>=n)break;if(used.has(cx+','+cy))continue;const t=T[k%T.length],[L,D,h]=SZ[t],[a,b]=DIR[s],px=(cx+.5)*CW,pz=(cy+.5)*CW,hx=(a?D:L)/2,hz=(a?L:D)/2,mx=px+a*(1-hx-.02),mz=pz+b*(1-hz-.02);if(t!=='slime'&&!clear(mx-hx,mz-hz,mx+hx,mz+hz))continue;used.add(cx+','+cy);PROPS.push([t,mx-hx,mz-hz,mx+hx,mz+hz,t==='crate'?.8+rng()*.8:h,q.f]);k++}
 const mz=(q.y0+q.y1+1)/2*CW,X0=q.x0*CW,M=MID[q.th];
 if(M&&ch>=4&&cw>=4){let [t,W,D,h]=M;const v=cw<ch,m=q.th==='garage'||q.th==='meet'?1:v?ch>=6?2:1:Math.max(1,Math.floor(cw*CW/(W+3.2)));if(!v)W=Math.min(W,cw*CW-4.6);if(v&&t!=='pod'&&t!=='tank')W=Math.min(W,2.2);
  for(let i=0;i<m;i++){const u=(i+.5)/m,x=v?X0+cw*CW/2:X0+cw*CW*u,z=v?(q.y0+ch*u)*CW:mz,a=v?D:W,b=v?W:D;if(clear(x-a/2,z-b/2,x+a/2,z+b/2))PROPS.push([t,x-a/2,z-b/2,x+a/2,z+b/2,h,q.f])}}
 if(q.th==='hall'&&cw>=9)for(const i of [-1,1])for(const j of [-1,1]){const x=X0+cw*CW/2+i*(cw*CW/2-2.4),z=mz+j*(ch*CW/2-1.6);PROPS.push(['pillar',x-.35,z-.35,x+.35,z+.35,3.2,q.f])}
});
/* ---------- 충돌 ---------- */
export const solids=Array.from({length:NF},()=>[]);
for(const p of PROPS)if(p[0]!=='slime')solids[p[6]].push({x0:p[1],z0:p[2],x1:p[3],z1:p[4],h:p[5]});
for(const i of ITEMS){if(i.type==='table'||i.type==='exit'||i.type==='vent')continue;if(i.type==='stair'){const [a,b,c,d]=i.shaft;solids[i.f].push({x0:a*CW,z0:b*CW,x1:(c+1)*CW,z1:(d+1)*CW,h:3});continue}const w=['dev','pow','gas','steam'].includes(i.type)?.75:.5,v=i.side==='N'||i.side==='S';solids[i.f].push({x0:i.x-(v?w:.35),x1:i.x+(v?w:.35),z0:i.z-(v?.35:w),z1:i.z+(v?.35:w),h:1.1})}
const R=.34;
const hit=(x,z)=>{for(const [a,b] of [[-R,-R],[R,-R],[-R,R],[R,R]])if(cellAt(x+a,z+b)<0)return true;const f=floorAt(x,z),h=hallC(f);if(Math.hypot(x-h.x,z-h.z)<TR+R)return true;for(const s of solids[f])if(x>s.x0-R&&x<s.x1+R&&z>s.z0-R&&z<s.z1+R)return true;return false};
export const blockedAt=hit;

/* ---------- 천장 환풍구와 그 위의 통로 ---------- */
export const DUCT=new Uint8Array(GW*GH); // 칸마다 이어진 방향: 1북 2남 4서 8동
const DD=[[0,-1,1,2],[0,1,2,1],[-1,0,4,8],[1,0,8,4]];
for(let f=0;f<NF;f++){const F=FLOORS[f],[ox,oy]=org(f),V=[],n=[4,5,5,6,8,9][f],lamp=(x,z)=>LAMPS[f].some(l=>Math.abs(l.x-x)<1.7&&Math.abs(l.z-z)<1.1);
 const spot=C=>{for(const [x,y] of mix(C)){const X=(x+.5)*CW,Z=(y+.5)*CW;if([[0,0],[.5,.5],[-.5,-.5],[.5,-.5],[-.5,.5]].some(([a,b])=>hit(X+a,Z+b))||lamp(X,Z)||V.some(v=>Math.hypot(v[0]-x,v[1]-y)<5))continue;V.push([x,y]);return}};
 const cells=r=>{const q=ROOMS[r],o=[];for(let y=q.y0;y<=q.y1;y++)for(let x=q.x0;x<=q.x1;x++)o.push([x,y]);return o};
 for(const r of mix([...F.rooms]).slice(0,n-1))spot(cells(r));{const o=[];for(const y of F.hc)for(let x=7;x<F.w-7;x++)o.push([ox+x,oy+y]);spot(o)}
 // 가까운 환풍구부터 이어 붙이고, 돌아갈 길도 하나씩 더 만든다
 const route=(s,goal,avoid)=>{const N=F.w*F.h*4,dist=new Int32Array(N).fill(1e9),from=new Int32Array(N).fill(-1),Q=[],push=(k,c,p)=>{if(c<dist[k]){dist[k]=c;from[k]=p;(Q[c]=Q[c]||[]).push(k)}};const id=(x,y,d)=>((y-oy)*F.w+x-ox)*4+d;for(let d=0;d<4;d++)push(id(s[0],s[1],d),0,-1);
  for(let c=0;c<Q.length;c++)for(const k of Q[c]||[]){if(dist[k]!==c)continue;const d=k&3,p=k>>2,x=p%F.w+ox,y=Math.floor(p/F.w)+oy;if(goal(x,y)){const o=[];for(let q=k;q>=0;q=from[q]){const u=q>>2,c=[u%F.w+ox,Math.floor(u/F.w)+oy];if(!o.length||o.at(-1)[0]!==c[0]||o.at(-1)[1]!==c[1])o.push(c)}return o}
   for(let e=0;e<4;e++){const X=x+DD[e][0],Y=y+DD[e][1];if(X<ox+3||Y<oy+1||X>ox+F.w-4||Y>oy+F.h-2)continue;const on=DUCT[y*GW+x]&DD[e][2],side=!on&&DUCT[Y*GW+X]?6:0;push(id(X,Y,e),c+(on?avoid?26:2:10)+(e===d?0:9)+side,k)}}return []};
 const lay=o=>{for(let i=1;i<o.length;i++){const [a,b]=o[i-1],[x,y]=o[i],e=DD.find(q=>a+q[0]===x&&b+q[1]===y);DUCT[b*GW+a]|=e[2];DUCT[y*GW+x]|=e[3]}};
 for(let i=1;i<V.length;i++)lay(route(V[i],i===1?(x,y)=>x===V[0][0]&&y===V[0][1]:(x,y)=>DUCT[y*GW+x]>0,0));
 for(let i=0;i<(f<2?1:2);i++){const a=V[i],b=V[V.length-1-i];lay(route(a,(x,y)=>x===b[0]&&y===b[1],1))}
 V.forEach(([x,y],i)=>{const X=(x+.5)*CW,Z=(y+.5)*CW;ITEMS.push({id:`v${f}_${i}`,type:'vent',f,cx:x,cy:y,x:X,z:Z,sx:X,sz:Z,room:cell(x,y)})});
 // 들여다보는 작은 틈
 F.peep=[];let q=0;for(let y=oy;y<oy+F.h;y++)for(let x=ox;x<ox+F.w;x++)if(DUCT[y*GW+x]&&cell(x,y)>=0&&!V.some(v=>Math.abs(v[0]-x)+Math.abs(v[1]-y)<2)&&!lamp((x+.5)*CW,(y+.5)*CW)&&q++%3===0)F.peep.push([x,y])}
const DR=.42;
const inDuct=(x,z)=>{const cx=Math.floor(x/CW),cy=Math.floor(z/CW),m=cx<0||cy<0||cx>=GW||cy>=GH?0:DUCT[cy*GW+cx],u=x-(cx+.5)*CW,v=z-(cy+.5)*CW;if(!m)return false;const a=Math.abs(u)<=DR,b=Math.abs(v)<=DR;return a&&b||b&&(m&(u<0?4:8))>0||a&&(m&(v<0?1:2))>0};
// 통로 안 이동. 모퉁이에서는 가운데로 슬쩍 밀어 부드럽게 꺾이게 한다
export function slideDuct(p,dx,dz){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.1));for(let i=0;i<n;i++){const a=dx/n,b=dz/n,cx=(Math.floor(p.x/CW)+.5)*CW,cz=(Math.floor(p.z/CW)+.5)*CW,to=(v,c,s)=>Math.abs(c-v)<s?c:v+Math.sign(c-v)*s;
 if(inDuct(p.x+a,p.z))p.x+=a;else if(Math.abs(a)>Math.abs(b)*.6){const z=to(p.z,cz,Math.abs(a)*.8);if(inDuct(p.x,z))p.z=z}
 if(inDuct(p.x,p.z+b))p.z+=b;else if(Math.abs(b)>Math.abs(a)*.6){const x=to(p.x,cx,Math.abs(b)*.8);if(inDuct(x,p.z))p.x=x}}}
export function ductPath(ax,az,bx,bz){const s=Math.floor(az/CW)*GW+Math.floor(ax/CW),t=Math.floor(bz/CW)*GW+Math.floor(bx/CW),P=new Map([[s,-1]]);let q=[s];while(q.length&&!P.has(t)){const n=[];for(const c of q)for(const [i,j,b] of DD){const k=c+i+j*GW;if(DUCT[c]&b&&!P.has(k)){P.set(k,c);n.push(k)}}q=n}
 if(!P.has(t))return null;const o=[];for(let c=t;c!==-1;c=P.get(c))o.push([(c%GW+.5)*CW,(Math.floor(c/GW)+.5)*CW]);return o.reverse()}
// 출입 기록기: 다른 배치가 모두 끝난 뒤 중앙 홀의 빈 벽에 붙인다
for(let f=0;f<NF;f++){const [ox,oy]=org(f),F=FLOORS[f],C=[];for(const r of [F.hall,F.corr])for(let y=oy;y<oy+F.h;y++)for(let x=ox;x<ox+F.w;x++){if(cell(x,y)!==r)continue;for(const s in DIR){const [a,b]=DIR[s];if(cell(x+a,y+b)>=0||used.has(x+','+y)||['N','S','E','W'].some(k=>isDoor(x+DIR[k][0],y+DIR[k][1])||used.has((x+DIR[k][0])+','+(y+DIR[k][1]))))continue;const px=(x+.5)*CW,pz=(y+.5)*CW,sx=px-a*.45,sz=pz-b*.45,h=hallC(f);if(hit(sx,sz)||ITEMS.some(i=>i.type==='vent'&&Math.hypot(i.x-px,i.z-pz)<1.5||i.type==='stair'&&Math.hypot(i.sx-px,i.sz-pz)<4))continue;C.push([Math.hypot(px-h.x,pz-h.z)+(r===F.hall?0:6),x,y,s,px,pz,a,b,sx,sz,r])}}
 const [,cx,cy,side,px,pz,a,b,sx,sz,r]=C.sort((p,q)=>p[0]-q[0])[0],v=side==='N'||side==='S',i={id:'rec'+f,type:'rec',cx,cy,side,f,room:r,x:px+a*.62,z:pz+b*.62,sx,sz};used.add(cx+','+cy);ITEMS.push(i);solids[f].push({x0:i.x-(v?.5:.35),x1:i.x+(v?.5:.35),z0:i.z-(v?.35:.5),z1:i.z+(v?.35:.5),h:1.1})}
export const ITEM=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
export const FI=Array.from({length:NF},(_,f)=>ITEMS.filter(i=>i.f===f));
export function slide(p,dx,dz){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));for(let i=0;i<n;i++){if(!hit(p.x+dx/n,p.z)&&!barred(p.x,p.z,p.x+dx/n,p.z))p.x+=dx/n;if(!hit(p.x,p.z+dz/n)&&!barred(p.x,p.z,p.x,p.z+dz/n))p.z+=dz/n}}
/* ---------- 내려온 방화문 ---------- */
let shutF=-1;export const setShut=f=>shutF=f; // 방화문이 닫힌 층 (-1이면 모두 열림)
const FD=Array.from({length:NF},(_,f)=>DOORS.filter(d=>d.f===f).map(d=>d.ax==='y'?{y:1,m:(d.y0+d.y1+1)/2*CW,a:d.x0*CW,b:(d.x1+1)*CW}:{y:0,m:(d.x0+d.x1+1)/2*CW,a:d.y0*CW,b:(d.y1+1)*CW}));
// 문 쪽으로 다가가는 것만 막는다 (닫힐 때 문턱에 서 있던 사람은 빠져나올 수 있다)
export function barred(ax,az,bx,bz){if(shutF<0||floorAt(ax,az)!==shutF)return false;for(const d of FD[shutF]){const u=d.y?bx:bz;if(u<d.a-R||u>d.b+R)continue;const p=(d.y?az:ax)-d.m,q=(d.y?bz:bx)-d.m;if((Math.abs(q)<R+.1||p*q<0)&&(Math.abs(q)<Math.abs(p)||p*q<0))return true}return false}
const doorCut=(ax,az,bx,bz)=>{for(const d of FD[shutF]){const p=(d.y?az:ax)-d.m,q=(d.y?bz:bx)-d.m;if(p*q>=0)continue;const t=p/(p-q),u=d.y?ax+(bx-ax)*t:az+(bz-az)*t;if(u>d.a-.2&&u<d.b+.2)return true}return false};
/* ---------- 가스와 증기: 방문을 돌아 퍼지는 거리 ---------- */
const FLOW={};export const CLOUD={gas:{r0:3,v:.4,max:13,end:90},steam:{r0:2.5,v:1.3,max:9,end:60}};
export function flow(id){if(FLOW[id])return FLOW[id];const I=ITEM[id],M=FLOW[id]=new Map([[I.cy*GW+I.cx,0]]);let q=[[I.cx,I.cy]];while(q.length){const n=[];for(const [x,y] of q){const d=M.get(y*GW+x);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const X=x+a,Y=y+b,k=Y*GW+X,e=d+CW*(a&&b?1.41:1);if(cell(X,Y)<0||a&&b&&(cell(X,y)<0||cell(x,Y)<0)||e>14||M.get(k)<=e)continue;M.set(k,e);n.push([X,Y])}}q=n}return M}
export const cloudR=(type,ms)=>{const c=CLOUD[type];return Math.min(c.max,c.r0+c.v*ms/1000)};
export const inCloud=(id,type,ms,x,z)=>{const d=flow(id).get(Math.floor(z/CW)*GW+Math.floor(x/CW));return d!=null&&d<cloudR(type,ms)};
export function los(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az);if(d>60)return false;const n=Math.ceil(d/.5);for(let i=1;i<n;i++){const t=i/n;if(cellAt(ax+(bx-ax)*t,az+(bz-az)*t)<0)return false}return shutF<0||floorAt(ax,az)!==shutF||!doorCut(ax,az,bx,bz)}
/* ---------- 길찾기 (같은 층 안에서) ---------- */
const NW=GW*2,NH=GH*2,nav=new Uint8Array(NW*NH);for(let y=0;y<NH;y++)for(let x=0;x<NW;x++)if(cell(x>>1,y>>1)>=0)nav[y*NW+x]=hit(x+.5,y+.5)?0:1;
const nearest=(x,z)=>{const bx=Math.floor(x),by=Math.floor(z);for(let r=0;r<5;r++){let best=null,bd=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const X=bx+i,Y=by+j;if(X<0||Y<0||X>=NW||Y>=NH||!nav[Y*NW+X])continue;const d=Math.hypot(X+.5-x,Y+.5-z);if(d<bd){bd=d;best=Y*NW+X}}if(best!=null)return best}return null};
const prev=new Int32Array(NW*NH);
export function findPath(ax,az,bx,bz){const s=nearest(ax,az),t=nearest(bx,bz);if(s==null||t==null)return null;if(s===t)return [[bx,bz]];prev.fill(-1);prev[s]=s;let q=[s];const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 while(q.length&&prev[t]<0){const nq=[];for(const c of q){const x=c%NW,y=(c-x)/NW;for(const [i,j] of D){const X=x+i,Y=y+j,n=Y*NW+X;if(!nav[n]||prev[n]>=0)continue;if(i&&j&&(!nav[y*NW+X]||!nav[Y*NW+x]))continue;prev[n]=c;nq.push(n)}}q=nq}
 if(prev[t]<0)return null;const o=[];for(let c=t;c!==s;c=prev[c])o.push([c%NW+.5,Math.floor(c/NW)+.5]);return o.reverse()}
export const randomSpot=r=>{const q=ROOMS[r];for(let i=0;i<60;i++){const x=(q.x0+Math.random()*(q.x1-q.x0+1))*CW,z=(q.y0+Math.random()*(q.y1-q.y0+1))*CW;if(!hit(x,z))return {x,z}}return {x:(q.x0+1.5)*CW,z:(q.y0+1.5)*CW}};
export const near=(f,type,x,z,ok=()=>true)=>FI[f].filter(i=>i.type===type&&ok(i)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];

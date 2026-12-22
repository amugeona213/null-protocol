// 연구시설 지도: 지하 5층부터 1층까지 6개 층. 모든 층을 하나의 큰 격자에 떨어뜨려 놓고, 계단으로 오간다. (1칸=2m)
export const CW=2,FW=31,FH=25,GAP=12,NF=6;
export const GW=3*FW+2*GAP+2,GH=2*FH+GAP+2;
export const FN=['지하 5층','지하 4층','지하 3층','지하 2층','지하 1층','1층'],FS=['B5','B4','B3','B2','B1','1층'];
export const FT=['실험체 격리층','설비층','연구층','생활층','관리층','지상층'];
export const org=f=>[(f%3)*(FW+GAP)+1,Math.floor(f/3)*(FH+GAP)+1];
export const grid=new Int16Array(GW*GH).fill(-1);
export const ROOMS=[],DOORS=[],ITEMS=[],PROPS=[],FLOORS=[];
let seed=20261;const rng=()=>(seed=(seed*16807)%2147483647)/2147483647,ri=n=>Math.floor(rng()*n);
const mix=a=>{for(let i=a.length-1;i>0;i--){const j=ri(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
const SLOT={A:[4,1,10,4],B:[12,1,18,4],C:[20,1,26,4],D:[4,9,7,15],E:[23,9,26,15],F:[4,20,10,23],G:[12,20,18,23],I:[20,20,26,23],d:[4,9,10,15],e:[20,9,26,15]};
// 문: 칸 범위, 통과 방향, 방 쪽 방향
const SDOOR={A:[[6,5,7,5,'y',-1]],B:[[15,5,15,5,'y',-1]],C:[[23,5,24,5,'y',-1]],D:[[8,12,8,12,'x',-1]],E:[[22,12,22,12,'x',1]],F:[[6,19,7,19,'y',1]],G:[[14,19,16,19,'y',1]],I:[[23,19,24,19,'y',1]],
 d:[[7,8,7,8,'y',1],[7,16,7,16,'y',-1]],e:[[23,8,23,8,'y',1],[23,16,23,16,'y',-1]]};
const SIDE={AB:[11,3,11,3,'x',-1],BC:[19,3,19,3,'x',-1],FG:[11,22,11,22,'x',-1],GI:[19,22,19,22,'x',-1]};
const CFG=[
 {hall:'#8f3f38',corr:'#6b4a47',rooms:{B:['격리 실험실','#a8322c','cell'],C:['배양실','#4f8a6a','tank'],d:['표본 보관실','#6a7d86','shelf'],E:['제어실','#76659e','desk'],F:['소각로실','#b8662c','gen']},side:['BC']},
 {hall:'#c08a2c',corr:'#5f7f78',rooms:{A:['발전실','#d9a02c','gen'],C:['냉각실','#4f9ca8','tank'],D:['정비 창고','#7c7f80','crate'],e:['펌프실','#4a78ab','gen'],G:['공조실','#64904a','rack']},side:[]},
 {hall:'#3f8f7c',corr:'#4a7f86',rooms:{A:['점액 연구실','#3d6f62','tank'],B:['분석실','#3f8f7c','desk'],D:['시약실','#8a5f9a','shelf'],E:['냉동 보관실','#5f9fc0','rack'],G:['동물 실험실','#a07a45','cell'],I:['암실','#554a66','desk']},side:['AB','GI']},
 {hall:'#c26a35',corr:'#7d7a5a',rooms:{B:['식당','#c2703a','canteen'],C:['주방','#b5503c','shelf'],d:['숙소','#7a6a9a','bed'],E:['의무실','#5fa38a','bed'],F:['세탁실','#6a8fb0','rack'],I:['온실','#64904a','plant']},side:['BC']},
 {hall:'#4a78ab',corr:'#5b6f84',rooms:{A:['보안실','#a8443a','desk'],C:['통신실','#4a78ab','rack'],D:['서버실','#4c5f8f','rack'],E:['기록실','#8a6a45','shelf'],G:['사무실','#9a8a5a','desk'],F:['창고','#7c7f80','crate']},side:['FG']},
 {hall:'#3d6f8f',corr:'#6f7f86',rooms:{A:['차량 출구','#7c7f80','crate'],B:['안내 데스크','#3d6f8f','desk'],C:['경비실','#a8443a','rack'],E:['제독실','#4f9ca8','tank'],G:['정문','#c8642f','lobby'],F:['응접실','#8a6a45','plant']},side:['BC','FG']}];
const fill=(x0,y0,x1,y1,v)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(grid[y*GW+x]<0)grid[y*GW+x]=v};
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
CFG.forEach((c,f)=>{const [ox,oy]=org(f),R=(n,col,q,th)=>{ROOMS.push({n,col,f,th,x0:ox+q[0],y0:oy+q[1],x1:ox+q[2],y1:oy+q[3]});fill(ox+q[0],oy+q[1],ox+q[2],oy+q[3],ROOMS.length-1);return ROOMS.length-1};
 const F=FLOORS[f]={rooms:[]};F.hall=R(f===5?'로비':'중앙 홀',c.hall,[12,9,18,15],'hall');const ids={};for(const k in c.rooms){const [n,col,th]=c.rooms[k];ids[k]=R(n,col,SLOT[k],th);F.rooms.push(ids[k])}
 ROOMS.push({n:'복도',col:c.corr,f});F.corr=ROOMS.length-1;const C=(a,b,d,e)=>fill(ox+a,oy+b,ox+d,oy+e,F.corr);C(4,6,26,7);C(4,17,26,18);if(!c.rooms.d)C(9,8,10,16);if(!c.rooms.e)C(20,8,21,16);
 const D=(q,r,r2)=>{const d={f,r,r2:r2??F.corr,x0:ox+q[0],y0:oy+q[1],x1:ox+q[2],y1:oy+q[3],ax:q[4],dir:q[5]};DOORS.push(d);fill(d.x0,d.y0,d.x1,d.y1,F.corr)};
 for(const k in c.rooms)for(const q of SDOOR[k])D(q,ids[k]);
 D([14,8,16,8,'y',1],F.hall);D([14,16,16,16,'y',-1],F.hall);D([11,12,11,12,'x',1],F.hall,ids.d);D([19,12,19,12,'x',-1],F.hall,ids.e);
 for(const s of c.side)D(SIDE[s],ids[s[0]],ids[s[1]]);
 // 계단: 위층으로 가는 계단은 층마다 오른쪽 위/왼쪽 아래로 번갈아 놓인다
 const st=(up,ne)=>{const x=ne?26:4,y=ne?6:17,s=ne?'E':'W';fill(ox+(ne?27:2),oy+y,ox+(ne?28:3),oy+y+1,F.corr);const wx=(ox+(ne?27:4))*CW,z=(oy+y+1)*CW,d=ne?-1:1;
  ITEMS.push({id:(up?'up':'dn')+f,type:'stair',up,f,side:s,x:wx+d*.1,z,sx:wx+d*1.3,sz:z,ax:wx+d*2.6,az:z,yaw:ne?Math.PI/2:-Math.PI/2,room:F.corr,cx:ox+x,cy:oy+y,shaft:[ox+(ne?27:2),oy+y,ox+(ne?28:3),oy+y+1]})};
 if(f<5)st(true,f%2===0);if(f>0)st(false,(f-1)%2===0)});
export const cellAt=(x,z)=>cell(Math.floor(x/CW),Math.floor(z/CW));
export const roomAt=cellAt;
export const floorAt=(x,z)=>Math.min(2,Math.floor((x/CW-1+GAP/2)/(FW+GAP)))+(z/CW-1>FH+GAP/2?3:0);
export const hallC=f=>{const [ox,oy]=org(f);return {x:(ox+15.5)*CW,z:(oy+12.5)*CW}};
export const TR=1.5;
export const roomName=r=>r<0?'':FN[ROOMS[r].f]+' '+ROOMS[r].n;

/* ---------- 벽에 붙는 장치와 가구 자동 배치 (모두 같은 씨앗값이라 누구에게나 같은 지도) ---------- */
const DIR={N:[0,-1],S:[0,1],W:[-1,0],E:[1,0]};
const isDoor=(x,y)=>DOORS.some(d=>x>=d.x0&&x<=d.x1&&y>=d.y0&&y<=d.y1);
const used=new Set();
function walls(r){const q=ROOMS[r],o=[];for(let y=q.y0;y<=q.y1;y++)for(let x=q.x0;x<=q.x1;x++)for(const s in DIR){const [a,b]=DIR[s];if(cell(x+a,y+b)>=0)continue;if(used.has(x+','+y))continue;if(['N','S','E','W'].some(k=>isDoor(x+DIR[k][0],y+DIR[k][1])))continue;o.push([x,y,s])}return mix(o)}
export const PARTS=[{n:'퓨즈',c:'#f2c14e'},{n:'회로판',c:'#5aa9e6'},{n:'배관',c:'#7ac96a'}];
const DEVN=['배전반','제어 장치','펌프'];
function put(id,type,r,x){const w=walls(r);if(!w.length)throw Error('no wall '+id);const c=w.find(([a,b])=>['N','S','E','W'].every(k=>!used.has((a+DIR[k][0])+','+(b+DIR[k][1]))))||w[0];const [cx,cy,side]=c,[a,b]=DIR[side];used.add(cx+','+cy);
 const px=(cx+.5)*CW,pz=(cy+.5)*CW;const i={id,type,cx,cy,side,f:ROOMS[r].f,room:r,x:px+a*.62,z:pz+b*.62,sx:px-a*.45,sz:pz-b*.45,...x};ITEMS.push(i);return i}
for(let f=0;f<NF;f++){const F=FLOORS[f],R=mix([...F.rooms]),h=hallC(f),by=n=>F.rooms.find(r=>ROOMS[r].n===n);
 ITEMS.push({id:'tb'+f,type:'table',f,x:h.x,z:h.z,sx:h.x,sz:h.z+2.6,room:F.hall});
 if(f===5){const g=by('정문'),v=by('차량 출구');for(const [id,r,cx,cy,s] of [['ex0',g,ROOMS[g].x0+3,ROOMS[g].y1,'S'],['ex1',v,ROOMS[v].x0,ROOMS[v].y0+1,'W']]){const [a,b]=DIR[s],px=(cx+.5)*CW,pz=(cy+.5)*CW;for(let k=-1;k<=1;k++)used.add((cx+(b?k:0))+','+(cy+(a?k:0)));ITEMS.push({id,type:'exit',cx,cy,side:s,f,room:r,x:px+a*.7,z:pz+b*.7,sx:px-a*.4,sz:pz-b*.4})}
  put('xt0','ext',by('경비실'));put('xt1','ext',by('제독실'));put('xt2','ext',F.hall)}
 if(f===4)put('cctv','cctv',by('보안실'));if(f===3)put('log1','log',by('숙소'));if(f===1)put('log0','log',by('정비 창고'));if(f===4)put('log2','log',by('기록실'));
 if(f===2)put('test0','test',by('분석실'));if(f===4)put('test1','test',by('통신실'));
 put('bio'+f,'bio',F.hall);put('br'+f,'breaker',R[0]);
 for(let i=0;i<6;i++)put(`d${f}_${i}`,'dev',R[(i+1)%R.length],{k:i%3,n:DEVN[i%3]});
 for(let i=0;i<6;i++)put(`b${f}_${i}`,'box',i===5?F.hall:R[(i+3)%R.length],{k:i%3});
 for(let i=0;i<3;i++)put(`v${f}_${i}`,'vent',i===2?F.corr2??R[(i+2)%R.length]:R[(i*2)%R.length],{})}
export const ITEM=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
export const FI=Array.from({length:NF},(_,f)=>ITEMS.filter(i=>i.f===f));
// 가구: [종류, x0, z0, x1, z1, 높이, 층] (미터)
const TH={cell:['bed','rack','slime'],tank:['tank','tank','rack'],shelf:['shelf','shelf','crate'],desk:['rack','shelf','desk'],gen:['gen','gen','crate'],crate:['crate','crate','shelf'],rack:['rack','rack','crate'],canteen:['shelf','crate'],bed:['bed','bed','shelf'],plant:['plant','plant','crate'],lobby:['plant'],hall:['plant']};
const SZ={bed:[1.7,.95,.6],rack:[1.6,.6,2.3],slime:[1.2,1.2,.1],tank:[1.3,1.3,2.5],shelf:[1.7,.5,2.3],crate:[1.1,1,1.2],gen:[1.4,1.4,2.3],desk:[1.7,.75,.95],plant:[1.7,.7,1]};
ROOMS.forEach((q,r)=>{if(!q.th)return;const w=walls(r),n=Math.min(w.length,q.th==='hall'?2:3+ri(3)),T=TH[q.th];let k=0;
 for(const [cx,cy,s] of w){if(k>=n)break;if(used.has(cx+','+cy))continue;const t=T[k%T.length],[L,D,h]=SZ[t],[a,b]=DIR[s],px=(cx+.5)*CW,pz=(cy+.5)*CW,hx=(a?D:L)/2,hz=(a?L:D)/2,mx=px+a*(1-hx-.02),mz=pz+b*(1-hz-.02);used.add(cx+','+cy);PROPS.push([t,mx-hx,mz-hz,mx+hx,mz+hz,t==='crate'?.8+rng()*.8:h,q.f]);k++}
 const cw=q.x1-q.x0+1,ch=q.y1-q.y0+1,mx=(q.x0+q.x1+1)/2*CW,mz=(q.y0+q.y1+1)/2*CW;
 if(['desk','canteen','cell'].includes(q.th)&&ch>=4&&cw>=4){const t=q.th==='cell'?'pod':'desk',L=q.th==='cell'?2:cw>=7?3.4:1.7,D=q.th==='cell'?2:.8,v=cw<ch;PROPS.push([t,mx-(v?D:L)/2,mz-(v?L:D)/2,mx+(v?D:L)/2,mz+(v?L:D)/2,t==='pod'?2.9:.95,q.f])}
});
/* ---------- 충돌 ---------- */
export const solids=Array.from({length:NF},()=>[]);
for(const p of PROPS)if(p[0]!=='slime')solids[p[6]].push({x0:p[1],z0:p[2],x1:p[3],z1:p[4],h:p[5]});
for(const i of ITEMS){if(i.type==='table'||i.type==='exit'||i.type==='vent')continue;if(i.type==='stair'){const [a,b,c,d]=i.shaft;solids[i.f].push({x0:a*CW,z0:b*CW,x1:(c+1)*CW,z1:(d+1)*CW,h:3});continue}const w=i.type==='dev'?.75:.45,v=i.side==='N'||i.side==='S';solids[i.f].push({x0:i.x-(v?w:.35),x1:i.x+(v?w:.35),z0:i.z-(v?.35:w),z1:i.z+(v?.35:w),h:1.1})}
const R=.34;
const hit=(x,z)=>{for(const [a,b] of [[-R,-R],[R,-R],[-R,R],[R,R]])if(cellAt(x+a,z+b)<0)return true;const f=floorAt(x,z),h=hallC(f);if(Math.hypot(x-h.x,z-h.z)<TR+R)return true;for(const s of solids[f])if(x>s.x0-R&&x<s.x1+R&&z>s.z0-R&&z<s.z1+R)return true;return false};
export const blockedAt=hit;
export function slide(p,dx,dz){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));for(let i=0;i<n;i++){if(!hit(p.x+dx/n,p.z))p.x+=dx/n;if(!hit(p.x,p.z+dz/n))p.z+=dz/n}}
export function los(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az);if(d>60)return false;const n=Math.ceil(d/.5);for(let i=1;i<n;i++){const t=i/n;if(cellAt(ax+(bx-ax)*t,az+(bz-az)*t)<0)return false}return true}
/* ---------- 길찾기 (같은 층 안에서) ---------- */
const NW=GW*2,NH=GH*2,nav=new Uint8Array(NW*NH);for(let y=0;y<NH;y++)for(let x=0;x<NW;x++)if(cell(x>>1,y>>1)>=0)nav[y*NW+x]=hit(x+.5,y+.5)?0:1;
const nearest=(x,z)=>{const bx=Math.floor(x),by=Math.floor(z);for(let r=0;r<5;r++){let best=null,bd=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const X=bx+i,Y=by+j;if(X<0||Y<0||X>=NW||Y>=NH||!nav[Y*NW+X])continue;const d=Math.hypot(X+.5-x,Y+.5-z);if(d<bd){bd=d;best=Y*NW+X}}if(best!=null)return best}return null};
const prev=new Int32Array(NW*NH);
export function findPath(ax,az,bx,bz){const s=nearest(ax,az),t=nearest(bx,bz);if(s==null||t==null)return null;if(s===t)return [[bx,bz]];prev.fill(-1);prev[s]=s;let q=[s];const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 while(q.length&&prev[t]<0){const nq=[];for(const c of q){const x=c%NW,y=(c-x)/NW;for(const [i,j] of D){const X=x+i,Y=y+j,n=Y*NW+X;if(!nav[n]||prev[n]>=0)continue;if(i&&j&&(!nav[y*NW+X]||!nav[Y*NW+x]))continue;prev[n]=c;nq.push(n)}}q=nq}
 if(prev[t]<0)return null;const o=[];for(let c=t;c!==s;c=prev[c])o.push([c%NW+.5,Math.floor(c/NW)+.5]);return o.reverse()}
export const randomSpot=r=>{const q=ROOMS[r];for(let i=0;i<60;i++){const x=(q.x0+Math.random()*(q.x1-q.x0+1))*CW,z=(q.y0+Math.random()*(q.y1-q.y0+1))*CW;if(!hit(x,z))return {x,z}}return {x:(q.x0+1.5)*CW,z:(q.y0+1.5)*CW}};
export const near=(f,type,x,z,ok=()=>true)=>FI[f].filter(i=>i.type===type&&ok(i)).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z))[0];

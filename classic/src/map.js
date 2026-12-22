// 시설 지도: 격자(1칸=2m), 방, 문, 장치, 장애물, 길찾기
export const CW=2,GW=41,GH=31;
export const ROOMS=[
 {n:'전력실',x0:1,y0:1,x1:8,y1:6,col:'#d9a02c'},
 {n:'보안실',x0:1,y0:12,x1:7,y1:18,col:'#a8443a'},
 {n:'통신실',x0:22,y0:1,x1:28,y1:6,col:'#4a78ab'},
 {n:'냉각실',x0:1,y0:24,x1:8,y1:29,col:'#4f9ca8'},
 {n:'제어실',x0:33,y0:12,x1:39,y1:18,col:'#76659e'},
 {n:'생명유지실',x0:32,y0:1,x1:39,y1:6,col:'#64904a'},
 {n:'중앙 홀',x0:14,y0:11,x1:26,y1:19,col:'#c26a35'},
 {n:'분석실',x0:12,y0:1,x1:18,y1:6,col:'#3f8f7c'},
 {n:'기록실',x0:12,y0:24,x1:18,y1:29,col:'#8a6a45'},
 {n:'창고',x0:22,y0:24,x1:28,y1:29,col:'#7c7f80'},
 {n:'격리실',x0:32,y0:24,x1:39,y1:29,col:'#b03a54'},
 {n:'복도',col:'#5f7f78'}];
export const HALL=6,QUAR=10,CORR=11;
export const grid=new Int8Array(GW*GH).fill(-1);
const fill=(x0,y0,x1,y1,v)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(grid[y*GW+x]<0)grid[y*GW+x]=v};
ROOMS.forEach((r,i)=>{if(r.x0!=null)fill(r.x0,r.y0,r.x1,r.y1,i)});
fill(1,8,39,9,CORR);fill(1,21,39,22,CORR);fill(10,8,11,22,CORR);fill(29,8,30,22,CORR);
// 문: r=방, 칸 범위, 방향축(ax='x'면 좌우로 통과), 방 쪽 방향(dir)
export const DOORS=[
 {r:0,x0:4,y0:7,x1:5,y1:7,ax:'y',dir:-1},{r:7,x0:15,y0:7,x1:16,y1:7,ax:'y',dir:-1},{r:2,x0:24,y0:7,x1:25,y1:7,ax:'y',dir:-1},{r:5,x0:35,y0:7,x1:36,y1:7,ax:'y',dir:-1},
 {r:3,x0:4,y0:23,x1:5,y1:23,ax:'y',dir:1},{r:8,x0:14,y0:23,x1:15,y1:23,ax:'y',dir:1},{r:9,x0:25,y0:23,x1:26,y1:23,ax:'y',dir:1},{r:10,x0:35,y0:23,x1:36,y1:23,ax:'y',dir:1},
 {r:1,x0:8,y0:14,x1:9,y1:15,ax:'x',dir:-1},{r:4,x0:31,y0:14,x1:32,y1:15,ax:'x',dir:1},
 {r:6,x0:19,y0:10,x1:21,y1:10,ax:'y',dir:1},{r:6,x0:19,y0:20,x1:21,y1:20,ax:'y',dir:-1},
 {r:6,x0:12,y0:14,x1:13,y1:16,ax:'x',dir:1},{r:6,x0:27,y0:14,x1:28,y1:16,ax:'x',dir:-1},
 {r:0,r2:7,x0:9,y0:3,x1:11,y1:3,ax:'x',dir:-1},{r:2,r2:5,x0:29,y0:3,x1:31,y1:3,ax:'x',dir:-1},{r:3,r2:8,x0:9,y0:27,x1:11,y1:27,ax:'x',dir:-1}];
DOORS.forEach(d=>fill(d.x0,d.y0,d.x1,d.y1,CORR));
export const cellAt=(x,z)=>{const cx=Math.floor(x/CW),cy=Math.floor(z/CW);return cx<0||cy<0||cx>=GW||cy>=GH?-1:grid[cy*GW+cx]};
export const roomAt=cellAt;

// 장치. side: 벽이 있는 쪽 (N/S/E/W). 플레이어는 반대쪽에 선다
const it=(id,type,cx,cy,side,extra)=>({id,type,cx,cy,side,...extra});
export const ITEMS=[
 it('con0','console',3,1,'N',{sys:0}),it('con1','console',1,15,'W',{sys:1}),it('con2','console',25,1,'N',{sys:2}),
 it('con3','console',3,29,'S',{sys:3}),it('con4','console',39,15,'E',{sys:4}),it('con5','console',36,1,'N',{sys:5}),
 it('cctv','cctv',4,12,'N'),it('lab1','lab',13,1,'N'),it('lab2','lab',17,1,'N'),it('trace','trace',15,29,'S'),
 it('breaker','breaker',8,5,'E'),it('valve','valve',1,26,'W'),it('board','board',36,12,'N'),
 ...[[1,5,'W'],[12,5,'W'],[28,5,'E'],[22,3,'W'],[39,4,'E'],[32,5,'W'],[4,18,'S'],[36,18,'S'],[8,25,'E'],[18,25,'E'],[12,25,'W'],[28,27,'E'],[22,28,'W'],[39,26,'E'],[15,11,'N'],[25,19,'S'],[1,8,'W'],[39,22,'E']].map(([x,y,s],i)=>it('t'+i,'term',x,y,s))];
const OFF={N:[0,-.62],S:[0,.62],W:[-.62,0],E:[.62,0]},STAND={N:[0,.45],S:[0,-.45],W:[.45,0],E:[-.45,0]};
for(const i of ITEMS){const c=[(i.cx+.5)*CW,(i.cy+.5)*CW];i.x=c[0]+OFF[i.side][0];i.z=c[1]+OFF[i.side][1];i.sx=c[0]+STAND[i.side][0];i.sz=c[1]+STAND[i.side][1];i.room=grid[i.cy*GW+i.cx]}
export const TABLE={x:41,z:31,r:2.3};
ITEMS.push({id:'table',type:'meeting',x:TABLE.x,z:TABLE.z,sx:TABLE.x,sz:TABLE.z+3.4,room:HALL,reach:4.6});
export const ITEM=Object.fromEntries(ITEMS.map(i=>[i.id,i]));
export const TERMS=ITEMS.filter(i=>i.type==='term');

// 장애물(가구) [종류, x칸, y칸, 폭, 깊이, 높이]
export const PROPS=[
 ['gen',5.6,1.3,1.4,1.4,2.3],['gen',7.2,1.3,1.4,1.4,2.3],['gen',1.4,3,1.1,1.1,2],
 ['desk',3,15.2,2.2,.8,.95],['rack',6.2,17.2,.7,1.7,2.2],['rack',5.4,12.1,1.5,.5,2.2],
 ['rack',22.2,1.1,1.6,.6,2.4],['rack',27.1,1.1,1.7,.6,2.4],['dish',26.2,3.8,1.2,1.2,1.6],
 ['tank',6.1,28.1,1.4,1.4,2.6],['tank',4.7,28.4,1.1,1.1,2.2],['tank',2,24.3,1,1,2.2],
 ['desk',35.2,15.2,2.4,.8,.95],['rack',33.1,12.1,1.5,.5,2.2],['rack',38.4,12.1,1.5,.5,2.2],
 ['plant',33.6,2.7,2.2,.8,1],['plant',36.6,3.9,2.2,.8,1],['plant',38.3,1.1,1.5,.7,1],
 ['desk',14.2,3.8,2,.9,.95],['rack',12.1,1.1,.6,1.4,2.2],
 ['shelf',16.6,25.2,.6,2,2.3],['shelf',13.6,26.6,.6,1.7,2.3],['shelf',17.2,28.1,1.6,.6,2.3],
 ['crate',23.2,24.3,1.1,1,1.2],['crate',24,26,1,1,1.7],['crate',26.8,25.6,.9,.9,1],['crate',25.4,28.6,1.6,1,1.4],['crate',22.1,25.6,.7,.8,.8],
 ['bed',33.1,28.4,1.9,.9,.6],['bed',36.6,28.4,1.9,.9,.6],
 ['pillar',16,12.6,.7,.7,3.2],['pillar',24.2,12.6,.7,.7,3.2],['pillar',16,17.6,.7,.7,3.2],['pillar',24.2,17.6,.7,.7,3.2],
 ['crate',30.2,9.3,.7,.6,.9],['crate',10,18,.6,.8,1],['pipe',10.9,12,.1,3,3]];
export const solids=PROPS.filter(p=>p[0]!=='pipe').map(p=>({x0:p[1]*CW,z0:p[2]*CW,x1:(p[1]+p[3])*CW,z1:(p[2]+p[4])*CW,h:p[5]}));
for(const i of ITEMS){if(i.type==='meeting')continue;const w=i.type==='console'?.95:.42,v=i.side==='N'||i.side==='S';solids.push({x0:i.x-(v?w:.35),x1:i.x+(v?w:.35),z0:i.z-(v?.35:w),z1:i.z+(v?.35:w),h:1.1})}

// 충돌: 반지름 r의 원을 이동
const R=.34;
const hit=(x,z)=>{
 for(const [ox,oz] of [[-R,-R],[R,-R],[-R,R],[R,R]])if(cellAt(x+ox,z+oz)<0)return true;
 if(Math.hypot(x-TABLE.x,z-TABLE.z)<TABLE.r+R)return true;
 for(const s of solids)if(x>s.x0-R&&x<s.x1+R&&z>s.z0-R&&z<s.z1+R)return true;
 return false};
export function slide(p,dx,dz){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));for(let i=0;i<n;i++){if(!hit(p.x+dx/n,p.z))p.x+=dx/n;if(!hit(p.x,p.z+dz/n))p.z+=dz/n}}
export const blockedAt=hit;
// 시야: 벽만 가린다
export function los(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/.5);for(let i=1;i<n;i++){const t=i/n;if(cellAt(ax+(bx-ax)*t,az+(bz-az)*t)<0)return false}return true}

// 길찾기: 1m 격자 BFS (모서리에 끼지 않게 중심 충돌 검사)
const NW=GW*2,NH=GH*2;const nav=new Uint8Array(NW*NH);
for(let y=0;y<NH;y++)for(let x=0;x<NW;x++)nav[y*NW+x]=hit(x+.5,y+.5)?0:1;
const nearest=(x,z)=>{let bx=Math.floor(x),by=Math.floor(z);for(let r=0;r<5;r++){let best=null,bd=1e9;for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){const X=bx+i,Y=by+j;if(X<0||Y<0||X>=NW||Y>=NH||!nav[Y*NW+X])continue;const d=Math.hypot(X+.5-x,Y+.5-z);if(d<bd){bd=d;best=Y*NW+X}}if(best!=null)return best}return null};
export function findPath(ax,az,bx,bz){
 const s=nearest(ax,az),t=nearest(bx,bz);if(s==null||t==null)return null;if(s===t)return [[bx,bz]];
 const prev=new Int32Array(NW*NH).fill(-1);prev[s]=s;let q=[s];
 const D=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 while(q.length&&prev[t]<0){const nq=[];for(const c of q){const x=c%NW,y=(c-x)/NW;for(const [i,j] of D){const X=x+i,Y=y+j,n=Y*NW+X;if(!nav[n]||prev[n]>=0)continue;if(i&&j&&(!nav[y*NW+X]||!nav[Y*NW+x]))continue;prev[n]=c;nq.push(n)}}q=nq}
 if(prev[t]<0)return null;const out=[];for(let c=t;c!==s;c=prev[c])out.push([c%NW+.5,Math.floor(c/NW)+.5]);return out.reverse()}
export const randomSpot=room=>{const r=ROOMS[room];for(let i=0;i<60;i++){const x=(r.x0+Math.random()*(r.x1-r.x0+1))*CW,z=(r.y0+Math.random()*(r.y1-r.y0+1))*CW;if(!hit(x,z))return {x,z}}return {x:(r.x0+1)*CW,z:(r.y0+1)*CW}};

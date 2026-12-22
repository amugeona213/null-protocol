// 3D 시설과 요원. 벽·바닥 밝기는 조명 위치로 미리 계산해 정점 색에 굽는다.
import * as THREE from 'three';
import {CW,GW,GH,FW,FH,NF,FN,FT,ROOMS,DOORS,PROPS,FI,FLOORS,PARTS,TR,org,hallC,grid} from './map.js';
import {COLORS,GLYPHS,Q} from './data.js';
const H=3.2,DH=2.45;
const C=(h)=>new THREE.Color(h);
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
const FONT='"Black Han Sans","IBM Plex Sans KR","Malgun Gothic",sans-serif';

/* ---------- 조명 위치와 밝기 굽기 ---------- */
const LAMPS=Array.from({length:NF},(_,f)=>{const L=[],[ox,oy]=org(f);ROOMS.forEach((r,i)=>{if(r.x0==null||r.f!==f)return;const w=r.x1-r.x0+1,h=r.y1-r.y0+1,nx=Math.max(1,Math.round(w/4)),ny=Math.max(1,Math.round(h/4));for(let a=0;a<nx;a++)for(let b=0;b<ny;b++)L.push({x:(r.x0+(a+.5)*w/nx)*CW,z:(r.y0+(b+.5)*h/ny)*CW})});
 for(const x of [5.5,10.5,15.5,20.5,25.5])for(const y of [7,18])L.push({x:(ox+x)*CW,z:(oy+y)*CW});for(const x of [10,21])if(cell(ox+x,oy+12)===FLOORS[f].corr)L.push({x:(ox+x)*CW,z:(oy+12.5)*CW});return L});
let lamps=LAMPS[0];
function bake(x,y,z){let s=.3;for(const l of lamps){const d=(l.x-x)**2+(l.z-z)**2;if(d<120)s+=.62/(1+d*.13)}return Math.min(1.12,s)*(.72+.28*Math.min(1,y/1.4))}

/* ---------- 면을 모아 한 덩어리로 ---------- */
class Geo{
 constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[]}
 quad(v,n,uv,col,lit=true){const b=this.p.length/3;for(let k=0;k<4;k++){this.p.push(...v[k]);this.n.push(...n);this.u.push(...uv[k]);const s=lit?bake(v[k][0]+n[0]*.2,v[k][1],v[k][2]+n[2]*.2):1;this.c.push(col.r*s,col.g*s,col.b*s)}this.i.push(b,b+1,b+2,b,b+2,b+3)}
 box(x0,y0,z0,x1,y1,z1,col,lit=true){const Z=[[0,0],[1,0],[1,1],[0,1]],q=(v,n)=>this.quad(v,n,Z,col,lit);
  q([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],[0,0,1]);q([[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]],[0,0,-1]);
  q([[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]],[1,0,0]);q([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],[-1,0,0]);
  q([[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]],[0,1,0]);q([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]],[0,-1,0])}
 cyl(x,z,r,y0,y1,col,lit=true,seg=16,r2=r){for(let i=0;i<seg;i++){const a=i/seg*6.2832,b=(i+1)/seg*6.2832,m=(a+b)/2,s=Math.sin,c=Math.cos;
  this.quad([[x+s(a)*r,y0,z+c(a)*r],[x+s(b)*r,y0,z+c(b)*r],[x+s(b)*r2,y1,z+c(b)*r2],[x+s(a)*r2,y1,z+c(a)*r2]],[s(m),0,c(m)],[[0,0],[1,0],[1,1],[0,1]],col,lit);
  this.quad([[x,y1,z],[x+s(a)*r2,y1,z+c(a)*r2],[x+s(b)*r2,y1,z+c(b)*r2],[x,y1,z]],[0,1,0],[[0,0],[1,0],[1,1],[0,1]],col,lit)}}
 mesh(mat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);return new THREE.Mesh(g,mat)}}

/* ---------- 그림(텍스처) ---------- */
const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]};
const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t};
function grime(g,w,h,n,a=.05){for(let i=0;i<n;i++){const x=Math.random()*w,y=Math.random()*h,r=8+Math.random()*60,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(30,26,18,${a*Math.random()})`);q.addColorStop(1,'rgba(30,26,18,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}}
function wallTex(col){const [c,g]=canvas(256,410);g.fillStyle='#e2dfcf';g.fillRect(0,0,256,410);g.fillStyle=col;g.fillRect(0,215,256,195);g.fillStyle='rgba(255,255,255,.65)';g.fillRect(0,207,256,4);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(0,213,256,3);
 g.fillStyle='#2d302e';g.fillRect(0,388,256,22);g.strokeStyle='rgba(0,0,0,.2)';g.lineWidth=2;g.strokeRect(1,-4,254,396);g.beginPath();g.moveTo(0,70);g.lineTo(256,70);g.stroke();
 g.fillStyle='rgba(0,0,0,.28)';for(const x of [14,242])for(const y of [16,56,88,196,230,372]){g.beginPath();g.arc(x,y,2.6,0,7);g.fill()}
 for(let i=0;i<9;i++){const x=Math.random()*256,y=Math.random()*200,l=30+Math.random()*120,q=g.createLinearGradient(0,y,0,y+l);q.addColorStop(0,'rgba(80,60,35,.13)');q.addColorStop(1,'rgba(80,60,35,0)');g.fillStyle=q;g.fillRect(x,y,2+Math.random()*5,l)}
 grime(g,256,410,8,.11);return tex(c)}
const FS=40;
function floorTex(f){const s=FS,[ox,oy]=org(f),[c,g]=canvas(FW*s,FH*s),CORR=FLOORS[f].corr;g.fillStyle='#333';g.fillRect(0,0,c.width,c.height);g.save();g.translate(-ox*s,-oy*s);
 for(let y=oy;y<oy+FH;y++)for(let x=ox;x<ox+FW;x++){const r=cell(x,y);if(r<0)continue;const v=(x*7+y*13)%5*2;
  if(r===CORR){g.fillStyle=`rgb(${128+v},${134+v},${128+v})`;g.fillRect(x*s,y*s,s,s);g.fillStyle='rgba(0,0,0,.16)';g.fillRect(x*s,y*s,s,1);g.fillRect(x*s,y*s,1,s)}
  else for(let a=0;a<2;a++)for(let b=0;b<2;b++){const h=s/2;g.fillStyle=(a+b)%2?'#a9a594':'#bdb9a7';g.fillRect(x*s+a*h,y*s+b*h,h,h);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x*s+a*h,y*s+b*h,h,1);g.fillRect(x*s+a*h,y*s+b*h,1,h)}}
 ROOMS.forEach(r=>{if(r.x0==null||r.f!==f)return;g.strokeStyle=r.col;g.lineWidth=6;g.globalAlpha=.75;g.strokeRect(r.x0*s+12,r.y0*s+12,(r.x1-r.x0+1)*s-24,(r.y1-r.y0+1)*s-24);g.globalAlpha=1});
 g.strokeStyle='rgba(235,225,190,.55)';g.lineWidth=3;g.setLineDash([18,14]);for(const y of [7,18]){g.beginPath();g.moveTo((ox+4)*s,(oy+y)*s);g.lineTo((ox+27)*s,(oy+y)*s);g.stroke()}g.setLineDash([]);
 DOORS.forEach(d=>{if(d.f!==f)return;const x=d.x0*s,y=d.y0*s,w=(d.x1-d.x0+1)*s,h=(d.y1-d.y0+1)*s;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='rgba(222,170,50,.7)';g.fillRect(x,y,w,h);g.fillStyle='#4a4c47';for(let i=-h;i<w+h;i+=22){g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+11,y+h);g.lineTo(x+i+11+h,y);g.lineTo(x+i+h,y);g.fill()}if(d.ax==='y')g.fillRect(x+7,y+8,w-14,h-16);else g.fillRect(x+8,y+7,w-16,h-14);g.restore()});
 const h=hallC(f),X=h.x/CW*s,Y=h.z/CW*s;g.strokeStyle=ROOMS[FLOORS[f].hall].col;g.lineWidth=8;g.beginPath();g.arc(X,Y,132,0,7);g.stroke();g.lineWidth=3;g.beginPath();g.arc(X,Y,146,0,7);g.stroke();
 g.restore();grime(g,c.width,c.height,150,.2);const t=tex(c);t.flipY=false;return t}
function signTex(text,col,w=512,h=112){const [c,g]=canvas(w,h);g.fillStyle='#efe9d8';g.fillRect(0,0,w,h);g.fillStyle=col;g.fillRect(0,0,w,14);g.fillRect(0,h-14,w,14);g.fillStyle='#22261f';g.font=`${h*.56}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+3);return tex(c)}
const handTex=()=>{const [c,g]=canvas(128,112);g.fillStyle='#10211d';g.fillRect(0,0,128,112);g.fillStyle='#ffd36a';g.beginPath();g.roundRect?.(40,52,48,46,14);g.fill();for(const [x,y,h] of [[41,24,36],[53,14,44],[65,14,44],[77,22,38]]){g.fillRect(x,y,10,h)}g.save();g.translate(38,74);g.rotate(-.7);g.fillRect(-6,-26,11,30);g.restore();return tex(c)};
const glow=(()=>{let t;return()=>{if(t)return t;const [c,g]=canvas(64,64),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,.9)');q.addColorStop(.35,'rgba(255,255,255,.28)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return t=new THREE.CanvasTexture(c)}})();
const blob=()=>{const [c,g]=canvas(64,64),q=g.createRadialGradient(32,32,4,32,32,32);q.addColorStop(0,'rgba(0,0,0,.55)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)};

/* ---------- 요원: 모니터를 쓴 방호복 차림 ---------- */
const lam=(c,o)=>new THREE.MeshLambertMaterial({color:c,...o});
const G_={leg:new THREE.CylinderGeometry(.095,.085,.6,8),boot:new THREE.BoxGeometry(.17,.12,.28),coat:new THREE.CylinderGeometry(.21,.34,.78,12),chest:new THREE.CylinderGeometry(.2,.23,.24,12),arm:new THREE.CylinderGeometry(.075,.065,.56,8),hand:new THREE.SphereGeometry(.085,8,6),head:new THREE.BoxGeometry(.46,.38,.38),bez:new THREE.BoxGeometry(.5,.42,.06),scr:new THREE.PlaneGeometry(.4,.31),pack:new THREE.BoxGeometry(.3,.42,.16),can:new THREE.CylinderGeometry(.055,.055,.4,8),neck:new THREE.CylinderGeometry(.08,.1,.12,8),pump:new THREE.CylinderGeometry(.15,.17,.62,12),ant:new THREE.CylinderGeometry(.01,.01,.26,4),belt:new THREE.CylinderGeometry(.262,.272,.07,12)};
let shadowTex;
export function makeAgent(ci){
 const col=COLORS[ci%20],gl=GLYPHS[ci%10],g=new THREE.Group(),b=new THREE.Group();g.add(b);
 const M=lam(col),D=lam(C(col).multiplyScalar(.6)),K=lam('#23272a'),W=lam('#d8d3c2');
 const add=(geo,m,x,y,z,p=b)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o};
 const limb=(geo,m,x,y,end,em,ey,ez)=>{const p=new THREE.Group();p.position.set(x,y,0);b.add(p);add(geo,m,0,-geo.parameters.height/2,0,p);add(end,em,0,ey,ez,p);return p};
 const L=limb(G_.leg,K,-.12,.66,G_.boot,K,-.6,-.04),R=limb(G_.leg,K,.12,.66,G_.boot,K,-.6,-.04);
 add(G_.coat,M,0,.86,0);add(G_.chest,M,0,1.33,0);add(G_.belt,W,0,.93,0);add(G_.neck,K,0,1.48,0);
 const A=limb(G_.arm,D,-.28,1.38,G_.hand,K,-.6,0),B=limb(G_.arm,D,.28,1.38,G_.hand,K,-.6,0);A.rotation.z=-.16;B.rotation.z=.16;
 add(G_.pack,K,0,1.16,.27);add(G_.can,W,-.08,1.18,.37);add(G_.can,W,.08,1.18,.37);
 const hd=new THREE.Group();hd.position.set(0,1.72,0);b.add(hd);add(G_.head,D,0,0,.03,hd);add(G_.bez,W,0,0,-.17,hd);add(G_.ant,K,.17,.3,.08,hd);
 const [c,x]=canvas(128,100);x.fillStyle='#10211d';x.fillRect(0,0,128,100);x.fillStyle='#eafff2';x.font='74px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(gl,64,54);x.fillStyle='rgba(0,0,0,.22)';for(let i=0;i<100;i+=4)x.fillRect(0,i,128,1.5);
 const scr=add(G_.scr,new THREE.MeshBasicMaterial({map:tex(c)}),0,0,-.205,hd);scr.rotation.y=Math.PI;
 shadowTex=shadowTex||blob();const sh=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));sh.rotation.x=-Math.PI/2;sh.position.y=.012;g.add(sh);
 g.userData={b,L,R,A,B,hd,scr,sh,t:Math.random()*9,down:0,walk:0};return g}
// 본모습을 드러낸 도플갱어: 검은 점액 덩어리
export function makeMonster(){const g=new THREE.Group(),b=new THREE.Group();g.add(b);const M=new THREE.MeshLambertMaterial({color:'#0c0d10',emissive:'#07080c'}),W=new THREE.MeshBasicMaterial({color:'#f4f1e4'}),R=new THREE.MeshBasicMaterial({color:'#c8352b'}),S=new THREE.SphereGeometry(1,14,10);
 const add=(geo,m,x,y,z,a,c,d,p=b)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(a,c,d);p.add(o);return o};
 add(S,M,0,.42,0,.62,.45,.62);add(S,M,0,1.05,0,.42,.7,.4);add(S,M,.05,1.75,-.02,.36,.46,.36);
 const hd=new THREE.Group();hd.position.set(0,2.15,0);b.add(hd);add(S,M,0,0,0,.34,.36,.34,hd);add(S,W,-.13,.05,-.29,.085,.12,.05,hd);add(S,W,.14,.09,-.28,.065,.09,.05,hd);add(S,W,.02,.22,-.24,.04,.05,.04,hd);add(S,R,.01,-.15,-.27,.17,.05,.07,hd);
 const T=[];for(let i=0;i<7;i++){const p=new THREE.Group(),a=i/7*6.283;p.position.set(Math.sin(a)*.25,1.25+(i%3)*.25,Math.cos(a)*.22);const c=add(new THREE.ConeGeometry(.1,1.35,7),M,0,-.6,0,1,1,1,p);c.rotation.x=Math.PI;p.rotation.set(Math.cos(a)*-.75,0,Math.sin(a)*.75);b.add(p);T.push([p,p.rotation.x,p.rotation.z,i])}
 for(let i=0;i<6;i++){const a=i*1.05+.4;add(S,M,Math.sin(a)*.62,.07,Math.cos(a)*.62,.22,.07,.2)}
 g.userData={monster:1,b,hd,T,t:0,M};return g}
export function makeBody(ci){const g=makeAgent(ci),u=g.userData;u.b.rotation.x=-1.5;u.b.position.set(0,.24,.8);u.scr.material.color.setScalar(.1);u.L.rotation.x=.3;u.B.rotation.x=-.9;const p=slimeMesh(.95);p.position.set(0,.015,0);g.add(p);return g}
let slimeT;function slimeMesh(r){if(!slimeT){const [c,x]=canvas(128,128);x.fillStyle='#08090b';x.beginPath();for(let i=0;i<=40;i++){const a=i/40*6.283,q=46+Math.sin(a*5)*7+Math.sin(a*3+1)*6;x.lineTo(64+Math.cos(a)*q,64+Math.sin(a)*q)}x.fill();x.fillStyle='rgba(190,205,215,.35)';for(const [a,b,q] of [[48,44,7],[76,58,4],[58,78,3]]){x.beginPath();x.ellipse(a,b,q,q*.5,-.6,0,7);x.fill()}slimeT=tex(c)}
 const m=new THREE.Mesh(new THREE.PlaneGeometry(r*2,r*2),new THREE.MeshBasicMaterial({map:slimeT,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));m.rotation.x=-Math.PI/2;m.rotation.z=r*40%6;return m}
export function animAgent(g,dt,moving,down){const u=g.userData;u.t+=dt;if(u.monster){const f=down?0:1;u.b.position.y=Math.sin(u.t*5)*.05*f;u.b.scale.set(1+Math.sin(u.t*4)*.04*f,1+Math.cos(u.t*4)*.05*f,1);u.hd.rotation.z=Math.sin(u.t*2.1)*.22*f;for(const [p,x,z,i] of u.T){p.rotation.x=x+Math.sin(u.t*(moving?9:3)+i)*.45*f;p.rotation.z=z+Math.cos(u.t*(moving?8:2.6)+i*2)*.4*f}u.M.emissive.set(down?'#4f9ca8':'#07080c');return}u.walk+=((moving?1:0)-u.walk)*Math.min(1,dt*8);u.down+=((down?1:0)-u.down)*Math.min(1,dt*6);
 const s=Math.sin(u.t*7.5)*.62*u.walk;u.L.rotation.x=s;u.R.rotation.x=-s;u.A.rotation.x=-s*.8;u.B.rotation.x=s*.8;u.b.position.y=Math.abs(Math.cos(u.t*7.5))*.045*u.walk+u.down*.24;u.hd.rotation.x=Math.sin(u.t*1.3)*.03;
 u.b.rotation.x=-u.down*1.5;u.b.position.z=u.down*.8;u.scr.material.color.setScalar(down?(Math.random()<.12?.9:.12):1)}

/* ---------- 시설 ---------- */
export class World{
 constructor(cv){
  this.r=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});this.ratio=+Q.get('ratio')||Math.min(devicePixelRatio||1,1.5);this.r.setPixelRatio(this.ratio);
  this.r.toneMapping=THREE.ACESFilmicToneMapping;this.r.toneMappingExposure=1.08;
  const s=this.s=new THREE.Scene();s.background=C('#0b0f0e');s.fog=new THREE.Fog('#1a2421',12,58);
  this.cam=new THREE.PerspectiveCamera(74,1,.06,120);this.cam.rotation.order='YXZ';s.add(this.cam);
  this.hemi=new THREE.HemisphereLight('#fff4dc','#8a9a92',2.5);s.add(this.hemi);this.dir=new THREE.DirectionalLight('#fff1d6',.9);this.dir.position.set(.4,1,.25);s.add(this.dir);
  this.torch=new THREE.SpotLight('#fff3d0',0,30,.6,.65,.75);this.torch.position.set(.2,-.15,0);this.torch.target.position.set(0,-.1,-6);this.cam.add(this.torch,this.torch.target);
  this.power=1;this.F={};this.f=-1;this.em=new THREE.MeshBasicMaterial({vertexColors:true});this.halo=new THREE.SpriteMaterial({map:glow(),color:'#ffe9bd',transparent:true,opacity:.34,blending:THREE.AdditiveBlending,depthWrite:false});this.init();this.setFloor(0);this.slime=new THREE.Group();this.bodies=new THREE.Group();s.add(this.slime,this.bodies);this.bk={};this.resize();addEventListener('resize',()=>this.resize())}
 resize(){const w=innerWidth,h=innerHeight;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.fov=w/h<1?86:72;this.cam.updateProjectionMatrix()}
 // 층은 처음 갈 때 만든다
 setFloor(f){if(this.f===f)return;if(this.F[this.f])this.F[this.f].g.visible=false;this.f=f;if(!this.F[f])this.build(f);const F=this.F[f];F.g.visible=true;this.dev=F.dev;this.signs=F.signs;this.holo=F.holo;this.hm=F.hm;this.shut=F.shut;this.exits=F.exits}
 build(f){
  const s=new THREE.Group(),F=this.F[f]={g:s,dev:{},signs:[],shut:{},exits:[]};this.s.add(s);lamps=LAMPS[f];const [ox,oy]=org(f),TABLE={...hallC(f),r:TR};this.signs=F.signs;
  const W=C('#fff'),fl=new Geo(),ce=new Geo(),walls={};
  for(let y=oy;y<oy+FH;y++)for(let x=ox;x<ox+FW;x++){const r=cell(x,y);if(r<0)continue;const a=x*CW,b=y*CW,c=a+CW,d=b+CW,u=x-ox,v=y-oy;
   fl.quad([[a,0,d],[c,0,d],[c,0,b],[a,0,b]],[0,1,0],[[u/FW,(v+1)/FH],[(u+1)/FW,(v+1)/FH],[(u+1)/FW,v/FH],[u/FW,v/FH]],W);
   ce.quad([[a,H,b],[c,H,b],[c,H,d],[a,H,d]],[0,-1,0],[[0,0],[1,0],[1,1],[0,1]],W);
   const g=walls[r]=walls[r]||new Geo();const wall=(p,q,n)=>{for(let k=0;k<3;k++){const y0=H*k/3,y1=H*(k+1)/3;g.quad([[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]]],n,[[0,k/3],[1,k/3],[1,(k+1)/3],[0,(k+1)/3]],W)}};
   if(cell(x,y-1)<0)wall([a,b],[c,b],[0,0,1]);if(cell(x,y+1)<0)wall([c,d],[a,d],[0,0,-1]);if(cell(x-1,y)<0)wall([a,d],[a,b],[1,0,0]);if(cell(x+1,y)<0)wall([c,b],[c,d],[-1,0,0])}
  const vm=o=>new THREE.MeshLambertMaterial({vertexColors:true,...o});
  s.add(fl.mesh(vm({map:floorTex(f)})));
  const [cc,cg]=canvas(128,128);cg.fillStyle='#b3b4a8';cg.fillRect(0,0,128,128);cg.strokeStyle='rgba(0,0,0,.35)';cg.lineWidth=3;cg.strokeRect(1,1,126,126);cg.fillStyle='rgba(0,0,0,.13)';for(let i=0;i<8;i++)for(let j=0;j<8;j++){cg.beginPath();cg.arc(8+i*16,8+j*16,2.2,0,7);cg.fill()}
  s.add(ce.mesh(vm({map:tex(cc)})));
  for(const i in walls)s.add(walls[i].mesh(vm({map:wallTex(ROOMS[i].col)})));
  // 움직이지 않는 물건들: P=빛을 받는 것, E=스스로 빛나는 것
  const P=new Geo(),E=new Geo();
  for(const l of lamps){P.box(l.x-.75,H-.09,l.z-.24,l.x+.75,H,l.z+.24,C('#c9c6b8'),false);E.box(l.x-.68,H-.12,l.z-.17,l.x+.68,H-.085,l.z+.17,C('#fff6dd'),false)}
  for(const d of DOORS){if(d.f!==f)continue;const x0=d.x0*CW,x1=(d.x1+1)*CW,z0=d.y0*CW,z1=(d.y1+1)*CW,o=C('#c8642f'),k=C('#a8a595');P.box(x0,DH,z0,x1,H,z1,k);
   const post=(a,b,c,e)=>P.box(a,0,b,c,DH+.1,e,o);
   for(const near of [0,1]){if(d.ax==='y'){const z=near?z1:z0;post(x0-.02,z-.1,x0+.14,z+.1);post(x1-.14,z-.1,x1+.02,z+.1);P.box(x0,DH-.04,z-.1,x1,DH+.1,z+.1,o)}else{const x=near?x1:x0;post(x-.1,z0-.02,x+.1,z0+.14);post(x-.1,z1-.14,x+.1,z1+.02);P.box(x-.1,DH-.04,z0,x+.1,DH+.1,z1,o)}}
   const lab=(name,col,x,z,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(2,.44),new THREE.MeshBasicMaterial({map:signTex(name,col)}));m.position.set(x,DH+.38,z);m.rotation.y=ry;s.add(m);F.signs.push(m.material)};
   const mx=(x0+x1)/2,mz=(z0+z1)/2,R=ROOMS[d.r],O=ROOMS[d.r2];
   if(d.ax==='y'){const inn=d.dir>0?z1:z0,out=d.dir>0?z0:z1;lab(R.n,R.col,mx,out-d.dir*.03,d.dir>0?Math.PI:0);lab(O.n,O.col,mx,inn+d.dir*.03,d.dir>0?0:Math.PI)}
   else{const inn=d.dir>0?x1:x0,out=d.dir>0?x0:x1;lab(R.n,R.col,out-d.dir*.03,mz,d.dir>0?-Math.PI/2:Math.PI/2);lab(O.n,O.col,inn+d.dir*.03,mz,d.dir>0?Math.PI/2:-Math.PI/2)}}
  // 천장 배관
  const pipe=(x0,z0,x1,z1,y,r,c)=>P.box(x0-(x0===x1?r:0),y-r,z0-(z0===z1?r:0),x1+(x0===x1?r:0),y+r,z1+(z0===z1?r:0),C(c));
  {const X=ox*CW,Z=oy*CW;for(const z of [12.35,34.35]){pipe(X+8,Z+z,X+54,Z+z,2.92,.09,'#b85a33');pipe(X+8,Z+z+.26,X+54,Z+z+.26,2.96,.06,'#5d7f78')}}
  this.props(P,E,f,TABLE);this.devices(P,E,f,s,F);
  s.add(P.mesh(vm({})));s.add(E.mesh(this.em));
  // 등불 번짐
  for(const l of lamps){const h=new THREE.Sprite(this.halo);h.position.set(l.x,H-.22,l.z);h.scale.set(2.8,1.1,1);s.add(h)}
  // 중앙 탁자 홀로그램
  const h=F.holo=new THREE.Group();h.position.set(TABLE.x,1.75,TABLE.z);s.add(h);const hm=F.hm=new THREE.MeshBasicMaterial({color:'#ffb27a',wireframe:true,transparent:true,opacity:.5});
  h.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.5,1),hm));for(const [r,a] of [[.85,.4],[1.05,-.5]]){const t=new THREE.Mesh(new THREE.TorusGeometry(r,.012,4,48),hm);t.rotation.x=Math.PI/2+a;h.add(t)}
  }
 init(){const s=this.s;
  const n=160,pp=new Float32Array(n*3);for(let i=0;i<n;i++){pp[i*3]=Math.random()*24-12;pp[i*3+1]=Math.random()*H;pp[i*3+2]=Math.random()*24-12}const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(pp,3));this.dust=new THREE.Points(dg,new THREE.PointsMaterial({color:'#fff2cc',size:.022,transparent:true,opacity:.5}));s.add(this.dust);
  // 손에 든 기록판
  const pad=this.pad=new THREE.Group();const m1=lam('#23272a'),[pc,pg]=canvas(200,250);this.padCtx=pg;this.padTex=tex(pc);const m2=new THREE.MeshBasicMaterial({map:this.padTex});pad.add(new THREE.Mesh(new THREE.BoxGeometry(.2,.27,.02),m1));const sc=new THREE.Mesh(new THREE.PlaneGeometry(.17,.21),m2);sc.position.set(0,.01,.012);pad.add(sc);const hnd=new THREE.Mesh(G_.hand,m1);hnd.position.set(.07,-.13,.03);hnd.scale.setScalar(.8);pad.add(hnd);pad.position.set(.34,-.29,-.52);pad.scale.setScalar(.8);pad.rotation.set(-.55,-.35,.05);this.cam.add(pad)}
 props(P,E,f,TABLE){
  const k=C('#2e3335'),me=C('#8e938f'),li=C('#c8c4b3');
  for(const [t,x0,z0,x1,z1,h,pf] of PROPS){if(pf!==f)continue;const w=(x1-x0)/CW,d=(z1-z0)/CW,cx=x0,cy=z0,mx=(x0+x1)/2,mz=(z0+z1)/2;
   if(t==='gen'){const r=Math.min(w,d)*CW/2-.1;P.cyl(mx,mz,r+.1,0,.25,k);P.cyl(mx,mz,r,.25,h-.35,C('#caa03a'));P.cyl(mx,mz,r*.75,h-.35,h,k);for(let i=0;i<3;i++)E.cyl(mx,mz,r+.02,.6+i*.45,.68+i*.45,C('#ffd772'),false)}
   if(t==='tank'){const r=Math.min(w,d)*CW/2-.05;P.cyl(mx,mz,r,0,.35,k);E.cyl(mx,mz,r-.12,.35,h-.3,C(f===2||f===0?'#2f8f5f':'#3f9fb5'),false);P.cyl(mx,mz,r*.42,.5,h*.6,C('#0b0c0e'),false,8,r*.2);P.cyl(mx,mz,r,h-.3,h,me);for(let i=0;i<4;i++){const a=i*1.571+.78;P.cyl(mx+Math.sin(a)*(r-.06),mz+Math.cos(a)*(r-.06),.05,.3,h-.25,me,true,6)}}
   if(t==='rack'){P.box(x0,0,z0,x1,h,z1,k);const lx=w>=d;for(let i=0;i<7;i++){const y=.25+i*.27;for(let j=0;j<(lx?w:d)*CW/.3-1;j++){const on=(i*3+j*7)%5,c=C(on<2?'#8fe08a':on<3?'#f0b04a':'#55605c'),o=.14+j*.3;for(const s of [0,1]){if(lx){const z=s?z1:z0-.012;E.box(x0+o,y,z,x0+o+.13,y+.05,z+.012,c,false)}else{const x=s?x1:x0-.012;E.box(x,y,z0+o,x+.012,y+.05,z0+o+.13,c,false)}}}}}
   if(t==='desk'){P.box(x0,h-.1,z0,x1,h,z1,li);P.box(x0+.1,0,z0+.1,x0+.5,h-.1,z1-.1,k);P.box(x1-.5,0,z0+.1,x1-.1,h-.1,z1-.1,k);for(let i=0;i<Math.floor(w*CW/1.1);i++){const x=x0+.35+i*1.1;P.box(x,h,mz-.1,x+.72,h+.52,mz+.1,k);for(const z of [mz-.112,mz+.1])E.box(x+.05,h+.06,z,x+.67,h+.46,z+.012,C(i%2?'#7fc7b2':'#e9b56a'),false)}}
   if(t==='plant'){P.box(x0,0,z0,x1,.55,z1,li);P.box(x0+.1,.5,z0+.1,x1-.1,.58,z1-.1,C('#4b3a28'));E.box(x0,1.95,mz-.08,x1,2,mz+.08,C('#f0c8ff'),false);for(const x of [x0+.06,x1-.06])P.box(x-.04,.5,mz-.04,x+.04,2,mz+.04,me);for(let i=0;i<w*CW/.3-1;i++){const x=x0+.3+i*.3,z=mz+(i%2?.24:-.24),y=.8+(i*37%5)*.09;P.cyl(x,z,.02,.55,y+.1,C('#54803a'),true,5);P.cyl(x,z,.2,y-.1,y+.28,C(i%3?'#7cb050':'#98c45c'),true,6,.02)}}
   if(t==='crate'){const c=C(['#b98a4d','#8f6b3c','#a8542f','#6f7d6b'][Math.floor(cx*3+cy)%4]);P.box(x0,0,z0,x1,h,z1,c);const u=c.clone().multiplyScalar(.6);for(const y of [0,h-.1])P.box(x0-.03,y,z0-.03,x1+.03,y+.1,z1+.03,u);for(const [x,z] of [[x0,z0],[x1,z0],[x0,z1],[x1,z1]])P.box(x-.05,0,z-.05,x+.05,h,z+.05,u)}
   if(t==='shelf'){const u=C('#6f5a3e');for(let i=0;i<5;i++)P.box(x0,i*h/4-(i===4?.06:0),z0,x1,i*h/4+.05,z1,u);const lx=w>=d;for(let i=0;i<4;i++)for(let j=0;j<(lx?w:d)*CW/.16-1;j++){const c=C(['#c7583d','#ded6bd','#3f8f7c','#e0b04c','#55616b'][(i*5+j*3)%5]),o=.05+j*.16,y=i*h/4+.05,t=.32+((i+j)*7%4)*.03;lx?P.box(x0+o,y,z0+.08,x0+o+.12,y+t,z1-.08,c):P.box(x0+.08,y,z0+o,x1-.08,y+t,z0+o+.12,c)}}
   if(t==='bed'){P.box(x0,.2,z0,x1,.42,z1,me);P.box(x0+.05,.42,z0+.05,x1-.05,.58,z1-.05,C('#d9d4c4'));P.box(x0+.1,.58,z0+.15,x0+.6,.7,z1-.15,W2)}
   if(t==='slime'){const c=C('#0b0c0e');P.cyl(mx,mz,.6,0,.05,c,false,14,.5);P.cyl(mx+.3,mz+.2,.3,0,.1,c,false,10,.15)}
   if(t==='pod'){P.box(x0,0,z0,x1,.3,z1,k);P.box(x0,h-.25,z0,x1,h,z1,k);for(const [x,z] of [[x0,z0],[x1-.12,z0],[x0,z1-.12],[x1-.12,z1-.12]])P.box(x,.3,z,x+.12,h-.25,z+.12,me);for(let i=1;i<5;i++){const o=i*.4;P.box(x0+o,.3,z0+.03,x0+o+.04,h-.25,z0+.07,me);P.box(x0+.03,.3,z0+o,x0+.07,h-.25,z0+o+.04,me)}P.cyl(mx,mz,.75,.3,.36,C('#0b0c0e'),false,14);E.box(x0+.2,h-.29,z0+.2,x1-.2,h-.25,z1-.2,C('#ff6a50'),false)}
   if(t==='pillar'){P.box(x0,0,z0,x1,H,z1,li);P.box(x0-.04,0,z0-.04,x1+.04,1,z1+.04,C('#c26a35'))}
   if(t==='dish'){P.cyl(mx,mz,.35,0,.6,k);P.cyl(mx,mz,.12,.6,1.1,me);P.cyl(mx,mz,.2,1.1,1.6,li,true,18,1.1)}}
  P.cyl(TABLE.x,TABLE.z,1.05,0,.7,k,true,24);P.cyl(TABLE.x,TABLE.z,TABLE.r,.7,.86,C('#d8cfb8'),true,36);E.cyl(TABLE.x,TABLE.z,.75,.86,.88,C('#ffc48a'),false,24)}
 devices(P,E,f,s,F){
  for(const i of FI[f]){if(i.type==='table')continue;
   const g=new THREE.Group();g.position.set(i.x,0,i.z);g.rotation.y={N:0,S:Math.PI,W:Math.PI/2,E:-Math.PI/2}[i.side];s.add(g);
   const bx=(w,h,d,c,x,y,z,rx=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),lam(c));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   const scr=(w,h,x,y,z,rx,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c}));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   const sign=(t,c,y=2.5,z=-.32,w=1.5)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.2),new THREE.MeshBasicMaterial({map:signTex(t,c,480,96)}));m.position.set(0,y,z);g.add(m);F.signs.push(m.material)};
   let sc=null;const pc=PARTS[i.k]?.c;
   if(i.type==='dev'){bx(1.4,.9,.5,'#454c4a',0,.45,0);bx(1.5,.08,.6,pc,0,.94,.02);
    if(i.k===0){bx(1.3,1.1,.16,'#39403f',0,1.6,-.18);for(let q=0;q<6;q++)bx(.12,.26,.06,q%2?'#d5cfbc':pc,-.45+q*.18,1.42,-.08);sc=scr(1.05,.28,0,1.9,-.09,0,'#8fe08a')}
    if(i.k===1){bx(1.3,.95,.14,'#d5cfbc',0,1.55,-.18);sc=scr(1.12,.72,0,1.57,-.1,0,'#8fe08a')}
    if(i.k===2){for(const x of [-.4,.4]){const m=new THREE.Mesh(G_.pump,lam('#4f9ca8'));m.position.set(x,1.35,-.05);g.add(m)}bx(.9,.14,.14,'#b85a33',0,1.72,-.05);const t=new THREE.Mesh(new THREE.TorusGeometry(.2,.04,8,18),lam('#c8352b'));t.position.set(0,1.3,.16);g.add(t);sc=scr(.4,.2,0,1.98,-.02,0,'#8fe08a')}sign(i.n,pc)}
   if(i.type==='box'){bx(.8,.62,.55,'#6f5a3e',0,.31,0);bx(.84,.1,.59,pc,0,.66,0,-.06);bx(.3,.2,.03,'#e9e4d4',0,.34,.28);sign(PARTS[i.k].n+' 상자',pc,1.15,-.2,1)}
   if(i.type==='bio'){bx(.6,1.05,.4,'#39403f',0,.52,0);bx(.7,.5,.1,'#d5cfbc',0,1.25,.02,-.5);sc=scr(.5,.36,0,1.28,.08,-.5,'#7fd6b4');bx(.9,.8,.1,'#39403f',0,2.0,-.28);const m=new THREE.Mesh(new THREE.PlaneGeometry(.8,.7),new THREE.MeshBasicMaterial({map:handTex()}));m.position.set(0,2,-.22);g.add(m);F.signs.push(m.material);sign('생체 인증','#2f6f68',2.62,-.3,1.3)}
   if(i.type==='breaker'){bx(.8,1.3,.3,'#d9a02c',0,1.25,-.18);bx(.1,.44,.12,'#c8352b',0,1.3,.02,.5);sc=scr(.4,.12,0,1.76,-.02,0,'#8fe08a');bx(.8,.6,.3,'#454c4a',0,.3,-.18);sign('전원 차단기','#d9a02c')}
   if(i.type==='vent'){const [c,x]=canvas(96,64);x.fillStyle='#1b2021';x.fillRect(0,0,96,64);x.fillStyle='#7e8783';for(let q=0;q<6;q++)x.fillRect(5,6+q*10,86,5);const m=new THREE.Mesh(new THREE.PlaneGeometry(.95,.62),lam('#ffffff',{map:tex(c)}));m.position.set(0,.42,-.36);g.add(m)}
   if(i.type==='log'){bx(.9,.85,.5,'#6f5a3e',0,.42,0);bx(.5,.38,.08,'#39403f',0,1.12,0,-.2);sc=scr(.43,.3,0,1.13,.05,-.2,'#efc987');sign('기록 장치','#8a6a45',1.75,-.3,1.1)}
   if(i.type==='test'){bx(.86,.9,.6,'#d5cfbc',0,.45,0);bx(.86,.12,.6,'#3f8f7c',0,.96,0);const r=new THREE.Mesh(new THREE.TorusGeometry(.34,.06,8,24),lam('#39403f'));r.position.set(0,1.4,0);g.add(r);sc=scr(.5,.5,0,1.4,0,0,'#9be8d0');sc.material.side=THREE.DoubleSide;sign('점액 검사기','#3f8f7c')}
   if(i.type==='cctv'){bx(2,.9,.6,'#454c4a',0,.45,0);for(let a=0;a<3;a++)for(let b=0;b<2;b++){bx(.62,.46,.1,'#22282a',-.66+a*.66,1.3+b*.52,-.2);const m=scr(.55,.39,-.66+a*.66,1.3+b*.52,-.145,0,(a+b)%2?'#8fb7a9':'#a9c4b2');sc=sc||m}sign('CCTV','#a8443a')}
   if(i.type==='ext'){bx(.7,1.1,.12,'#e9e4d4',0,1.1,-.3);const m=new THREE.Mesh(G_.pump,lam('#3f7fd1'));m.position.set(0,1,-.12);g.add(m);sc=m;sign('냉각 소화기','#3f7fd1',1.95,-.3,1.1)}
   if(i.type==='exit'){bx(4.6,.4,.3,'#d9a02c',0,2.75,-.2);for(const x of [-2.15,2.15])bx(.3,2.7,.4,'#d9a02c',x,1.35,-.2);const L=bx(1.95,2.6,.14,'#7c8580',-1,1.3,-.24),R=bx(1.95,2.6,.14,'#7c8580',1,1.3,-.24);scr(3.9,2.6,0,1.3,-.29,0,'#eef6ff');sc=scr(.7,.12,0,2.75,-.04,0,'#ff4a38');F.exits.push([L,R]);sign('출구','#2f6f68',2.98,-.02,1.6)}
   if(i.type==='stair'){const [a,b,c,d]=i.shaft,e=i.side==='E',X0=a*CW,X1=(c+1)*CW,Z0=b*CW,Z1=(d+1)*CW,fx=e?X0:X1,dir=e?1:-1;for(let q=0;q<7;q++){const u=fx+dir*(.75+q*.45),v=u+dir*.46;P.box(Math.min(u,v),i.up?0:-.02,Z0,Math.max(u,v),i.up?.3+q*.34:.04,Z1,C(q%2?'#8e938f':'#7a807c'))}
    const m=new THREE.Mesh(new THREE.BoxGeometry(.14,2.6,4),lam(i.up?'#c8642f':'#5a625e'));m.position.set(fx+dir*.35,1.3,(Z0+Z1)/2);s.add(m);for(let q=0;q<6;q++)P.box(fx-.05,2.55,Z0+q*.7,fx+.3,2.75,Z0+q*.7+.35,C('#d9a02c'),false);if(i.up)F.shut[i.id]=m;
    const t=new THREE.Mesh(new THREE.PlaneGeometry(2.6,.52),new THREE.MeshBasicMaterial({map:signTex(i.up?'위층 계단':'내려가는 계단','#c8642f',480,96)}));t.position.set(fx-dir*.04,2.88,(Z0+Z1)/2);t.rotation.y=e?-Math.PI/2:Math.PI/2;s.add(t);F.signs.push(t.material)}
   F.dev[i.id]={g,sc}}}
 // 장치 화면 색으로 상태 표시
 setState(P,sync){const f=this.f,on=P.lit||f!==P.f;
  for(const i of FI[f]){const d=this.dev[i.id];if(!d?.sc)continue;let c;
   if(i.type==='dev')c=f===P.f&&P.devs[i.id]===0?(performance.now()%900<450?'#ff4a38':'#5a1c16'):'#7fdc7a';
   else if(i.type==='breaker')c=on?'#8fe08a':'#ff4a38';else if(i.type==='bio')c=f!==P.f||P.bio.done>=P.bio.need?'#7fdc7a':P.lit?'#ffd36a':'#2a3230';
   else if(i.type==='test')c=P.items[i.id]||!P.lit?'#3b4844':'#9be8d0';else if(i.type==='exit')c=P.fin?P.fin.open<sync?'#8fe08a':'#ffd36a':'#ff4a38';else if(i.type==='ext'){d.sc.visible=!P.items[i.id];continue}else continue;d.sc.material.color.set(c)}
  for(const k in this.shut)this.shut[k].userData.o=f===P.prev||(f!==P.f&&P.fl.indexOf(f)<P.fi);
  this.exO=P.fin?Math.min(1,Math.max(0,1-(P.fin.open-sync)/14000)):0;this.hm.color.set(P.fin?'#ff6a50':'#ffb27a');
  const k=P.slime.length+':'+f+':'+(P.slime.at(-1)?.x||0);if(k!==this.sk){this.sk=k;this.slime.clear();P.slime.forEach((q,i)=>{if(q.f!==f)return;const m=slimeMesh(q.r);m.position.set(q.x,.02+i*.0004,q.z);this.slime.add(m)})}
  for(const k in this.bk)if(!P.bodies[k]){this.bodies.remove(this.bk[k]);delete this.bk[k]}
  for(const k in P.bodies){const b=P.bodies[k];let m=this.bk[k];if(!m){m=this.bk[k]=makeBody(b.ci);m.position.set(b.x,0,b.z);m.rotation.y=b.yaw;this.bodies.add(m)}m.visible=b.f===f&&!P.meet}}
 frame(dt,dark,alarm,flick=0){
  // 느린 기기에서는 해상도를 낮춘다
  this.ft=(this.ft||.016)*.97+dt*.03;if(this.ft>.034&&this.ratio>.6&&performance.now()-(this.rt||0)>4000){this.rt=performance.now();this.ratio*=.82;this.r.setPixelRatio(this.ratio);this.resize()}
  const t=dark?0:1;this.power+=(t-this.power)*Math.min(1,dt*(dark?7:2.5));const p=this.power,q=1-p,now=performance.now(),pulse=Math.max(0,Math.sin(now/520));
  if(flick>0&&Math.random()<.4)this.hemi.intensity=.2;else this.hemi.intensity=(this.eye?.62:.24)+.52*pulse*q+(this.eye?2:2.3)*p;this.hemi.color.setRGB(1,.957*p+(this.eye?.5:.2)*q,.86*p+(this.eye?.42:.13)*q);this.hemi.groundColor.setRGB(.25*p+.32*q,.32*p+.05*q,.29*p+.05*q);
  if(alarm){const a=.5+.5*Math.sin(now/210);this.hemi.intensity+=.35+.5*a;this.hemi.color.setRGB(1,.34-.2*a,.28-.18*a)}
  this.dir.intensity=.9*p;this.torch.intensity=this.noTorch?0:7.5*q;this.em.color.setRGB(.16+.84*p,.1+.9*p,.09+.91*p);this.halo.opacity=.34*p+.16*pulse*q;this.halo.color.setRGB(1,.91*p+.12*q,.74*p+.08*q);this.s.fog.near=2+10*p;this.s.fog.far=20+38*p;this.s.fog.color.setRGB(.012+.0*p,.006+.012*p,.006+.01*p);
  for(const m of this.signs)m.color.setScalar(.2+.72*p);
  for(const k in this.shut){const m=this.shut[k];m.position.y+=((m.userData.o?3.75:1.3)-m.position.y)*Math.min(1,dt*2)}for(const [L,R] of this.exits){L.position.x=-1-1.8*(this.exO||0);R.position.x=1+1.8*(this.exO||0)}
  this.dust.position.set(this.cam.position.x,0,this.cam.position.z);
  this.holo.rotation.y+=dt*.5;this.holo.children[0].rotation.x+=dt*.3;this.r.render(this.s,this.cam);}
}
const W2=C('#f2eee0');

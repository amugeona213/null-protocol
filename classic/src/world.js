// 3D 시설과 요원. 벽·바닥 밝기는 조명 위치로 미리 계산해 정점 색에 굽는다.
import * as THREE from 'three';
import {CW,GW,GH,ROOMS,DOORS,ITEMS,PROPS,TABLE,HALL,QUAR,CORR,grid,cellAt} from './map.js';
import {SYS,COLORS,GLYPHS,Q} from './data.js';
const H=3.2,DH=2.45;
const C=(h)=>new THREE.Color(h);
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
const FONT='"Black Han Sans","IBM Plex Sans KR","Malgun Gothic",sans-serif';

/* ---------- 조명 위치와 밝기 굽기 ---------- */
const lamps=[];
ROOMS.forEach((r,i)=>{if(r.x0==null)return;const w=r.x1-r.x0+1,h=r.y1-r.y0+1,nx=Math.max(1,Math.round(w/4)),ny=Math.max(1,Math.round(h/4));for(let a=0;a<nx;a++)for(let b=0;b<ny;b++)lamps.push({x:(r.x0+(a+.5)*w/nx)*CW,z:(r.y0+(b+.5)*h/ny)*CW,room:i})});
for(let x=3;x<39;x+=5)for(const y of [9,22])lamps.push({x:x*CW,z:y*CW,room:CORR});
for(const x of [11,30])for(const y of [12.5,18.5])lamps.push({x:x*CW,z:y*CW,room:CORR});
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
function floorTex(){const s=48,[c,g]=canvas(GW*s,GH*s);g.fillStyle='#333';g.fillRect(0,0,c.width,c.height);
 for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const r=cell(x,y);if(r<0)continue;const v=(x*7+y*13)%5*2;
  if(r===CORR){g.fillStyle=`rgb(${128+v},${134+v},${128+v})`;g.fillRect(x*s,y*s,s,s);g.fillStyle='rgba(0,0,0,.16)';g.fillRect(x*s,y*s,s,1);g.fillRect(x*s,y*s,1,s)}
  else for(let a=0;a<2;a++)for(let b=0;b<2;b++){const d=(a+b)%2;g.fillStyle=d?'#a9a594':'#bdb9a7';g.fillRect(x*s+a*24,y*s+b*24,24,24);g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x*s+a*24,y*s+b*24,24,1);g.fillRect(x*s+a*24,y*s+b*24,1,24)}}
 // 방 바닥 테두리와 이름
 ROOMS.forEach(r=>{if(r.x0==null)return;const w=(r.x1-r.x0+1)*s,h=(r.y1-r.y0+1)*s;g.strokeStyle=r.col;g.lineWidth=7;g.globalAlpha=.75;g.strokeRect(r.x0*s+15,r.y0*s+15,w-30,h-30);g.globalAlpha=1});
 g.strokeStyle='rgba(235,225,190,.55)';g.lineWidth=3;for(const [a,b,d,e] of [[1,9,40,9],[1,22,40,22],[11,8,11,23],[30,8,30,23]]){g.setLineDash([22,16]);g.beginPath();g.moveTo(a*s,b*s);g.lineTo(d*s,e*s);g.stroke()}g.setLineDash([]);
 // 문턱: 빗금
 DOORS.forEach(d=>{const x=d.x0*s,y=d.y0*s,w=(d.x1-d.x0+1)*s,h=(d.y1-d.y0+1)*s;g.save();g.beginPath();g.rect(x,y,w,h);g.clip();g.fillStyle='#4a4c47';g.fillRect(x,y,w,h);g.fillStyle='rgba(222,170,50,.7)';for(let i=-h;i<w+h;i+=26){g.beginPath();g.moveTo(x+i,y+h);g.lineTo(x+i+13,y+h);g.lineTo(x+i+13+h,y);g.lineTo(x+i+h,y);g.fill()}g.fillStyle='#4a4c47';if(d.ax==='y')g.fillRect(x+8,y+9,w-16,h-18);else g.fillRect(x+9,y+8,w-18,h-16);g.restore()});
 // 중앙 홀 원형 무늬
 const X=TABLE.x/CW*s,Y=TABLE.z/CW*s;g.strokeStyle='#c26a35';g.lineWidth=9;g.beginPath();g.arc(X,Y,160,0,7);g.stroke();g.lineWidth=3;g.beginPath();g.arc(X,Y,176,0,7);g.stroke();
 grime(g,c.width,c.height,420,.16);const t=tex(c);t.flipY=false;return t}
function signTex(text,col,w=512,h=112){const [c,g]=canvas(w,h);g.fillStyle='#efe9d8';g.fillRect(0,0,w,h);g.fillStyle=col;g.fillRect(0,0,w,14);g.fillRect(0,h-14,w,14);g.fillStyle='#22261f';g.font=`${h*.56}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+3);return tex(c)}
const glow=(()=>{let t;return()=>{if(t)return t;const [c,g]=canvas(64,64),q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,.9)');q.addColorStop(.35,'rgba(255,255,255,.28)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return t=new THREE.CanvasTexture(c)}})();
const blob=()=>{const [c,g]=canvas(64,64),q=g.createRadialGradient(32,32,4,32,32,32);q.addColorStop(0,'rgba(0,0,0,.55)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)};

/* ---------- 요원: 모니터를 쓴 방호복 차림 ---------- */
const lam=(c,o)=>new THREE.MeshLambertMaterial({color:c,...o});
const G_={leg:new THREE.CylinderGeometry(.095,.085,.6,8),boot:new THREE.BoxGeometry(.17,.12,.28),coat:new THREE.CylinderGeometry(.21,.34,.78,12),chest:new THREE.CylinderGeometry(.2,.23,.24,12),arm:new THREE.CylinderGeometry(.075,.065,.56,8),hand:new THREE.SphereGeometry(.085,8,6),head:new THREE.BoxGeometry(.46,.38,.38),bez:new THREE.BoxGeometry(.5,.42,.06),scr:new THREE.PlaneGeometry(.4,.31),pack:new THREE.BoxGeometry(.3,.42,.16),can:new THREE.CylinderGeometry(.055,.055,.4,8),neck:new THREE.CylinderGeometry(.08,.1,.12,8),ant:new THREE.CylinderGeometry(.01,.01,.26,4),belt:new THREE.CylinderGeometry(.262,.272,.07,12)};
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
export function animAgent(g,dt,moving,down){const u=g.userData;u.t+=dt;u.walk+=((moving?1:0)-u.walk)*Math.min(1,dt*8);u.down+=((down?1:0)-u.down)*Math.min(1,dt*6);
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
  this.torch=new THREE.SpotLight('#fff3d0',0,26,.52,.55,1.3);this.torch.position.set(.2,-.15,0);this.torch.target.position.set(0,-.1,-6);this.cam.add(this.torch,this.torch.target);
  this.power=1;this.build();this.resize();addEventListener('resize',()=>this.resize())}
 resize(){const w=innerWidth,h=innerHeight;this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.fov=w/h<1?86:72;this.cam.updateProjectionMatrix()}
 build(){
  const s=this.s,W=C('#fff'),fl=new Geo(),ce=new Geo(),walls=ROOMS.map(()=>new Geo());
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const r=cell(x,y);if(r<0)continue;const a=x*CW,b=y*CW,c=a+CW,d=b+CW;
   fl.quad([[a,0,d],[c,0,d],[c,0,b],[a,0,b]],[0,1,0],[[x/GW,(y+1)/GH],[(x+1)/GW,(y+1)/GH],[(x+1)/GW,y/GH],[x/GW,y/GH]],W);
   ce.quad([[a,H,b],[c,H,b],[c,H,d],[a,H,d]],[0,-1,0],[[0,0],[1,0],[1,1],[0,1]],W);
   const g=walls[r];const wall=(p,q,n)=>{for(let k=0;k<3;k++){const y0=H*k/3,y1=H*(k+1)/3;g.quad([[p[0],y0,p[1]],[q[0],y0,q[1]],[q[0],y1,q[1]],[p[0],y1,p[1]]],n,[[0,k/3],[1,k/3],[1,(k+1)/3],[0,(k+1)/3]],W)}};
   if(cell(x,y-1)<0)wall([a,b],[c,b],[0,0,1]);if(cell(x,y+1)<0)wall([c,d],[a,d],[0,0,-1]);if(cell(x-1,y)<0)wall([a,d],[a,b],[1,0,0]);if(cell(x+1,y)<0)wall([c,b],[c,d],[-1,0,0])}
  const vm=o=>new THREE.MeshLambertMaterial({vertexColors:true,...o});
  s.add(fl.mesh(vm({map:floorTex()})));
  const [cc,cg]=canvas(128,128);cg.fillStyle='#b3b4a8';cg.fillRect(0,0,128,128);cg.strokeStyle='rgba(0,0,0,.35)';cg.lineWidth=3;cg.strokeRect(1,1,126,126);cg.fillStyle='rgba(0,0,0,.13)';for(let i=0;i<8;i++)for(let j=0;j<8;j++){cg.beginPath();cg.arc(8+i*16,8+j*16,2.2,0,7);cg.fill()}
  s.add(ce.mesh(vm({map:tex(cc)})));
  walls.forEach((g,i)=>g.p.length&&s.add(g.mesh(vm({map:wallTex(ROOMS[i].col)}))));
  // 움직이지 않는 물건들: P=빛을 받는 것, E=스스로 빛나는 것
  const P=new Geo(),E=new Geo();this.E=E;
  for(const l of lamps){P.box(l.x-.75,H-.09,l.z-.24,l.x+.75,H,l.z+.24,C('#c9c6b8'),false);E.box(l.x-.68,H-.12,l.z-.17,l.x+.68,H-.085,l.z+.17,l.room===QUAR?C('#ffb3a0'):C('#fff6dd'),false)}
  for(const d of DOORS){const x0=d.x0*CW,x1=(d.x1+1)*CW,z0=d.y0*CW,z1=(d.y1+1)*CW,o=C('#c8642f'),k=C('#a8a595');P.box(x0,DH,z0,x1,H,z1,k);
   const post=(a,b,c,e)=>P.box(a,0,b,c,DH+.1,e,o);
   for(const near of [0,1]){if(d.ax==='y'){const z=near?z1:z0;post(x0-.02,z-.1,x0+.14,z+.1);post(x1-.14,z-.1,x1+.02,z+.1);P.box(x0,DH-.04,z-.1,x1,DH+.1,z+.1,o)}else{const x=near?x1:x0;post(x-.1,z0-.02,x+.1,z0+.14);post(x-.1,z1-.14,x+.1,z1+.02);P.box(x-.1,DH-.04,z0,x+.1,DH+.1,z1,o)}}
   const lab=(name,col,x,z,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(2,.44),new THREE.MeshBasicMaterial({map:signTex(name,col)}));m.position.set(x,DH+.38,z);m.rotation.y=ry;s.add(m);(this.signs=this.signs||[]).push(m.material)};
   const mx=(x0+x1)/2,mz=(z0+z1)/2,R=ROOMS[d.r],O=ROOMS[d.r2??CORR];
   if(d.ax==='y'){const inn=d.dir>0?z1:z0,out=d.dir>0?z0:z1;lab(R.n,R.col,mx,out-d.dir*.03,d.dir>0?Math.PI:0);lab(O.n,O.col,mx,inn+d.dir*.03,d.dir>0?0:Math.PI)}
   else{const inn=d.dir>0?x1:x0,out=d.dir>0?x0:x1;lab(R.n,R.col,out-d.dir*.03,mz,d.dir>0?-Math.PI/2:Math.PI/2);lab(O.n,O.col,inn+d.dir*.03,mz,d.dir>0?Math.PI/2:-Math.PI/2)}}
  // 천장 배관
  const pipe=(x0,z0,x1,z1,y,r,c)=>P.box(x0-(x0===x1?r:0),y-r,z0-(z0===z1?r:0),x1+(x0===x1?r:0),y+r,z1+(z0===z1?r:0),C(c));
  for(const z of [16.35,42.35]){pipe(2,z,80,z,2.92,.09,'#b85a33');pipe(2,z+.26,80,z+.26,2.96,.06,'#5d7f78')}for(const x of [20.35,58.35]){pipe(x,20,x,42,2.92,.09,'#b85a33');pipe(x+.26,20,x+.26,42,2.96,.06,'#8f9288')}
  pipe(2.3,48.4,16,48.4,2.7,.14,'#4f9ca8');pipe(2.3,48.8,16,48.8,2.8,.09,'#4f9ca8');pipe(2.2,3,2.2,13,2.7,.12,'#d9a02c');
  this.props(P,E);this.devices(P,E);
  s.add(P.mesh(vm({})));this.em=new THREE.MeshBasicMaterial({vertexColors:true});s.add(E.mesh(this.em));
  // 등불 번짐
  this.halo=new THREE.SpriteMaterial({map:glow(),color:'#ffe9bd',transparent:true,opacity:.34,blending:THREE.AdditiveBlending,depthWrite:false});
  for(const l of lamps){const h=new THREE.Sprite(this.halo);h.position.set(l.x,H-.22,l.z);h.scale.set(2.8,1.1,1);s.add(h)}
  // 중앙 탁자 홀로그램
  const h=this.holo=new THREE.Group();h.position.set(TABLE.x,1.75,TABLE.z);s.add(h);const hm=this.hm=new THREE.MeshBasicMaterial({color:'#ffb27a',wireframe:true,transparent:true,opacity:.5});
  h.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.5,1),hm));for(const [r,a] of [[.85,.4],[1.05,-.5]]){const t=new THREE.Mesh(new THREE.TorusGeometry(r,.012,4,48),hm);t.rotation.x=Math.PI/2+a;h.add(t)}
  // 물방울/먼지
  const n=260,pp=new Float32Array(n*3);for(let i=0;i<n;i++){pp[i*3]=Math.random()*GW*CW;pp[i*3+1]=Math.random()*H;pp[i*3+2]=Math.random()*GH*CW}const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(pp,3));this.dust=new THREE.Points(dg,new THREE.PointsMaterial({color:'#fff2cc',size:.022,transparent:true,opacity:.5}));s.add(this.dust);
  // 격리실 장막
  this.gate=new THREE.Group();for(const d of DOORS.filter(d=>d.r===QUAR)){const m=new THREE.Mesh(new THREE.PlaneGeometry((d.x1-d.x0+1)*CW,DH),new THREE.MeshBasicMaterial({color:'#ff5a4a',transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false}));m.position.set((d.x0+d.x1+1)/2*CW,DH/2,(d.y0+1)*CW);this.gate.add(m)}this.gate.visible=false;s.add(this.gate);
  // 손에 든 기록판
  const pad=this.pad=new THREE.Group();const m1=lam('#23272a'),[pc,pg]=canvas(200,250);this.padCtx=pg;this.padTex=tex(pc);const m2=new THREE.MeshBasicMaterial({map:this.padTex});pad.add(new THREE.Mesh(new THREE.BoxGeometry(.2,.27,.02),m1));const sc=new THREE.Mesh(new THREE.PlaneGeometry(.17,.21),m2);sc.position.set(0,.01,.012);pad.add(sc);const hnd=new THREE.Mesh(G_.hand,m1);hnd.position.set(.07,-.13,.03);hnd.scale.setScalar(.8);pad.add(hnd);pad.position.set(.34,-.29,-.52);pad.scale.setScalar(.8);pad.rotation.set(-.55,-.35,.05);this.cam.add(pad)}
 props(P,E){
  const k=C('#2e3335'),me=C('#8e938f'),li=C('#c8c4b3');
  for(const [t,cx,cy,w,d,h] of PROPS){const x0=cx*CW,z0=cy*CW,x1=x0+w*CW,z1=z0+d*CW,mx=(x0+x1)/2,mz=(z0+z1)/2;
   if(t==='gen'){const r=Math.min(w,d)*CW/2-.1;P.cyl(mx,mz,r+.1,0,.25,k);P.cyl(mx,mz,r,.25,h-.35,C('#caa03a'));P.cyl(mx,mz,r*.75,h-.35,h,k);for(let i=0;i<3;i++)E.cyl(mx,mz,r+.02,.6+i*.45,.68+i*.45,C('#ffd772'),false)}
   if(t==='tank'){const r=Math.min(w,d)*CW/2-.05;P.cyl(mx,mz,r,0,.35,k);E.cyl(mx,mz,r-.12,.35,h-.3,C('#3f9fb5'),false);P.cyl(mx,mz,r,h-.3,h,me);for(let i=0;i<4;i++){const a=i*1.571+.78;P.cyl(mx+Math.sin(a)*(r-.06),mz+Math.cos(a)*(r-.06),.05,.3,h-.25,me,true,6)}}
   if(t==='rack'){P.box(x0,0,z0,x1,h,z1,k);const lx=w>=d;for(let i=0;i<7;i++){const y=.25+i*.27;for(let j=0;j<(lx?w:d)*CW/.3-1;j++){const on=(i*3+j*7)%5,c=C(on<2?'#8fe08a':on<3?'#f0b04a':'#55605c'),o=.14+j*.3;for(const s of [0,1]){if(lx){const z=s?z1:z0-.012;E.box(x0+o,y,z,x0+o+.13,y+.05,z+.012,c,false)}else{const x=s?x1:x0-.012;E.box(x,y,z0+o,x+.012,y+.05,z0+o+.13,c,false)}}}}}
   if(t==='desk'){P.box(x0,h-.1,z0,x1,h,z1,li);P.box(x0+.1,0,z0+.1,x0+.5,h-.1,z1-.1,k);P.box(x1-.5,0,z0+.1,x1-.1,h-.1,z1-.1,k);for(let i=0;i<Math.floor(w*CW/1.1);i++){const x=x0+.35+i*1.1;P.box(x,h,mz-.1,x+.72,h+.52,mz+.1,k);for(const z of [mz-.112,mz+.1])E.box(x+.05,h+.06,z,x+.67,h+.46,z+.012,C(i%2?'#7fc7b2':'#e9b56a'),false)}}
   if(t==='plant'){P.box(x0,0,z0,x1,.55,z1,li);P.box(x0+.1,.5,z0+.1,x1-.1,.58,z1-.1,C('#4b3a28'));E.box(x0,1.95,mz-.08,x1,2,mz+.08,C('#f0c8ff'),false);for(const x of [x0+.06,x1-.06])P.box(x-.04,.5,mz-.04,x+.04,2,mz+.04,me);for(let i=0;i<w*CW/.3-1;i++){const x=x0+.3+i*.3,z=mz+(i%2?.24:-.24),y=.8+(i*37%5)*.09;P.cyl(x,z,.02,.55,y+.1,C('#54803a'),true,5);P.cyl(x,z,.2,y-.1,y+.28,C(i%3?'#7cb050':'#98c45c'),true,6,.02)}}
   if(t==='crate'){const c=C(['#b98a4d','#8f6b3c','#a8542f','#6f7d6b'][Math.floor(cx*3+cy)%4]);P.box(x0,0,z0,x1,h,z1,c);const u=c.clone().multiplyScalar(.6);for(const y of [0,h-.1])P.box(x0-.03,y,z0-.03,x1+.03,y+.1,z1+.03,u);for(const [x,z] of [[x0,z0],[x1,z0],[x0,z1],[x1,z1]])P.box(x-.05,0,z-.05,x+.05,h,z+.05,u)}
   if(t==='shelf'){const u=C('#6f5a3e');for(let i=0;i<5;i++)P.box(x0,i*h/4-(i===4?.06:0),z0,x1,i*h/4+.05,z1,u);const lx=w>=d;for(let i=0;i<4;i++)for(let j=0;j<(lx?w:d)*CW/.16-1;j++){const c=C(['#c7583d','#ded6bd','#3f8f7c','#e0b04c','#55616b'][(i*5+j*3)%5]),o=.05+j*.16,y=i*h/4+.05,t=.32+((i+j)*7%4)*.03;lx?P.box(x0+o,y,z0+.08,x0+o+.12,y+t,z1-.08,c):P.box(x0+.08,y,z0+o,x1-.08,y+t,z0+o+.12,c)}}
   if(t==='bed'){P.box(x0,.2,z0,x1,.42,z1,me);P.box(x0+.05,.42,z0+.05,x1-.05,.58,z1-.05,C('#d9d4c4'));P.box(x0+.1,.58,z0+.15,x0+.6,.7,z1-.15,W2)}
   if(t==='pillar'){P.box(x0,0,z0,x1,H,z1,li);P.box(x0-.04,0,z0-.04,x1+.04,1,z1+.04,C('#c26a35'))}
   if(t==='dish'){P.cyl(mx,mz,.35,0,.6,k);P.cyl(mx,mz,.12,.6,1.1,me);P.cyl(mx,mz,.2,1.1,1.6,li,true,18,1.1)}}
  P.cyl(TABLE.x,TABLE.z,1.1,0,.7,k,true,24);P.cyl(TABLE.x,TABLE.z,TABLE.r,.7,.86,C('#d8cfb8'),true,36);E.cyl(TABLE.x,TABLE.z,.75,.86,.88,C('#ffc48a'),false,24)}
 devices(P,E){
  this.dev={};const k=C('#2e3335'),li=C('#d5cfbc');
  for(const i of ITEMS){if(i.type==='meeting')continue;
   const g=new THREE.Group();g.position.set(i.x,0,i.z);g.rotation.y={N:0,S:Math.PI,W:Math.PI/2,E:-Math.PI/2}[i.side];this.s.add(g);
   const bx=(w,h,d,c,x,y,z,rx=0)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),lam(c));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   const scr=(w,h,x,y,z,rx,c)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({color:c}));m.position.set(x,y,z);m.rotation.x=rx;g.add(m);return m};
   let sc,sg=null;
   if(i.type==='term'){bx(.5,.95,.36,'#39403f',0,.475,0);bx(.66,.5,.12,'#d5cfbc',0,1.14,.02,-.5);sc=scr(.54,.38,0,1.17,.085,-.5,'#7fd6b4');bx(.12,.05,.06,'#c8352b',.2,.98,.2)}
   if(i.type==='console'){const c=SYS[i.sys].col;bx(1.8,.9,.56,'#454c4a',0,.45,0);bx(1.9,.1,.7,c,0,.94,.04);bx(1.8,1.1,.14,'#39403f',0,1.62,-.2);sc=scr(1.62,.9,0,1.62,-.12,0,'#5a5148');for(let q=0;q<4;q++)bx(.3,.06,.3,'#d5cfbc',-.6+q*.4,1.02,.1);sg=SYS[i.sys].n+' 콘솔'}
   if(i.type==='lab'){bx(.86,.9,.6,'#d5cfbc',0,.45,0);bx(.86,.12,.6,'#3f8f7c',0,.96,0);const r=new THREE.Mesh(new THREE.TorusGeometry(.34,.06,8,24),lam('#39403f'));r.position.set(0,1.4,0);g.add(r);sc=scr(.5,.5,0,1.4,0,0,'#9be8d0');sc.material.side=THREE.DoubleSide;sg='분석기'}
   if(i.type==='cctv'){bx(2,.9,.6,'#454c4a',0,.45,0);for(let a=0;a<3;a++)for(let b=0;b<2;b++){bx(.62,.46,.1,'#22282a',-.66+a*.66,1.3+b*.52,-.2);const m=scr(.55,.39,-.66+a*.66,1.3+b*.52,-.145,0,(a+b)%2?'#8fb7a9':'#a9c4b2');sc=sc||m}sg='CCTV'}
   if(i.type==='trace'){bx(1.5,.9,.6,'#6f5a3e',0,.45,0);bx(1.1,.75,.14,'#39403f',0,1.42,-.1);sc=scr(.98,.62,0,1.42,-.02,0,'#efc987');sg='기록 조회기'}
   if(i.type==='board'){bx(2.4,1.3,.1,'#39403f',0,1.65,-.25);sc=scr(2.24,1.14,0,1.65,-.19,0,'#cfe0d6');bx(1,.85,.36,'#454c4a',0,.42,0);sg='상황판'}
   if(i.type==='breaker'){bx(.8,1.3,.3,'#d9a02c',0,1.25,-.18);bx(.1,.44,.12,'#c8352b',0,1.3,.02,.5);sc=scr(.4,.12,0,1.76,-.02,0,'#8fe08a');bx(.8,.6,.3,'#454c4a',0,.3,-.18);sg='차단기'}
   if(i.type==='valve'){bx(.5,1.1,.4,'#4f9ca8',0,.55,-.1);const t=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,8,20),lam('#c8352b'));t.position.set(0,1.2,.14);g.add(t);bx(.56,.05,.05,'#c8352b',0,1.2,.14);bx(.05,.56,.05,'#c8352b',0,1.2,.14);sc=scr(.3,.1,0,1.62,-.05,0,'#8fe08a');bx(.4,.2,.1,'#39403f',0,1.62,-.12);sg='냉각 밸브'}
   if(sg){const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.3),new THREE.MeshBasicMaterial({map:signTex(sg,i.sys!=null?SYS[i.sys].col:ROOMS[i.room].col,480,96)}));m.position.set(0,2.52,-.32);g.add(m);this.signs.push(m.material)}
   this.dev[i.id]={g,sc}}}
 // 단말기 화면 색으로 상태 표시
 setState(P,clock){
  for(const i of ITEMS){const d=this.dev[i.id];if(!d)continue;let c;
   if(i.type==='term')c=P.ph<1||(P.items[i.id]||0)>clock?'#3a2f2b':'#7fe0b8';
   else if(i.type==='console'){const s=P.sys[i.sys];c=!s?'#26292a':s.done?'#7fdc7a':P.ph<2?'#4a4038':(P.items[i.id]||0)>clock?'#a83c30':'#f0b04a'}
   else if(i.type==='breaker')c=P.ev.dark?'#ff4a38':'#8fe08a';else if(i.type==='valve')c=P.ev.leak?'#ff4a38':'#8fe08a';else continue;
   d.sc.material.color.set(c)}
  this.hm.color.set(P.success?'#8fe08a':P.integ<40?'#ff6a50':'#ffb27a')}
 frame(dt,dark,alarm){
  // 느린 기기에서는 해상도를 낮춘다
  this.ft=(this.ft||.016)*.97+dt*.03;if(this.ft>.034&&this.ratio>.6&&performance.now()-(this.rt||0)>4000){this.rt=performance.now();this.ratio*=.82;this.r.setPixelRatio(this.ratio);this.resize()}
  const t=dark?0:1;this.power+=(t-this.power)*Math.min(1,dt*(dark?7:2.5));const p=this.power,f=dark&&Math.random()<.04?.12:0;
  this.hemi.intensity=.13+2.4*p+f;this.dir.intensity=.9*p;this.torch.intensity=34*(1-p);this.em.color.setScalar(.13+.87*p);this.halo.opacity=.34*p;this.s.fog.near=2+10*p;this.s.fog.far=17+43*p;
  for(const m of this.signs)m.color.setScalar(.12+.8*p);
  if(alarm){const a=.5+.5*Math.sin(performance.now()/260);this.hemi.color.setRGB(1,.96-.34*a,.86-.42*a)}else this.hemi.color.set('#fff4dc');
  this.holo.rotation.y+=dt*.5;this.holo.children[0].rotation.x+=dt*.3;this.r.render(this.s,this.cam);}
}
const W2=C('#f2eee0');

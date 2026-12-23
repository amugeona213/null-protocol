// 손에 든 현장 단말기: art/handheld.py(Blender)가 만든 모양과, 그 화면에 그리는 그림
import * as THREE from 'three';
import RAW from './assets/handheld.bin';
import INFO from './assets/handheld.json';
import TC from './assets/handheld_c.webp';
import TN from './assets/handheld_n.webp';
import TO from './assets/handheld_o.webp';
import {unpack,load,skin} from './skin.js';
import {canvas,tex,tintOf} from './agents.js';
const SW=440,SH=550; // 화면 그림의 크기(자리를 정할 때 쓰는 점)
const FONT='"IBM Plex Sans KR","Malgun Gothic",sans-serif',LX=.33,LY=.4125,CY=.13,FZ=-.0815; // 화면의 반너비, 반높이, 가운데 높이, 앞면
// 벽에 바짝 붙어도 단말기가 벽을 뚫지 않게, 가장 가까운 것으로 그린다
const front=m=>{m.onBeforeRender=r=>r.getContext().depthRange(0,.04);m.onAfterRender=r=>r.getContext().depthRange(0,1);m.frustumCulled=false;return m};
export function makeHandheld(){
 const g=new THREE.Group(),b=new THREE.Group(),U={value:new THREE.Color(.4,.4,.4)},D={value:new THREE.Vector3(.2,1,.2)},glow={value:new THREE.Color(0,0,0)},tint={value:new THREE.Color(.5,.5,.5)};
 const m=skin('body',U,D,{map:load(TC,1),normalMap:load(TN)},{uTint:tint,uO:{value:load(TO)}}),base=m.onBeforeCompile;
 // 손전등은 바로 옆에 있어 너무 밝으므로 줄이고, 대신 화면에서 새어 나온 빛이 테두리와 손가락에 닿는다
 m.onBeforeCompile=s=>{base(s);s.uniforms.uScr=glow;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vQ;').replace('#include <begin_vertex>','#include <begin_vertex>\nvP=position;vQ=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vP,vQ;uniform vec3 uScr;').replace('vec3 outgoingLight',`reflectedLight.directDiffuse*=.09;reflectedLight.directSpecular*=.05;
{vec3 d=vec3(clamp(vP.x,-${LX},${LX}),clamp(vP.y,${(CY-LY).toFixed(4)},${(CY+LY).toFixed(4)}),${FZ})-vP;float l=length(d)+.012;d/=l;reflectedLight.indirectDiffuse+=uScr*material.diffuseColor*max(0.,dot(normalize(vQ),d)*.8+.2)*max(0.,d.z+.12)/(1.+l*l*42.);}
vec3 outgoingLight`)};m.customProgramCacheKey=()=>'handheld';
 b.add(front(new THREE.Mesh(unpack(RAW)(INFO.mesh,'tm'),m)));
 const [c,ctx]=canvas(220,275),map=tex(c);map.anisotropy=8;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;const sm=new THREE.MeshBasicMaterial({map,fog:false}),face=(mt,z)=>{const q=front(new THREE.Mesh(new THREE.PlaneGeometry(LX*2,LY*2),mt));q.position.set(0,CY,z);q.rotation.y=Math.PI;b.add(q);return q};
 face(sm,FZ);const gl=face(new THREE.MeshBasicMaterial({map:glassTex(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}),FZ-.002);gl.renderOrder=5;
 b.rotation.y=Math.PI;b.scale.setScalar(.27);g.add(b);Object.assign(g.userData,{U,D,glow,tint,sm,gl,ctx,map,rx:0,ry:0,yaw:null,pit:0,ci:-1});return g}
// 유리에 비친 빛과 손자국, 긁힌 자국
function glassTex(){const [c,g]=canvas(256,320);g.fillStyle='#000';g.fillRect(0,0,256,320);let q=g.createLinearGradient(0,0,256,230);q.addColorStop(0,'rgba(190,215,220,.1)');q.addColorStop(.33,'rgba(190,215,220,.045)');q.addColorStop(.335,'rgba(190,215,220,.015)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,256,320);
 let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<5;i++){const x=40+r()*190,y=150+r()*150,a=r()*3;for(let j=0;j<6;j++){g.strokeStyle='rgba(200,215,210,.022)';g.lineWidth=1.6;g.beginPath();g.ellipse(x,y,4+j*3.2,6+j*4,a,0,7);g.stroke()}}
 for(let i=0;i<16;i++){g.strokeStyle=`rgba(220,230,225,${.03+r()*.09})`;g.lineWidth=.6;const x=r()*256,y=r()*320,a=r()*6;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*(8+r()*34),y+Math.sin(a)*(8+r()*34));g.stroke()}
 g.strokeStyle='rgba(225,240,240,.34)';g.lineWidth=.9;for(const p of [[256,268,240,281,232,300,219,320],[240,281,226,280,214,287],[232,300,241,309,244,320]]){g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke()}return tex(c)}
let over;const overlay=()=>{if(over)return over;const [c,g]=canvas(SW,SH);g.fillStyle='rgba(0,0,0,.13)';for(let y=0;y<SH;y+=4)g.fillRect(0,y,SW,1.5);const q=g.createRadialGradient(SW/2,SH/2,SH*.3,SW/2,SH/2,SH*.68);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(1,'rgba(0,0,0,.5)');g.fillStyle=q;g.fillRect(0,0,SW,SH);return over=c};
const T0=66,T1=434,PX=SW/2,PY=300; // 지도의 위아래 끝, 내가 있는 자리
const MODE={ok:['#7fe3c0','#0a1a18','#16302b'],dark:['#f0b04a','#171207','#33260d'],bad:['#ff6a4a','#1c0a08','#3f1511']};
// 눈에 보이는 크기와 같은 크기로 그려야 글자가 또렷하다. px: 화면 높이(실제 점)
export function fitScreen(u,px){const w=Math.round(Math.max(200,Math.min(SW,px*.3))),c=u.ctx.canvas;if(Math.abs(c.width-w)<w*.05)return;c.width=w;c.height=Math.round(w*SH/SW);u.map.dispose()}
/* 화면 한 장. o: {mode, floor, name, com, alert, blink, goal:{t,d,x,y}, sub, zoom, yaw, reach, map(g), labels:[[글자,x,y,넓이]]}  지도 좌표는 내 자리가 0,0 */
export function drawScreen(g,o){const SK=g.canvas.width/SW,[hi,bg,line]=MODE[o.mode],font=(z,w=700)=>g.font=`${w} ${z}px ${FONT}`,fit=(s,z,w)=>{font(z);while(z>14&&g.measureText(s).width>w)font(--z)};
 g.setTransform(SK,0,0,SK,0,0);g.globalAlpha=1;g.fillStyle=bg;g.fillRect(0,0,SW,SH);g.textBaseline='middle';
 // 지도
 g.save();g.beginPath();g.rect(0,T0,SW,T1-T0);g.clip();
 if(!o.com){for(let i=0;i<260;i++){g.fillStyle=`rgba(170,195,188,${Math.random()*.32})`;g.fillRect(Math.random()*SW,T0+Math.random()*(T1-T0),4+Math.random()*50,2.5)}const y=T0+(performance.now()/9)%(T1-T0);g.fillStyle='rgba(190,215,205,.1)';g.fillRect(0,y,SW,26);
  g.fillStyle='#140706';g.fillRect(74,206,SW-148,88);g.strokeStyle='#ff6a4a';g.lineWidth=3;g.strokeRect(74,206,SW-148,88);g.fillStyle='#ff6a4a';g.textAlign='center';font(44);g.fillText('신호 없음',PX,252)}
 else{g.translate(PX,PY);g.save();g.rotate(o.yaw);g.scale(o.zoom,o.zoom);
  const st=60,R=Math.ceil(420/o.zoom/st)*st,gx=-((o.gx%st)+st)%st,gz=-((o.gz%st)+st)%st;g.strokeStyle=line;g.lineWidth=1.5/o.zoom;g.beginPath();for(let v=-R;v<=R;v+=st){g.moveTo(v+gx,-R);g.lineTo(v+gx,R);g.moveTo(-R,v+gz);g.lineTo(R,v+gz)}g.stroke();
  o.map(g);g.restore();
  // 바라보는 쪽
  const w=g.createRadialGradient(0,0,8,0,0,o.reach);w.addColorStop(0,'rgba(255,240,200,.5)');w.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=w;g.beginPath();g.moveTo(0,0);g.arc(0,0,o.reach,-Math.PI/2-.56,-Math.PI/2+.56);g.closePath();g.fill();
  // 방 이름은 지도가 돌아도 늘 바로 선다
  const s=Math.sin(o.yaw),c=Math.cos(o.yaw);g.textAlign='center';g.lineJoin='round';for(const [t,x,y] of o.labels){const X=(x*c-y*s)*o.zoom,Y=(x*s+y*c)*o.zoom;if(Math.abs(X)>PX+40||Y<T0-PY-10||Y>T1-PY+10)continue;font(30);const h=g.measureText(t).width/2+6,X1=Math.abs(X)<PX-20?Math.max(-PX+h,Math.min(PX-h,X)):X,Y1=Math.hypot(X1,Y)<34?Y-44:Y;g.strokeStyle='rgba(4,8,8,.85)';g.lineWidth=7;g.strokeText(t,X1,Y1);g.fillStyle='#eef2ea';g.fillText(t,X1,Y1)}
  // 갈 곳: 화면 안이면 고리, 밖이면 가장자리의 화살표
  if(o.goal?.x!=null){const {x,y}=o.goal,X=(x*c-y*s)*o.zoom,Y=(x*s+y*c)*o.zoom,k=Math.min(1,(PX-26)/Math.max(1,Math.abs(X)),Y<0?(PY-T0-26)/Math.max(1,-Y):(T1-PY-26)/Math.max(1,Y)),pu=(performance.now()%1100)/1100;g.lineWidth=5;
   if(k===1){g.strokeStyle='#ffc65a';g.beginPath();g.arc(X,Y,15,0,7);g.stroke();g.globalAlpha=1-pu;g.beginPath();g.arc(X,Y,15+pu*22,0,7);g.stroke();g.globalAlpha=1}
   else{g.save();g.translate(X*k,Y*k);g.rotate(Math.atan2(Y,X));g.fillStyle='#ffc65a';g.strokeStyle='#14100a';g.beginPath();g.moveTo(19,0);g.lineTo(-13,-16);g.lineTo(-6,0);g.lineTo(-13,16);g.closePath();g.stroke();g.fill();g.restore()}}
  g.fillStyle='#ff5238';g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.moveTo(0,-20);g.lineTo(14,14);g.lineTo(0,7);g.lineTo(-14,14);g.closePath();g.stroke();g.fill()}
 g.restore();
 // 위: 층, 안테나, 전지
 g.fillStyle=line;g.fillRect(0,0,SW,T0);g.fillStyle=hi;g.fillRect(0,T0-3,SW,3);g.fillRect(10,11,g.measureText(o.floor,font(33)).width+24,42);g.fillStyle='#0a0f0e';g.textAlign='left';font(33);const fw=g.measureText(o.floor).width;g.fillText(o.floor,22,34);g.fillStyle='#fff';fit(o.name,33,SW-fw-180);g.fillText(o.name,fw+48,34);
 for(let i=0;i<4;i++){g.fillStyle=o.com?'#e8eee6':i?'rgba(255,106,74,.3)':'#ff6a4a';const h=8+i*7;g.fillRect(SW-122+i*10,46-h,7,h)}
 g.strokeStyle='#e8eee6';g.lineWidth=3;g.strokeRect(SW-70,20,46,26);g.fillStyle='#e8eee6';g.fillRect(SW-23,27,5,12);g.fillStyle=o.mode==='dark'?'#f0b04a':hi;g.fillRect(SW-65,25,o.mode==='ok'?36:22,16);
 // 아래: 갈 곳과 상태
 g.fillStyle=line;g.fillRect(0,T1,SW,SH-T1);g.fillStyle=hi;g.fillRect(0,T1,SW,3);
 if(o.goal){g.fillStyle='#ffc65a';g.save();g.translate(30,T1+34);g.rotate(Math.PI/4);g.fillRect(-9,-9,18,18);g.restore();g.textAlign='right';font(33);const dw=o.goal.d?g.measureText(o.goal.d).width:0;if(dw)g.fillText(o.goal.d,SW-18,T1+35);g.textAlign='left';g.fillStyle='#fff';fit(o.goal.t,34,SW-86-dw);g.fillText(o.goal.t,54,T1+35)}
 if(o.alert){g.fillStyle=o.blink?'#d5381f':'#7c1f12';g.fillRect(10,T1+63,SW-20,43);g.fillStyle='#fff';g.textAlign='center';fit(o.alert,29,SW-50);g.fillText(o.alert,PX,T1+86)}
 else{g.textAlign='left';let x=18;const W=(SW-36)/o.sub.length;for(const [t,v,col] of o.sub){font(24,600);g.fillStyle='#ccd8d0';g.fillText(t,x,T1+86);const w=g.measureText(t).width;font(30);g.fillStyle=col;g.fillText(v,x+w+8,T1+85);x+=W}}
 g.drawImage(overlay(),0,0)}
// 손의 움직임: 고개를 돌리면 조금 늦게 따라오고, 걸으면 흔들린다
export function moveHandheld(p,o){const u=p.userData,k=Math.min(1,o.dt*9),L=(v,m)=>Math.max(-m,Math.min(m,v));let dy=u.yaw==null?0:o.yaw-u.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));const r=o.dt>0?L(dy/o.dt,6):0,q=o.dt>0&&u.yaw!=null?L((o.pitch-u.pit)/o.dt,5):0;u.yaw=o.yaw;u.pit=o.pitch;u.ry+=(r-u.ry)*k;u.rx+=(q-u.rx)*k;u.low=(u.low||0)+((o.low?1:0)-(u.low||0))*Math.min(1,o.dt*7);
 const s=Math.sin(o.bob*1.8),c=Math.cos(o.bob*3.6),t=performance.now()/1000,n=o.narrow;
 // 터치에서는 버튼을 피해 가운데로 들어 올려 가까이 본다. [가로, 높이, 거리, 기울기, 돌림]
 const [X,Y,Z,A,B]=!o.touch?[n?.13:.335,-.225,-.56,-.24,n?-.12:-.27]:o.small?n?[0,.012,-.4,-.1,0]:[-.035,-.028,-.295,-.08,0]:n?[0,-.02,-.6,-.12,0]:[0,-.1,-.56,-.16,0];u.zoom=.56/-Z*(n?.78:1);
 p.position.set(X-u.ry*.006+s*.007,Y+c*.005-u.rx*.006+Math.sin(t*1.3)*.0018-u.low*.5,Z);p.rotation.set(A-u.rx*.02+u.low*.5,B-u.ry*.022,.045+s*.012-u.ry*.008);
 // 화면에서 나오는 빛
 const e=o.mode==='bad'?[.95,.3,.2]:o.mode==='dark'?[.75,.52,.24]:[.36,.62,.55],f=(o.com?1:.6+Math.random()*.4)*.9;u.glow.value.setRGB(e[0]*f,e[1]*f,e[2]*f);u.sm.color.setScalar(o.com?.95:.75+Math.random()*.2);const l=u.U.value;u.gl.material.color.setRGB(.25+l.r*1.5,.25+l.g*1.5,.25+l.b*1.5)}
export function dressHandheld(p,ci){const u=p.userData;if(u.ci!==ci){u.ci=ci;u.tint.value.copy(tintOf(ci))}}

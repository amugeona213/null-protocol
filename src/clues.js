// 단서(발자국, 옷 조각)와 층마다 다른 사건의 모습: 차오른 물, 방사능, 돌아다니는 조각
import * as THREE from 'three';
import {CW,ROOMS,FLOORS,org} from './map.js';
import {canvas,tex} from './agents.js';
import {single} from './props.js';
import {C} from './light.js';
let FT=null,FG;
function boot(){if(FT)return FT;const [c,g]=canvas(64,128);g.fillStyle='#fff';const R=(x,y,w,h,r)=>{g.beginPath();g.ellipse(x,y,w,h,r||0,0,7);g.fill()};R(32,40,19,34);R(32,104,15,18);g.globalCompositeOperation='destination-out';for(let y=14;y<74;y+=11)g.fillRect(8,y,48,4);for(let y=94;y<118;y+=9)g.fillRect(12,y,40,3.5);g.fillRect(0,75,64,9);
 for(let i=0;i<70;i++){g.globalAlpha=.55;g.beginPath();g.arc((i*37)%64,(i*53)%128,1+(i%3),0,7);g.fill()}
 const t=tex(c);FG=new THREE.PlaneGeometry(.24,.5).rotateX(-Math.PI/2);return FT=[1,.78,.5].map(o=>{const m=new THREE.MeshPhongMaterial({map:t,color:'#a3261b',emissive:'#2e0704',emissiveMap:t,specular:'#7a4a44',shininess:60,transparent:true,opacity:o,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});m._keep=1;return m})}
const TINTS={1:C('#c2522b'),0:C('#3d6f9e')};
export class Clues{
 constructor(s){this.g=new THREE.Group();this.e=new THREE.Group();s.add(this.g,this.e);this.k='';this.mob=null}
 wipe(o){for(const m of [...o.children]){m.removeFromParent();if(m.geometry!==FG)m.geometry?.dispose();if(m.material&&!m.material._keep)m.material.dispose()}}
 set(P,f,sync){const L=(P.clues||[]).filter(q=>q.f===f),age=q=>{const a=sync-q.t;return a<35000?0:a<75000?1:2},k=f+'|'+L.map(q=>q.id+(q.k==='foot'?'.'+age(q):'')).join();
  if(k!==this.k){this.k=k;this.wipe(this.g);const F=boot();for(const q of L){let m;if(q.k==='foot'){m=new THREE.Mesh(FG,F[age(q)]);m.position.set(q.x,.018,q.z);m.rotation.y=q.a;m.renderOrder=1}else{m=single(f,'cloth',q.x,.02,q.z,q.a,TINTS[q.w]);m.position.set(q.x,.012,q.z);m.rotation.y=q.a;m.scale.setScalar(1.15)}this.g.add(m)}}
  const e=P.ev&&f===P.f&&!P.meet?P.ev:null,n=e?.k==='flood'?'flood'+f:e?.k==='radiation'?'rad'+e.room:e?.k==='specimen'?'mob'+f:'';
  if(n!==this.n){this.n=n;this.wipe(this.e);this.mob=this.water=this.rad=null;if(n){if(e.k==='flood')this.e.add(this.water=water(f));if(e.k==='radiation')this.e.add(this.rad=rays(ROOMS[e.room]));if(e.k==='specimen'){const m=this.mob=single(f,'blob',e.mob[0],.1,e.mob[1],0);m.position.set(e.mob[0],0,e.mob[1]);this.e.add(m);this.to=e.mob}}}}
 frame(dt,t,p){if(this.water){const w=this.water;w.position.y+=(.085-w.position.y)*Math.min(1,dt*.5);w.material.uniforms.uT.value=t;w.material.uniforms.uP.value=p}
  if(this.rad){const u=this.rad.material.uniforms;u.uT.value=t}
  if(this.mob){const m=this.mob,d=this.to,k=1-Math.exp(-dt*8),v=Math.hypot(d[0]-m.position.x,d[1]-m.position.z);m.position.x+=(d[0]-m.position.x)*k;m.position.z+=(d[1]-m.position.z)*k;m.rotation.y+=Math.atan2(Math.sin(d[2]-m.rotation.y),Math.cos(d[2]-m.rotation.y))*k;const s=Math.sin(t*(v>.05?13:4));m.scale.set(1-.05*s,1+.12*s,1-.05*s);m.position.y=v>.05?Math.abs(s)*.03:0}}}
// 무릎 아래까지 차오른 검푸른 물
function water(f){const [ox,oy]=org(f),F=FLOORS[f],w=F.w*CW,h=F.h*CW,g=new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2);
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uT:{value:0},uP:{value:1}},vertexShader:'varying vec3 vW;varying float vD;void main(){vec4 q=modelMatrix*vec4(position,1.);vW=q.xyz;vec4 v=viewMatrix*q;vD=-v.z;gl_Position=projectionMatrix*v;}',
  fragmentShader:`uniform float uT,uP;varying vec3 vW;varying float vD;
void main(){vec2 p=vW.xz;float a=sin(p.x*2.1+uT*.9)+sin(p.y*2.7-uT*.7)+sin((p.x+p.y)*3.9+uT*1.3)*.6+sin((p.x-p.y*1.4)*6.3-uT*1.7)*.35;
vec3 n=normalize(vec3(cos(p.x*2.1+uT*.9)*.05+cos((p.x+p.y)*3.9+uT*1.3)*.055+cos((p.x-p.y*1.4)*6.3-uT*1.7)*.05,1.,-cos(p.y*2.7-uT*.7)*.06+cos((p.x+p.y)*3.9+uT*1.3)*.055)),V=normalize(cameraPosition-vW);float fr=pow(1.-max(0.,dot(n,V)),4.);
vec3 R=reflect(-V,n);vec2 q=R.xz/max(.12,R.y);float s=smoothstep(.62,.95,sin(q.x*2.2+p.x*.4)*sin(q.y*2.2+p.y*.4));
vec3 c=mix(vec3(.012,.035,.04),vec3(.10,.16,.17),fr)+vec3(.5,.6,.62)*s*(.12+fr*.7);c=c*(.12+.88*uP)+vec3(.06,.005,.003)*(1.-uP)*(s+fr);float fog=smoothstep(6.,34.,vD);gl_FragColor=vec4(mix(c,vec3(.005,.009,.01),fog),.62+.3*fr+.02*a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}),o=new THREE.Mesh(g,m);o.position.set(ox*CW+w/2,-.05,oy*CW+h/2);o.renderOrder=2;return o}
// 방사능에 오염된 방: 벽을 타고 오르는 초록빛
function rays(R){const x0=R.x0*CW+.03,x1=(R.x1+1)*CW-.03,z0=R.y0*CW+.03,z1=(R.y1+1)*CW-.03,p=[],u=[],q=(a,b,c,d)=>{for(const i of [0,1,2,0,2,3]){const v=[[a,0,b],[c,0,d],[c,2.4,d],[a,2.4,b]][i];p.push(...v);u.push(i===0||i===3?0:Math.hypot(c-a,d-b),v[1]/2.4)}};q(x0,z0,x1,z0);q(x1,z0,x1,z1);q(x1,z1,x0,z1);q(x0,z1,x0,z0);for(const i of [0,1,2,0,2,3]){const v=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]][i];p.push(v[0],.03,v[1]);u.push((v[0]-x0)*.5,-1)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{uT:{value:0}},vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform float uT;varying vec2 vU;void main(){float f=vU.y<-.5?.16:pow(1.-vU.y,2.2)*(.5+.3*sin(vU.x*2.3+uT*.8)+.2*sin(vU.x*5.1-uT*1.3));gl_FragColor=vec4(vec3(.22,.85,.16)*f*(.42+.08*sin(uT*2.1)),1.);}'}),o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=3;return o}
let RT;export function recTex(){if(RT)return RT;const [c,g]=canvas(256,168);g.fillStyle='#0c2523';g.fillRect(0,0,256,168);g.fillStyle='#8ff0d4';g.font='700 27px "IBM Plex Sans KR","Malgun Gothic",sans-serif';g.textAlign='center';g.fillText('출입 기록',128,34);g.fillRect(18,46,220,2);for(let i=0;i<5;i++){g.globalAlpha=.85-i*.12;g.fillRect(20,62+i*20,36,8);g.fillRect(66,62+i*20,60+((i*47)%50),8);g.fillStyle=i%2?'#5f9fd8':'#e07a4a';g.fillRect(206,60+i*20,28,12);g.fillStyle='#8ff0d4'}const t=tex(c);t._keep=1;return RT=t}

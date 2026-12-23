// 시설의 물건들: art/props.py(Blender)가 만든 모양을 층마다 제자리에 놓고 구역별 한 덩어리로 합친다
import * as THREE from 'three';
import RAW from './assets/props.bin';
import INFO from './assets/props.json';
import TC from './assets/props_c.webp';
import TN from './assets/props_n.webp';
import TO from './assets/props_o.webp';
import RAW2 from './assets/clues.bin';
import INFO2 from './assets/clues.json';
import TC2 from './assets/clues_c.webp';
import TN2 from './assets/clues_n.webp';
import TO2 from './assets/clues_o.webp';
import {CW,GW,GH,TR,grid} from './map.js';
import {unpack,load} from './skin.js';
import {C,lightAt,uBake} from './light.js';
// 두 벌: 0 시설의 물건(art/props.py), 1 단서와 기록기(art/clues.py)
const G={},read=[unpack(RAW),unpack(RAW2)],PIC=[[TC,TN,TO],[TC2,TN2,TO2]];const geo=n=>G[n]=G[n]||(g=>({s:INFO2[n]?1:0,p:g.attributes.position.array,n:g.attributes.normal.array,u:g.attributes.uv.array,t:g.attributes.tm.array,i:g.index.array}))(INFO2[n]?read[1](INFO2[n],'tm'):read[0](INFO[n],'tm'));
export const uGlow={value:new THREE.Color(1,1,1)};
const MT=[];
// 구운 색·주름·거칠기 그림을 쓰고, 구워 둔 천장등 빛(bl)을 받는 재질. 쇠와 유리에는 천장의 긴 등이 비친다
export function propMat(k=0){if(MT[k])return MT[k];const [c,n,r]=PIC[k],o={value:load(r,0,k?512:1024)},m=MT[k]=new THREE.MeshPhongMaterial({map:load(c,1,k?512:1536),normalMap:load(n,0,k?512:1536),vertexColors:true});m._keep=1;for(const t of [m.map,m.normalMap,o.value])t._keep=1;
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uBake,uGlow,uO:o});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 bl;attribute float em;varying vec3 vBl;varying float vEm;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBl=bl;vEm=em;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBake,uGlow;uniform sampler2D uO;varying vec3 vBl;varying float vEm;')
   .replace('#include <map_fragment>','#include <map_fragment>\nvec3 orm=texture2D(uO,vMapUv).rgb,F0=mix(vec3(.04),diffuseColor.rgb,orm.b);')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vEm*uGlow;')
   .replace('#include <lights_phong_fragment>','#include <lights_phong_fragment>\nfloat gl=1.-orm.g;material.diffuseColor*=1.-orm.b*.8;material.specularColor=F0;material.specularShininess=4.+90.*gl*gl;material.specularStrength=1.;')
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,L=vBl*uBake;float a=dot(normal,up)-dot(nonPerturbedNormal,up),r=1.-max(0.,dot(normal,geometryViewDir));r*=r*r;
reflectedLight.indirectDiffuse=(reflectedLight.indirectDiffuse+L*max(.1,1.+.9*a)*material.diffuseColor)*orm.r;
vec3 R=(vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz;float b=.05+orm.g*orm.g*1.6,e=.07+.18*max(0.,R.y);if(R.y>.08){vec2 q=R.xz/R.y;q*=q.y<0.?-1.:1.;e+=(1.-smoothstep(.75-b,.75+b,abs(q.x-1.1)))*(1.-smoothstep(.17-b,.17+b,abs(q.y-1.)))*(4.*.2/(.2+b));}
reflectedLight.indirectSpecular+=L*e*(F0+(1.-F0)*r*gl*.5)*orm.r;}`)};m.customProgramCacheKey=()=>'prop';return m}
export class Pile{
 constructor(f){this.f=f;this.p=[];this.n=[];this.u=[];this.c=[];this.l=[];this.e=[];this.i=[]}
 // 물건 하나를 놓는다. a: 돌린 각도(0이면 -z를 본다), k: 크기 [가로,높이,세로], tint: 칠, own: 따로 움직이는 물건이면 제자리 좌표로
 put(name,x,y,z,a=0,k=[1,1,1],tint=null,own=false){const g=geo(name),b=this.p.length/3,s=(this.s=g.s,0)||Math.sin(a),c=Math.cos(a),n=g.p.length/3,{p,n:N,u,t}=g;
  for(let i=0;i<n;i++){const X=p[i*3]*k[0],Y=p[i*3+1]*k[1],Z=p[i*3+2]*k[2];let nx=N[i*3]/k[0],ny=N[i*3+1]/k[1],nz=N[i*3+2]/k[2];const d=1/(Math.hypot(nx,ny,nz)||1);nx*=d;ny*=d;nz*=d;
   const wx=X*c+Z*s,wz=Z*c-X*s,mx=nx*c+nz*s,mz=nz*c-nx*s,W=t[i*2];if(own){this.p.push(X,Y,Z);this.n.push(nx,ny,nz)}else{this.p.push(x+wx,y+Y,z+wz);this.n.push(mx,ny,mz)}
   this.u.push(u[i*2]/65535,u[i*2+1]/65535);const l=lightAt(this.f,x+wx+mx*.15,y+Y,z+wz+mz*.15,mx,ny,mz);this.l.push(l[0],l[1],l[2]);this.e.push(t[i*2+1]);if(tint&&W)this.c.push(1+(tint.r-1)*W,1+(tint.g-1)*W,1+(tint.b-1)*W);else this.c.push(1,1,1)}
  for(let i=0;i<g.i.length;i++)this.i.push(b+g.i[i]);return this}
 mesh(){const g=new THREE.BufferGeometry(),F=THREE.Float32BufferAttribute;g.setAttribute('position',new F(this.p,3));g.setAttribute('normal',new F(this.n,3));g.setAttribute('uv',new F(this.u,2));g.setAttribute('color',new F(this.c,3));g.setAttribute('bl',new F(this.l,3));g.setAttribute('em',new F(this.e,1));g.setIndex(this.i);g.computeBoundingSphere();return new THREE.Mesh(g,propMat(this.s))}}
export const single=(f,name,x,y,z,a,tint)=>new Pile(f).put(name,x,y,z,a,[1,1,1],tint,true).mesh();
// 구역(16m)마다 나눠 담아서 화면 밖의 구역은 그리지 않는다
export class Piles{constructor(f){this.f=f;this.m=new Map()}
 put(name,x,y,z,a,k,tint){const q=Math.floor(x/16)+','+Math.floor(z/16);let P=this.m.get(q);if(!P)this.m.set(q,P=new Pile(this.f));P.put(name,x,y,z,a,k,tint)}
 add(s){for(const P of this.m.values())s.add(P.mesh())}}
const T=(...a)=>a.map(C),COL={crate:T('#a98a5c','#8a6d44','#7d8874','#9a6248'),box2:T('#4f6a70','#7c4a34','#5c6148','#7a6a3c'),barrel:T('#5d8093','#a5662f','#737a52'),locker:T('#6f8d95','#7f8468','#8d7a5c'),sofa:T('#7a5c48','#54707c','#7c6c50'),bed:T('#5f7a70','#8a5646','#7b7452'),chair:T('#5a6a6c','#7a4a3a'),white:T('#b9bdb4','#a8b0a8')};
// 이름: [모델, 원래 가로, 원래 세로, 원래 높이(0이면 높이는 그대로), 칠]
const KIND={gen:['gen',1.4,1.4],engine:['engine',3.2,1.5],tank:['tank',1.3,1.3],rack:['rack',1.6,.6],desk:['desk',1.7,.75],counter:['counter',1.6,.65],case:['case',1.4,1.4],truck:['truck',5.2,2.2],plant:['plant',1.7,.7],shelf:['shelf',1.7,.5],locker:['locker',1.6,.5,0,'locker'],fridge:['fridge',1,.75,0,'white'],washer:['washer',1.6,.7,0,'white'],sofa:['sofa',1.72,.8,0,'sofa'],bed:['bed',1.7,.95,0,'bed'],bunk:['bunk',1.9,.9,0,'bed'],pod:['pod',2,2],pillar:['pillar',.7,.7],crate:['crate',1.1,1,1.2,'crate'],barrel:['barrel',.65,.7,0,'barrel']};
const open=(x,z)=>{const a=Math.floor(x/CW),b=Math.floor(z/CW);return a>=0&&b>=0&&a<GW&&b<GH&&grid[b*GW+a]>=0};
// 어느 쪽이 앞인가: 벽에서 먼 쪽
const room=(x,z,dx,dz)=>{let d=0;while(d<9&&open(x+dx*(d+.25),z+dz*(d+.25)))d+=.25;return d};
export function placeProps(M,f,PROPS,TABLE){
 for(const [t,x0,z0,x1,z1,h,pf] of PROPS){if(pf!==f)continue;const W=x1-x0,D=z1-z0,mx=(x0+x1)/2,mz=(z0+z1)/2,lx=W>=D,LN=lx?W:D,DP=lx?D:W,q=Math.abs(Math.floor(x0*3+z0));
  const A=lx?room(mx,mz,0,-1):room(mx,mz,-1,0),B=lx?room(mx,mz,0,1):room(mx,mz,1,0),flip=Math.abs(A-B)>.6?B>A:t==='truck'?q%2:false,a=(lx?0:Math.PI/2)+(flip?Math.PI:0),ux=lx?1:0,uz=lx?0:1;
  if(t==='table'){const low=h<.6,L0=low?1.4:1.7,n=Math.max(1,Math.round(LN/L0)),w=LN/n;for(let i=0;i<n;i++){const o=(i+.5)*w-LN/2;M.put(low?'low':'table',mx+ux*o,0,mz+uz*o,a+(i%2?Math.PI:0),[w/L0,1,DP/(low?.8:.9)])}
   if(!low){const m=Math.floor(LN/.8);for(let i=0;i<m;i++)for(const s of [-1,1]){if((q+i*3+s)%5===0)continue;const o=.45+i*.8-LN/2,d=s*(DP/2+.28);M.put('chair',mx+ux*o+uz*d,0,mz+uz*o+ux*d,(lx?0:Math.PI/2)+(s<0?Math.PI:0)+((q+i*7)%5-2)*.07,[1,1,1],COL.chair[f%2])}}continue}
  let k=KIND[t];if(!k)continue;if(t==='crate'&&W*D>1.7)k=['box2',1.5,1.3,1.5,'box2'];const [m,L0,D0,H0,c]=k,n=Math.max(1,Math.round(LN/L0)),w=LN/n,S=COL[c];
  for(let i=0;i<n;i++){const o=(i+.5)*w-LN/2;M.put(m,mx+ux*o,0,mz+uz*o,a+(t==='barrel'?(q*3+i*5)%7*.35:0),[w/L0,H0?h/H0:1,t==='barrel'?w/L0:DP/D0],S?S[(q+(t==='barrel'?i:0))%S.length]:null)}
  if(t==='crate'&&m==='crate'&&q%3===0)M.put('crate',mx-.12,h,mz-.05,a+.3,[.52,.36,.52],S[(q+1)%4])}
 M.put('hub',TABLE.x,0,TABLE.z,0,[TR/1.5,1,TR/1.5])}

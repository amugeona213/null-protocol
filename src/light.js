// 빛: 천장등이 벽과 바닥에 떨구는 빛을 미리 계산해 두고(굽기), 그 위에 손전등과 비상등을 더한다.
import * as THREE from 'three';
import {CW,GW,GH,LAMPS,NF,grid} from './map.js';
export const C=h=>new THREE.Color(h);
const cell=(x,y)=>x<0||y<0||x>=GW||y>=GH?-1:grid[y*GW+x];
const LV=LAMPS.map(L=>L.filter(l=>l.i>0&&!l.fl).map(l=>{const c=C(l.c);return {x:l.x,z:l.z,r:c.r*l.i,g:c.g*l.i,b:c.b*l.i}}));
const seen=new Map(); // 칸마다 그 칸을 비추는 등 목록 (벽에 가린 등은 뺀다)
const clear=(x0,z0,x1,z1)=>{const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.7);for(let i=1;i<n;i++){const t=i/n;if(cell(Math.floor((x0+(x1-x0)*t)/CW),Math.floor((z0+(z1-z0)*t)/CW))<0)return false}return true};
function lampsAt(f,cx,cy){const k=cy*GW+cx;let L=seen.get(k);if(L)return L;const x=(cx+.5)*CW,z=(cy+.5)*CW;L=LV[f].filter(l=>(l.x-x)**2+(l.z-z)**2<150&&[[0,0],[.8,.8],[-.8,.8],[.8,-.8],[-.8,-.8]].some(([a,b])=>clear(l.x,l.z,x+a,z+b)));seen.set(k,L);return L}
const o=[0,0,0];
// 한 점에 닿는 빛. n을 주면 면의 방향까지 따진다
export function lightAt(f,x,y,z,nx=0,ny=0,nz=0,fine=false){let r=.035,g=.04,b=.045;const cx=Math.floor(x/CW),cy=Math.floor(z/CW);if(cell(cx,cy)<0){o[0]=r;o[1]=g;o[2]=b;return o}
 for(const l of lampsAt(f,cx,cy)){const dx=l.x-x,dy=3-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz;if(fine&&!clear(l.x,l.z,x,z))continue;const d=Math.sqrt(d2)||1,a=nx||ny||nz?Math.max(0,(dx*nx+dy*ny+dz*nz)/d)*.8+.2:.75,s=a*2.5/(1+d2*.17);r+=l.r*s;g+=l.g*s;b+=l.b*s}
 o[0]=Math.min(1.5,r);o[1]=Math.min(1.5,g);o[2]=Math.min(1.5,b);return o}
// 한 점에서 볼 때 등이 있는 방향 (사람 옷의 밝은 쪽을 정한다)
export function lampDir(f,x,y,z){let X=0,Y=.35,Z=0;const cx=Math.floor(x/CW),cy=Math.floor(z/CW);if(cell(cx,cy)>=0)for(const l of lampsAt(f,cx,cy)){const dx=l.x-x,dy=3-y,dz=l.z-z,d2=dx*dx+dy*dy+dz*dz,s=(l.r+l.g+l.b)/(d2*(1+d2*.12));X+=dx*s;Y+=dy*s;Z+=dz*s}const d=Math.hypot(X,Y,Z)||1;return [X/d,Y/d,Z/d]}
// 모든 시설 재질이 함께 쓰는 값: 천장등 빛의 색과 세기
export const uBake={value:new THREE.Color(1,1,1)};
const up='normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)';
// 구워 둔 빛(정점마다 bl)을 더하는 재질
export function baked(m){m.onBeforeCompile=s=>{s.uniforms.uBake=uBake;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 bl;varying vec3 vBl;').replace('#include <begin_vertex>','#include <begin_vertex>\nvBl=bl;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBake;varying vec3 vBl;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=vBl*uBake*diffuseColor.rgb;')};m.customProgramCacheKey=()=>'bk';return m}
// 바닥: 반복 무늬 × 큰 얼룩 그림, 그리고 촘촘한 빛 지도
export function floorMat(m,over,light,rect){m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uBake,uOv:{value:over},uLm:{value:light},uRc:{value:rect}});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vFl;uniform vec4 uRc;').replace('#include <begin_vertex>','#include <begin_vertex>\nvFl=(position.xz-uRc.xy)/uRc.zw;');s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uBake;uniform sampler2D uOv,uLm;varying vec2 vFl;').replace('#include <map_fragment>','#include <map_fragment>\nvec4 ov=texture2D(uOv,vFl);diffuseColor.rgb*=ov.rgb*1.65;').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=texture2D(uLm,vFl).rgb*1.6*uBake*diffuseColor.rgb;')};m.customProgramCacheKey=()=>'fl';return m}
// 사람: 서 있는 자리의 밝기를 받는 재질 (u.value를 매 프레임 바꾼다)
export function lit(m,u){m.onBeforeCompile=s=>{s.uniforms.uLit=u;s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uLit;').replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n{float h=dot(normal,${up})*.5+.5;reflectedLight.indirectDiffuse+=uLit*(.25+.95*h*h)*diffuseColor.rgb;}`)};m.customProgramCacheKey=()=>'lt';return m}

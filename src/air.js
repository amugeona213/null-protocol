// 공기: 떠다니는 먼지, 퍼지는 가스와 증기, 부서진 설비의 불꽃. 모두 점으로 그린다
import * as THREE from 'three';
import {CW,GW,ITEM,flow,cloudR} from './map.js';
const V3=THREE.Vector3,W=9,H=3.2;
/* 먼지: 카메라 둘레 9m 상자를 계속 되감아 쓰므로 걸으면 스쳐 지나간다. 정전 때는 손전등 빛줄기 안에서만 반짝인다 */
export function makeDust(n=520){const p=new Float32Array(n*3),r=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=Math.random()*W;p[i*3+1]=Math.random()*H;p[i*3+2]=Math.random()*W;r[i]=Math.random()}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('r',new THREE.BufferAttribute(r,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uC:{value:new V3()},uT:{value:0},uP:{value:1},uB:{value:0},uH:{value:600},uE:{value:1},uM:{value:1}},
  vertexShader:`attribute float r;uniform vec3 uC;uniform float uT,uP,uB,uH,uE,uM;varying float vA;
void main(){vec3 q=position+vec3(sin(uT*.21+r*40.)*.5+uT*.05*(r-.5),sin(uT*.13+r*70.)*.35-uT*.012*r,cos(uT*.17+r*55.)*.5);vec3 o=vec3(uC.x-${W/2}.,0.,uC.z-${W/2}.);q.xz=mod(q.xz-o.xz,${W}.)+o.xz;q.y=mod(q.y,${H});
vec4 v=viewMatrix*vec4(q,1.);float d=-v.z,L=length(v.xyz);gl_Position=projectionMatrix*v;
vec3 t=normalize(v.xyz-vec3(.22,-.18,0.));float cone=smoothstep(.8,.96,dot(t,vec3(-.035,-.1,-.994)))*uE,tw=.6+.4*sin(uT*(1.+r*2.)+r*90.);
vA=uM*(uP*.16+uB*cone*3.4/(1.+L*L*.3)+(1.-uP)*(1.-uB)*.2)*tw*smoothstep(.25,.7,d)*(1.-smoothstep(3.2,4.5,L));
gl_PointSize=vA<.01||d<.1?0.:clamp((.007+.013*r*r+uB*.009)*uH/d,1.2,16.);}`.replaceAll(`${W/2}.`,(W/2).toFixed(1)),
  fragmentShader:`varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(1.,.94,.82)*vA*(1.-smoothstep(.25,1.,d)),1.);}`});
 const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=5;return o}
/* 가스와 증기: 설비에서부터 문을 돌아 번져 나가는 뭉게구름 */
export const TINT={gas:[.42,.58,.12],steam:[.78,.82,.84],spore:[.62,.56,.34],cold:[.55,.68,.8]};
export function makeCloud(id){const k=ITEM[id].type,P=[],D=[],R=[];for(const [c,d] of flow(id)){const x=(c%GW+.5)*CW,z=(Math.floor(c/GW)+.5)*CW;for(let i=0;i<(d<5?2:1);i++){P.push(x+Math.random()*1.4-.7,k==='gas'?.35+Math.random()*1.2:.6+Math.random()*1.9,z+Math.random()*1.4-.7);D.push(d+Math.random());R.push(Math.random())}}
 const g=new THREE.BufferGeometry(),F=THREE.Float32BufferAttribute;g.setAttribute('position',new F(P,3));g.setAttribute('d',new F(D,1));g.setAttribute('r',new F(R,1));
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uR:{value:0},uT:{value:0},uH:{value:600},uK:{value:0},uL:{value:1},uC:{value:new V3(...TINT[k])}},
  vertexShader:`attribute float d,r;uniform float uR,uT,uH,uK;varying float vA,vR;void main(){vec3 p=position+vec3(sin(uT*.4+r*30.)*.35,sin(uT*.3+r*50.)*.18,cos(uT*.35+r*20.)*.35);vec4 v=viewMatrix*vec4(p,1.);float z=-v.z;gl_Position=projectionMatrix*v;vR=r*6.28+uT*.12*(r-.5);
vA=uK*clamp((uR-d)*.4,0.,1.)*smoothstep(.7,2.6,z)*(1.-smoothstep(16.,22.,z));gl_PointSize=vA<.01||z<.1?0.:min((2.3+r)*uH/z,900.);}`,
  fragmentShader:`uniform vec3 uC;uniform float uL;varying float vA,vR;void main(){vec2 q=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);q=vec2(q.x*c-q.y*s,q.x*s+q.y*c);float d=length(q)*2.+.16*sin(q.x*9.+vR*3.)+.13*sin(q.y*11.-vR*2.);float a=1.-smoothstep(.1,.95,d);if(a<.01)discard;gl_FragColor=vec4(uC*uL*(.75+.35*(.5-q.y)),a*vA*.34);}`});
 const o=new THREE.Points(g,m);o.frustumCulled=false;o.renderOrder=4;o.userData={id,k,t0:0,k1:1};return o}
/* 불꽃 */
function dot(){const n=32,d=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){const x=(i%n+.5)/n*2-1,y=(Math.floor(i/n)+.5)/n*2-1,a=Math.max(0,1-Math.hypot(x,y))**1.6*255;d.set([255,255,255,a],i*4)}const t=new THREE.DataTexture(d,n,n);t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t}
export function makeSparks(n=26){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3).fill(-99),3));
 const m=new THREE.PointsMaterial({color:'#ffc766',size:.028,map:dot(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),o=new THREE.Points(g,m);o.frustumCulled=false;o.visible=false;o.userData={v:new Float32Array(n*3),life:0,next:0};return o}
// at: 불꽃이 튀는 곳. 튀는 순간 true를 돌려준다
export function stepSparks(o,at,dt,now){const u=o.userData,p=o.geometry.attributes.position,a=p.array,n=a.length/3;let hit=false;if(at&&now>u.next){u.next=now+500+Math.random()*2600;u.life=.75;hit=true;for(let i=0;i<n;i++){a[i*3]=at.x;a[i*3+1]=at.y;a[i*3+2]=at.z;u.v[i*3]=(Math.random()-.5)*2.6+at.nx*1.2;u.v[i*3+1]=Math.random()*2.4;u.v[i*3+2]=(Math.random()-.5)*2.6+at.nz*1.2}}
 o.visible=u.life>0;if(!o.visible)return hit;u.life-=dt;o.material.opacity=Math.min(1,u.life*2.4);for(let i=0;i<n;i++){u.v[i*3+1]-=6*dt;for(let j=0;j<3;j++)a[i*3+j]+=u.v[i*3+j]*dt;if(a[i*3+1]<.02){a[i*3+1]=.02;u.v[i*3+1]*=-.3}}p.needsUpdate=true;return hit}

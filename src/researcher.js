// 연구원 모델: art/researcher.py(Blender)가 만든 모양·뼈대·그림을 읽어 온다
import * as THREE from 'three';
import RAW from './assets/researcher.bin';
import INFO from './assets/researcher.json';
import TC from './assets/researcher_c.webp';
import TN from './assets/researcher_n.webp';
import TO from './assets/researcher_o.webp';
const buf=RAW.buffer.slice(RAW.byteOffset,RAW.byteOffset+RAW.byteLength);
const BA=(a,n,q)=>new THREE.BufferAttribute(a,n,q);
function read(m,skin){let o=m.at||0;const take=(T,n)=>{const a=new T(buf,o,n);o+=a.byteLength+(-a.byteLength&3);return a};
 const g=new THREE.BufferGeometry(),q=take(Uint16Array,m.n*3),p=new Float32Array(m.n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/65535*m.sc+m.lo[i%3];
 g.setAttribute('position',BA(p,3));g.setAttribute('uv',BA(take(Uint16Array,m.n*2),2,true));g.setIndex(BA(take(Uint16Array,m.i),1));
 const N=take(Int8Array,m.n*3),n=new Float32Array(N.length);for(let i=0;i<n.length;i++)n[i]=N[i]/127;g.setAttribute('normal',BA(n,3));
 if(skin){g.setAttribute('skinIndex',BA(take(Uint8Array,m.n*4),4));g.setAttribute('skinWeight',BA(take(Uint8Array,m.n*4),4,true));const t=take(Uint8Array,m.n*2),f=new Float32Array(t.length);for(let i=0;i<f.length;i++)f[i]=t[i]/255;g.setAttribute('tm',BA(f,2))}
 return g}
const load=(u,srgb)=>{const t=new THREE.Texture(),i=new Image();if(srgb)t.colorSpace=THREE.SRGBColorSpace;i.onload=()=>{t.image=i;t.needsUpdate=true};i.src=u;return t};
let A;const assets=()=>A||(A={body:read(INFO.mesh,1),far:read(INFO.far,1),visor:read(INFO.visor),c:load(TC,1),n:load(TN),o:load(TO)});
// 서 있는 자리의 밝기(uLit)와 등이 있는 방향(uKey)을 받는 재질. 쇠와 유리에는 천장의 긴 등이 비친다.
// kind: 0 몸, 1 멀리 있는 몸(반사 없음), 2 얼굴 유리
function people(kind,U,D,o,tint){const m=new THREE.MeshPhongMaterial(o),body=kind<2,far=kind===1;m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uLit:U,uKey:D});if(body)Object.assign(s.uniforms,{uTint:{value:tint},uO:{value:assets().o}});
 if(body)s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 tm;varying vec2 vTm;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTm=tm;');
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec3 uLit,uKey;${body?'uniform vec3 uTint;uniform sampler2D uO;varying vec2 vTm;':''}`)
  .replace('#include <map_fragment>',`#include <map_fragment>\n${body?'diffuseColor.rgb*=mix(vec3(1.),uTint,vTm.x);vec3 orm=texture2D(uO,vMapUv).rgb;':'vec3 orm=vec3(1.,.08,0.);'}vec3 F0=mix(vec3(.04),diffuseColor.rgb,orm.b);`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>${body?'\ntotalEmissiveRadiance+=diffuseColor.rgb*vTm.y*1.1;':''}`)
  .replace('#include <lights_phong_fragment>','#include <lights_phong_fragment>\nfloat gl=1.-orm.g;material.diffuseColor*=1.-orm.b*.85;material.specularColor=F0;material.specularShininess=4.+90.*gl*gl;material.specularStrength=1.;')
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n{vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,kd=(viewMatrix*vec4(uKey,0.)).xyz;float h=dot(normal,up)*.5+.5,k=max(0.,dot(normal,kd)),nv=1.-max(0.,dot(normal,geometryViewDir)),r=nv*nv*nv;
reflectedLight.indirectDiffuse=(reflectedLight.indirectDiffuse+uLit*(.24+.46*h*h+.85*k+.3*r*(.35+h))*material.diffuseColor)*orm.r;
${far?'':`vec3 R=(vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz;float b=.05+orm.g*orm.g*1.6,e=.06+.16*max(0.,R.y);if(R.y>.08){vec2 q=R.xz/R.y;q*=q.y<0.?-1.:1.;e+=(1.-smoothstep(.75-b,.75+b,abs(q.x-1.1)))*(1.-smoothstep(.17-b,.17+b,abs(q.y-1.)))*(${body?'5.':'14.'}*.2/(.2+b));}
reflectedLight.indirectSpecular+=uLit*e*(F0+(1.-F0)*r*nv*gl*.6)*orm.r*${body?'1.2':'1.6'};`}}`)};m.customProgramCacheKey=()=>'pp'+kind;return m}
// 가장 가까운 몇 사람만 정밀한 몸으로 그린다: 스무 명이 모여도 느려지지 않게
const FAR=8,MOST=matchMedia('(pointer:coarse)').matches?4:6,WP=new THREE.Vector3();
export function pickDetail(list,cam){const L=[];for(const g of list){const u=g.userData;if(!u.lod||!g.visible)continue;g.getWorldPosition(WP);L.push([WP.distanceTo(cam)-(u.lod[0].visible?.7:0),u.lod])}
 L.sort((a,b)=>a[0]-b[0]).forEach(([d,l],i)=>{const n=i<MOST&&d<FAR;l[0].visible=n;l[1].visible=!n})}
const ID=INFO.order,B=INFO.bones,PAR={L2:'L',R2:'R',A2:'A',B2:'B'};
// b 아래에 뼈대와 몸을 붙이고, 움직일 뼈들을 돌려준다
export function buildResearcher(b,tint,glyph){const a=assets(),U={value:new THREE.Color(.5,.5,.5)},D={value:new THREE.Vector3(.2,1,.2)},J={};
 for(const k of ID){const o=J[k]=new THREE.Bone(),p=B[k]||[0,0,0],q=B[PAR[k]]||[0,0,0];o.position.set(p[0]-q[0],p[1]-q[1],p[2]-q[2]);(J[PAR[k]]||b).add(o)}
 b.updateMatrixWorld(true);const sk=new THREE.Skeleton(ID.map(k=>J[k])),lod=[];
 for(const far of [0,1]){const s=new THREE.SkinnedMesh(far?a.far:a.body,people(far,U,D,{map:a.c,...(far?{}:{normalMap:a.n})},tint));s.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.9);s.visible=!!far;b.add(s);lod.push(s);s.bind(sk,b.matrixWorld)}
 const g=people(2,U,D,{color:'#04070a',emissive:'#ffffff',emissiveMap:glyph}),scr=new THREE.Mesh(a.visor,g);scr.position.set(-B.H[0],-B.H[1],-B.H[2]);J.H.add(scr);
 return {...J,scr,U,D,lod,glass:v=>g.emissive.setScalar(v)}}

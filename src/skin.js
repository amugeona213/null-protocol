// 뼈대로 움직이는 모델의 공통 부분: art/kit.py가 만든 파일 읽기, 재질, 가까운 것만 정밀하게 그리기
import * as THREE from 'three';
const BA=(a,n,q)=>new THREE.BufferAttribute(a,n,q);
export const unpack=raw=>{const buf=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);return (m,skin)=>{let o=m.at||0;const take=(T,n)=>{const a=new T(buf,o,n);o+=a.byteLength+(-a.byteLength&3);return a};
 const g=new THREE.BufferGeometry(),q=take(Uint16Array,m.n*3),p=new Float32Array(m.n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/65535*m.sc+m.lo[i%3];
 g.setAttribute('position',BA(p,3));g.setAttribute('uv',BA(take(Uint16Array,m.n*2),2,true));g.setIndex(BA(take(Uint16Array,m.i),1));
 const N=take(Int8Array,m.n*3),n=new Float32Array(N.length);for(let i=0;i<n.length;i++)n[i]=N[i]/127;g.setAttribute('normal',BA(n,3));
 if(skin&&skin!=='tm'){g.setAttribute('skinIndex',BA(take(Uint8Array,m.n*4),4));g.setAttribute('skinWeight',BA(take(Uint8Array,m.n*4),4,true))}if(skin){const t=take(Uint8Array,m.n*2),f=new Float32Array(t.length);for(let i=0;i<f.length;i++)f[i]=t[i]/255;g.setAttribute('tm',BA(f,2))}
 return g}};
const COARSE=matchMedia('(pointer:coarse)').matches;
// 휴대폰·패드에서는 큰 그림을 줄여 메모리를 아낀다
export const load=(u,srgb,cap=1e4)=>{const t=new THREE.Texture(),i=new Image();if(srgb)t.colorSpace=THREE.SRGBColorSpace;i.onload=()=>{if(COARSE&&i.width>cap){const c=document.createElement('canvas');c.width=c.height=cap;c.getContext('2d').drawImage(i,0,0,cap,cap);t.image=c}else t.image=i;t.needsUpdate=true};i.src=u;return t};
// 서 있는 자리의 밝기(U)와 등이 있는 방향(D)을 받는 재질. 쇠와 유리와 젖은 살에는 천장의 긴 등이 비친다.
// kind: body 몸, far 멀리 있는 몸(반사 없음), glass 얼굴 유리, wet/wetfar 젖은 살(x.uT 시간에 따라 꿈틀거리고, x.uIce만큼 언다)
export function skin(kind,U,D,o,x={}){const m=new THREE.MeshPhongMaterial(o),body=kind!=='glass',far=kind.endsWith('far'),wet=kind.startsWith('wet');m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uLit:U,uKey:D},x);
 if(body)s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>\nattribute vec2 tm;varying vec2 vTm;${wet?'uniform float uT,uIce;':''}`).replace('#include <begin_vertex>',`#include <begin_vertex>\nvTm=tm;${wet?'transformed+=normal*tm.x*(1.-uIce)*.011*(sin(position.y*13.-uT*2.6+position.x*9.)+.6*sin(position.y*29.+position.z*21.+uT*3.7));':''}`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform vec3 uLit,uKey;${body?`uniform sampler2D uO;varying vec2 vTm;${wet?'uniform float uIce;':'uniform vec3 uTint;'}`:''}`)
  .replace('#include <map_fragment>',`#include <map_fragment>\n${body?`${wet?'':'diffuseColor.rgb*=mix(vec3(1.),uTint,vTm.x);'}vec3 orm=texture2D(uO,vMapUv).rgb;`:'vec3 orm=vec3(1.,.08,0.);'}
${wet?'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.8+vec3(.09,.17,.21)*orm.r*orm.r+vec3(.2,.27,.29)*smoothstep(.35,.8,orm.g),uIce);orm.g=mix(orm.g,.3,uIce);':''}vec3 F0=mix(vec3(${wet?'.075':'.04'}),diffuseColor.rgb,orm.b);`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>${body?`\ntotalEmissiveRadiance+=diffuseColor.rgb*vTm.y*1.1${wet?'*(1.-uIce)':''};`:''}`)
  .replace('#include <lights_phong_fragment>','#include <lights_phong_fragment>\nfloat gl=1.-orm.g;material.diffuseColor*=1.-orm.b*.85;material.specularColor=F0;material.specularShininess=4.+90.*gl*gl;material.specularStrength=1.;')
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>\n{vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,kd=(viewMatrix*vec4(uKey,0.)).xyz;float h=dot(normal,up)*.5+.5,k=max(0.,dot(normal,kd)),nv=1.-max(0.,dot(normal,geometryViewDir)),r=nv*nv*nv;
reflectedLight.indirectDiffuse=(reflectedLight.indirectDiffuse+uLit*(.24+.46*h*h+.85*k+.3*r*(.35+h))*material.diffuseColor)*orm.r;
${far?'':`vec3 R=(vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz;float b=.05+orm.g*orm.g*1.6,e=.06+.16*max(0.,R.y);if(R.y>.08){vec2 q=R.xz/R.y;q*=q.y<0.?-1.:1.;e+=(1.-smoothstep(.75-b,.75+b,abs(q.x-1.1)))*(1.-smoothstep(.17-b,.17+b,abs(q.y-1.)))*(${body?'5.':'14.'}*.2/(.2+b));}
reflectedLight.indirectSpecular+=uLit*e*(F0+(1.-F0)*r*nv*gl*.6)*orm.r*${body?'1.2':'1.6'};`}}`)};m.customProgramCacheKey=()=>'pp'+kind;return m}
// 가장 가까운 몇만 정밀한 몸으로 그린다: 스무 명이 모여도 느려지지 않게
const FAR=8,MOST=COARSE?4:6,WP=new THREE.Vector3();
export function pickDetail(list,cam){const L=[];for(const g of list){const u=g.userData;if(!u.lod||!g.visible)continue;g.getWorldPosition(WP);L.push([WP.distanceTo(cam)-(u.lod[0].visible?.7:0),u.lod])}
 L.sort((a,b)=>a[0]-b[0]).forEach(([d,l],i)=>{const n=i<MOST&&d<FAR;l[0].visible=n;l[1].visible=!n})}
// b 아래에 뼈대와 몸 두 벌(정밀한 것, 가벼운 것)을 붙인다
export function rig(b,order,bones,par,geos,mats,rad=1.9,y=.9){const J={};for(const k of order){const o=J[k]=new THREE.Bone(),p=bones[k]||[0,0,0],q=bones[par[k]]||[0,0,0];o.position.set(p[0]-q[0],p[1]-q[1],p[2]-q[2]);(J[par[k]]||b).add(o)}
 b.updateMatrixWorld(true);const sk=new THREE.Skeleton(order.map(k=>J[k]));
 const lod=geos.map((g,i)=>{const s=new THREE.SkinnedMesh(g,mats[i]);s.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,y,0),rad);s.visible=!!i;b.add(s);s.bind(sk,b.matrixWorld);return s});return {J,lod}}

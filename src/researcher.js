// 연구원 모델: art/researcher.py(Blender)가 만든 모양·뼈대·그림
import * as THREE from 'three';
import RAW from './assets/researcher.bin';
import INFO from './assets/researcher.json';
import TC from './assets/researcher_c.webp';
import TN from './assets/researcher_n.webp';
import TO from './assets/researcher_o.webp';
import {unpack,load,skin,rig} from './skin.js';
let A;const assets=()=>{if(A)return A;const read=unpack(RAW);return A={body:read(INFO.mesh,1),far:read(INFO.far,1),visor:read(INFO.visor),c:load(TC,1),n:load(TN),o:load(TO)}};
const B=INFO.bones,PAR={L2:'L',R2:'R',A2:'A',B2:'B'};
export function buildResearcher(b,tint,glyph){const a=assets(),U={value:new THREE.Color(.5,.5,.5)},D={value:new THREE.Vector3(.2,1,.2)},x={uTint:{value:tint},uO:{value:a.o}};
 const {J,lod}=rig(b,INFO.order,B,PAR,[a.body,a.far],[skin('body',U,D,{map:a.c,normalMap:a.n},x),skin('far',U,D,{map:a.c},x)]);
 const g=skin('glass',U,D,{color:'#04070a',emissive:'#ffffff',emissiveMap:glyph}),scr=new THREE.Mesh(a.visor,g);scr.position.set(-B.H[0],-B.H[1],-B.H[2]);J.H.add(scr);
 return {...J,scr,U,D,lod,glass:v=>g.emissive.setScalar(v)}}

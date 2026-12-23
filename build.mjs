// 소스(src/)를 index.html 한 파일로 묶는다: npm install && npm run build
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const old=process.argv.includes('classic'),dir=old?'classic/src':'src'; // node build.mjs classic: 예전 규칙
const r=await build({entryPoints:[dir+'/main.js'],bundle:true,format:'esm',minify:true,write:false,target:['es2021','safari15','chrome90'],legalComments:'none',loader:{'.bin':'binary','.mp3':'binary','.webp':'dataurl'},charset:'utf8'});
const js=r.outputFiles[0].text.replaceAll('</script','<\\/script');
const css=(await build({stdin:{contents:readFileSync(dir+'/style.css','utf8')+(old?'':readFileSync(dir+'/ui.css','utf8')),loader:'css'},minify:true,write:false,charset:'utf8'})).outputFiles[0].text;
const lic='/*! NULL PROTOCOL. three.js (c) 2010-2026 three.js authors, MIT. Trystero (c) Dan Motzenbecker, MIT. https://github.com/mrdoob/three.js https://github.com/dmotz/trystero Music instruments: VSCO 2 Community Edition (Versilian Studios), CC0. */\n';
const out=readFileSync(dir+'/index.tmpl.html','utf8').replace('/*CSS*/',()=>css).replace('/*JS*/',()=>lic+js);
writeFileSync(old?'classic.html':'index.html',out);console.log(dir,(out.length/1024).toFixed(0)+' KB');

// 소스(src/)를 index.html 한 파일로 묶는다: npm install && npm run build
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const r=await build({entryPoints:['src/main.js'],bundle:true,format:'esm',minify:true,write:false,target:['es2021','safari15','chrome90'],legalComments:'none',charset:'utf8'});
const js=r.outputFiles[0].text.replaceAll('</script','<\\/script');
const css=(await build({stdin:{contents:readFileSync('src/style.css','utf8'),loader:'css'},minify:true,write:false,charset:'utf8'})).outputFiles[0].text;
const lic='/*! NULL PROTOCOL. three.js (c) 2010-2026 three.js authors, MIT. Trystero (c) Dan Motzenbecker, MIT. https://github.com/mrdoob/three.js https://github.com/dmotz/trystero */\n';
const out=readFileSync('src/index.tmpl.html','utf8').replace('/*CSS*/',()=>css).replace('/*JS*/',()=>lic+js);
writeFileSync(process.argv[2]||'index.html',out);console.log('index.html',(out.length/1024).toFixed(0)+' KB');

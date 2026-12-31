// Before publishing: takes out of a built game the full-size models that have a packed copy. The game only falls back to them in a browser
// without WebAssembly, and they would put the site over GitHub Pages' size.   node scripts/prune-web.mjs dist
import fs from 'node:fs';import path from 'node:path';
const dir=path.join(process.argv[2]||'dist','assets'),files=fs.readdirSync(dir,{recursive:true}).map(f=>f.split(path.sep).join('/')).filter(f=>f.endsWith('.glb'));
const packed=new Set(files.filter(f=>!f.includes('/')).map(f=>f.match(/^(.+)-[\w-]{8}\.glb$/)?.[1]).filter(Boolean)),lite=new Set(files.filter(f=>f.startsWith('corridor/')).map(f=>f.slice(9)));
let saved=0;for(const f of files){const name=path.basename(f,'.glb');if(f.startsWith('corridor/')||/-[\w-]{8}\.glb$/.test(f)&&packed.has(f.match(/^(.+)-[\w-]{8}\.glb$/)?.[1])&&!f.includes('/'))continue;
 if(packed.has(name)||lite.has(path.basename(f))){const p=path.join(dir,f);saved+=fs.statSync(p).size;fs.rmSync(p);console.log(f);}}
console.log((saved/1048576).toFixed(0)+' MB taken out');

// One hash over everything the finished world is built from: a bake or a build from other sources is out of date.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
export function sourceHash(){
 const h=createHash('sha256');
 for(const dir of ['src','public/street','public/lots','public/hk-modern','public/assets','public/trees','index.html','vite.config.js','package.json']){
  const top=path.join(root,dir),files=fs.statSync(top).isDirectory()?fs.readdirSync(top,{recursive:true}).sort().map(f=>path.join(top,f)):[top];
  for(const f of files){const st=fs.statSync(f);if(st.isDirectory()||/checks\/|\.DS_Store/.test(f))continue;h.update(path.relative(root,f));h.update(st.size>2e6?String(st.size):fs.readFileSync(f));}
 }
 return h.digest('hex').slice(0,16);
}

import {startupModelBuild} from './scripts/startup-model-build.js';
import { defineConfig } from 'vite';
import fs from 'fs';
import path from 'path';
import {sourceHash} from './scripts/source-hash.mjs';

// Dev-only endpoints for the editors: save the data file, list and upload .glb models.
// The map editor (editor.html; street.html redirects to it) uses both: /__lots (public/lots/lots.json, public/lots/models) and /__street (public/street/furniture.json incl. drawn streets and hills, public/street/models).
function endpoints(route,dir,file,valid){const root=path.resolve(dir);return server=>server.middlewares.use(route,(req,res)=>{
 const send=(code,body)=>{res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
 const body=()=>new Promise(r=>{const c=[];req.on('data',d=>c.push(d));req.on('end',()=>r(Buffer.concat(c)));});
 const models=path.join(root,'models');
 if(req.method==='GET'&&req.url==='/models')return send(200,fs.existsSync(models)?fs.readdirSync(models).filter(f=>/\.(glb|gltf)$/i.test(f)).sort():[]);
 if(req.method==='POST'&&req.url==='/save')return body().then(b=>{const data=JSON.parse(b);if(!valid(data))return send(400,{error:'invalid data'});
  fs.writeFileSync(path.join(root,file),JSON.stringify(data,null,0).replace(/\{"id"/g,'\n{"id"'));send(200,{ok:true});}).catch(e=>send(400,{error:e.message}));
 const upload=req.method==='POST'&&req.url.match(/^\/models\/([\w .()%-]+\.glb)$/i);
 if(upload)return body().then(b=>{const name=path.basename(decodeURIComponent(upload[1]));if(!/^[\w .()-]+\.glb$/i.test(name))return send(400,{error:'bad name'});fs.mkdirSync(models,{recursive:true});fs.writeFileSync(path.join(models,name),b);send(200,{name});});
 send(404,{error:'unknown'});});}
const editors={name:'editors',configureServer(server){
 endpoints('/__lots','public/lots','lots.json',d=>Array.isArray(d.lots))(server);
 endpoints('/__street','public/street','furniture.json',d=>Array.isArray(d.items)&&Array.isArray(d.runs))(server);}};

const reviewData={name:'landsd-review-data',configureServer:serveReviewData,configurePreviewServer:serveReviewData};
function serveReviewData(server){
 const folder=path.resolve('../landsd-pilot/review');
 server.middlewares.use('/landsd-review-data',(req,res,next)=>{
  if(req.method!=='GET'&&req.method!=='HEAD')return next();
  const file=req.url?.split('?')[0].slice(1);
  if(!/^(?:index\.json|(?:sgmts-city|overview)\.glb|[0-9]-[ns][ew]-[0-9]+[abcd]\.glb)$/.test(file??''))return next();
  const src=path.join(folder,file);
  const stat=fs.statSync(src,{throwIfNoEntry:false});
  if(!stat?.isFile()){res.statusCode=404;res.end('Review asset not ready');return;}
  res.setHeader('Content-Type',file.endsWith('.json')?'application/json':'model/gltf-binary');
  res.setHeader('Content-Length',stat.size);
  if(req.method==='HEAD'){res.end();return;}
  fs.createReadStream(src).pipe(res);
 });
}

// ponytail: relative base so the build works from any path (GitHub Pages project URL, file server, local folder).
export default defineConfig(({command}) => ({
  base: './',
  define: { __SOURCES__: JSON.stringify(command==='build'?sourceHash():'') },
  plugins: [editors,reviewData,startupModelBuild()],
  build: { rollupOptions: { input: { main: 'index.html', editor: 'editor.html', comparison: 'comparison.html', street: 'street.html', landsd: 'landsd-review.html' } } },
}));

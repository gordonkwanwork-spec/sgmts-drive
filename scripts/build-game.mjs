// Builds the game that Start Game.command serves: bundles it into dist/, then runs it once in a hidden browser to record the slow
// start-up results (src/baked.js). `--if-stale` does nothing when dist/ already matches the sources.   node scripts/build-game.mjs
import {createRequire} from 'node:module';import os from 'node:os';import fs from 'node:fs';import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {build,preview} from 'vite';
import {sourceHash} from './source-hash.mjs';
const root=path.resolve(import.meta.dirname,'..'),dist=path.join(root,'dist'),hash=sourceHash(),stamp=path.join(dist,'built.json');
process.chdir(root);
const built=()=>{try{return JSON.parse(fs.readFileSync(stamp));}catch{return {};}};
if(process.argv.includes('--if-stale')&&built().sources===hash){console.log('Game is up to date.');process.exit(0);}
console.log('Preparing the game (about half a minute, only after a change)…');
await build({root,logLevel:'error',build:{copyPublicDir:false}});
// Clones on the same disk: the 440 MB of assets take no extra space.
execFileSync('cp',[...(process.platform==='darwin'?['-c']:[]),'-R',path.join(root,'public')+'/.',dist]);
let baked=false;
try{
 const {chromium}=createRequire(os.homedir()+'/.npm-global/lib/node_modules/@playwright/cli/package.json')('playwright-core');
 const server=await preview({root,logLevel:'error',preview:{port:5239,strictPort:true,host:'127.0.0.1'}});
 const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:640,height:360}});
 await page.goto('http://127.0.0.1:5239/?bake');await page.waitForFunction(()=>window.__bake,null,{timeout:120000});
 const {json,bin}=await page.evaluate(()=>{const b=window.__bake.bin;let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return {json:window.__bake.json,bin:btoa(s)};});
 fs.mkdirSync(path.join(dist,'baked'),{recursive:true});
 fs.writeFileSync(path.join(dist,'baked/startup.json'),json);fs.writeFileSync(path.join(dist,'baked/startup.bin'),Buffer.from(bin,'base64'));
 await browser.close();await new Promise(r=>server.httpServer.close(r));baked=true;
 console.log('Start-up results: '+(json.length/1e6).toFixed(1)+' MB + '+(bin.length*.75/1e6).toFixed(1)+' MB');
}catch(e){console.warn('Start-up results not recorded; the game still runs, it only starts more slowly.\n'+e.message);}
fs.writeFileSync(stamp,JSON.stringify({sources:hash,baked}));
process.exit(0);

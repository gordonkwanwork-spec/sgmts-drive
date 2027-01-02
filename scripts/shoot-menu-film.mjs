// Shoots public/film/menu.mp4 and menu.jpg: the menu's own camera shots, frame by frame, from the running game. Run again after the
// city's look changes, then rebuild. Shots change every 7 s: shoot, look at the frames, then cut the seconds you like.
//   node scripts/shoot-menu-film.mjs http://localhost:5232/ 35      → prints the frame folder
//   node scripts/shoot-menu-film.mjs --cut <folder> 14-26
import {createRequire} from 'node:module';import os from 'node:os';import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
const {chromium}=createRequire(os.homedir()+'/.npm-global/lib/node_modules/@playwright/cli/package.json')('playwright-core');
const cut=process.argv[2]==='--cut'?process.argv[4]:null,url=process.argv[2]||'http://localhost:5232/',seconds=+(process.argv[3]||35),fps=30,frames=cut?process.argv[3]:fs.mkdtempSync(path.join(os.tmpdir(),'menu-film-')),out=path.resolve(import.meta.dirname,'../public/film');
if(!cut){
const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--ignore-gpu-blocklist']}),page=await browser.newPage({viewport:{width:1280,height:720}});
// The game's frame callback is held back and driven by a clock of exactly 1/30 s a frame.
await page.addInitScript(()=>{const real=window.requestAnimationFrame.bind(window);window.__held=[];window.__film=false;window.requestAnimationFrame=f=>window.__film?(window.__held.push(f),0):real(f);});
await page.goto(url);await page.waitForFunction(()=>window.__sgmts?.ready,null,{timeout:120000});await page.waitForTimeout(2500);
await page.evaluate(()=>{window.__film=true;});await page.waitForFunction(()=>window.__held.length>0,null,{polling:50});
const total=Math.round(seconds*fps);
for(let i=0;i<total;i+=15){
 const shots=await page.evaluate(async([n])=>{const c=document.querySelector('#viewport canvas'),list=[];window.__clock??=performance.now();
  for(let i=0;i<n;i++){const held=window.__held.splice(0);window.__clock+=1000/30;for(const f of held)f(window.__clock);list.push(c.toDataURL('image/jpeg',.93).slice(23));}return list;},[Math.min(15,total-i)]);
 shots.forEach((b,k)=>fs.writeFileSync(path.join(frames,String(i+k).padStart(5,'0')+'.jpg'),Buffer.from(b,'base64')));
}
await browser.close();
}
// The chosen seconds, with the last one melting into the first so the loop has no seam.
if(cut){
 const [from,to]=cut.split('-').map(Number),L=to-from-1;fs.mkdirSync(out,{recursive:true});
 execFileSync('ffmpeg',['-loglevel','error','-y','-framerate',''+fps,'-start_number',''+from*fps,'-i',path.join(frames,'%05d.jpg'),'-frames:v',''+(L*fps),'-filter_complex',`[0]trim=0:${to-from},split[a][b];[a]trim=1:${to-from},setpts=PTS-STARTPTS[main];[b]trim=0:1,setpts=PTS-STARTPTS[head];[main][head]xfade=fade:duration=1:offset=${L-1},format=yuv420p`,'-c:v','libx264','-crf','31','-preset','slow','-movflags','+faststart',path.join(out,'menu.mp4')]);
 execFileSync('ffmpeg',['-loglevel','error','-y','-i',path.join(out,'menu.mp4'),'-frames:v','1','-q:v','4',path.join(out,'menu.jpg')]);
}else console.log(frames);

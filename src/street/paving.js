// Sandbox bonds and recessed sand joints, fitted to City's five-metre UV grid.
import * as T from 'three';
import {PATTERNS,blocks} from './sandbox/paving-patterns.js';

const cache=new Map();
const noise=(x,z)=>{
 const n=Math.sin(x*127.1+z*311.7)*43758.5453;
 return n-Math.floor(n);
};

export function streetPaving(kind='red'){
 if(cache.has(kind))return cache.get(kind);
 const p=PATTERNS[kind==='grey'?'stretcher':kind==='buff'?'basket':'herringbone45'];
 const base=kind==='buff'?[170,151,118]:p.base;
 const c=document.createElement('canvas'),metres=5;
 c.width=c.height=1024;
 const x=c.getContext('2d');
 // Opaque street materials use alpha for joint depth (corridor-surfaces.js).
 // At night the additive light overlay also picks up less light in the joints.
 x.fillStyle='rgba(119,114,105,.32)';
 x.fillRect(0,0,c.width,c.height);
 x.scale(c.width/metres,c.height/metres);
 for(const b of blocks(p,metres,metres)){
  const f=.94+noise(b.x,b.z)*.12;
  const w=b.hw*2-p.joint,h=b.hh*2-p.joint;
  x.save();
  x.translate(b.x,b.z);
  x.rotate(b.rot);
  x.fillStyle='rgb('+base.map(v=>Math.floor(v*f)).join(',')+')';
  x.fillRect(-w/2,-h/2,w,h);
  x.strokeStyle='rgba(35,28,24,.10)';
  x.lineWidth=.002;
  x.strokeRect(-w/2+.001,-h/2+.001,w-.002,h-.002);
  x.restore();
 }
 const t=new T.CanvasTexture(c);
 t.colorSpace=T.SRGBColorSpace;
 t.wrapS=t.wrapT=T.RepeatWrapping;
 t.anisotropy=8;
 cache.set(kind,t);
 return t;
}

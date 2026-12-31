// People on one platform: they walk in from its ends, wait by the doors, let others off first, walk aboard, and walk away. Nobody runs, and nobody
// comes or goes in front of the player's eyes. Plain numbers only; experience.js moves the figures. Checked by src/checks/station-crowd.test.js.
export const WALK=1.25,QUEUE=.95,CLEAR=2.4;// metres a second; seconds between two people at a door; head start for those getting off

// line(q,lane): the point q metres along, lane 0 where people wait, 1 a step further back where they walk. ends: the two q's people come from.
// doors: q of each door of a tram that has stopped here.
export function createPlatformCrowd(count,{line,ends,doors},random=Math.random){
 const near=[1,-1,1.95,-1.95,2.9,-2.9],spot=i=>doors[i%doors.length]+near[Math.floor(i/doors.length)%near.length],people=[];
 const put=(p,at)=>Object.assign(p,{x:at.x,y:at.y,z:at.z});
 const face=(p,at)=>{const dx=at.x-p.x,dz=at.z-p.z;if(dx*dx+dz*dz>1e-6)p.heading=Math.atan2(-dx,-dz);};
 const go=(p,state,path,delay=0)=>Object.assign(p,{state,path,delay});
 const away=p=>go(p,'away',[],4+random()*26);
 const toSpot=p=>go(p,'arriving',[line(p.q,1),line(p.q,0)]);
 for(let i=0;i<count;i++){const p={q:spot(i),state:'waiting',path:[],delay:0,moved:0,heading:0,x:0,y:0,z:0};people.push(p);put(p,line(p.q,0));if(i%4===3)away(p);}
 let open=false;
 function opened(tram,left){
  const queue=tram.doors.map(()=>0),nearest=p=>tram.doors.reduce((b,d,i)=>Math.hypot(d.x-p.x,d.z-p.z)<Math.hypot(tram.doors[b].x-p.x,tram.doors[b].z-p.z)?i:b,0);
  const off=people.filter(p=>p.state==='away').slice(0,1+Math.floor(random()*3)),used=new Set();
  for(const p of off){let i=Math.floor(random()*tram.doors.length);while(used.has(i)&&used.size<tram.doors.length)i=(i+1)%tram.doors.length;used.add(i);const d=tram.doors[i];put(p,d.inside);go(p,'leaving',[d,line(d.q,1),line(ends[random()<.5?0:1],1)],.3+random()*.7);}
  for(const [p,i] of people.filter(p=>p.state==='waiting'||p.state==='arriving').map(p=>[p,nearest(p)]).sort((a,b)=>Math.hypot(tram.doors[a[1]].x-a[0].x,tram.doors[a[1]].z-a[0].z)-Math.hypot(tram.doors[b[1]].x-b[0].x,tram.doors[b[1]].z-b[0].z))){
   const d=tram.doors[i],delay=(used.has(i)?CLEAR:.4)+queue[i]*QUEUE,far=Math.hypot(d.x-p.x,d.z-p.z);
   if(delay+far*1.35/WALK>left)continue;// would have to run: takes the next one
   queue[i]++;go(p,'boarding',[...(far>2.6?[line(d.q,0)]:[]),d,d.inside],delay);}
 }
 function shut(){for(const p of people)if(p.state==='boarding'){if(p.path.length<2)away(p);else toSpot(p);}else if(p.state==='leaving'&&p.path.length>2)away(p);}
 const shown=p=>p.state!=='away'&&!(p.state==='leaving'&&p.path.length>2&&p.delay>0);
 // Somebody close in front: hold back a moment. Not for ever, or two could wait for each other.
 const blocked=(p,to)=>{const dx=to.x-p.x,dz=to.z-p.z,d=Math.hypot(dx,dz)||1;return people.some(o=>{if(o===p||!shown(o))return false;const x=o.x-p.x,z=o.z-p.z,far=Math.hypot(x,z);return far<.72&&(x*dx+z*dz)/d>far*.35;});};
 function walk(p,dt){
  let step=WALK*dt;p.moved=0;if(!p.path.length)return;
  if(blocked(p,p.path[0])&&(p.held=(p.held||0)+dt)<1.6)return;if(p.held>2.6)p.held=0;else if(p.held>=1.6)p.held+=dt;
  while(step>0&&p.path.length){const to=p.path[0],dx=to.x-p.x,dy=to.y-p.y,dz=to.z-p.z,d=Math.hypot(dx,dz);if(d>.02)face(p,to);
   if(d<=step){put(p,to);p.path.shift();step-=d;p.moved+=d;}else{p.x+=dx/d*step;p.z+=dz/d*step;p.y+=dy*step/d;p.moved+=step;step=0;}}
 }
 // tram: null, or {open, left, doors:[{x,y,z,q,inside:{x,y,z}}]}; left: seconds until its doors close. seen(point): is the player looking there?
 function step(dt,tram,seen=()=>false){
  if(!!tram?.open!==open){open=!open;if(open)opened(tram,tram.left);else shut();}
  let here=people.filter(p=>p.state!=='away').length;
  for(const p of people){p.moved=0;
   if(p.state==='waiting'){face(p,line(p.q,-1));continue;}
   if((p.delay-=dt)>0)continue;
   if(p.state==='away'){if(open||here>=Math.ceil(count*.8))continue;const end=ends.findIndex(q=>!seen(line(q,1)));if(end<0)continue;put(p,line(ends[end],1));toSpot(p);here++;continue;}
   walk(p,dt);if(p.path.length)continue;
   if(p.state==='arriving')p.state='waiting';else if(p.state==='boarding')away(p);else if(!seen(p))away(p);// at the end of the platform, and still watched: stands there
  }
 }
 return {people,step,shown};
}

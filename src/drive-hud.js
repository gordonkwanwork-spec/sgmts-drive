// The driving interface, after console games: a few things are always there (line map, speed, Go, Stop, Camera, Menu, Hide) and every other button
// turns up only where it is of use. hudActions() decides; the rest draws.
export const ARRIVE=300,LEAVE=250,FORK=90;// metres: the board and the spoken "next station" start at 300; a stop can only be skipped before its fork

// f: {driving, crashed, stopped, doorsOpen, phase, d (to the stop mark), toStop (to the station's middle), terminus, behind (since the last stop),
//     depotAhead (to the depot fork, or null), sideRoad, cabReady, inDepot, fast, passing}
export function hudActions(f){
 if(!f.driving)return [];
 if(f.crashed)return ['recover'];
 const out=[],at=f.stopped&&f.phase!=='terminus'&&!f.inDepot&&Math.abs(f.d)<=60;
 if(at||f.doorsOpen)out.push('doors');
 if(f.inDepot&&f.stopped&&!f.doorsOpen)out.push('depot-left','depot-right');
 else if(f.cabReady&&f.stopped&&!f.doorsOpen)out.push('cab');
 if(f.sideRoad||f.depotAhead!==null&&f.depotAhead>=0&&f.depotAhead<=400)out.push('depot');
 if(f.phase==='approach'&&!f.terminus&&!f.inDepot&&!f.doorsOpen&&f.toStop>=FORK&&f.toStop<=ARRIVE+100)out.push('express');
 const leaving=f.phase==='approach'&&!f.doorsOpen&&!f.inDepot&&f.behind>=-80&&f.behind<=LEAVE&&f.d>150;
 if(leaving||f.ownHands&&f.phase!=='terminus')out.push('cruise');// driving by hand: a way back to the computer, all along
 if(leaving||f.fast)out.push('ff');// once on, it stays within reach until it is off
 return out;
}
// The station board: from 300 m before a stop until the doors are shut again, and while running through a skipped one.
export const boardShown=f=>!!f.driving&&!f.crashed&&(f.inDepot||f.sideRoad||f.passing||f.phase==='boarding'||f.phase==='departure'||f.phase==='approach'&&f.d<=ARRIVE&&f.d>-45);

// Where the tram is on the line, in stations: 2.5 is halfway from the third to the fourth. marks: each station's stop mark, in order.
export function linePlace(s,marks){
 if(s<=marks[0])return 0;
 for(let i=1;i<marks.length;i++)if(s<=marks[i])return i-1+(s-marks[i-1])/(marks[i]-marks[i-1]);
 return marks.length-1;
}

const ICON=(d,fill)=>`<svg viewBox="0 0 24 24" aria-hidden="true" ${fill?'fill="currentColor"':'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
export const ICONS={
 menu:ICON('<path d="M4 7h16M4 12h16M4 17h16"/>'),
 hide:ICON('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),
 show:ICON('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><path d="M4 20L20 4"/>'),
 camera:ICON('<path d="M3.5 7.5h3.8L9 5h6l1.700 2.500h3.800v11.500h-17z"/><circle cx="12" cy="13" r="3.600"/>'),
 go:ICON('<path d="M8 5.500l11 6.500-11 6.500z"/>',true),stop:ICON('<rect x="6.500" y="6.500" width="11" height="11" rx="1.500"/>',true),
 doors:ICON('<path d="M4 4h16v16H4zM12 4v16M9 11v2M15 11v2"/>'),
 express:ICON('<path d="M5 6l7 6-7 6zM12 6l7 6-7 6zM20 6v12"/>'),
 cruise:ICON('<path d="M5.500 18a9 9 0 1 1 13 0M12 13l4-4.500"/><circle cx="12" cy="13" r="1.400"/>'),
 ff:ICON('<path d="M4 6l8 6-8 6zM12 6l8 6-8 6z"/>',true),
 depot:ICON('<path d="M3.500 11L12 5l8.500 6v8.500h-17zM8 19.500V13h8v6.500"/>'),
 cab:ICON('<path d="M4 9h14l-3.500-3.500M20 15H6l3.500 3.500"/>'),
 'depot-left':ICON('<path d="M19 19v-6a4 4 0 0 0-4-4H5l4-4M5 9l4 4"/>'),'depot-right':ICON('<path d="M5 19v-6a4 4 0 0 1 4-4h10l-4-4M19 9l-4 4"/>'),
 recover:ICON('<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 4v4h-4"/>')};
const LABEL={doors:['車門','Doors'],express:['不停站','Skip'],cruise:['巡航','Cruise'],ff:['快轉','Fast'],depot:['車廠','Depot'],cab:['換駕駛室','Change cab'],'depot-left':['左出 · 產業園','Exit left'],'depot-right':['右出 · 泥圍','Exit right'],recover:['返回道路','Recover']};
export const roundButton=(attrs,icon,label,small='')=>`<button type="button" ${attrs} class="hb" aria-label="${label}">${ICONS[icon]}${small?`<small>${small}</small>`:''}</button>`;
export const ACTION_ROW=Object.entries(LABEL).map(([k,[zh,en]])=>`<button type="button" class="act" data-action="${k}" aria-label="${en} ${zh}" hidden>${ICONS[k]}<span><b>${en}</b><small>${zh}</small></span></button>`).join('');

// Time of day and play type, drawn in one hand.
const SUN='<circle cx="12" cy="12" r="4"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>',CLOUD='<path d="M7 14.500a3.700 3.700 0 0 1 .3-7.400 5 5 0 0 1 9.500 1.200 3.200 3.200 0 0 1 .2 6.200z"/>';
export const PICK={morning:ICON(SUN),sunset:ICON('<path d="M7.500 15a4.500 4.500 0 0 1 9 0M3 15h2M19 15h2M12 5.500V8M5.800 8.800l1.500 1.500M18.200 8.800l-1.500 1.500M4 18.500h16"/>'),rain:ICON(CLOUD+'<path d="M8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3"/>'),night:ICON('<path d="M19.500 14.200A8 8 0 0 1 9.800 4.500a8 8 0 1 0 9.700 9.700z"/>'),
 nightrain:ICON('<path d="M14.800 3.200a3.600 3.600 0 0 0 5 5M7 15.500a3.500 3.500 0 0 1 .3-7 4.800 4.800 0 0 1 9 1.200 3 3 0 0 1 .2 5.800z"/><path d="M8.500 18l-.800 2.500M12.500 18l-.800 2.500M16.500 18l-.800 2.500"/>'),
 service:ICON('<rect x="6" y="4" width="12" height="13.500" rx="2.500"/><path d="M6 11.500h12M9 20.500l1.500-3M15 20.500l-1.500-3M9 14.500h.1M15 14.500h.1"/>'),passenger:ICON('<circle cx="12" cy="7.500" r="3.500"/><path d="M5 20a7 7 0 0 1 14 0"/>'),free:ICON('<circle cx="12" cy="12" r="8.500"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>')};

// Seven-segment figures, lit and unlit, as on a cab display.
const SEG={a:'M3 1h12l-2 2.600H5z',b:'M16 2v13l-1.300 1-1.700-1.500V4z',c:'M16 18v13l-3-2V18.500l1.700-1.500z',d:'M3 32h12l-2-2.600H5z',e:'M2 18v13l3-2V18.500L3.300 17z',f:'M2 2v13l1.300 1L5 14.500V4z',g:'M4.200 16.500L6 15h6l1.800 1.500L12 18H6z'},
 LIT=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgedc','abc','abcdefg','abcdfg'];
const digit=(n,x)=>`<g transform="translate(${x} 0)">${Object.entries(SEG).map(([k,d])=>`<path d="${d}" class="${n!==null&&LIT[n].includes(k)?'on':''}"/>`).join('')}</g>`;
export const SPEEDO=`<div id="speedo"><div class="sp-top"><svg id="speed" viewBox="0 0 40 33" role="img" aria-label="0 km/h"></svg><div class="sp-side"><i id="limit" aria-label="Speed limit">40</i><small>km/h</small></div></div><div class="sp-bar"><i class="sp-fill"></i><i class="sp-limit"></i><i class="sp-set"></i><input id="speed-control" type="range" min="0" max="60" step="1" value="0" aria-label="Target speed in kilometres per hour"></div><div class="sp-target">SET <output id="target-speed">0</output></div></div>`;
export function createSpeedo(root){
 const svg=root.querySelector('#speed'),limitSign=root.querySelector('#limit');let was='';
 return ({kmh,limit,set})=>{const key=[kmh,limit,set].join();if(key===was)return;was=key;
  const n=Math.min(99,kmh);svg.innerHTML=digit(n>9?Math.floor(n/10):null,0)+digit(n%10,21);svg.setAttribute('aria-label',kmh+' km/h');
  limitSign.textContent=limit;root.classList.toggle('over',kmh>limit);
  root.style.setProperty('--v',Math.min(1,kmh/60));root.style.setProperty('--l',limit/60);root.style.setProperty('--t',(set??0)/60);root.classList.toggle('has-set',!!set);};
}

// The strip map over a train's doors: a straight line, stations at even spaces, the way behind greyed out, the stretch and the stop ahead blinking.
export function createLineMap(root){
 let key='',dots=[],rails=[],tram,shape='';
 return ({stops,language='en',place,dir,next,at,skipped=[]})=>{
  const ids=stops.map(s=>s.id).join()+language;
  if(ids!==shape){shape=ids;key='';const last=stops.length-1;
   root.innerHTML=`<span class="lm-line" data-as-is style="--gaps:${last}">`+stops.slice(1).map((_,i)=>`<i class="lm-rail" style="left:${i/last*100}%;width:${100/last}%"></i>`).join('')+stops.map((s,i)=>`<i class="lm-dot" style="left:${i/last*100}%"><span>${language==='zh'?s.zh:s.name}</span></i>`).join('')+'<i class="lm-tram"></i></span>';
   root.dataset.language=language;dots=[...root.querySelectorAll('.lm-dot')];rails=[...root.querySelectorAll('.lm-rail')];tram=root.querySelector('.lm-tram');}
  tram.style.left=place/(stops.length-1)*100+'%';
  const k=[next,at,dir,Math.floor(place*2),skipped.join()].join('|');if(k===key)return;key=k;const st=stops[next];
  root.setAttribute('aria-label',(st?(at?'Now at ':'Next station ')+st.name+'. ':'')+'Open full map');root.dataset.dir=dir;
  dots.forEach((el,i)=>{el.classList.toggle('next',i===next);el.classList.toggle('now',i===next&&at);el.classList.toggle('past',i!==next&&(i-place)*dir<0);el.classList.toggle('skip',skipped.includes(stops[i].id));el.classList.toggle('end',i===0||i===stops.length-1);});
  const ahead=dir>0?next-1:next;rails.forEach((el,i)=>{el.classList.toggle('now',!at&&i===ahead);el.classList.toggle('past',i!==ahead&&(dir>0?i<next:i>=next)||at&&i===ahead);});
 };
}

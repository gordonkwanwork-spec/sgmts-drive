// The streets seen from the tram, drawn from the gazetted road plans (278463/RD/GZ/101-119 with the December 2026 amendments, and
// 5227712/RD/GZ/101-125) as registered in SGMTS Game/City Geometry (Road review.md). Centrelines were measured across the gazette
// polygons. Widths use the TPDM sections already in the network: 7.3 m local, 10.3 m industrial or service cul-de-sac, 16.6 m dual
// two-lane with a 2 m median. The old City streets that are off the gazette, or out of sight of the line, are removed.
// Reads the City version's network, so it can be run again. Then run city-junction-furniture, build-city-plots-cache, build-city-terrain.
import fs from 'node:fs';
import {JUNCTIONS,UNDERPASSES,CYCLE_WIDTH,crossingAxes,cycleOffset,project,sample,roadSection} from '../src/alignment.js';
import {frames,nearestOn} from '../src/street/network.js';
import {renderedGround} from '../src/environment.js';
const file=new URL('../public/street/furniture.json',import.meta.url),city=new URL('../../sgmts-game-city/public/street/furniture.json',import.meta.url);
const data=JSON.parse(fs.readFileSync(fs.existsSync(city)?city:file)),old=new Map(data.network.roads.map(r=>[r.id,r]));
const SOURCE='Gazette road plans 278463/RD/GZ and 5227712/RD/GZ, registered 13 December 2026';
const roads=[],get=id=>roads.find(r=>r.id===id),put=(id,r)=>roads.push({id,preset:'local',footway:'red',standard:'sandbox',source:SOURCE,footpath:3,...r});
const F=id=>frames(get(id),renderedGround);
const LOCAL={carriageway:7.3},SERVICE={carriageway:10.3},DUAL={preset:'distributor',carriageway:16.6,median:2,footpath:3.75,bendRadius:85};
// End a street on its host's centreline, meeting it square for `run` metres; `from` says which side it comes from.
const mouth=(id,[x,z],from,run=24)=>{const n=nearestOn(F(id),x,z),s=Math.sign((from[0]-n.f.x)*n.f.lx+(from[1]-n.f.z)*n.f.lz)||1;return [[n.f.x,n.f.z],[n.f.x+n.f.lx*s*run,n.f.z+n.f.lz*s*run]];};
const ring=(id,name,[x,z],R,carriageway=8,extra={})=>{put(id,{name,carriageway,footpath:3.5,lines:'none',loop:true,centre:[x,z],pts:Array.from({length:49},(_,i)=>{const a=(i%48)*Math.PI/24;return [x+R*Math.cos(a),z+R*Math.sin(a)];}),...extra});return {id,x,z,R};};
const spoke=(o,to,run=34)=>{const a=Math.atan2(to[1]-o.z,to[0]-o.x);return [[o.x+Math.cos(a)*o.R,o.z+Math.sin(a)*o.R],[o.x+Math.cos(a)*(o.R+run),o.z+Math.sin(a)*(o.R+run)]];};
const arm=(c,side,d)=>{const {C,u}=crossingAxes([...JUNCTIONS,...UNDERPASSES].find(j=>j.c===c));return [C.x+u.x*d*side,C.z+u.z*d*side];};
const tie=(c,side)=>{const j=[...JUNCTIONS,...UNDERPASSES].find(j=>j.c===c);return {tie:{junction:c,side},start:[arm(c,side,j.extent),arm(c,side,j.extent+20)]};};
const tied=(id,c,side,r,pts)=>{const {tie:t,start}=tie(c,side);put(id,{...r,tie:t,pts:[...start,...pts]});};
const keep=(id,change={})=>roads.push({...old.get(id),...change});

// ---- A1 and A2: Road D8, its roundabout and the Hung Shui Kiu side roads
const d8=ring('city-d8-roundabout','D8 roundabout',[124,-322],22,9);
tied('city-d8-west',356,1,{name:'Road D8 D8號路',...DUAL,carriageway:18.8,median:4.2},[arm(356,1,95),[-222,-341],[-290,-342],[-360,-347]]);// straight across the junction beside the viaduct
tied('city-d8-east',356,-1,{name:'Road D8 D8號路',...DUAL,carriageway:18.8,median:4.2},[[33,-318.5],spoke(d8,[33,-318.5])[1],spoke(d8,[33,-318.5])[0]]);
put('city-d8-north-east',{name:'Road D8 D8號路',...DUAL,pts:[...spoke(d8,[190,-370]),[208,-392],[234.7,-427.5],[262,-474],[292.7,-520],[326,-570],[360,-622],[403,-690]]});
{const s=spoke(d8,[118,-270],24);put('city-d8-south',{name:'Hung Shui Kiu south access',...SERVICE,turningRadius:12,bendRadius:30,pts:[...s,[109.3,-248.9],[61,-196]]});}
{const m=mouth('city-d8-west',arm(356,1,84),[-190,-262],30);put('city-d8-south-west',{name:'Road D8 D8號路',...DUAL,bendRadius:60,pts:[...m,[-186,-262],[-212,-232],[-266,-216],[-330,-212]]});}
{const m=mouth('city-d8-north-east',[262,-474],[200,-540]);put('city-station-west',{name:'Station access',...SERVICE,turningRadius:12,pts:[...m,[206,-538],[172,-570]]});}
// D6 in its depressed section: down from D8 between walls to a portal beside the tram (src/city/d6-underpass.js).
{const m=mouth('city-d8-west',arm(356,1,84),[-110,-400],30),low=[-68,-498];put('city-d6-underpass',{name:'Road D6 D6號路',...DUAL,footpath:1.6,levels:[[...m[1],renderedGround(...m[1])+.05],[-112,-396,renderedGround(-112,-396)-.9],[-88,-450,renderedGround(-88,-450)-3.6],[...low,renderedGround(...low)-6]],pts:[...m,[-112,-396],[-88,-450],low]});}
keep('city-castle-peak-hsk');
{const a=mouth('city-d8-north-east',[262,-474],[330,-410]),b=mouth('city-castle-peak-hsk',[362,-383],[330,-410]);put('city-station-east',{name:'Station access',...DUAL,carriageway:16.6,pts:[...a,b[1],b[0]]});}
// West of A2: the commercial blocks' loop road, with its turning head behind the frontage.
put('city-a2-west',{name:'Road D7 D7號路',...DUAL,turningRadius:15,pts:[[-300,-748],[-250,-743],[-168,-733]]});
{const m=mouth('city-a2-west',[-222,-740],[-213,-800]);put('city-a2-north-west',{name:'Road D7 D7號路',...LOCAL,carriageway:10.3,turningRadius:13,bendRadius:34,pts:[...m,[-202.6,-817.5],[-190,-846],[-172,-893],[-150,-928],[-123,-934],[-91.5,-926.6],[-43,-908]]});}
// D6 keeps the City line (6 to 9 m off the gazette): the river, its bridges and the A2 square are built to it.
const d6=ring('city-d6-roundabout','D6 roundabout',[345,-1446],26,9);
{const o=old.get('city-d6'),P=o.pts.filter(([,z])=>z>-1360).reverse(),n=spoke(d6,P.at(-1),20);roads.push({...o,pts:[...n,...P.reverse()]});}

// ---- A3: the crossing road is a dual carriageway from the D8 north roundabout to the D6 roundabout
const north=ring('city-d8-north-roundabout','D8 north roundabout',[-135,-1563],40,9);
tied('city-crossing-west',1680,1,{name:'Crossing road',...DUAL},[[-20,-1546.8],spoke(north,[-20,-1548])[1],spoke(north,[-20,-1548])[0]]);
tied('city-crossing-east-west',1680,-1,{name:'Crossing road',...DUAL},[[206,-1485.8],[257,-1472.5],spoke(d6,[257,-1472])[1],spoke(d6,[257,-1472])[0]]);
put('city-d8-north',{name:'Road D8 D8號路',...DUAL,pts:[...spoke(north,[-145,-1490]),[-161,-1413],[-174.9,-1355.7],[-190,-1292.6],[-208,-1230],[-227,-1174],[-247,-1124],[-275,-1060]]});
{const m=mouth('city-crossing-west',[7,-1540],[0,-1480]);put('city-gic-access',{name:'G/IC access',...SERVICE,turningRadius:12,bendRadius:40,pts:[...m,[.4,-1483.5],[-15,-1428],[-39,-1346]]});}
{const m=mouth('city-d8-north',[-200,-1249],[-120,-1225]);put('city-ra2-access',{name:'R(A)2 access',...SERVICE,turningRadius:12,pts:[...m,[-134,-1229.5],[-94,-1218]]});}
{const m=mouth('city-d6',[212,-1158],[140,-1185]);put('city-ra1-access',{name:'R(A)1 access',...SERVICE,turningRadius:12,pts:[...m,[169,-1174],[126,-1192]]});}

// ---- A5 and A6: Ha Tsuen Road, its two roundabouts and the road beside the tram to D3
const ha=ring('city-hatsuen-roundabout','Ha Tsuen Road roundabout',[115.5,-2415.5],21,9),d3=ring('city-roundabout','D3/D5 roundabout',[-123.5,-2507],29,9);
tied('city-hatsuen-west',2547,1,{name:'Ha Tsuen Road 廈村路',...DUAL},[[246.7,-2362],[192,-2387],spoke(ha,[192,-2387],30)[1],spoke(ha,[192,-2387],30)[0]]);
put('city-hatsuen-mid',{name:'Ha Tsuen Road 廈村路',...DUAL,pts:[...spoke(ha,[35,-2447],26),...spoke(d3,[35,-2447]).reverse()]});
put('city-d5-west',{name:'Road D5 D5號路',...DUAL,pts:[...spoke(d3,[-197,-2535]),[-226,-2547],[-300,-2561],[-330,-2556],[-354,-2548],[-392,-2526],[-447,-2480]]});
{const o=old.get('city-hatsuen-east');roads.push({...o,tie:{junction:2547,side:-1},pts:[...tie(2547,-1).start,[456,-2232],[482,-2215],[640,-2310],[700,-2346]],levels:o.levels.slice(0,3)});}
put('city-hatsuen-north',{name:'Logistics north access',...SERVICE,turningRadius:12,bendRadius:40,pts:[...spoke(ha,[131,-2465],24),[133.8,-2492],[134,-2573],[137,-2612]]});
put('city-logistics-access',{name:'Logistics south access',...SERVICE,turningRadius:15,bendRadius:28,pts:[...spoke(ha,[111,-2350],24),[106.2,-2316],[103,-2253],[94.5,-2193.5],[84,-2110],[70.7,-2015.5],[63,-1968],[84,-1938],[128,-1924]]});
tied('city-d3-south',3400,1,{name:'Road D3 D3號路',...DUAL,carriageway:20,median:5.4},[spoke(d3,[-108,-2620],20)[1],spoke(d3,[-108,-2620],20)[0]]);
const d1={...old.get('city-d1-d3-d4-roundabout')};roads.push(d1);const D1={x:-55,z:-3226,R:38};
tied('city-d3-roundabout-south',3400,-1,{name:'Road D3 D3號路',...DUAL,carriageway:20,median:5.4,phase2Plan:true,tinWahApproach:false,footbridgeFromEnd:45,levels:old.get('city-d3-roundabout-south').levels},[[-75,-2907],[-69,-2981],[-62,-3090],spoke(D1,[-62,-3090],40)[1],spoke(D1,[-62,-3090],40)[0]]);
// The gazette line is kept wherever the cycle track leaves room for the road, otherwise it moves out just enough to clear it.
{const line=[[421,-2368],[431.5,-2407],[434,-2430],[433.4,-2452],[430,-2473],[424,-2492],[415.4,-2511],[405,-2529],[381,-2562],[357,-2594.6],[333,-2627],[311,-2657],[288,-2687],[263,-2715],[247,-2727],[230,-2737],[212,-2745],[193,-2750.6],[174,-2754],[153,-2756]];
 const clear=([x,z])=>{const s=project(x,z),p=sample(s),lat=(x-p.x)*p.lx+(z-p.z)*p.lz,need=Math.max(Math.abs(cycleOffset(s))+CYCLE_WIDTH/2,roadSection(s).right+3.75)+2.2+3+3.65;return lat<0&&-lat<need?[p.x-p.lx*need,p.z-p.lz*need]:[x,z];};
 const a=mouth('city-hatsuen-east',[455,-2232],[452,-2320],34),b=mouth('city-d3-roundabout-south',[-76,-2882],[0,-2850],34);
 put('city-hatsuen-link',{name:'Ha Tsuen Road – D3 link',...LOCAL,bendRadius:60,phase2Plan:true,pts:[...a,...line.map(clear),[96,-2772],[36,-2822],b[1],b[0]]});}

// ---- A7 to A10: Road D1 to the gazette; D3, D4 and the northern streets already match it
tied('city-d1-west',3971,1,{name:'Road D1 D1號路',...DUAL,carriageway:18,median:3.4,phase2Plan:true,retainSurveyGrade:true,levels:[[...arm(3971,1,45),10],[-449,-3049,8.4],[-560,-2950,8.2]]},[[-403,-3086],[-449,-3049],[-560,-2950]]);
tied('city-d1-east',3971,-1,{name:'Road D1 D1號路',...DUAL,carriageway:18,median:3.4,phase2Plan:true,levels:[[...arm(3971,-1,45),10],[-206,-3191,6.4],[-140,-3200,4.4],[-100,-3206,3.9]]},[[-206,-3191],spoke(D1,[-206,-3194],30)[1],spoke(D1,[-206,-3194],30)[0]]);
for(const id of ['city-d3-d1','city-d4','city-d2-link','city-fung-kong-access','city-53c-access','city-52d-access'])keep(id);

const ringIsland=({x,z},r,id)=>({id,finish:'grass',pts:Array.from({length:32},(_,i)=>[x+r*Math.cos(i*Math.PI/16),z+r*Math.sin(i*Math.PI/16)])});
data.network.areas=[ringIsland(d8,15,'d8-island'),ringIsland(d6,19.5,'d6-roundabout-island'),ringIsland(north,33.5,'d8-north-island'),ringIsland(ha,14,'hatsuen-island'),ringIsland(d3,22.5,'roundabout-island'),...data.network.areas.filter(a=>/^hsk-station/.test(a.id))];
data.network.roads=roads.map(({centre,...r})=>r);
data.network.source=SOURCE;data.network.scope='Streets seen from the SGMTS line';
// The old crossing left a gap in the corridor railings: close it up to the new one (chainage 1698).
for(const r of data.runs)if(r.type==='railing'&&r.road==='corridor'){if(Math.abs(r.to-1639.966)<.01)r.to=1682;if(Math.abs(r.from-1679.788)<.01)r.from=1714;}
fs.writeFileSync(file,JSON.stringify(data));
// Depot service road run-in on Road D5's north kerb (as scripts/build-city-network.mjs).
{const {junctions}=await import('../src/street/network.js'),{CV_ROAD}=await import('../src/depot.js'),d5=junctions(data.network,renderedGround).roads.find(o=>o.r.id==='city-d5-west'),n=nearestOn(d5.F,CV_ROAD[1].x,CV_ROAD[1].z),f=n.f,h=Math.sign(n.lat)*d5.P.carriageway/2;
 fs.writeFileSync(new URL('../src/city/depot-mouth.json',import.meta.url),JSON.stringify({x:+(f.x+f.lx*h).toFixed(2),z:+(f.z+f.lz*h).toFixed(2),y:+(f.y+.18).toFixed(2)})+'\n');}
console.log(`${old.size} City streets → ${roads.length} gazette streets; removed: ${[...old.keys()].filter(id=>!get(id)).join(' ')}`);

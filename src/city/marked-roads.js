import {frames,nearestOn,tieFrame} from '../street/network.js';
import survey from './marked-road-survey.json' with {type:'json'};

const source='LandsD Road Centreline and registered LandsD review markup';
const plan=(road,pts,bendRadius)=>Object.assign(road,{pts,bendRadius,source});
const snap=(road,point)=>{
 const {f}=nearestOn(frames(road),...point);
 return [f.x,f.z];
};

export function applyMarkedRoads(roads){
 const find=id=>roads.find(r=>r.id==='city-'+id);
 const north=find('d1-north');
 if(!north)return roads;

 // Two simple radial approaches to the existing D6 roundabout.
 const d6=find('d6'),crossing=find('crossing-east'),ring=find('d6-roundabout'),tinHa=find('tin-ha');
 const southApproach=snap(ring,[313.8,-1384.9]);
 plan(d6,[southApproach,[207.30,-1149.18],...d6.pts.filter(([,z])=>z>-1144)],70);
 // The southern end follows the A2 markup. The approach west of the
 // railway passes through the span between its existing columns.
 plan(tinHa,[[661,-708],[627,-835],[608,-1091],[625,-1218],[563,-1390],
  [534,-1495],[479,-1586],[519,-1717],...tinHa.pts.filter(([,z])=>z<-1725)],90);
 const eastMouth=snap(tinHa,[493,-1609]);
 plan(crossing,[crossing.pts[0],[400,-1510],[438,-1602],eastMouth],82);
 // These approaches use the surveyed rail soffit. The synthetic corridor
 // ground is roughly five metres too high at the existing underbridge.
 crossing.phase2Plan=true;
 crossing.levels=[[377,-1479,4.6],[467,-1588,-.85],[eastMouth[0],eastMouth[1],-.85]];
 tinHa.phase2Plan=true;
 tinHa.levels=[[563,-1390,3.3],[504,-1543,-.85],[501,-1647,-.85],[522,-1771,4.1]];
 tinHa.featherEndLevel=true;

 // D3 now continues straight through to Tin Wah Road. Dropping the old
 // D1 approach removes both marked branches beside the SGMTS viaduct.
 const d3=find('d3-d1'),d4=find('d4');
 const d3End=plan(d3,[...d3.pts.filter(([,z])=>z>-3000),[-58,-3360],[-26,-3500],
  [63,-3672],...north.pts.filter(([,z])=>z<=-3756)],90);
 Object.assign(d3End,{name:'Road D3 / Tin Wah Road · 天華路',endLevel:north.endLevel,tinWahApproach:true});
 d3.levels=[[-76,-3141,4.9],[-70,-3213,3.8],[-59,-3339,1.8],[-39,-3440,.1],
  [50,-3650,-.6],[205,-3890,-1.2],[333,-4046,-1.4],[500,-4118,-1.7],[689,-4179,.72]];
 delete d3.endTie;
 plan(d4,[[-14,-3219],[71,-3220],[152,-3242],[278,-3321],[593,-3551]],90);

 const fung=find('fung-kong-access');
 const fungMouth=snap(d3,[7,-3579]);
 plan(fung,[fungMouth,[fungMouth[0]-35,fungMouth[1]-14],...fung.pts.slice(1)],45);
 const link=find('53c-access');
 delete link.turningRadius;
 link.name='Areas 53C and 52A link';
 const from=snap(d3,[116,-3756]),to=snap(d4,[386,-3415]);
 plan(link,[from,[155,-3719],[223,-3622],[290,-3536],[352,-3468],to],65);
 link.levels=[[from[0],from[1],-.9],[223,-3622,.3],[to[0],to[1],1.4]];
 const loop=find('52d-access');
 const loopStart=snap(d3,[-57,-3339]),loopEnd=snap(d4,[255,-3306]);
 plan(loop,[loopStart,[39,-3352],[190,-3391],[219,-3384],[244,-3350],loopEnd],39);
 loop.levels=[[loopStart[0],loopStart[1],1.8],[69,-3360,.45],[loopEnd[0],loopEnd[1],.7]];

 // The marked eastern routes follow surveyed centrelines. Snap only the
 // junction mouths to the playable roads and keep the surveyed bends.
 const d2=find('d2-link');
 const d2Mouth=snap(d3,[332,-4048]);
 Object.assign(d2,{name:'Road D2 / Ping Ha Road · 屏廈路'});
 plan(d2,[d2Mouth,d2.pts[1],[370,-3965],...d2.pts.slice(3,-1),...survey.pingHa],45);
 const tinHaNorth=find('tin-ha-north');
 const pingJunction=snap(d2,survey.tinHaNorth.at(-1));
 plan(tinHaNorth,[tinHaNorth.pts[0],...survey.tinHaNorth.slice(1,-1),pingJunction],55);
 Object.assign(tinHaNorth,{phase2Plan:true,
  levels:[[495,-2209,-.45],[569,-2300,-2.0],[667,-2430,-2.45],[749,-2497,-2.8],[793,-2532,-2.1]]});
 d2.levels=[[d2Mouth[0],d2Mouth[1],-1.4],[370,-3965,1.1],[634,-3519,.9],[683,-3447,-2.6],[848,-3144,-2.65],[858,-3028,-2.25],[852,-2955,-2.75],
  [754,-2670,-2.25],[777,-2557,-2.1],[826,-2492,-2.6],[900,-2440,-2.65],[953,-2442,-2.15],
  [1049,-2489,.8],[1158,-2505,1.1],[1285,-2503,-1.05],[1466,-2482,-1.15]];
 const mouth=snap(tinHa,[528,-1486]);
 const lanes=plan({id:'city-shek-po-access',name:'Shek Po access road',preset:'local',standard:'sandbox',
  carriageway:7.3,footpath:2,footway:'grey',phase2Plan:true,turningRadius:9},
 [mouth,[569,-1501],[587,-1524],...survey.pakLane.filter(([,z])=>z<-1585)],48);
 lanes.levels=[[mouth[0],mouth[1],.75],[565,-1560,-1.8],[578,-1635,-1.9],[579,-1730,-2.1],[579,-1852,-1.5],
  [603,-1923,-2.3],[731,-2022,-2.4],[910,-2062,-2.3]];
 roads.push(lanes);
 applyA2Markup(roads,find,plan);
 applyHaTsuenMarkup(find);
 addCastlePeakRoad(roads,tinHa);
 addRoute10Frontage(roads);
 applyLatestRoadMarkup(roads);
 for(const id of ['d1-north','52a-access'])roads.splice(roads.indexOf(find(id)),1);
 return roads;
}

function applyA2Markup(roads,find,plan){
 const tinHa=find('tin-ha'),d8=find('d8-east'),frontage=find('a2-east-link');
 const stationNorth=find('station-north'),stationStreet=find('station-street');

 // Replace the old D8 bend into Tin Ha Road with the marked street.
 frontage.pts[frontage.pts.length-1]=snap(tinHa,[609,-1079]);
 const northWest=stationNorth.pts.at(-1),northEast=snap(tinHa,[624,-929]);
 plan(stationNorth,[northEast,[350,-929],northWest],45);
 plan(d8,[...d8.pts.filter(([,z])=>z>-584),[348,-586],[404,-691],[439,-758],
  snap(stationNorth,[492,-929])],85);
 const stationJunction=snap(d8,[404,-691]);
 const oldLength=frames(stationStreet).at(-1).d;
 plan(stationStreet,[stationJunction,[368,-700],stationStreet.pts.at(-1)],45);
 const displacement=frames(stationStreet).at(-1).d-oldLength;
 for(const layby of [stationStreet.busLayby,stationStreet.taxiLayby])if(layby)layby.at+=displacement;

 const local=(id,name,pts,bendRadius,turningRadius)=>
  plan({id:'city-'+id,name,preset:'local',footway:'red',standard:'sandbox',footpath:2.6,phase2Plan:true,
   ...(turningRadius?{turningRadius}:{})},pts,bendRadius);
 const north=local('casa-de-oro-north','Casa de Oro north access',
  [snap(tinHa,[619,-1183]),[741,-1158],[880,-1188],[975,-969]],54,8);
 const spine=local('parkview-garden-access','Parkview Garden access',
  [snap(north,[742,-1158]),[742,-1125],[709,-1045],[724,-941],[710,-839]],56,8);
 north.levels=[[621,-1183,4.0],[716,-1164,1.9],[767,-1164,1.9],[880,-1188,2.3],[926,-1080,1.25],[975,-969,2.6]];
 spine.levels=[[742,-1158,1.9],[735,-1134,1.9],[718,-1100,2.5],[709,-1045,2.8],[724,-941,3.7],[710,-839,3.9]];
 const junction=northEast;
 const localJunction=snap(spine,[724,-953]);
 const casaEast=local('casa-de-oro-east','Casa de Oro east access',
  [snap(spine,[727,-1105]),[788,-1084],[864,-1107]],41,8);
 casaEast.levels=[[727,-1105,2.5],[788,-1084,1.8],[864,-1107,1.3]];
 roads.push(north,spine,casaEast,
  local('parkview-garden-link','Parkview Garden link',[junction,localJunction],30),
  local('yick-yuen-east','Yick Yuen east access',[stationJunction,[551,-626]],32,8));
}

export function applyLatestRoadMarkup(roads){
 const find=id=>roads.find(r=>r.id==='city-'+id);
 if(find('d1-d3-d4-roundabout'))return;
 const castle=find('castle-peak-hsk');
 castle.pts=castlePeakRoadPoints;
 if(castle.levels.at(-1)[0]!==1122)castle.levels.push([1122,-1053,3.55]);
 applyEastA2Markup(roads,find);
 applyD1Markup(roads,find);
}

function applyEastA2Markup(roads,find){
 const castle=find('castle-peak-hsk'),north=find('casa-de-oro-north'),spine=find('parkview-garden-access');
 const northOrigin=north.pts[0];
 plan(north,[northOrigin,[761,-1158],[935,-1214],[978,-1228]],82);
 north.levels=[[...northOrigin,4],[761,-1158,2],[935,-1214,2.4],[978,-1228,2.4]];

 const spineMouth=snap(north,[746,-1160]);
 plan(spine,[spineMouth,[701,-1048],[715,-953],[710,-839]],70);
 spine.levels=[[...spineMouth,2.2],[701,-1048,2.8],[715,-953,3.7],[710,-839,3.9]];
 const casaEast=find('casa-de-oro-east'),parkview=find('parkview-garden-link');
 casaEast.pts[0]=snap(spine,casaEast.pts[0]);
 parkview.pts[1]=snap(spine,parkview.pts[1]);

 const local=(id,name,points,radius)=>plan({id:'city-'+id,name,preset:'local',footway:'grey',
  standard:'sandbox',footpath:2.4,phase2Plan:true,levels:points},points.map(([x,z])=>[x,z]),radius);
 const northMouth=snap(north,[869,-1193]),castleMouth=snap(castle,[982,-946]);
 const original=local('casa-de-oro-through','Casa de Oro through road',[
  [...northMouth,2.3],[885,-1150,2.6],[930,-1064,2.9],[957,-1005,3.25],[...castleMouth,3.72]
 ],65);
 const returnMouth=snap(original,[943,-1038]),eastMouth=snap(north,[929,-1212]);
 roads.push(original,local('casa-de-oro-parallel','Casa de Oro eastern access',[
  [...eastMouth,2.4],[960,-1158,2.5],[1019,-1065,2.85],[...returnMouth,3.05]
 ],44));

 const yick=find('yick-yuen-east'),yickMouth=snap(castle,[579,-607]);
 plan(yick,[yick.pts[0],[488,-653],[536,-627],[...yickMouth]],42);
 delete yick.turningRadius;
 yick.levels=[[...yick.pts[0],3],[488,-653,4.4],[...yickMouth,5.51]];
}

function applyD1Markup(roads,find){
 const d3=find('d3-d1'),d4=find('d4'),west=find('d1-west'),east=find('d1-east');
 const cx=-55,cz=-3226,r=38,ringLevel=3.9;
 const ringPoints=Array.from({length:65},(_,i)=>{
  const a=Math.PI/4+i*Math.PI/32;
  return [cx+r*Math.cos(a),cz+r*Math.sin(a)];
 });
 const ring=plan({id:'city-d1-d3-d4-roundabout',name:'Road D1 / D3 / D4 roundabout',
  preset:'local',standard:'sandbox',footway:'red',footpath:3.5,phase2Plan:true,
  loop:true,carriageway:8,lines:'none',levels:ringPoints.map(p=>[...p,ringLevel])},ringPoints,0);
 const southMouth=snap(ring,[cx,cz+r]),northMouth=snap(ring,[cx,cz-r]);
 const south=plan({...d3,id:'city-d3-roundabout-south',name:'Road D3 · D1 roundabout approach',
  tinWahApproach:false,footbridgeFromEnd:45,levels:[[-76,-3141,4.9],[...southMouth,ringLevel]]},
  [...d3.pts.filter(([,z])=>z>-3000),[-85,-3070],[-55,-3143],southMouth],100);
 delete south.endLevel;
 delete d3.tie;
 plan(d3,[northMouth,[-55,-3317],...d3.pts.filter(([,z])=>z<=-3360)],90);
 const loop=find('52d-access');
 loop.pts[0]=snap(d3,loop.pts[0]);
 const d4Mouth=snap(ring,[cx+r,cz]);
 d4.pts[0]=d4Mouth;
 const eastMouth=snap(ring,[cx-r,cz]);
 const straightLead=road=>{
  const f=tieFrame(road.tie);
  return [[f.x,f.z],[f.x+f.tx*31,f.z+f.tz*31]];
 };
 plan(east,[...straightLead(east),[-186,-3204],[-145,-3226],eastMouth],115);
 east.phase2Plan=true;
 east.levels=[[...east.pts[0],10],[-186,-3204,6.05],[-145,-3226,4.35],[...eastMouth,ringLevel]];

 const formerService=find('route10-service-north');
 const westMouth=formerService.pts[0];
 roads.splice(roads.indexOf(formerService),1);
 plan(west,[...straightLead(west),[-436,-3135],[-480,-3083],[-533,-3020],
  [-623,-2924],[-718,-2797],[-752,-2748],westMouth],95);
 Object.assign(west,{phase2Plan:true,retainSurveyGrade:true,levels:[[...west.pts[0],10],
  [-533,-3020,8.2],[-623,-2924,8.3],[-718,-2797,12.8],[-752,-2748,15.05],[...westMouth,16.8]]});
 const side=find('industry-access'),sideMouth=snap(west,[-530,-3024]);
 plan(side,[sideMouth,[-484,-2981],[-444,-2909],[-392,-2820],[-392,-2774]],58);
 side.phase2Plan=true;
 side.levels=[[...sideMouth,8.2],[-444,-2909,7.9],[-392,-2774,8.45]];
 roads.push(ring,south);
}

function applyHaTsuenMarkup(find){
 const west=find('hatsuen-west'),east=find('hatsuen-east'),access=find('logistics-access');
 const accessMouth=snap(west,[105.5,-2390.3]);
 plan(access,[accessMouth,[55,-1948],[143,-1926],access.pts.at(-1)],55);

 // Carry Ha Tsuen Road through the Tin Ha Road crossroads and meet Ping Ha
 // on the west side of its bend so both approaches have room for kerb returns.
 const ping=find('d2-link');
 // Simplify the surveyed bend by a few metres to keep the new junction throat straight.
 ping.pts=ping.pts.filter(([x])=>x!==895.62);
 const pingMouth=snap(ping,[875,-2445]);
 plan(east,[...east.pts.filter(([x])=>x<506),[556,-2176.4],[855,-2407],pingMouth],85);
 east.phase2Plan=true;
 east.levels=[[495,-2209,-.45],[556,-2176.4,-1.8],[680,-2277,-1.95],
  [770,-2344,-2.35],[855,-2407,-2.55],[pingMouth[0],pingMouth[1],-2.6]];
}


export const castlePeakRoadPoints=[[-225,295],[-119.3,181.8],[-54.6,112.1],[80.6,-42],[165.9,-147],
 [385.7,-397.3],[495.7,-521.5],[606.6,-635.2],[709.7,-716.7],[813.1,-806],[904.9,-884.3],[1122,-1053]];
export const castlePeakBendRadius=110;

export function addCastlePeakRoad(roads,tinHa=roads.find(r=>r.id==="city-tin-ha")){
 if(roads.some(r=>r.id==="city-castle-peak-hsk"))return;
 // Register the marked carriageway to the LandsD orthophoto, then extend it
 // through the entire Route 10 span. North of Nai Wai the carriageway
 // leaves a narrow planted verge alongside the existing track reservation.
 const pts=castlePeakRoadPoints;
 const approach=tinHa.pts[0],next=tinHa.pts[1];
 // The existing northbound road ends just short of the marked carriageway.
 // Continue it through the same tangent before opening a signalised T.
 const join=snap({pts,bendRadius:castlePeakBendRadius},[approach[0]+(approach[0]-next[0])*.24,approach[1]+(approach[1]-next[1])*.24]);
 tinHa.pts.splice(0,1,join,[join[0]-47,join[1]-46]);
 tinHa.levels.unshift([...join,4.77],[625,-950,4.35]);
 roads.push(plan({id:'city-castle-peak-hsk',name:'Castle Peak Road – Hung Shui Kiu · 青山公路－洪水橋段',
  preset:'distributor',standard:'sandbox',carriageway:23.6,median:3.2,lanes:3,footpath:2.45,
  footway:'grey',medianRailing:true,phase2Plan:true,
  levels:[[-225,295,1.09],[-119.3,181.8,1.78],[-54.6,112.1,2.65],[80.6,-42,4.09],
   [210,-203,4.8],[385.7,-397.3,5.58],[495.7,-521.5,5.78],[606.6,-635.2,5.46],[...join,4.77],
   [813.1,-806,4.39],[904.9,-884.3,3.81],[1122,-1053,3.55]]},pts,castlePeakBendRadius));
}

export function addRoute10Frontage(roads){
 if(roads.some(r=>r.id==='city-route10-west'))return;
 const by=id=>roads.find(r=>r.id==='city-'+id);
 const host=by('d8-west'),roadD5=by('d5-west');
 const frontage=(id,name,points,options={})=>{
  const road=plan({id:'city-'+id,name,preset:'local',standard:'sandbox',footway:'grey',footpath:2.15,
   phase2Plan:true,...options},points.map(([x,z])=>[x,z]),64);
  if(points.every(p=>p.length===3))road.levels=points;
  roads.push(road);
  return road;
 };
 const roundabout=(id,cx,cz,r,y)=>frontage(id,'Route 10 frontage roundabout',
  Array.from({length:49},(_,i)=>[cx+r*Math.cos(.31+i*Math.PI/24),cz+r*Math.sin(.31+i*Math.PI/24),y]),
  {loop:true,carriageway:7.3,lines:'none'});
 const south=roundabout('route10-d5-roundabout',-474,-2466,30,9.3);
 const north=roundabout('route10-service-roundabout',-752,-2653,30,16.8);
 const near=(road,p,y)=>[...snap(road,p),y];
 const options={retainSurveyGrade:true};
 const crossAt=by('d7').pts[0];
 const crossY=3.36;
 const west=frontage('route10-west','Route 10 western frontage road',[
  [-476,-496,14.1],[-483,-557,12.2],[-477,-642,8.7],[-465,-722,5.0],[-453,-793,4.05],
  [-425,-890,8.8],[-378,-1001,10.8],[-315,-1120,7.7],
  near(by('d8-hillside-link'),[-280,-1205],4.6)
 ],options);
 // Cross low beneath the deck, through the existing D7 junction, without
 // joining the highway. The west road follows the surveyed edge above it.
 const at=near(west,[-459,-767],4.1);
 frontage('route10-west-link','Route 10 southern underpass',[
  [...crossAt,crossY],[-421,crossAt[1]-2,3.65],at
 ],{...options,bendRadius:45});
 const hillside=by('d8-hillside-link');
 hillside.smoothJunctionPlan=true;
 frontage('route10-west-service','Route 10 western frontage · San Wai approach',[
  near(hillside,[-213,-1524],4.8),[-213,-1586,6.4],[-177,-1681,11.1],[-155,-1810,16.5],
  [-152,-1920,14.45],[-179,-2050,12.6],[-214,-2165,12.45],[-269,-2257,10.1],
  [-340,-2344,8.9],[-421,-2374,8.85],[-453,-2415,9.15],near(south,[-460,-2439],9.3)
 ],options);
 const oldD5=roadD5.pts.filter(([x])=>x>=-413);
 const d5Mouth=near(south,[-447,-2480],9.3);
 plan(roadD5,[...oldD5,d5Mouth.slice(0,2)],95);
 Object.assign(roadD5,{phase2Plan:true,retainSurveyGrade:true,featherEndLevel:true,
  levels:[[-347.90,-2531.83,6.81],[-382,-2522,7],[-411,-2504,7.7],d5Mouth]});
 frontage('route10-west-north','Route 10 western frontage · San Wai',[
  near(south,[-501,-2452],9.3),[-562,-2420,11.0],[-669,-2520,14.25],
  [-749,-2590,16.4],near(north,[-752,-2623],16.8)
 ],options);
 frontage('route10-east-north','Route 10 eastern frontage · San Wai',[
  near(south,[-488,-2493],9.3),[-520,-2556,11.4],[-592,-2623,15.1],
  [-653,-2653,16.8],near(north,[-722,-2653],16.8)
 ],options);
 frontage('route10-service-west','San Wai western access',[
  near(north,[-782,-2653],16.8),[-846,-2653,18.45],[-916,-2708,22.5],
  [-1003,-2785,28.1],[-1040,-2838,29.8]
 ],{...options,turningRadius:11});
 frontage('route10-service-north','San Wai northern access',[
  near(north,[-752,-2683],16.8),[-752,-2748,18.45],[-726,-2811,21.2],[-648,-2880,24.0]
 ],{...options,turningRadius:11});
}

import {frames,nearestOn} from '../street/network.js';

// Road reserves from S/HSK/4A and the orange markup, in game coordinates.
export function addPhase2Roads(roads){
 const byId=id=>roads.find(road=>road.id==='city-'+id);
 const north=byId('d1-north'),east=byId('d1-east'),d2=byId('d2-link'),d3=byId('d3-d1'),d4=byId('d4');
 if(north.phase2Plan)return roads;
 const obsolete=new Set(['a9-west-approach','a9-west-connector','a9-plaza-access','a9-north-connector','a9-underpass','a9-south-access','d1-west-link','tin-wah-west','53c-access','52a-access','52d-access']);
 for(let i=roads.length-1;i>=0;i--)if(obsolete.has(roads[i].id.slice(5)))roads.splice(i,1);

 const southTee=[-79,-3423],fungTee=[7,-3579],residentialTee=[116,-3756],tinWahTee=[332,-4048];
 const d2South=[593,-3551],d4Central=[387,-3415],d4West=[255,-3306],d3Tee=[-45,-3351];
 const source='S/HSK/4A draft road reserves and marked routes';
 const set=(road,pts,bendRadius)=>Object.assign(road,{pts,phase2Plan:true,source,bendRadius});
 const add=(id,name,pts,{preset='local',bendRadius=28,carriageway,turningRadius}={})=>set({
  id:'city-'+id,name,preset,standard:'sandbox',footway:'red',footpath:3,
  ...(carriageway&&{carriageway}),...(turningRadius&&{turningRadius})
 },pts,bendRadius);

 const westJoin=nearestOn(frames(east),-218,-3160).f;
 north.name='Road D1 / Tin Wah Road · 天華路';
 north.endLevel={y:.72,length:190};
 set(north,[[westJoin.x,westJoin.z],[-254,-3219],[-288,-3260],[-185,-3347],southTee,[-38,-3464],
  [-12,-3517],fungTee,[55,-3662],residentialTee,[177,-3839],[225,-3909],[286,-3988],
  tinWahTee,[385,-4075],[445,-4100],[507,-4120],[569,-4141],[625,-4159],[665,-4171],[688.9,-4179.3]],55);
 const d3Start=d3.pts.filter(([,z])=>z>-3314);
 set(d3,[...d3Start,[-45,-3320],d3Tee,[-45,-3374],[-55,-3398],southTee],38);
 set(byId('fung-kong-access'),[fungTee,[-80,-3616],[-181,-3662],[-266,-3712],[-305,-3744],[-349,-3784]],35);
 const d2Mouth=nearestOn(frames(north),...tinWahTee).f;
 set(d2,[[d2Mouth.x,d2Mouth.z],[d2Mouth.x-d2Mouth.tz*38,d2Mouth.z+d2Mouth.tx*38],[354,-3970],[391,-3873],[430,-3722],[447,-3656],[521,-3598],d2South,
  [634,-3519],[695,-3460]],60);
 set(d4,[...d4.pts.filter(([x])=>x<116),[151,-3236],d4West,[353,-3374],d4Central,
  [488,-3472],d2South],55);
 const formerAccess=roads.indexOf(byId('d4-north'));
 if(formerAccess>=0)roads.splice(formerAccess,1);

 roads.push(
  add('53c-access','Area 53C access',[residentialTee,[156,-3720],[202,-3653],[238,-3618]],{carriageway:7,turningRadius:9}),
  add('52a-access','Areas 52A and 52B access',[d4Central,[326,-3490],[277,-3548]],{carriageway:7,turningRadius:8}),
  add('52d-access','Area 52D access',[d3Tee,[52,-3351],[144,-3378],[201,-3393],[227,-3358],d4West],{carriageway:7})
 );
 return roads;
}

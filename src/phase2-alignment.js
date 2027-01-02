import * as T from 'three';
import {fromHK, LENGTH, sample as phase1Sample, roadSection as phase1RoadSection, STOPS, TAPER, laneChange, LANE_START} from './alignment.js';

const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
const ease = t => t*t*t*(10 - 15*t + 6*t*t);
const easeRate = t => 30*t*t*(1-t)*(1-t);
const point = (x, z) => new T.Vector3(x, 0, z);
const along = (p, axis, metres) => p.clone().addScaledVector(axis, metres);
const direction = (x, z) => point(x, z).normalize();
const between = (a, b) => b.clone().sub(a).normalize();
const line = (a, b) => new T.LineCurve3(a, b);
function bend(a, axisA, b, axisB, handleA, handleB = handleA) {
 const curve = new T.CubicBezierCurve3(a, along(a, axisA, handleA), along(b, axisB, -handleB), b);
 curve.arcLengthDivisions = 500;
 return curve;
}

function route(start, segments, stops, profile, startWidth = 3.8, boardingStops = stops) {
 const path = new T.CurvePath();
 for (const segment of segments) path.add(segment);
 const metres = path.getLength();
 const length = start + metres;
 const platformTaper = (stop,s) => stop.taper ?? TAPER;
 const distanceFromPlatform = (stop,s) => Math.abs(s - stop.s) - stop.footprintLength/2;
 function lane(s, platforms, skip = []) {
  let lateral = 1.9;
  for (const stop of platforms) {
   if (!stop.island && skip.includes(stop.id)) continue;
   const d = distanceFromPlatform(stop,s);
   const away = stop.taper ? ease(clamp(d/stop.taper, 0, 1)) : laneChange(d + (stop.laneStart ?? LANE_START), stop.laneLength, stop.laneEase);
   lateral = Math.max(lateral, 1.9 + (stop.dockLateral - 1.9) * (1 - away));
  }
  return lateral;
 }
 const at = u => u >= 1 ? segments.at(-1).getPoint(1) : path.getPoint(u);
 return {
  start, length, stops,
  sample(s) {
   s = clamp(s, start, length);
   const u = (s - start) / metres;
   const p = at(u);
   const a = at(Math.max(0, u - .02/metres));
   const b = at(Math.min(1, u + .02/metres));
   const {x:tx, z:tz} = between(a, b);
   return {
    x:p.x, z:p.z, tx, tz, lx:tz, lz:-tx,
    heading:Math.atan2(-tx, -tz), c:s, ...profile(s)
   };
  },
  roadSection(s) {
   let right = 3.8 + (startWidth - 3.8) * clamp(1 - (s - start)/22, 0, 1);
   for (const stop of boardingStops) {
    const distance = distanceFromPlatform(stop,s);
    right = Math.max(right, 3.8 + 3.25 * clamp(1 - distance/platformTaper(stop,s), 0, 1));
   }
   return {left:-right, right};
  },
  laneOffset(s, dir = 1, skip = []) {
   return dir * Math.min(lane(s,stops,skip), this.roadSection(s).right - 1.6);
  },
  boardingOffset(s, dir = 1) {
   return dir * Math.min(lane(s,boardingStops), this.roadSection(s).right - 1.6);
  }
 };
}

const {platformLength, footprintLength, width, length, platformLateral, dockLateral, platformEdge,
 runningLane, boardingLane, platforms} = STOPS[6];
function stop(id, name, zh, simplified, route, terrain, s, extra = {}) {
 return {id, name, nameEn:name, nameZh:zh, zh, simplified, route, terrain, s, c:s,
  terminus:id === 'A10', platformLength, footprintLength, width, length,
  platformLateral, dockLateral, platformEdge, runningLane, boardingLane, platforms,
  stagger:0, source:'Phase 2 alignment markup', ...extra};
}

// The A8–A9 marks are registered to the S/HSK/4A plan. The short
// transition from Phase 1 leaves a straight, level berth at A8.
const joint=phase1Sample(LENGTH);
const from=point(joint.x,joint.z),fromAxis=direction(joint.tx,joint.tz);
const a8=point(151,-3507),a8Axis=direction(.883,-.469);
const a8Lead=49,a8Start=along(a8,a8Axis,-a8Lead),a8End=along(a8,a8Axis,129);
const northwestApproach=direction(-.68,-.73),a9Axis=northwestApproach.clone().negate();
const a9=point(48,-4110);
const right=direction(-northwestApproach.z,northwestApproach.x);
const terminalSouth=42,terminalNorth=63,throat=43,terminalRadius=21;
const middle=along(a9,right,-terminalRadius),entrance=along(middle,a9Axis,terminalSouth+throat);
const forkAxis=northwestApproach,fork=along(entrance,forkAxis,-165);
const elbow=point(347,-3674),north=direction(0,-1),northTangent=along(fork,forkAxis,-145);
// The A10 approach follows the north side of Tin Wah Road and crosses it
// at the river approach, before joining the straight gap between the bridges.
const tinWahBend=point(294,-4057),tinWahAxis=direction(.82,-.57);
const parallelRun=point(490,-4138),parallelAxis=direction(.95,-.31);
const westBank=point(652,-4193),bankAxis=direction(1,-.09),east=direction(1,0);
// Tie the straight canal crossing to the gap between the LandsD bridge meshes.
const a10Grid=fromHK(817590,835834.9),bridgeGrid=fromHK(817419,835834.9);
const a10=point(a10Grid.x,a10Grid.z),finalTangent=point(bridgeGrid.x,bridgeGrid.z);
const a10End=along(a10,east,132);
const mainSegments=[
 bend(from,fromAxis,a8Start,a8Axis,16,15),
 line(a8Start,a8End),
 bend(a8End,a8Axis,elbow,north,61,67),
 bend(elbow,north,northTangent,forkAxis,46,40),
 line(northTangent,fork),
 bend(fork,forkAxis,tinWahBend,tinWahAxis,64,48),
 bend(tinWahBend,tinWahAxis,parallelRun,parallelAxis,84,72),
 bend(parallelRun,parallelAxis,westBank,bankAxis,61,50),
 bend(westBank,bankAxis,finalTangent,east,31,29),
 line(finalTangent,a10End)
];
const sumLengths = segments => segments.reduce((sum, segment) => sum + segment.getLength(), 0);
export const PHASE2_JUNCTION = {s:LENGTH + sumLengths(mainSegments.slice(0, 5)), x:fork.x, z:fork.z};
const a8Stop = stop('A8', 'A8', 'A8', 'A8', 'main', 'elevated', LENGTH + mainSegments[0].getLength() + a8Lead);
const a10Stop = stop('A10', 'Chung Fu', '頌富', '颂富', 'main', 'elevated',
 LENGTH + sumLengths(mainSegments.slice(0, -1)) + a10.x - finalTangent.x,
 {island:true, platformLateral:0, platformEdge:3.15, width:6.3, dockLateral:4.8, boardingLane:4.8});

const settle = 40;
const deckY = joint.y + joint.grade * settle/2;
const forkY = 8.15;
const dipStart = a8Stop.s + 52, dipEnd = PHASE2_JUNCTION.s - 35;
const climbStart = PHASE2_JUNCTION.s + 82, climbEnd = PHASE2_JUNCTION.s + 398;
const a10DeckY = 13.55;
export const PHASE2_MAIN = route(LENGTH, mainSegments, [a8Stop, a10Stop], s => {
 const t = clamp((s - LENGTH)/settle, 0, 1);
 const dip = clamp((s-dipStart)/(dipEnd-dipStart), 0, 1);
 const climb = clamp((s-climbStart)/(climbEnd-climbStart), 0, 1);
 const y = joint.y + joint.grade * settle * (t - t*t/2) + (a10DeckY-forkY)*ease(climb) - (deckY-forkY)*ease(dip);
 const grade = joint.grade*(1-t) + (a10DeckY-forkY)*easeRate(climb)/(climbEnd-climbStart) - (deckY-forkY)*easeRate(dip)/(dipEnd-dipStart);
 return {y, grade, groundY:joint.groundY, elevated:true,
  bridge:'Phase 2 main', structure:'deck', covered:false};
}, phase1RoadSection(LENGTH).right);

// The long approach shares one throat with the covered A9 circuit. The
// outbound and inbound legs stay inside the terminal after that throat.
const westSide=along(middle,right,-terminalRadius);
const westSouth=along(westSide,a9Axis,terminalSouth),eastSouth=along(a9,a9Axis,terminalSouth);
const westNorth=along(westSide,northwestApproach,terminalNorth),eastNorth=along(a9,northwestApproach,terminalNorth);
const crown=along(middle,northwestApproach,terminalNorth+terminalRadius);
const turnHandle = terminalRadius*4/3*Math.tan(Math.PI/8);
const terminalSegments = [
 bend(entrance, northwestApproach, westSouth, northwestApproach, 19),
 line(westSouth, westNorth),
 bend(westNorth, northwestApproach, crown, right, turnHandle),
 bend(crown, right, eastNorth, a9Axis, turnHandle),
 line(eastNorth, eastSouth),
 bend(eastSouth, a9Axis, entrance, a9Axis, 19)
];
const flatStart = sumLengths(terminalSegments.slice(0,4));
const flatEnd = flatStart+terminalSegments[4].getLength(), terminalLength = sumLengths(terminalSegments);
const bayOffset = 20;
const a9Stop = stop('A9', 'A9', 'A9', 'A9', 'terminal', 'covered', flatStart+terminalNorth, {
 length:39,footprintLength:82,laneStart:8,laneLength:48,laneEase:20,// between the two bends of the terminal
 platforms:platforms.map(platform=>({...platform,centerOffset:platform.side*bayOffset}))
});
const westCentre = terminalSegments[0].getLength()+terminalSouth;
const westBoarding = {...a9Stop,s:westCentre,taper:18};
export const PHASE2_A9_PLATFORMS = [a9Stop,westBoarding].flatMap((carriageway,i) => [-1,1].map((side,j) => {
 const x=2*terminalRadius*i, edge=x+side*carriageway.platformEdge;
 return {number:2*i+j+1,line:i+1,s:carriageway.s,side,edge,back:edge+side*carriageway.width};
}));
const atGradeY = 2.2, entranceY = 3.52, descentStart = 20, gradeEasing = 19;
const branchSegments = [line(fork,entrance)];
const descentLength = sumLengths(branchSegments)-descentStart;
const maxGrade = (entranceY-forkY)/(descentLength-gradeEasing);
export const PHASE2_BRANCH = route(0, branchSegments, [], s => {
 const d = clamp(s - descentStart, 0, descentLength);
 const down = Math.max(0, d - descentLength + gradeEasing), up = Math.max(0, gradeEasing - d);
 const y = forkY + maxGrade * (d - gradeEasing/2 + (up*up - down*down)/(2*gradeEasing));
 const grade = maxGrade * clamp(Math.min(d, descentLength - d)/gradeEasing, 0, 1);
 const rise = ease(clamp((d-descentLength+56)/56,0,1));
 const groundY = joint.groundY + (entranceY-joint.groundY)*rise;
 return {y, grade, groundY, elevated:y-groundY>1.7, bridge:'Phase 2 branch', structure:'ramp', covered:false};
});
export const PHASE2_A9_LOOP = route(0, terminalSegments, [a9Stop], s => {
 const levelStart=westCentre-westBoarding.footprintLength/2;
 const down=clamp(s/levelStart,0,1),up=clamp((s-flatEnd)/(terminalLength-flatEnd),0,1);
 const change=entranceY-atGradeY, y=entranceY+change*(ease(up)-ease(down));
 const grade=change*(easeRate(up)/(terminalLength-flatEnd)-easeRate(down)/levelStart);
 return {y,grade,groundY:y,elevated:false,covered:true,structure:null};
},3.8,[a9Stop,westBoarding]);
export const PHASE2_A9_PODIUM = {left:-17.3,right:57.5,north:90.5,south:-88};
const podiumFrame=PHASE2_A9_LOOP.sample(a9Stop.s);
export const PHASE2_A9_FOOTPRINT=[
 [PHASE2_A9_PODIUM.left,PHASE2_A9_PODIUM.south],[PHASE2_A9_PODIUM.right,PHASE2_A9_PODIUM.south],
 [PHASE2_A9_PODIUM.right,PHASE2_A9_PODIUM.north],[PHASE2_A9_PODIUM.left,PHASE2_A9_PODIUM.north]
].map(([x,z])=>({x:podiumFrame.x-podiumFrame.lx*x-podiumFrame.tx*z,z:podiumFrame.z-podiumFrame.lz*x-podiumFrame.tz*z}));

export const PHASE2_STOPS = [a8Stop, a9Stop, a10Stop];


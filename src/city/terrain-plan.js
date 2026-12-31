import {castlePeakTrackGround} from './castle-peak-light-rail.js';
import {shekPoExcavation} from './shek-po-channel.js';
import {TSW_STRIP_BOUNDS} from '../chung-fu-tile.js';
import {phase2GroundGrade} from '../phase2-world.js';
import {inWestRoute10Terrain} from '../landsd-hsk-scenery.js';
import {dataDigest} from './plots-headless.js';

export const CITY_TERRAIN_ASSET='city-ground.glb';
export const cityTerrainDigest=network=>dataDigest(network,['Castle Peak Light Rail at road verge']);

export function cityTerrainPlan(districts,western,phase2){
 return {
  terrainCutouts:[...districts.filter(d=>d!==western).flatMap(d=>d.bounds),...(phase2?[TSW_STRIP_BOUNDS]:[])],
  extraTerrainCutout:(x,z)=>inWestRoute10Terrain(x,z,-1),
  terrainGrade:(x,z,y)=>{
   const ground=districts.reduce((level,d)=>d.blend(x,z,level),phase2?phase2GroundGrade(x,z,y):y);
   return castlePeakTrackGround(x,z,phase2?shekPoExcavation(x,z,ground):ground);
  }
 };
}

export function cachedCityTerrain(source,network){
 if(source?.userData.network!==cityTerrainDigest(network))return null;
 return new Map(source.children.map(mesh=>[mesh.userData.start,mesh.geometry]));
}

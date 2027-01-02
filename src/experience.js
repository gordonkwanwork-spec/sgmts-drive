import {routeDistance,trimSurvey} from './street/drive-visibility.js';
import {blockGlow,joinPlain,joinStill,standIn} from './join.js';
import {fullReach,LITE,shortWalk,MIRROR,mirrorView,recordShapes,lighterShapes,setLite,simplerLight,restHidden,halvePictures,nearCopies,createPace,liteReach} from './lite.js';
import {UNSEEN,cutUp,cabSchedule,detailCull,quickFigureBounds,renderViews} from './view-schedule.js';
import {createRain,lightWindows,roadReflections} from './street/weather-effects.js';
import {promenadePose,riverFrames} from './a2-river.js';
import {freezeStatic,skipWhenHidden} from './scene-freeze.js';
import {pedestrianLiftAt} from './pedestrian-footbridges.js';
import {liftAt,shelterBridgeRain} from './a2-footbridge.js';
import {worldCoordinates,pavingY,rail as a2Rail,benches as a2Benches} from './a2-site.js';
import {SHOPS} from './a2-square-life.js';
import {animateRoadWheels} from './vehicle-motion.js';
import {stationBenchSeats,nearestStation as baseNearestStation,uniqueStationPeople} from './station-people.js';
import {COLLEAGUES,cyclistFile} from './colleagues.js';
import packedModels,{mobileModels} from 'virtual:startup-model-urls';
import {MeshoptDecoder} from 'meshoptimizer/meshopt_decoder.module.js';
import {loadStartupModels,streamSceneDetails} from './startup-models.js';
import {TRIPO_PEOPLE,TRIPO_VEHICLES,TRIPO_DOGS,TRIPO_CATS,TRIPO_RATS,TRIPO_PETS,TRIPO_VEHICLE_FILES,loadTripoVehicles} from './tripo-assets.js';
import {petModel,clonePet,posePet,createLeash,updateDogFollower,createCats} from './pets.js';
import {FREE_SPAWNS,freeSpawn} from './free-spawns.js';
import {createLoadingScreen} from './loading-screen.js';
import {aspect} from './control-system.js';
import {loadKitTram,createKitTram,tramNight,SPACING} from './kit-tram.js';
import {addStationAdverts,addBuildingAdverts,setBillboardLighting,loadAdvertTexture} from './station-adverts.js';
import {createRailway} from './railway.js';
import {createFullMap} from './full-map.js';
import {setView,VIEW} from './soft-lines.js';
import {createGovernor} from './adaptive-resolution.js';
import {createBubbles,pickLine} from './bubbles.js';
import {createCrowd} from './crowd.js';
import {autoFullscreen,toggleFullscreen} from './fullscreen.js';
import {characterLighting,contactShadow,poseCyclist,posePedestrian,tripoPlayer} from './street-models.js';
import {journeyTerminus,nextStationIndex,fleetPlan,parkingScore,stationStopTarget,NOSE,announcementText} from './service.js';
import {terminalCurve,depotCurve,depotInner,depotExitCurve} from './routes.js';
import {crossingY,ROAD as crossingSurfaceLift} from './city/crossings.js';
import {junctionPavement,sideCrossing,crossingGeometry} from './alignment.js';
import {crossingRoutes} from './city/traffic-routes.js';
import {cityGraph,cityFootways} from './city/life-headless.js';
import {createTraffic,createPeople,midblockStage,stageAt} from './city/life.js';
import {createParkingLotLife} from './parking-lot.js';
let parkingLotLife=null;
import {stepCar,carFits,recoveryLane,updateRide} from './city/drive.js';
import {carReflections} from './city/car-reflections.js';
import {streetObstacles} from './city/car-obstacles.js';
import {createCarRadio} from './city/car-radio.js';
import {trafficLights} from './city/car-models.js';
import {zoneRule,plotPaving,setLotSampler,overlap} from './city/blocks.js';
import {installDirectionSigns} from './city/sign-placement.js';
import {cityPlots} from './city/plots-headless.js';
import {corridorPlots,authoredTowers} from './city/corridor-plots.js';
import {loadModernKit,renderModernBuildings} from './city/kit/hk-modern.js';
const kitLot=l=>l.model?.type==='massing'&&!l.model.blocks&&!!zoneRule(l.zone)&&!l.zone.startsWith('V')&&!(phase2&&l.phase2Development);// village compounds use the space behind existing street frontage
import * as T from 'three';
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {createAtmosphere,ATMOS} from './atmosphere.js';
import {Sky} from 'three/addons/objects/Sky.js';
import {LENGTH as BASE_LENGTH,STOPS as BASE_STOPS,fromChainage,toChainage as phase1Chainage,LOOP,END_STOP as BASE_END,CROSSINGS,cycleOffset,cycleHeight,setCycleTrackEnd,DEPOT,cycleBridgeHeight,cyclingSection,rideablePosition,CYCLE_BRIDGES,cycleSample,footpathHeight,PLATFORM_RISE,profileHeight,DATUM} from './alignment.js';
import {serviceRoute,phase2ReturnLink,phase2Hold,phase2Block} from './phase2-service.js';
import {PHASE2_STOPS,PHASE2_MAIN,PHASE2_A9_LOOP} from './phase2-alignment.js';
import {finishDrive,groundMaterials,paveForecourt,surveyGround,paintSurvey} from './street/drive-materials.js';
import {createLeafTrees,harvestTrees,breeze,treeNight} from './street/leaf-trees.js';
import {loadFeatureTrees} from './street/feature-trees.js';
import {setWetEffects,setWetWeather,installWetTrial,placeWetTrial,markStreet,updateWet,WET} from './wet-trial.js';
import {FX,TRIAL_STOP,setEffects,placeTrial,trialAt} from './look-trial.js';
import {lawnPatches,createLawn} from './street/lawn.js';
import {computeGroundPlan,planned as groundPlanned} from './city/ground-plan.js';
import {loadPlan,createGroundCover} from './street/ground-cover.js';
import {buildD6Underpass} from './city/d6-underpass.js';
import unseen from './city/unseen.json' with {type:'json'};
import {corridorPlanting} from './city/corridor-planting.js';
import {baked,loadBaked,takeRecording} from './baked.js';
import {surveySeen,createSight} from './unseen.js';
import {installCorridorSurfaces} from './street/corridor-surfaces.js';
import {TIN_YING_RAMP,TIN_YING_RAMP_JOIN,roadEarthworks} from './tin-ying.js';
import {pointInPolygon} from './lots/wand.js';
import {NAI_WAI_ORTHOPHOTO,groundLandsDNeighbourhood,removeLandsDFeatures,removeLandsDTransportConflicts,buildLandsDDistrict,LAU_FAU_SHAN_ASSET,LAU_FAU_SHAN_BOUNDS,A8_LANDSD_ASSET,A8_LANDSD_BOUNDS,A8_CYCLE_END,keepA8Crossing,withoutLandsDRoads,HA_TSUEN_LANDSD_ASSET,HA_TSUEN_LANDSD_BOUNDS,naiWaiImagery} from './landsd-districts.js';
import {castlePeakTrackReserve,castlePeakTrackGround} from './city/castle-peak-light-rail.js';
import {buildRoute10Carriageways,seatRoute10Piers,route10Spawn} from './city/route10.js';
import {LANDSD_INFRASTRUCTURE_ASSET,landsdInfrastructureIds,landsdOmittedHighwayIds,landsdRemovedBuildingIds,landsdRetainedBuildingIds,conflictsWithLandsDInfrastructure,landsdInfrastructureClear} from './landsd-infrastructure.js';
import {cachedCityTerrain,cityTerrainPlan,CITY_TERRAIN_ASSET} from './city/terrain-plan.js';
import {WEST_ROUTE10_TERRAIN_ASSET,HSK_VILLAGES_ASSET,buildWestRoute10Terrain,hskVillageReplacement,buildHskVillages,hskVillageSourceIds,hskVillageRoadConflictIds} from './landsd-hsk-scenery.js';
import {buildShekPoChannel,shekPoExcavation} from './city/shek-po-channel.js';
import {buildChungFuTile,TSW_NEIGHBOURS,CHUNG_FU_CHANNEL,inTinShuiWaiStrip,inChungFuChannel} from './chung-fu-tile.js';
import {buildPhase2Stations} from './phase2-stations.js';
import {buildPhase2World,a9Site,phase2GroundGrade,phase2Clear,phase2StreetClearance} from './phase2-world.js';
import {setSplatsVisibleForFeed} from './splat-lite.js';
import {addGreenBins} from './green-bin.js';
import {environmentStages,JUNCTIONS,UNDERPASSES,lampFade,sceneryClear,terrainLevel,renderedGround,stationAccess,setSceneryScale} from './environment.js';
import {buildLots,occupiedBy,nightMaterials as lotNightMaterials} from './lots/massing.js';
import {villageFrontageClear,villageRoadLayout} from './lots/village.js';
import {villageHouseLibrary,lightVillageWindows} from './lots/village-houses.js';
import {streetHeight,networkMask,surfaceSampler,frames,frameAt,halfWidth,presetOf} from './street/network.js';
import {RADIO_STATIONS, stationById} from './music-catalog.js';
import {cityDiagnostics,cityOverlay} from './city-plan.js';
import {createGraphicsPanel} from './graphics-panel.js';
import {readSetting,writeSetting} from './settings.js';
import {loadFurnitureModels,EMPTY as NO_FURNITURE} from './street/furniture.js';
import {PARKED_BAYS,DEPOT_Y} from './depot.js';
import {energyFlow,boxesOverlap,SCENARIOS,raining,dark} from './simulation.js';
import * as audio from './audio.js';
import './experience.css';
import './drive-hud.css';
import {followLanguage,language,nameStations,onLanguage,say,setLanguage} from './language.js';
import {ACTION_ROW,ICONS,PICK,SPEEDO,boardShown,createLineMap,createSpeedo,hudActions,linePlace,roundButton} from './drive-hud.js';
import {groundAt,walkStep,passengerLine,followWalking,JUMP_SPEED,GRAVITY,setExtensionGround} from './onfoot.js';
import {addSolidRoot,collectSolids,wallSlide,clearView,prepareNear,resetView} from './collision.js';
import {mergeByMaterial} from './batching.js';
import {RIDE_SEATS,DOORWAYS,PITCH,FLOOR_Y,STAND_EYE,SIT_EYE,seatZ,sectionOf,nearestSeat,aisleStep,rideCues,arrivalRows} from './passenger.js';
import {createCabWeather,setCabLight} from './cab.js';
import {WEATHER,addArrivalScreens,drawArrivalBoard} from './arrival-screens.js';
import {drawTramScreens,INSIDE_GLASS_OPACITY} from './tram-interior.js';
import {createRiders} from './riders.js';
import {createPlatformCrowd} from './station-crowd.js';
const asset=f=>import.meta.env.BASE_URL+'assets/'+f+(['art.glb','street-kit.glb'].includes(f)?'?v=street-kit-20260928':f.startsWith('station-')?'?v=stations-20261007-k1-glass':'');
import {doorLeafPose,handrailHazard,tractionLocked,verticalOverlap,doorsFit,driveStep,angleDelta,freeStep,MAX_WHEEL_ANGLE,approachStep,followingStop,crosserInPath} from './operating.js';
// Survey captures hide the driving vehicle.
const noCab=()=>state.mode==='free'||state.mode==='passenger';
const startupParams=new URLSearchParams(location.search);
const captureWorld=['landsdCapture','ozpCapture','inspectSite'].some(key=>startupParams.has(key));
const corridorWorld=!captureWorld;
const corridorScenery=new Set([LANDSD_INFRASTRUCTURE_ASSET,HSK_VILLAGES_ASSET,LAU_FAU_SHAN_ASSET,
 A8_LANDSD_ASSET,HA_TSUEN_LANDSD_ASSET,'chung-fu.glb',...TSW_NEIGHBOURS.map(t=>t.asset)]);
const phase2=startupParams.get('phase2')!=='0';
const crossingAllowed=phase2?keepA8Crossing:()=>true;
if(phase2)setCycleTrackEnd(A8_CYCLE_END);
const {length:LENGTH,stops:STOPS,sample,roadSection,project,projectFrame,laneOffset,curveRadius,laneRadius,returnOffset,end:END_STOP}=serviceRoute(phase2);
const driveDistance=routeDistance(sample,LENGTH);
let sight=null,farDetail=null;
const driveStats={shells:0,omitted:0,removedBuildings:0};
const tinYingJoin=phase2?project(PHASE2_MAIN.sample(TIN_YING_RAMP_JOIN).x,PHASE2_MAIN.sample(TIN_YING_RAMP_JOIN).z):Infinity;
const nearTinYingTurn=()=>phase2&&state.mode==='explore'&&!state.returning&&!state.depotRoute&&state.s>=tinYingJoin-125&&state.s<=tinYingJoin+.8;
const highwaySpawn={id:'city-drive-route10',name:'City drive · Route 10 viaduct',zh:'市區駕駛 · 十號幹線高架橋'};
let cityPlotsDrawn=[],leafTrees=null,lawn=null;
const cityRoadStarts=phase2&&!corridorWorld?[
 {id:'city-drive-tin-wah',name:'City drive · Tin Wah Road',zh:'市區駕駛 · 天華路',x:286.85,y:-1.34,z:-4001.10,heading:-.654},
 {id:'city-drive-tin-ying',name:'City drive · Tin Ying underpass',zh:'市區駕駛 · 天影路下通道',x:716.97,y:-3.36,z:-4289.48,heading:2.837},
 {id:'city-drive-san-wai',name:'City drive · San Wai D8',zh:'市區駕駛 · 新圍 D8號路',x:-133.83,y:6.4,z:-1936.84,heading:.063},
 {id:'city-drive-hsk',name:'City drive · A2 north',zh:'市區駕駛 · 洪水橋站北',x:153.48,y:3.24,z:-994.5,heading:2.714}
]:[];
const extensionSpawns=phase2?STOPS.slice(BASE_STOPS.length):[];
// Free roam starts that this city still has: no cars, and Road D7 and Lau Fau Shan are not built here. The new stations follow the first seven.
const freeStarts=(()=>{const list=FREE_SPAWNS.filter(p=>!p.car&&!['hsk-d7-walk','lau-fau-shan'].includes(p.id)),at=list.findIndex(p=>p.id===BASE_STOPS.at(-1).id)+1;list.splice(at,0,...extensionSpawns);return list;})();
const toChainage=s=>s<=BASE_LENGTH?phase1Chainage(s):phase1Chainage(BASE_LENGTH)+(s-BASE_LENGTH);
const riverMap=phase2?CHUNG_FU_CHANNEL:[];
const routeMap=Array.from({length:Math.ceil(LENGTH/12)+1},(_,i)=>sample(Math.min(i*12,LENGTH)));
const rampMap=phase2?Array.from({length:Math.ceil(TIN_YING_RAMP.length/12)+1},(_,i)=>TIN_YING_RAMP.sample(i*12)):[];
const nearestStation=s=>phase2?STOPS.reduce((best,st,i)=>Math.abs(st.s-s)<Math.abs(STOPS[best].s-s)?i:best,0):baseNearestStation(s);
const branchHold=(s,dir,participants,self)=>phase2?phase2Hold(s,dir,participants,self):null;
const bendSpeeds=new Map(),phase2Speed=(s,dir=1)=>{const k=Math.round(s/2)*dir+(dir>0?0:-1e5);let v=bendSpeeds.get(k);if(v===undefined)bendSpeeds.set(k,v=bendSpeed(Math.round(s/2)*2,dir));return v;};// the bends never change: each two metres is worked out once
const bendSpeed=(s,dir)=>phase2&&s>BASE_LENGTH?Math.min(40/3.6,Math.sqrt(.72*curveRadius(s)),Math.sqrt(.5*laneRadius(s,dir))):phase2?Math.max(4.5,Math.sqrt(.9*laneRadius(s,dir))):Infinity;
// The speed to hold now so that every bend and lane change of the next 60 m is taken gently, braking no harder than 0.7 m/s².
const speedAhead=(s,dir=1)=>{let v=Infinity;if(phase2)for(let d=0;d<=60;d+=6)v=Math.min(v,Math.sqrt(phase2Speed(s+dir*d,dir)**2+1.4*d));return v;};
let extensionWorld,extensionStations,westernTerrain,corridorWeather;
const $=s=>document.querySelector(s),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=(a,b,t)=>a+(b-a)*clamp(t,0,1);
const point=(s,lat=0)=>{let p=sample(s);return new T.Vector3(p.x+p.lx*lat,p.y,p.z+p.lz*lat);};
const state={screen:'loading',mode:'service',avatar:'drive',tinYingDistance:null,condition:'morning',headway:300,s:stationStopTarget(STOPS[0]),v:0,lat:5.4,steer:0,yaw:0,park:true,door:0,doorTarget:0,doorSide:1,ramp:0,rampTarget:0,index:0,phase:'approach',dwell:0,pax:0,score:0,energy:0,regen:0,battery:92,time:0,cruise:false,dial:false,guide:true,cam:0,muted:false,indicator:0,accel:0,travel:0,served:[],skipped:[],missed:[],incidents:0,penalties:0,crashed:false,hold:0,priority:false,loopS:0,loopDone:false,requestAck:false,requestRequired:false,freeX:0,freeY:0,freeZ:0,freeS:0,freeSpeed:0,freeHeading:0,frameTimes:[],frames:0};
const mobile=matchMedia('(pointer:coarse)').matches;document.documentElement.classList.toggle('mobile',mobile);document.documentElement.classList.toggle('lite',LITE);
quickFigureBounds();simplerLight(undefined,!LITE);
const HELP=['full','speed','off'],HELP_LABEL={full:'Cruise: full',speed:'Cruise: steering only',off:'Cruise: off'};
let helpSeg=null,help=HELP.includes(readSetting('sgmts-cruise'))?readSetting('sgmts-cruise'):'full';
state.guide=help!=='off';
const keys=new Set(), errors=[];let ready=false,arrivalBoards=[],boardClock=-1,riders=null,riderSeats=new Set(),vehicle,ai=[],depotVehicles=[],stations=[],signalObjects=[],traffic=[],walkerObjects=[],plazaPeople=[],sitters=[],joggers=[],seats=[],crossers=[],cyclists=[],dogs=[],cityCatActors=[],plazaCats=[],last=performance.now(),hudTick=0,elapsed=0,toastTime=0,cruiseTarget=0;
const cats=()=>[...cityCatActors,...plazaCats];
// Near plane per camera: 24-bit depth resolves about d²/(near·2²⁴), so the furthest usable near plane keeps kerbs, paint and
// billboard art from z-fighting in the distance. Third person / cockpit / bird's-eye / platform.
const NEAR=[1,.1,2,.3];
const CAMERAS=['Third person / 跟隨','Cockpit / 駕駛室','Bird’s-eye / 鳥瞰','Platform / 月台'];
const logoBase=import.meta.env.BASE_URL+'branding/sgmts-drive-';
const HOME_ICON=Object.fromEntries(Object.entries({play:'<path d="M7 5l12 7-12 7z" fill="currentColor" stroke="none"/>',sliders:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',pad:'<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M8 10v4M6 12h4M15.5 11h.01M18 13h.01"/>',music:'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',map:'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',back:'<path d="M15 5l-7 7 7 7"/>',expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}).map(([k,d])=>[k,`<span class="mbtn-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`]));
document.body.innerHTML=`<svg aria-hidden="true" width="0" height="0" style="position:absolute;pointer-events:none"><defs><filter id="logo-key-light" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 -4 0 0 0 3.85" result="r"/><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 -4 0 3.85" result="b"/><feComposite in="r" in2="b" operator="over"/><feComposite in2="SourceGraphic" operator="in"/></filter><filter id="logo-key-dark" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 4 0 0 0 -1.8" result="r"/><feColorMatrix in="SourceGraphic" type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 4 0 0 -1.92" result="g"/><feComposite in="r" in2="g" operator="over"/></filter></defs></svg><div id="viewport"></div><div id="load"></div>
<div id="identity"><span class="brand-dot"></span><strong>SGMTS <span>DRIVE</span></strong><small>洪水橋 · 廈村</small></div>
<div id="top-actions"><label class="operation-control">Headway <select id="headway" aria-label="SGMTS departure headway"><option value="300" selected>5 min · 6 running</option><option value="210">3.5 min · 17 running · pairs</option></select></label><button id="night">日 / 夜 Day · Night</button></div>
<video id="film" src="${import.meta.env.BASE_URL}film/menu.mp4" poster="${import.meta.env.BASE_URL}film/menu.jpg" muted loop autoplay playsinline aria-hidden="true"></video><section id="menu" class="sheet hidden" data-stage="title"><div id="title-screen" class="home"><div class="hm-bar hm-top"><span class="hm-legal"><span>Fictional simulation</span><i></i><span>Map data © Lands Department, HKSAR</span></span><div class="hm-tools"><button type="button" class="hm-tool" id="hm-music">${HOME_ICON.music}<span>音樂 Music</span></button><button type="button" class="hm-tool" id="hm-fullscreen">${HOME_ICON.expand}<span>全螢幕 Full screen</span></button></div></div>
<div class="hm-left"><img class="hm-logo" src="${logoBase}dark.webp" alt="SGMTS Drive · Hung Shui Kiu · Ha Tsuen"><nav class="hm-menu" aria-label="Main menu"><button type="button" class="mbtn focus" data-go="begin">${HOME_ICON.play}<span class="mbtn-label"><b>開始行程</b><small>START JOURNEY</small></span></button><button type="button" class="mbtn" data-go="settings">${HOME_ICON.gear}<span class="mbtn-label"><b>設定</b><small>SETTINGS</small></span></button><button type="button" class="mbtn" data-go="controls">${HOME_ICON.pad}<span class="mbtn-label"><b>操作說明</b><small>CONTROLS</small></span></button></nav></div>
<div class="hm-bar hm-bot"><span class="hm-tag">小提示 TIP</span><span class="hm-tip" id="hm-tip"></span><div class="hm-loc"><i></i><b>泥圍 Nai Wai</b><small>HUNG SHUI KIU · NEW TERRITORIES</small></div></div></div>
<div id="choose-screen"><div class="emblem emblem-small"><img class="brand-logo" src="${logoBase}light.webp" alt=""></div><div class="panel"><h2>Time of day <small>時段</small></h2><div class="pick-row five" data-for="condition"><button type="button" data-value="morning" data-hotkey="1">${PICK.morning}<b>Morning</b><small>早晨</small></button><button type="button" data-value="sunset" data-hotkey="2">${PICK.sunset}<b>Golden hour</b><small>黃昏</small></button><button type="button" data-value="rain" data-hotkey="3">${PICK.rain}<b>Rain</b><small>雨天</small></button><button type="button" data-value="night" data-hotkey="4">${PICK.night}<b>Night</b><small>夜間</small></button><button type="button" data-value="nightrain" data-hotkey="5">${PICK.nightrain}<b>Rainy night</b><small>雨夜</small></button></div><h2>Play type <small>模式</small></h2><div class="pick-row three" data-for="mode"><button type="button" data-value="service" data-hotkey="S">${PICK.service}<b>Drive</b><small>駕駛</small></button><button type="button" data-value="passenger" data-hotkey="P">${PICK.passenger}<b>Passenger</b><small>乘客</small></button><button type="button" data-value="free" data-hotkey="F">${PICK.free}<b>Free roam</b><small>自由探索</small></button></div><section id="spawn-picker" hidden><label for="spawn-location">Start at <small>出發地點</small></label><select id="spawn-location">${freeStarts.map(p=>`<option value="${p.id}">${p.name} · ${p.zh}</option>`).join('')}</select></section><fieldset class="music-picker"><legend>Music <small>音樂</small></legend><label for="menu-track">Menu music <small>選單音樂</small></label><select id="menu-track"></select><label for="game-track">Gameplay music <small>遊戲音樂</small></label><select id="game-track"></select><small>Automatic follows the scene. Your choices are saved.</small><output id="music-playing" aria-live="polite"></output></fieldset><div class="launch"><button id="menu-music" type="button">♫ Play menu music</button><button id="begin" class="primary">${ICONS.go}<b>Begin</b><small>開始駕駛</small></button></div><select id="condition" hidden><option value="morning">Morning</option><option value="sunset">Golden hour</option><option value="rain">Rainy rush hour</option><option value="night">Night</option><option value="nightrain">Rainy night</option></select><select id="mode" hidden><option value="service">Drive</option><option value="passenger">Passenger</option><option value="free">Free roam</option></select></div></div></section>
<div id="hud" class="hidden"><button type="button" id="line-map" aria-label="Open full map"></button><div id="hud-tools">${roundButton('id="options-button"','menu','Menu')}${roundButton('id="clean-view" aria-pressed="false"','hide','Hide interface')}</div><div id="next-panel" hidden><small id="service-label">LINE 01 · NORTHBOUND</small><div id="stop-banner" data-as-is hidden></div><h2 id="next">泥圍 · Nai Wai</h2><div id="next-distance"></div><div id="signal-status"></div><div id="board" hidden><div class="clock"><b id="clock-now">08:15:00</b><span id="clock-due"></span></div><div class="cells"><div class="cell" id="time-cell"><small id="time-label">尚餘 TIME LEFT</small><b id="time-left">—</b></div><div class="cell" id="mark-cell"><small id="mark-label">停車位置 STOP MARK</small><b id="stop-mark">—</b></div></div><div id="precision" hidden><div class="track"><i></i></div><span id="precision-label"></span></div><div class="load"><span>乘客 On board <b id="onboard">0</b></span><span>分數 Score <b id="board-score">0</b></span><span id="profit" hidden></span></div></div></div><div id="score-panel"><small>SERVICE SCORE</small><b id="score">0000</b><span id="pax"></span><span id="schedule"></span></div><div id="instruction" role="status"></div><div id="dwell"><i></i><span></span></div><div id="act-row">${ACTION_ROW}</div>${roundButton('id="camera"','camera','Change camera')}<div id="drive-pad">${SPEEDO}${roundButton('data-action="stop"','stop','Stop','Stop')}${roundButton('data-action="go"','go','Go','Go')}</div><div id="telemetry"></div><div id="buttons"><button data-action="park">停車制動 Parking brake</button><button data-action="doors">車門 Doors</button><button data-action="ramp">斜板 Boarding ramp</button><button data-action="priority">確認要求 Acknowledge request</button></div></div>
<div id="toast" role="status"></div><div id="pause-sheet" class="modal hidden pm"><header class="pm-head"><img class="pm-logo" src="${logoBase}dark.webp" alt="SGMTS Drive"><span class="pm-title"><b>選單</b><small>MENU</small></span></header><nav class="pm-list" aria-label="Menu"><button type="button" id="resume" class="mbtn focus" data-pm="resume">${HOME_ICON.play}<span class="mbtn-label"><b>繼續</b><small>RESUME</small></span></button><button type="button" class="mbtn" data-pm="map">${HOME_ICON.map}<span class="mbtn-label"><b>地圖</b><small>MAP</small></span></button><button type="button" class="mbtn" data-pm="settings">${HOME_ICON.gear}<span class="mbtn-label"><b>設定</b><small>SETTINGS</small></span></button><button type="button" class="mbtn" data-pm="controls">${HOME_ICON.pad}<span class="mbtn-label"><b>操作說明</b><small>CONTROLS</small></span></button><button type="button" class="mbtn" data-pm="fullscreen">${HOME_ICON.expand}<span class="mbtn-label"><b>全螢幕</b><small>FULLSCREEN</small></span></button><button type="button" class="mbtn menu-return" data-pm="title">${HOME_ICON.back}<span class="mbtn-label"><b>回到主選單</b><small>RETURN TO TITLE</small></span></button></nav><section class="pm-stage"><div class="pm-card" id="pm-card"></div><div class="pm-host" id="pm-host" hidden></div></section><footer class="pm-keys"><kbd>Enter</kbd>選擇 <kbd>Esc</kbd>返回 <kbd>P</kbd>繼續</footer></div><div id="report" class="modal hidden"><small>OPERATIONAL PERFORMANCE</small><h1>Journey complete.</h1><div id="report-grade"></div><div id="report-data"></div><button class="menu-return primary">Another journey / 再次出發 ↗</button></div><div id="footnote">DRAWING-LED INTERPRETATION · 圖則參考模擬</div>`;
;
nameStations(STOPS);followLanguage();
const loadingScreen=createLoadingScreen($('#load'),STOPS,logoBase);
state.loadingVariant=$('#load').dataset.loadingVariant;
state.menuMusic='auto';state.gameMusic='auto';
try{
 const saved=JSON.parse(localStorage.getItem('sgmts-music')||'{}');
 const oldStation=saved.sharedRadio?null:readSetting('city-car-radio');
 const valid=value=>['auto','off'].includes(value)||audio.MUSIC_TRACKS.some(t=>t.id===value);
 if(valid(saved.menuMusic))state.menuMusic=saved.menuMusic;
 const game=oldStation??saved.gameMusic;
 if(valid(game)||stationById.has(game))state.gameMusic=game;
 if(oldStation)saveMusicChoices();
}catch{}
audio.updateMusic(state); // The first player gesture unlocks audio.
$('#options-button').onclick=()=>action('pause');$('#line-map').onclick=()=>openMap();
const drawLine=createLineMap($('#line-map')),drawSpeed=createSpeedo($('#speedo'));
$('#speed-control').oninput=e=>{state.speedSetting=Number(e.target.value);$('#target-speed').value=state.speedSetting;if(state.speedSetting===0){action('stop');return;}action('go');};
// What the Menu keeps (Settings tabs below): music, timetable, score and the lesser vehicle controls.
const journeyMusic=document.createElement('fieldset');journeyMusic.className='music-picker journey-music';journeyMusic.innerHTML='<label for="journey-track">行車電台</label><select id="journey-track"></select><output id="journey-music-playing" aria-live="polite"></output>';document.body.append(journeyMusic);
// Touch pad: the joystick and buttons press the same keys as the desktop, so touch and keyboard share one code path.
const pad=document.createElement('div');pad.id='touch-pad';pad.innerHTML='<div id="joystick" role="application" aria-label="Movement joystick"><i></i></div><button id="pad-enter" data-key="Enter"><b>⏏</b><small>Walk</small></button><button id="pad-talk" data-key="KeyE"><b>💬</b><small>Talk</small></button><button id="pad-up" data-key="Space"><b>▲</b><small>Jump</small></button><button id="pad-down" data-key="ControlLeft"><b>▼</b><small>Down</small></button><button id="pad-fast" data-key="ShiftLeft"><b>»</b><small>Fast</small></button><button id="pad-brake" data-key="Space"><b>■</b><small>Brake</small></button><button id="pad-sit" data-key="KeyX"><b>⇵</b><small>Sit</small></button>';$('#hud').append(pad);
const capture=(el,e)=>{try{el.setPointerCapture(e.pointerId);}catch{}},press=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code}));
for(const b of pad.querySelectorAll('button')){b.onpointerdown=e=>{e.preventDefault();press(b.dataset.key,true);capture(b,e);};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>press(b.dataset.key,false);}
const joystick=$('#joystick');const STICK_KEYS=['KeyW','KeyS','KeyA','KeyD','ShiftLeft'];let stick=null,stickX=0,stickY=0;
function releaseStick(){if(stick===null)return;stick=null;stickX=stickY=0;joystick.firstChild.style.transform='';if(state.avatar!=='car')STICK_KEYS.forEach(k=>keys.delete(k));}
function moveStick(e){const r=joystick.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/R,y=(e.clientY-r.top-R)/R;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}joystick.firstChild.style.transform=`translate(${x*R*.6}px,${y*R*.6}px)`;
 stickX=x;stickY=y;if(state.avatar==='car'||state.avatar==='drive'&&state.mode!=='free')return;
 const on={KeyW:y<-.35,KeyS:y>.35,KeyA:x<-.35,KeyD:x>.35,ShiftLeft:m>.95};for(const k of STICK_KEYS)on[k]?keys.add(k):keys.delete(k);}
joystick.onpointerdown=e=>{e.preventDefault();if(stick!==null)return;stick=e.pointerId;moveStick(e);capture(joystick,e);};joystick.onpointermove=e=>{if(e.pointerId===stick)moveStick(e);};joystick.onpointerup=joystick.onpointercancel=joystick.onlostpointercapture=e=>{if(stick===e.pointerId)releaseStick();};
// Keyboard wording in prompts becomes touch wording on phones.
const touchText=t=>mobile?t.replace(/WASD walk · Shift run( · Space jump)? · (mouse look|click the scene, then move the mouse to look)/,'joystick to walk (push fully to run) · ▲ jump · drag to look').replace('W pedal · S brake','joystick up to pedal · down to brake').replace(/A\/D change side/,'left/right to change side').replace(/\bE (to chat|talk|· talk)/,'💬 $1').replace(/(press )?\bEnter\b/g,'⏏').replace(/move (the )?mouse to look(, scroll to zoom)?/,'drag to look').replace('WASD move · Shift boost · Space/Ctrl altitude','joystick to fly (push fully to boost) · ▲/▼ altitude · drag to look'):t;
const stack=document.createElement('div');stack.id='hud-stack';stack.append($('#instruction'),$('#toast'));$('#hud').append(stack);
let tipsEnabled=true;try{tipsEnabled=localStorage.getItem('sgmts-tips')!=='off';}catch{}
function setTips(on){tipsEnabled=on;try{localStorage.setItem('sgmts-tips',on?'on':'off');}catch{}lastPrompt='';promptUntil=performance.now()+5500;document.body.classList.toggle('tips-off',!on);contextualPrompt(...currentPrompt);}
document.body.classList.toggle('tips-off',!tipsEnabled);
let currentPrompt=[],lastPrompt='',promptUntil=0,saidPrompt;
function highlightTip(action){
 const targets=tipsEnabled&&state.screen==='driving'&&action?[...document.querySelectorAll(`[data-action="${action}"]`)]:[];
 const target=targets.find(el=>el.checkVisibility({checkVisibilityCSS:true}));
 const button=target||(targets.length?$('#options-button'):null);// in the Menu's settings
 document.querySelectorAll('.tip-target').forEach(el=>{if(el!==button){el.classList.remove('tip-target');el.removeAttribute('aria-describedby');}});
 if(button){button.classList.add('tip-target');button.setAttribute('aria-describedby','instruction');}
}
// Action prompts stay up until done; informational ones fade after 5.5 s (keyed so a changing distance does not restart the timer).
function contextualPrompt(text,persistent=false,key=text,action=null){currentPrompt=[text,persistent,key,action];if(key!==lastPrompt){lastPrompt=key;promptUntil=performance.now()+5500;}const visible=tipsEnabled&&!!text&&(!!persistent||performance.now()<promptUntil);if(text!==saidPrompt){saidPrompt=text;$('#instruction').textContent=touchText(text||'');}$('#instruction').classList.toggle('action',!!persistent);$('#instruction').classList.toggle('prompt-visible',visible);highlightTip(visible?action:null);}
// Edges are smoothed everywhere: a phone's chip does it in its tile memory, and without it every bar and wire blinks. Sharpness is pixel ratio: phones render up to 1.75× (tablets 1.5×, desktops 1.75×) and the governor trades it against frame time (src/adaptive-resolution.js).
const tablet=/iPad|Tablet/i.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent),maxRatio=Math.max(.85,Math.min(devicePixelRatio||1,mobile?(tablet?1.5:1.75):1.75)),
 newGovernor=target=>createGovernor({min:Math.min(maxRatio,mobile?LITE?1:.9:1),max:maxRatio,start:Math.min(maxRatio,mobile?LITE?1.25:1:1.5),target}),pace=LITE?createPace():null;
let governor=newGovernor();
const renderer=(()=>{try{return new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){loadingScreen.fail('3D graphics could not start. Enable WebGL or try another browser.');throw error;}})();renderer.setPixelRatio(governor.ratio);renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=LITE?T.BasicShadowMap:T.PCFSoftShadowMap;$('#viewport').appendChild(renderer.domElement);
const cinematicGraphics=!LITE&&readSetting('sgmts-graphics')==='cinematic';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.15,1600);scene.fog=new T.FogExp2(0xb8cdd6,.0012);
// The scene root never moves; avoid forcing every descendant world matrix dirty each frame.
scene.matrixAutoUpdate=false;
const sky=new Sky();sky.scale.setScalar(45000);sky.material.uniforms.turbidity.value=3;sky.material.uniforms.rayleigh.value=1.25;sky.material.uniforms.mieCoefficient.value=.005;sky.material.uniforms.mieDirectionalG.value=.83;sky.material.uniforms.sunPosition.value.set(-.5,.4,-.3);scene.add(sky);
const ambient=new T.HemisphereLight(0xd1e2e7,0x697461,.7);scene.add(ambient);const sun=new T.DirectionalLight(0xffe5bd,3.0);sun.castShadow=true;
// ponytail: Concentrate the map around the moving vehicle so thin railings and leaves keep their shadows.
const shadowHalf=LITE?45:mobile?55:72,shadowSize=cinematic=>mobile?1024:cinematic?2048:1536;
sun.shadow.mapSize.setScalar(shadowSize(cinematicGraphics));Object.assign(sun.shadow.camera,{left:-shadowHalf,right:shadowHalf,top:shadowHalf,bottom:-shadowHalf,near:1,far:480});sun.shadow.camera.userData.isShadow=true;sun.shadow.bias=-.00025;sun.shadow.normalBias=.035;scene.add(sun,sun.target);
// Sky-lit reflections, height fog, clouds/night sky and (desktop) AO, sun shafts, bloom and grade.
const atmosphere=createAtmosphere({renderer,scene,camera,sky,sun,ambient,quality:cinematicGraphics?'high':'low',corridor:corridorWorld});atmosphere.onLightning=delay=>audio.thunder(delay);
// Smooth keeps the world and lighting, with fewer full-screen passes and a smaller shadow map.
// Graphics: the Smooth / Cinematic preset plus the Graphics panel's overrides (src/graphics-panel.js, ⚙ button on the right).
const surveyedTerrainMaterials=new Map();
let satelliteVisible=true;
function applySatelliteImagery(visible,root){
 if(root)root.traverse(mesh=>{
  const m=mesh.material;
  if(mesh.isMesh&&mesh.userData.category==='terrain'&&m?.map&&!surveyedTerrainMaterials.has(m)){
   surveyedTerrainMaterials.set(m,{map:m.map,color:m.color.clone()});
  }
 });
 satelliteVisible=visible;
 naiWaiImagery.value=visible?1:0;
 for(const [material,{map,color}] of surveyedTerrainMaterials){
  const texture=visible?map:null;
  if(material.map===texture)continue;
  material.map=texture;
  if(visible)material.color.copy(color);else material.color.setHex(0x8a936e);
  material.needsUpdate=true;
 }
}
let joinedPlain=null,copies=null,gfx=null,shadowTick=0,shadowForce=true,sunMovedSinceShadow=false,lastCpu=0;
// `castShadow` is compiled into every material: turning it off on the move rebuilt some 40 of them, seconds of stall on a phone. At night, and when
// the governor gives shadows up, they fade to nothing and are not redrawn instead. Only the Graphics panel's own Off really removes them.
function sunShadow(on){sun.castShadow=on;sun.shadow.intensity=!dark(state.condition)&&governor.shed<3&&!(LITE&&raining(state.condition))/* an overcast sky throws none, and they are a tenth of a phone's work */?1:0;}
function shadowMap(size){shadowForce=true;sunShadow(size>0);if(size>0&&sun.shadow.mapSize.x!==size){sun.shadow.mapSize.setScalar(size);sun.shadow.map?.dispose();sun.shadow.map=null;}}
function setGraphics(cinematic,g=gfx?.settings){atmosphere.setCinematic(cinematic);const s=g?.shadow;shadowMap(s==null||s==='auto'?shadowSize(cinematic):s);}
setGraphics(cinematicGraphics);renderer.info.autoReset=false;// the performance overlay counts every pass of a frame
if(corridorWorld&&!mobile)placeTrial(sample(STOPS[TRIAL_STOP].s));// phones: no trial
if(corridorWorld&&!LITE)placeWetTrial(sample);
gfx=createGraphicsPanel({satelliteAvailable:!corridorWorld,trial:corridorWorld&&!mobile,wetTrial:corridorWorld&&!LITE,getPreset:()=>LITE?'lite':atmosphere.cinematic?'cinematic':'smooth',setPreset:p=>{if(p==='lite'||LITE){if(p!=='lite')writeSetting('sgmts-graphics',p);if((p==='lite')!==LITE)setLite(p==='lite');return;}setGraphics(p==='cinematic');writeSetting('sgmts-graphics',p);},
 apply:g=>{setEffects(g.fx);setWetEffects(g.fx);applySatelliteImagery(corridorWorld||g.satellite);setGraphics(atmosphere.cinematic,g);atmosphere.setPasses({bloom:g.bloom,post:g.post});governor.suspend(1);renderer.setPixelRatio(g.scale==='auto'?governor.ratio:g.scale);renderer.setSize(innerWidth,innerHeight);atmosphere.setSize(innerWidth,innerHeight);}});
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);let manifest,environment,streetKit,railway,kitCity,colleagueModels,vehicleModels,villageHouses;
const PEDESTRIAN_COUNT=TRIPO_PEOPLE.length;
const GORDON=COLLEAGUES.findIndex(c=>c.name==='Gordon KWAN'),stationCast=STOPS.map(()=>new Set());
// Cyclists and the player need their own rigs immediately. Other colleagues first use a ready pedestrian rig.
const CYCLIST=COLLEAGUES.findIndex(c=>c.file===cyclistFile);
const starterCast=index=>index>=COLLEAGUES.length||index===GORDON||index===CYCLIST;
const waitingCast=new Map();
function colleague(index){
 index=index%TRIPO_PEOPLE.length;
 const entry=TRIPO_PEOPLE[index],fallback=COLLEAGUES.length+index%7;
 const source=colleagueModels[index]??colleagueModels[fallback];
 const group=tripoPlayer(source,entry.height,entry.name,colleagueModels[index]&&entry.baked);
 group.userData.characterId=entry.file;
 if(entry.age)group.userData.age=entry.age;
 if(!colleagueModels[index]){
  if(!waitingCast.has(index))waitingCast.set(index,[]);
  waitingCast.get(index).push(group);
 }
 return group;
}
async function installColleague(index,source){
 colleagueModels[index]=source;
 const entry=TRIPO_PEOPLE[index],actors=waitingCast.get(index)??[];
 for(const actor of actors){
  const detail=tripoPlayer(source,entry.height,entry.name,entry.baked);
  characterLighting(detail);
  const skin=detail.children[0],old=actor.children[0];
  // Keep the actor and contact shadow in place (including hidden saloon and scooter shadows).
  old.removeFromParent();
  old.traverse(n=>{if(n.isMesh)for(const m of [].concat(n.material))m.dispose();});
  skin.traverse(n=>{if(n.isSkinnedMesh)n.castShadow=false;});
  actor.add(skin);
  Object.assign(actor.userData,{rig:detail.userData.rig,tripoAnimation:detail.userData.tripoAnimation,characterGlow:detail.userData.characterGlow});
  posePedestrian(actor,0);
  peopleGlowTick=0;
  await new Promise(requestAnimationFrame);
 }
 waitingCast.delete(index);
}
function stationPerson(s,preferred=0){const used=stationCast[nearestStation(s)];for(let n=0;n<TRIPO_PEOPLE.length;n++){const i=(preferred+n)%TRIPO_PEOPLE.length;if(i===GORDON||used.has(i))continue;used.add(i);return streetModel('pedestrian_'+i);}return null;}
function distinctPeople(){
 const actors=[...sitters,...crossers,...plazaPeople,...walkerObjects.map(p=>({...p,s:STOPS[p.station].s,at:p.side})),...joggers,...cyclists.map(p=>({...p,person:p.rider||p.group.getObjectByName('seated_rider')})),...scooters.map(p=>({...p,person:p.group.userData.rider}))];
 uniqueStationPeople(actors,nearestStation);
 for(const p of sitters)p.seat.taken=p.group.visible;
 if(player.seat)player.seat.taken=true;
}

function streetModel(name){
 const pedestrian=/^pedestrian_/.test(name);let group;
 if(pedestrian){const index=Number(name.slice(11));group=colleague(index===GORDON?0:index);}
 else if(vehicleModels?.has(name)){group=vehicleModels.get(name).clone(true);}
 else{const model=streetKit.getObjectByName(name);if(!model)throw Error('Missing street model '+name);group=name==='cyclist'?cloneSkinned(model):model.clone(true);
  if(name==='cyclist'){const old=group.getObjectByName('seated_rider');old?.removeFromParent();const rider=colleague(CYCLIST);rider.name='seated_rider';rider.getObjectByName('contact shadow')?.removeFromParent();group.add(rider);}}
 group.traverse(n=>{if(n.isMesh){n.castShadow=!n.isSkinnedMesh;n.receiveShadow=true;}});
 if(/^(pedestrian_|cyclist|scooter)/.test(name)){characterLighting(group);litPeople.push(group);}
 return group;}
const litPeople=[],_glowPos=new T.Vector3();let peopleGlowTick=0,peopleWereLit=false;
// Baked-style lamp glow on people: the brightest nearby lamp within ~14 m of a person lifts their materials at night.
function glowPeople(night){
 if(!night){if(peopleWereLit){for(const g of litPeople)g.userData.characterGlow.value=0;peopleWereLit=false;}return;}
 if(peopleGlowTick++%15)return;peopleWereLit=true;
 const lamps=environment.lampPositions.filter(l=>Math.abs(l.x-camera.position.x)<180&&Math.abs(l.z-camera.position.z)<180);
 for(const g of litPeople){if(!g.visible)continue;const p=g.getWorldPosition(_glowPos);if(p.distanceToSquared(camera.position)>170*170)continue;let glow=0;
  for(const l of lamps){const h=l.y-p.y;if(h<1.5||h>16)continue;const d2=(l.x-p.x)**2+(l.z-p.z)**2,r=l.kind==='mast'?24:13;if(d2<r*r*4)glow=Math.max(glow,Math.exp(-d2/(r*r)));}
  g.userData.characterGlow.value=glow*.55;}}
window.addEventListener('error',e=>errors.push(e.message));window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
function toast(text,seconds=4){text=touchText(text);$('#toast').textContent=text;$('#toast').classList.add('visible');toastTime=seconds;}
function meshBox(w,h,d,color){return new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.65}));}
const spillCanvas=document.createElement('canvas');spillCanvas.width=spillCanvas.height=64;const spillContext=spillCanvas.getContext('2d'),spillGradient=spillContext.createRadialGradient(32,32,0,32,32,32);spillGradient.addColorStop(0,'rgba(255,244,215,.55)');spillGradient.addColorStop(1,'rgba(255,244,215,0)');spillContext.fillStyle=spillGradient;spillContext.fillRect(0,0,64,64);const spillMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(spillCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.55});
// Northbound services show 產業園 at both ends, southbound 泥圍 (LED orange, unlit by scene lighting).
const DEST_GEOMETRY=new T.PlaneGeometry(.62,.2).rotateX(-Math.PI/2),DEST_MATERIALS=Object.fromEntries([STOPS.at(-1).zh,'泥圍'].map(text=>{const c=document.createElement('canvas');c.width=512;c.height=160;const x=c.getContext('2d');
 x.fillStyle='#120a04';x.fillRect(0,0,512,160);x.font="bold 116px 'PingFang HK','Noto Sans CJK TC','Microsoft JhengHei',sans-serif";x.textAlign='center';x.textBaseline='middle';x.shadowColor='#ff8a1c';x.shadowBlur=18;x.fillStyle='#ffb347';x.fillText(text,256,84);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return [text,new T.MeshBasicMaterial({map:t,toneMapped:false})];}));
function showDestination(tram,northbound){const text=northbound?STOPS.at(-1).zh:'泥圍';if(tram.destText===text)return;tram.destText=text;for(const m of tram.destSigns||[])m.material=DEST_MATERIALS[text];}
// ponytail: run once on the loaded model; all 23 vehicles clone the fused geometry. Saloon, cab and door parts become one mesh per
// material (screens, destination signs, steering wheel and wipers stay separate because the game drives them individually).
// The trackless tram (src/kit-tram.js), with the lights this game hangs on every vehicle.
function setupTram(isAI=false){
 const tram=createKitTram(isAI,DEST_MATERIALS['泥圍']);
 for(const section of tram.sections){
  scene.add(section);
  if(!isAI){const light=new T.PointLight(0xffe9cb,0,5,2);light.name='Passenger ceiling light';light.position.set(0,2.3,0);section.add(light);}
  for(const side of [-1,1]){const spill=new T.Mesh(new T.PlaneGeometry(3.5,9),spillMaterial);spill.name='Interior light spill';spill.rotation.x=-Math.PI/2;spill.position.set(side*2,.055,0);spill.visible=false;section.add(spill);}
 }
 return tram;
}
function poseTram(t,s,lat,reverse=false,door=0,loop=false){
 const spacing=SPACING;let prev=null;
 if(!t.isAI){const front=loop?LOOP.sample(s):point(s,lat),pos=new T.Vector3(front.x,loop?front.y:front.y,front.z);
  if(!t.posed||!t.trail||pos.distanceTo(t.trail.at(-1))>8){t.trail=[];for(let d=35;d>=0;d-=.5){const q=loop?LOOP.sample(s-d):point(Math.max(0,s-d),lat);t.trail.push(new T.Vector3(q.x,q.y,q.z));}}
  else if(state.v<0){
   // Reversing retraces the travelled path: drop points the nose has backed over instead of folding the trail.
   while(t.trail.length>2){const a=t.trail.at(-2),b=t.trail.at(-1),ab=b.clone().sub(a);if(pos.clone().sub(a).dot(ab)<ab.lengthSq())t.trail.pop();else break;}
   // ponytail: once backed past the recorded path, extend its tail straight; enough for the 21 m of trailing sections.
   let covered=pos.distanceTo(t.trail.at(-1));for(let j=1;j<t.trail.length;j++)covered+=t.trail[j].distanceTo(t.trail[j-1]);
   const [a,b]=t.trail,dir=a.clone().sub(b).setY(0).normalize();
   for(;covered<30;covered+=.5)t.trail.unshift(t.trail[0].clone().addScaledVector(dir,.5));
  }
  else if(pos.distanceTo(t.trail.at(-1))>.15)t.trail.push(pos);
  if(t.trail.length>260)t.trail.splice(0,t.trail.length-260);
 }

 t.sections.forEach((g,i)=>{
  let p;
  if(loop){const r=LOOP.sample(s-i*spacing);p={...r,lx:r.tz,lz:-r.tx,heading:Math.atan2(-r.tx,-r.tz),grade:0};}
  else p=sample(clamp(s+(reverse?i:-i)*spacing,0,LENGTH));
  const sectionS=clamp(s+(reverse?i:-i)*spacing,0,LENGTH),sectionLat=t.isAI&&!loop?(t.control?.skipped?.length?laneOffset(sectionS,reverse?-1:1,t.control.skipped):reverse?returnOffset(sectionS):laneOffset(sectionS)):lat;
  let pos=new T.Vector3(p.x+p.lx*sectionLat,p.y+.025,p.z+p.lz*sectionLat);
  let heading=p.heading+(reverse?Math.PI:0)+(t.flipped?Math.PI:0)+(t.isAI?0:t.yaws[i]),pitch=Math.atan(p.grade)*(reverse?-1:1)*(t.flipped?-1:1);
  if(t.isAI&&!loop){const lane=q=>t.control?.skipped?.length?laneOffset(q,reverse?-1:1,t.control.skipped):reverse?returnOffset(q):laneOffset(q),a=point(sectionS-1,lane(sectionS-1)),b=point(sectionS+1,lane(sectionS+1));heading=Math.atan2(a.x-b.x,a.z-b.z)+(reverse?Math.PI:0)+(t.flipped?Math.PI:0);}
  if(!t.isAI&&!state.guide&&prev&&t.posed&&Math.abs(state.v)>.001){const hitch=prev.localToWorld(new T.Vector3(0,0,prev.userData.hitch)),axle=g.localToWorld(new T.Vector3(0,0,3.1));heading=Math.atan2(-(hitch.x-axle.x),-(hitch.z-axle.z));}
  if(!t.isAI&&i&&t.trail){let remaining=i*spacing,last=loop?new T.Vector3(LOOP.sample(s).x,LOOP.y,LOOP.sample(s).z):point(s,lat);for(let j=t.trail.length-1;j>=0;j--){const q=t.trail[j],length=last.distanceTo(q);if(length>0&&remaining<=length){pos=last.clone().lerp(q,remaining/length);pos.y+=.025;heading=Math.atan2(q.x-last.x,q.z-last.z)+(t.flipped?Math.PI:0);break;}remaining-=length;last=q;}}
  g.position.copy(pos);g.rotation.set(pitch,heading,0,'YXZ');
  // Each section follows the measured path; hitch pose is continuous rather than a canned animation.
  if(prev){const back=prev.userData.hitch,ahead=g.userData.hitch;let prior=prev.localToWorld(new T.Vector3(0,.9,t.flipped?-back:back)),front=g.localToWorld(new T.Vector3(0,.9,t.flipped?ahead:-ahead));g.position.add(prior.sub(front));}
  prev=g;
 });
 t.updateBellows();
 t.posed=true;
 t.openDoors(side=>side===(t.isAI?boardingSide(t,STOPS[t.stopIndex]):state.doorSide)?door:0);t.ends(t.flipped);
}
const junctions=JUNCTIONS,ALL_CROSSINGS=[...JUNCTIONS,...UNDERPASSES].filter(crossingAllowed),NON_BRIDGE_JUNCTIONS=ALL_CROSSINGS.filter(j=>!CYCLE_BRIDGES.includes(j));
const _pedWay=new T.Vector3(),_pedAt=new T.Vector3(),pedStep=(g,sit=false)=>{const d2=g.position.distanceToSquared(camera.position);if(LITE&&d2>36&&camera.getWorldDirection(_pedWay).dot(_pedAt.copy(g.position).sub(camera.position))<0)return 1/3;/* behind us */return sit?(d2>1600?1/6:1/240):(d2>4225?1/10:LITE&&d2>100?1/26:1/240);};// a phone draws some thirty pictures: no need to bend every knee for each
// Signal heads come from the street furniture data (traffic_signal items, params.junction + axis); phases stay per junction.
function makeSignals(){
 for(const j of junctions){const r=sample(j.s);if(!j.underpass&&r.elevated)continue;signalObjects.push({...j,s:j.s-j.stop,centre:j.s,passed:false,heads:[]});}
 for(const h of environment.citySignals)if(!h.sharedPole)scene.add(h.group);
 for(const head of environment.signals){const sig=signalObjects.find(s=>s.c===head.junction);if(!sig){console.warn('Signal head',head.id,'has no junction',head.junction);continue;}if(!head.sharedPole)scene.add(head.group);sig.heads.push(head);}
}
function signalAt(sig,side=false){if(state.mode==='control'&&sig?.control)return aspect(sig.control,side?'road':'tram');const t=((state.time+sig.offset)%42+42)%42;return side?(t>=30&&t<39?'go':t>=39&&t<40?'amber':'stop'):(t<25?'go':t<28?'amber':'stop');}
function nextSignal(){return signalObjects.find(s=>!s.underpass&&s.s+1>state.s);}
// ponytail: finite straight crossing routes recycle off-scene; use a road network if turning traffic is required.

// People never walk through each other: whoever is in the way is waited for or stepped around, and a long standoff turns the walker back.
const crowd=[];
function inWay(self,r,dir,reach,width){let hit=null,best=reach;const pos=self.position;
 for(const o of crowd){if(o===self||Math.abs(o.position.y-pos.y)>1.5)continue;const dx=o.position.x-pos.x,dz=o.position.z-pos.z,ahead=(dx*r.tx+dz*r.tz)*dir,side=dx*r.lx+dz*r.lz;if(ahead>0&&ahead<best&&Math.abs(side)<width){best=ahead;hit=side;}}
 return hit;}
const personNear=(self,range)=>crowd.some(o=>o!==self&&Math.abs(o.position.y-self.position.y)<1.5&&Math.hypot(o.position.x-self.position.x,o.position.z-self.position.z)<range);
// True when the way ahead is clear. Otherwise the walker holds and eases sideways (p.dodge, a route-lateral offset) past the blocker.
function giveWay(p,r,dt,reach,width=.55){
 p.id??=Math.random();const side=inWay(p.group,r,p.dir,reach,width);
 if(side!==null){p.dodgeT=side>0||side===0&&p.id>.5?-.7:.7;p.stuck=(p.stuck||0)+dt;if(p.stuck>6){p.dir*=-1;p.stuck=0;}}
 else{p.stuck=0;if(!personNear(p.group,1.6))p.dodgeT=0;}
 p.dodge=(p.dodge||0)+Math.max(-.9*dt,Math.min(.9*dt,(p.dodgeT||0)-(p.dodge||0)));return side===null;}
const carRadio=createCarRadio($('#hud'),state,()=>{
 for(const id of ['game-track','journey-track'])$('#'+id).value=state.gameMusic;
 saveMusicChoices();audio.updateMusic(state);void audio.initAudio();
});
let cityTraffic=null,cityPeople=null,cityCats=null,cityLanes=null,cityMask=null;const townLook=new T.Vector3(),_camDir=new T.Vector3();const cityWalkers=[];
function setTrafficShadows(group,kind){
 const isWheelOnlyChild=n=>{for(let p=n;p&&p!==group;p=p.parent){if(p.name==='minibus-steering-wheel')return true;if(kind!=='minibus'&&p.name?.startsWith('road-wheel-'))return true;}return false;};
 group.traverse(m=>{
  if(!m.isMesh)return;
  m.castShadow=!(m.material?.transparent||isWheelOnlyChild(m)||(kind==='minibus'&&m.name==='rim'));
 });
}
// City rebuild 2: the player's own car (src/city/drive.js). It exists in explore mode: a city-drive start puts the player at
// the wheel; on foot, Enter beside it drives it, and Enter on a city street with nothing else nearby brings it to that lane.
const playerCar={group:null,x:0,y:0,z:0,yaw:0,v:0,steer:0,length:4.6,width:1.95,active:false};
let streetBlocked=null,reflectCar,corridorFootway=()=>null,route10=null;
const driveCrossings=ALL_CROSSINGS.map(j=>({j,g:crossingGeometry(j)}));
function crossingSurface(x,z){
 return driveCrossings.some(({j,g})=>{
  const dx=x-g.C.x,dz=z-g.C.z,along=dx*g.u.x+dz*g.u.z,across=Math.abs(dx*g.n.x+dz*g.n.z);
  return Math.abs(along)<=j.extent+1&&(across<=j.halfWidth+j.footway||(!j.underpass&&junctionPavement(j,x,z)!=null));
 });
}
// The A8 survey tile covers the existing D1 crossing between the two
// street ends. Use the junction grade there instead of the survey terrain.
const d1Crossing=driveCrossings.find(({j})=>j.c===3971);
function onD1(x,z,pad=0){
 if(!d1Crossing)return false;
 const {j,g}=d1Crossing,dx=x-g.C.x,dz=z-g.C.z;
 return Math.abs(dx*g.u.x+dz*g.u.z)<=j.extent+pad&&
  Math.abs(dx*g.n.x+dz*g.n.z)<=j.halfWidth+j.footway+pad;
}
const carWorld={
 drivable:(x,z)=>cityMask.onDriveSurface(x,z)||crossingSurface(x,z)||corridorFootway(x,z)!==null||extensionWorld?.roadHeight(x,z)!=null||route10?.height(x,z)!=null,
 height(x,z,y){
  if(onD1(x,z)){
   const {j}=d1Crossing;
   return crossingY(j,x,z)+(junctionPavement(j,x,z)??crossingSurfaceLift);
  }
  const street=streetHeight(x,z)??corridorFootway(x,z);
  let extension=extensionWorld?.roadHeight(x,z,y);
  const highway=route10?.height(x,z);
  if(highway!=null&&(extension==null||Math.abs(highway-y)<Math.abs(extension-y)))extension=highway;
  if(street==null||extension==null)return street??extension??groundAt(x,z,player.s,y).y;
  return Number.isFinite(y)&&Math.abs(extension-y)<Math.abs(street-y)?extension:street;
 },
 obstructed(c){
  const box={cx:c.x,cz:c.z,hw:c.width/2-.08,hl:c.length/2-.08,heading:c.yaw},reach=c.length/2+10;
  if(streetBlocked?.(box,c.y,c.height??2))return true;
  function touches(x,y,z,width,length,heading){
   return Math.abs(x-c.x)<reach&&Math.abs(z-c.z)<reach&&Math.abs(y-c.y)<2.5&&
    boxesOverlap(box,{x,z,heading,hw:width/2,hl:length/2});
  }
  for(const a of cityTraffic?.cars??[])if(a.piece&&touches(a.x,a.y,a.z,a.width,a.length,Math.atan2(a.tx,a.tz)))return true;
  for(const a of [vehicle,...ai])for(const b of a?.sections??[]){
   const p=b.position;if(b.visible&&touches(p.x,p.y,p.z,2.55,10.6,b.rotation.y))return true;
  }
  for(const actor of [...cityWalkers,...crossers,...walkerObjects,...plazaPeople,...joggers,...sitters,...cyclists,...scooters]){
   const {position:p,visible}=actor.group;if(visible&&touches(p.x,p.y,p.z,.55,.55,0))return true;
  }
  return false;
 }
};
function nearestLane(x,z,max=80,heading=null,spec=playerCar){
 const routes=[...cityLanes.pieces,...(extensionWorld?.roadLanes??[]),...(route10?.roadLanes??[])];
 return recoveryLane(routes,{...spec,x,z,yaw:heading??player.heading},c=>carFits(c,carWorld),max);
}
function poseCar(dt=0){
 const c=playerCar,g=c.group;g.visible=c.active;
 if(!c.active)return;
 updateRide(c,carWorld.height,dt);g.position.set(c.x,c.y+.025,c.z);
 g.rotation.set(c.ride.p,c.yaw,c.ride.r,'YXZ');
}
function placeCar(q){
 Object.assign(playerCar,{x:q.x,z:q.z,y:q.y,yaw:Math.atan2(-q.tx,-q.tz),v:0,steer:0,hit:false,active:true});
 poseCar();
}
function recoverCar(){
 const c=playerCar,q=nearestLane(c.x,c.z,Infinity,c.yaw);
 if(!q){toast('No clear lane available');return;}
 placeCar(q);keys.clear();releaseStick();orbit.yaw=c.yaw;orbit.pitch=0;firstCamera=true;
 Object.assign(player,{x:c.x,y:c.y,z:c.z,s:project(c.x,c.z),heading:c.yaw});
 toast('Recovered to a clear lane / 已返回行車線',2);
}
function switchLights(){playerCar.lightsOn=!playerCar.lightsOn;playerCar.group.driveLights(playerCar.lightsOn);}
function enterCar(){
 releaseStick();state.avatar='car';document.body.dataset.avatar='car';document.exitPointerLock?.();
 player.group.visible=false;orbit.yaw=playerCar.yaw;orbit.pitch=0;orbit.zoom=1;
 Object.assign(player,{x:playerCar.x,y:playerCar.y,z:playerCar.z,s:project(playerCar.x,playerCar.z),heading:playerCar.yaw});
 toast(mobile?'Use the joystick to drive · drag to look':'W/S drive & reverse · A/D steer · Shift boost · Space brake · L lights · R recover · click the street for mouse look · Esc releases · H hide',6);
}
function makeTraffic(){
 // City rebuild: general traffic follows lane paths through each rebuilt crossing and out along the OZP network
 // (src/city/traffic-routes.js); at grade it holds at the side-road stop line until the junction's road phase shows green.
 const types=TRIPO_VEHICLES;let i=0;
 for(const route of crossingRoutes(environment.network,crossingAllowed)){const L=route.curve.getLength(),n=route.junction.underpass?2:3,j=route.junction;
  const signalHold=route.stopAt===null?null:{at:route.stopAt,get sig(){return signalObjects.find(s=>s.c===j.c);}};
  for(let k=0;k<n;k++,i++){const {id:kind,width:w,length,height}=types[i%types.length],group=streetModel(kind);
   group.name='traffic-'+kind;setTrafficShadows(group,kind);scene.add(group);
   traffic.push({group,kind,width:w,length,height,curve:route.curve,routeDistance:L*(k+.35)/n,routeDir:1,v:0,cross:j,dir:route.dir,speed:j.underpass?13:11,signalHold,
    holds:signalHold?[{at:signalHold.at,go:()=>{const sig=signalHold.sig;return !sig||(state.mode==='control'&&sig.control?aspect(sig.control,'road'):signalAt(sig,true))==='go';}}]:[]});}}

 // City rebuild 2: live traffic over the whole city network (src/city/life.js). It replaces the fixed crossing routes in every
 // mode but the control centre, which still meters its own route traffic. The two systems meet only at the six corridor
 // crossings, where city cars obey the junction's road phase.
 cityLanes=cityGraph(environment.network,crossingAllowed);
 cityTraffic=createTraffic(cityLanes,{count:LITE?26:44,fleet:types.map(t=>({kind:t.id,length:t.length,width:t.width,height:t.height})),
  signal:X=>{const sig=signalObjects.find(s=>s.c===X.c);return !sig||signalAt(sig,true)==='go';}});
 for(const car of cityTraffic.cars){const group=streetModel(car.kind);group.name='traffic-'+car.kind;setTrafficShadows(group,car.kind);if(LITE&&car.kind==='minibus')standIn(group,{stop:/^minibus-steering-wheel$/,model:'minibus'}).show(true);group.visible=false;scene.add(group);
  traffic.push({group,kind:car.kind,width:car.width,length:car.length,height:car.height,v:0,life:car});}
 // …and people on the city footways (both sides of every street), recycled within 140 m of the camera.
 const footwayPaths=cityFootways(environment.network);
 cityPeople=createPeople(footwayPaths,{count:LITE?3:mobile?5:9});// few away from the line; the crowds are at the stations
 for(const h of cityPeople.people){const group=streetModel('pedestrian_'+(h.id*7+3)%PEDESTRIAN_COUNT);group.name='city-pedestrian';group.visible=false;scene.add(group);cityWalkers.push({group,h});}
 cityCats=createCats(footwayPaths,{count:20,seed:29});
 if(environment?.parkingEntrance){
  parkingLotLife=createParkingLotLife({scene,parkingEntrance:environment.parkingEntrance,vehicleModels,streetModel,posePedestrian,pedStep,pedestrianCount:PEDESTRIAN_COUNT});
 }

 // Platform crowds: two sets of people, one for the odd stations and one for the even, each at the station of its kind nearest to the player.
 const each=LITE?6:mobile?10:13,cast=TRIPO_PEOPLE.map((_,i)=>i).filter(i=>i!==GORDON);
 for(const kind of [0,1])for(const side of [1,-1])for(let j=0;j<each;j++){
  const group=streetModel('pedestrian_'+cast[(j+kind*5+(side<0?each:0))%cast.length]);group.visible=false;scene.add(group);walkerObjects.push({group,station:kind,side,kind,slot:j,crowd:true});
 }
}
const crowds=[0,1].flatMap(kind=>[1,-1].map(side=>({kind,side,station:-1,platform:null}))),_doorIn=new T.Vector3();
const platformPoint=(st,side,q,lane)=>{const lat=side*((st.island?1.82:8.35)+lane*(st.island?.45:.75)),p=point(q,lat);p.y+=.32+PLATFORM_RISE;return p;};
function updateCrowds(dt,subjectS,range,show){
 const look=camera.getWorldDirection(_camDir),seen=p=>{const dx=p.x-camera.position.x,dz=p.z-camera.position.z,d=Math.hypot(dx,dz);return d<38&&(d<5||dx*look.x+dz*look.z>d*.2);};
 for(const c of crowds){
  let station=c.kind;for(let i=c.kind;i<STOPS.length;i+=2)if(Math.abs(STOPS[i].s-subjectS)<Math.abs(STOPS[station].s-subjectS))station=i;
  const st=STOPS[station],figures=walkerObjects.filter(p=>p.crowd&&p.kind===c.kind&&p.side===c.side);
  if(c.station!==station){
   c.station=station;const centre=stopCentre(st,c.side),half=(st.platformLength??60)/2-3,at=stopTarget(st,c.side);
   c.platform=createPlatformCrowd(figures.length,{line:(q,lane)=>platformPoint(st,c.side,clamp(q,centre-half,centre+half),lane),ends:[centre-half,centre+half],doors:DOORWAYS.flatMap((zs,i)=>zs.map(z=>clamp(at-c.side*(i*PITCH+z),centre-half+2,centre+half-2)))});
  }
  for(const p of figures)p.station=station;
  const near=Math.abs(st.s-subjectS)<range;
  const mine=state.mode!=='control'&&!noCab()&&state.index===station&&travelDirection()===c.side&&['boarding','departure'].includes(state.phase),npc=mine?null:ai.find(a=>a.active&&a.stopIndex===station&&a.dir===c.side&&a.dwell>0);
  let tram=null;const t=mine?vehicle:npc;
  if(t&&near)tram={open:(mine?state.door:t.door)>.9,left:mine?1e3:t.dwell-1,get doors(){return t.doors.filter(d=>d.side===boardingSide(t,st)).map(d=>{
   const at=d.node.parent.localToWorld(d.base.clone()),car=t.sections[t.flipped?t.sections.length-1-d.si:d.si].position,q=project(at.x,at.z,st.s),y=platformPoint(st,c.side,q,0).y;_doorIn.copy(at).lerp(car,.45);
   return {x:at.x,y,z:at.z,q,inside:{x:_doorIn.x,y,z:_doorIn.z}};});}};
  if(near)c.platform.step(dt,tram,seen);
  figures.forEach((p,i)=>{const q=c.platform.people[i];p.group.visible=near&&show&&c.platform.shown(q);if(!p.group.visible)return;p.group.position.set(q.x,q.y,q.z);p.group.rotation.y=q.heading;posePedestrian(p.group,q.moved,dt,pedStep(p.group));});
 }
}
function makeStationChild(gltf,name){
 for(const station of [0,6]){
   const st=STOPS[station],side=(name==='Boy'?1:-1)*(station===0?1:-1);
   const platform=st.platforms.find(p=>p.side===side),centre=st.s+platform.centerOffset,phase=side===1?0:Math.PI;
   const group=tripoPlayer(gltf,name==='Boy'?1.25:1.05,`Station ${st.id} · ${name}`),q=centre+Math.sin(phase)*24;
   characterLighting(group);group.traverse(n=>{if(n.isSkinnedMesh)n.castShadow=false;});litPeople.push(group);group.position.copy(point(q,side*8.35));group.position.y+=.32;group.rotation.y=sample(q).heading;skipWhenHidden(group);scene.add(group);
   walkerObjects.push({group,station,side,origin:group.position.clone(),phase,progress:0,alight:false,roaming:true,patrolCentre:centre,patrolRadius:Math.min(24,st.platformLength/2-5),patrolSpeed:1});
   peopleGlowTick=0;
 }
}
// E-scooter riders on the footpaths: a standing pedestrian on a procedural stand-up scooter (deck, stem, bars, wheels).
const scooters=[];
function scooterGroup(i){const g=new T.Group();g.name='scooter-rider';const dark=new T.MeshStandardMaterial({color:[0x22262a,0xe7e9ea,0x2f6fb3,0xd9452f][i%4],roughness:.5,metalness:.3}),tyre=new T.MeshStandardMaterial({color:0x151515,roughness:.9});
 const part=(geo,mat,x,y,z,rx=0)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.x=rx;m.castShadow=true;g.add(m);return m;};
 part(new T.BoxGeometry(.17,.05,.62),dark,0,.14,0);part(new T.CylinderGeometry(.018,.018,1.02),dark,0,.63,-.33,-.12);part(new T.CylinderGeometry(.015,.015,.48),dark,0,1.12,-.39,0).rotation.z=Math.PI/2;
 const wheels=[-.36,.3].map(z=>part(new T.CylinderGeometry(.1,.1,.05,14).rotateZ(Math.PI/2),tyre,0,.1,z));
 const rider=streetModel('pedestrian_'+(i*4+1)%PEDESTRIAN_COUNT);rider.position.set(0,.17,.03);rider.userData.scooterRider=true;rider.getObjectByName('contact shadow').visible=false;g.add(rider);g.userData.rider=rider;g.userData.wheels=wheels;return g;}
function makeScooters(){for(let i=0;i<14;i++){const g=scooterGroup(i);if(LITE)standIn(g,{stop:/^pedestrian/}).show(true);scene.add(g);scooters.push({group:g,s:(i+.5)/14*BASE_LENGTH,side:i%2?1:-1,dir:i%3?1:-1,v:3.6+(i%4)*.5,lean:0});}}
function scooterOk(s){const r=sample(s);return !r.elevated&&s>40&&s<BASE_END-40&&!BASE_STOPS.some(st=>Math.abs(st.s-s)<st.footprintLength/2+48)&&!JUNCTIONS.some(j=>Math.abs(j.s-s)<j.halfWidth+14)&&Math.abs(s-DEPOT.gate)>20;}
function updateScooters(dt){const subject=viewS(),vis=mobile?150:220;for(const c of scooters){let next=c.s+c.dir*c.v*dt;if(!scooterOk(next)){c.dir*=-1;next=c.s;if(!scooterOk(next)){c.s=(c.s+97)%BASE_LENGTH;continue;}}c.s=next;
  const g=c.group;g.visible=Math.abs(c.s-subject)<vis;if(!g.visible)continue;const r=sample(c.s),lat=c.side*(roadSection(c.s).right+1.2+(c.dir===c.side?0:.9));
  g.position.set(r.x+r.lx*lat,r.y+footpathHeight(c.s),r.z+r.lz*lat);g.rotation.y=r.heading+(c.dir===1?0:Math.PI);for(const w of g.userData.wheels)w.rotation.x-=c.v*dt/.1;posePedestrian(g.userData.rider,0,dt,pedStep(g));}}
function makeStreetLife(){
 for(const st of BASE_STOPS){const root=stations.find(p=>p.s===st.s).root;seats.push(...stationBenchSeats(root,st,manifest.stations.find(m=>m.id===st.id).platforms));}
 for(const [x,z] of a2Benches)for(const dx of [-.8,.8]){const p=worldCoordinates(x+dx,z);seats.push({...p,y:pavingY(x,z),heading:a2Rail.heading+Math.PI,seat:.505,s:project(p.x,p.z),station:1,side:0});}
 const occupiedPlatforms=new Set();for(const seat of seats){const key=seat.station+':'+seat.side;if(!seat.side||occupiedPlatforms.has(key))continue;const group=stationPerson(STOPS[seat.station].s,6+seat.station);if(!group)continue;occupiedPlatforms.add(key);group.name='seated-pedestrian';group.position.set(seat.x,seat.y,seat.z);group.rotation.y=seat.heading;group.userData.action={sit:seat.seat};scene.add(group);seat.taken=true;sitters.push({group,s:seat.s,seat});}
 for(const [i,c] of [...CROSSINGS,...JUNCTIONS.map(j=>({s:crossingGeometry(j).crossS[1],station:j.name,signal:j.c}))].entries()){const group=stationPerson(c.s,i);if(!group)continue;group.name='crossing-pedestrian';scene.add(group);crossers.push({...c,group,dir:i%2?1:-1,wait:5+i%7,active:false});}
 for(let i=0;i<20;i++){const group=streetModel('cyclist'),wheels=['bike_wheel_front','bike_wheel_rear'].map(n=>group.getObjectByName(n)),rider=group.getObjectByName('seated_rider'),c={group,wheels,rider,s:rideablePosition(BASE_LENGTH*(i+.5)/20),dir:i%2?1:-1,v:0,phase:i};poseCyclist(c,0);if(LITE)standIn(group,{stop:/^seated_rider$/,model:'bike',any:true}).show(true);scene.add(group);cyclists.push(c);}
 const st=STOPS[1];
 // Remaining station identities stroll in the plaza without duplicating platform passengers.
 for(const [i,[x,z]] of [[-21,68],[-20,-2],[-36,-90]].entries()){
  const group=stationPerson(st.s,i+4);if(!group)break;const w=worldCoordinates(x,z);
  group.name='plaza-pedestrian';scene.add(group);plazaPeople.push({group,s:project(w.x,w.z),laneX:x,laneZ:z,phase:i*1.7,hop:false});
 }
 for(let i=0;i<2;i++){
  const group=streetModel('pedestrian_'+[1,3,5,0,2,4][i]),along=(i+.4)*riverFrames.at(-1).d/2,side=i%2?1:-1;
  const p=promenadePose(along,side,renderedGround);group.name='Riverside pedestrian';group.position.set(p.x,p.y,p.z);
  scene.add(group);plazaPeople.push({group,s:project(p.x,p.z),along,side,dir:side,speed:1.05+.07*i});
 }
 // The A2 square (a2-square-life.js): people walk its covered ways and the market aisle, look at the stalls, and sit on the benches.
 {const {seats:benches,level}=environment.squareLife,who=(k,at,p)=>{const group=streetModel('pedestrian_'+k%PEDESTRIAN_COUNT),w=worldCoordinates(p.x,p.z);group.name='square-pedestrian';group.position.set(w.x,level(p.x,p.z)??0,w.z);scene.add(group);return {group,at,s:st.s};};
  const walks=[[-90,132,-40,132],[-44,134.4,-88,134.4],[-108,117.4,-26,117.4],[-114,43.6,-26,43.6],[-13.6,126,-13.6,230],[-19.5,152,-19.5,214],[30,40.5,140,40.5]].slice(0,mobile?4:7);
  walks.forEach(([x0,z0,x1,z1],i)=>plazaPeople.push({...who(i*3+1,'walk'+(i>>1),{x:x0,z:z0}),walk:{x0,z0,x1,z1,l:Math.hypot(x1-x0,z1-z0)},d:(i*17)%40,dir:i%2?1:-1,speed:1+.06*(i%4)}));
  SHOPS.filter((s,i)=>s.z>120&&i%(mobile?7:3)===1).forEach((s,i)=>plazaPeople.push({...who(i*5+2,'stall'+(i>>2),{x:s.x+.5,z:s.z+s.facing*2.5}),stand:{x:s.x+.5,z:s.z+s.facing*2.5,turn:s.facing>0?0:Math.PI}}));
  benches.forEach((b,i)=>{const w=worldCoordinates(b.x,b.z),seat={...w,y:b.y,heading:a2Rail.heading+b.turn,seat:.48,s:project(w.x,w.z),station:1,side:0};seats.push(seat);
   if(b.x<0&&i%(mobile?23:9)===4){const p=who(i+3,'bench'+i,b);p.group.rotation.y=seat.heading;p.group.userData.action={sit:seat.seat};seat.taken=true;sitters.push({...p,s:seat.s,seat});}});}
 // Joggers run the corridor footpaths, turning back at structures and junctions.
 for(let i=0;i<10;i++){const group=streetModel('pedestrian_'+[0,1,2,3,5,CYCLIST][i%6]);group.name='jogger';scene.add(group);joggers.push({group,s:BASE_LENGTH*(i+.37)/10,dir:i%2?1:-1,side:i%3?1:-1,v:3.4+(i%4)*.2});}
}
function addPetSpecies(species,source){
 const template=petModel(source,species),st=STOPS[1];
 template.traverse(n=>{if(n.isSkinnedMesh)n.castShadow=false;});
 for(const c of cityCats.cats){const spec=c.id<15?TRIPO_CATS[c.id%TRIPO_CATS.length]:TRIPO_RATS[0];if(spec!==species)continue;const group=clonePet(template);group.name=(spec.kind==='rat'?'city-rat-':'city-cat-')+spec.id;group.visible=false;characterLighting(group);litPeople.push(group);skipWhenHidden(group);scene.add(group);cityCatActors.push({group,c});}
 // Dogs follow their masters on leashes (city footways and A2 plaza).
 const dogGround=(x,z,sHint)=>groundAt(x,z,sHint).y;
 cityWalkers.filter((_,i)=>i%3===0).slice(0,9).forEach((w,k)=>{
  if(TRIPO_DOGS[k%TRIPO_DOGS.length]!==species)return;
  const group=clonePet(template),leash=createLeash();
  group.name='city-dog-'+species.id;group.visible=false;leash.visible=false;characterLighting(group);litPeople.push(group);skipWhenHidden(group);skipWhenHidden(leash);scene.add(group,leash);
  dogs.push({group,leash,master:w,side:k%2?1:-1,seed:k*2.3,city:true,groundY:dogGround});
 });
 plazaPeople.slice(0,6).forEach((p,k)=>{
  if(TRIPO_DOGS[k%TRIPO_DOGS.length]!==species)return;
  const group=clonePet(template),leash=createLeash();
  group.name='plaza-dog-'+species.id;group.visible=false;leash.visible=false;characterLighting(group);litPeople.push(group);skipWhenHidden(group);skipWhenHidden(leash);scene.add(group,leash);
  dogs.push({group,leash,master:p,side:k%2?1:-1,seed:10+k*2.3,city:false,groundY:(x,z)=>dogGround(x,z,p.s)});
 });
 // Cats and rats walk around by themselves in A2 plaza and station footpaths.
 const corridorRoamers=[
  {s:st.s-55,lat:-25,span:10,speed:.78,phase:.4,spec:TRIPO_CATS[0]},
  {s:st.s-18,lat:-35,span:9,speed:.72,phase:2.1,spec:TRIPO_CATS[1]},
  {s:st.s+22,lat:-27,span:11,speed:.85,phase:3.7,spec:TRIPO_CATS[2]},
  {s:st.s+58,lat:-33,span:9,speed:.74,phase:5.2,spec:TRIPO_CATS[0]},
  {s:STOPS[0].s+42,lat:roadSection(STOPS[0].s+42).right+2.1,span:12,speed:.80,phase:1.3,footpath:true,spec:TRIPO_CATS[1]},
  {s:STOPS[3].s-35,lat:-(roadSection(STOPS[3].s-35).right+2.1),span:12,speed:.76,phase:4.4,footpath:true,spec:TRIPO_CATS[2]},
  {s:st.s-40,lat:-22,span:9,speed:1.05,phase:.9,spec:TRIPO_RATS[0]},
  {s:st.s+12,lat:-39,span:8,speed:1.10,phase:2.8,spec:TRIPO_RATS[0]},
  {s:STOPS[2].s+28,lat:roadSection(STOPS[2].s+28).right+2.2,span:10,speed:1.00,phase:4.1,footpath:true,spec:TRIPO_RATS[0]},
 ];
 corridorRoamers.forEach((cfg,k)=>{
  if(cfg.spec!==species)return;
  const spec=cfg.spec,group=clonePet(template);
  group.name=(spec.kind==='rat'?'plaza-rat-':'plaza-cat-')+species.id;characterLighting(group);litPeople.push(group);skipWhenHidden(group);scene.add(group);
  plazaCats.push({group,...cfg,x:Math.sin(cfg.phase)*cfg.span,dir:k%2?1:-1,wait:0});
 });
 peopleGlowTick=0;
}
const nextDispatch={1:300,'-1':300};
function startService(a,s){a.s=s;a.v=0;a.lat=a.dir*1.9;a.dwell=0;a.door=0;a.served=[];a.posed=false;a.active=true;a.terminal=null;a.stopIndex=a.dir===1?STOPS.findIndex(st=>stopTarget(st,1)>s+20):STOPS.findLastIndex(st=>stopTarget(st,-1)<s-20);if(a.dir===1&&a.stopIndex<0)a.stopIndex=STOPS.length;}
function resetStreetLife(){
 state.lastHandrail=-Infinity;state.handrailHazard=false;
 for(const a of ai){if(a.flipped){a.sections.reverse();a.flipped=false;}a.dir=a.homeDir||a.dir;a.terminal=null;}
 const plan=fleetPlan(state.headway),reserve=phase2?phase2Block.end-phase2Block.start+80:0,available=LENGTH-reserve;
 for(const dir of [1,-1]){const pool=ai.filter(a=>a.dir===dir),count=dir===1?Math.ceil(plan.count/2):Math.floor(plan.count/2),groups=Math.ceil(count/plan.convoy);pool.forEach((a,i)=>{a.active=i<count;if(a.active){const convoy=Math.floor(i/plan.convoy),distance=150+(convoy+.5)*(available-350)/groups-(i%plan.convoy)*44,along=dir===1?distance:available-distance;startService(a,phase2&&along>phase2Block.start-40?along+reserve:along);a.convoy=convoy;a.pax=25+i*3;}a.sections.forEach(g=>g.visible=a.active);});nextDispatch[dir]=state.headway;}

 crossers.forEach((c,i)=>{const e=roadSection(c.s);c.dir=i%2?1:-1;c.lat=c.dir===1?cycleOffset(c.s)-2.6:e.right+.8;c.active=false;c.wait=5+i%7;c._placed=false;});
 cyclists.forEach((c,i)=>{c.s=rideablePosition(BASE_LENGTH*(i+.5)/20);c.dir=i%2?1:-1;c.v=0;c.liftHeight=cycleBridgeHeight(c.s);});
}
// Plaza strollers pace ±7 m at a steady 1.2 m/s with 2 s pauses.
function strollStep(p,dt){
 p.x??=Math.sin(p.phase*9)*7;p.dir??=1;p.wait??=0;
 if(giveWay(p,sample(p.s+p.x),dt,1.3)){if(p.wait>0)p.wait-=dt;else{p.x+=p.dir*1.2*dt;if(Math.abs(p.x)>=7){p.x=Math.sign(p.x)*7;p.dir=-p.dir;p.wait=2;}}}
 return p.x;}
function updateStreetLife(dt,subjectS,cosmetic=true,simDt=dt){
 const pedVis=mobile?150:220,plazaVis=mobile?180:260,petVis=mobile?75:110;
 crowd.length=0;for(const list of [walkerObjects,joggers,plazaPeople])for(const p of list)if(p.group.visible)crowd.push(p.group);if(state.avatar!=='drive'&&player.group.visible)crowd.push(player.group);
 for(const p of sitters){p.group.visible=Math.abs(p.s-subjectS)<pedVis;if(cosmetic&&p.group.visible)posePedestrian(p.group,0,simDt,pedStep(p.group,true));}
 for(const j of joggers){const next=j.s+j.dir*j.v*dt,blocked=q=>q<40||q>BASE_LENGTH-40||sample(q).elevated||ALL_CROSSINGS.some(k=>Math.abs(q-k.s)<k.halfWidth+8)||STOPS.some(st=>Math.abs(st.s-q)<st.footprintLength/2+st.stagger/2+8);
  if(blocked(next+j.dir*2))j.dir*=-1;else if(giveWay(j,sample(j.s),dt,1.6,.6))j.s=next;const r=sample(j.s),lat=j.side*(roadSection(j.s).right+2.3)+(j.dodge||0),bx=j.group.position.x,bz=j.group.position.z;
  j.group.position.set(r.x+r.lx*lat,r.groundY+footpathHeight(j.s)+.02,r.z+r.lz*lat);j.group.rotation.y=r.heading+(j.dir===1?0:Math.PI);j.group.visible=Math.abs(j.s-subjectS)<pedVis;
  const stepD=Math.hypot(j.group.position.x-bx,j.group.position.z-bz);j._moved=(j._moved||0)+(stepD<1?stepD:0);
  if(cosmetic){if(j.group.visible)posePedestrian(j.group,j._moved,simDt,pedStep(j.group));j._moved=0;}}
 for(const c of crossers){const edge=roadSection(c.s),finish=c.dir===1?edge.right+.8:cycleOffset(c.s)-2.6;
  if(!c.active){c.wait-=dt;const clearTime=(edge.right-edge.left+1.6)/1.3+3;
   const player=state.mode!=='control'&&!noCab()&&state.mode!=='turnback'&&state.s>c.s-35&&state.s<c.s+28||state.mode!=='control'&&!noCab()&&state.mode!=='turnback'&&state.v>.1&&c.s>state.s&&c.s-state.s<Math.max(state.v,40/3.6)*clearTime+12;// a tram slowed by a bend will speed up again
   const incoming=ai.some(a=>a.active&&(Math.abs(a.s-c.s)<38||(c.s-a.s)*a.dir>0&&(c.s-a.s)*a.dir<Math.max(a.v,a.v>.1?8.3:0)*clearTime+12));
   const sig=c.signal&&signalObjects.find(s=>s.c===c.signal),phase=sig?((state.time+sig.offset)%42):0;const walk=state.mode==='control'&&sig?aspect(sig.control,'ped')==='go':!sig||phase>=28&&phase<30;if(c.wait<=0&&!player&&(state.mode==='control'&&sig||!incoming)&&walk)c.active=true;
  }
  if(c.active){c.lat+=c.dir*1.3*dt;if((finish-c.lat)*c.dir<=0){c.lat=finish;c.active=false;c.dir*=-1;c.wait=18;}}
  c.group.visible=Math.abs(c.s-subjectS)<pedVis;
  if(c.active||!c._placed){c.group.position.copy(point(c.s,c.lat));c.group.position.y=groundAt(c.group.position.x,c.group.position.z,c.s).y+.035;c.group.rotation.y=sample(c.s).heading+c.dir*Math.PI/2;c._placed=true;}
  c._moved=(c._moved||0)+(c.active?1.3*dt:0);
  if(cosmetic){if(c.group.visible)posePedestrian(c.group,c._moved,simDt,pedStep(c.group));c._moved=0;}
  if(c.active&&c.group.visible)contact(c.group,.5,.5,1.8,'Pedestrian');
 }
 for(const c of cyclists){const section=cyclingSection(c.s),terminal=c.dir===1?section.end:section.start;let stop=terminal;
  for(const j of NON_BRIDGE_JUNCTIONS){const dist=(j.s-c.s)*c.dir,line=j.s-c.dir*(j.halfWidth+2);if(dist>0&&(line-c.s)*c.dir>=0&&traffic.some(t=>{if(t.cross!==j)return false;const r=sample(j.s),lat=(t.group.position.x-r.x)*r.lx+(t.group.position.z-r.z)*r.lz;return Math.abs(lat-cycleOffset(j.s))<(t.v>.2?25:t.length/2+1);}))stop=c.dir===1?Math.min(stop,line):Math.max(stop,line);}
  const move=approachStep(c.s,c.v,c.dir,4.2,stop,dt);c.s=move.position;c.v=move.speed;c.liftHeight=cycleBridgeHeight(c.s);if(Math.abs(c.s-terminal)<.05){c.dir*=-1;c.v=0;}
  c.group.visible=Math.abs(c.s-subjectS)<(mobile?180:260);if(cosmetic&&c.group.visible)poseCyclist(c,simDt);
  const r=cycleSample(c.s);c.group.position.set(r.x+r.lx*c.dir*.85,0,r.z+r.lz*c.dir*.85);c.group.position.y=r.groundY+(c.liftHeight??cycleBridgeHeight(c.s))+.035;c.group.rotation.y=r.heading+(c.dir===1?0:Math.PI);
 }
 // Children hop about (ballistic 0.6 s hops, 0.44 m high, landing crouch between them).
 for(const p of plazaPeople){
  if(p.walk||p.stand){
   const at=p.stand??(()=>{const w=p.walk;p.wait=Math.max(0,(p.wait??0)-dt);if(!p.wait&&!personNear(p.group,.8)){p.d+=p.dir*p.speed*dt;p._moved=(p._moved||0)+p.speed*dt;if(p.d<0||p.d>w.l){p.d=Math.max(0,Math.min(w.l,p.d));p.dir*=-1;p.wait=3;}}
    const t=p.d/w.l;return {x:w.x0+(w.x1-w.x0)*t,z:w.z0+(w.z1-w.z0)*t,turn:Math.atan2(-(w.x1-w.x0)*p.dir,-(w.z1-w.z0)*p.dir)};})();
   const w=worldCoordinates(at.x,at.z);p.group.position.set(w.x,(environment.squareLife.level(at.x,at.z)??p.group.position.y)+.04,w.z);p.group.rotation.y=a2Rail.heading+at.turn;
   p.group.visible=Math.hypot(w.x-camera.position.x,w.z-camera.position.z)<plazaVis;if(cosmetic){if(p.group.visible)posePedestrian(p.group,p._moved||0,simDt,pedStep(p.group));p._moved=0;}continue;
  }
  if(p.along!==undefined){
   const end=riverFrames.at(-1).d-4;
   p.along+=p.dir*p.speed*dt;if(p.along<4||p.along>end){p.along=Math.max(4,Math.min(end,p.along));p.dir*=-1;}
   const w=promenadePose(p.along,p.side,renderedGround);p.group.position.set(w.x,w.y+.01,w.z);p.group.rotation.y=w.heading+(p.dir<0?Math.PI:0);
   p.group.visible=Math.hypot(w.x-camera.position.x,w.z-camera.position.z)<plazaVis;p._moved=(p._moved||0)+p.speed*dt;
   if(cosmetic){if(p.group.visible)posePedestrian(p.group,p._moved,simDt,pedStep(p.group));p._moved=0;}continue;
  }
  const t=state.time*.65+p.phase,walk=p.hop?Math.sin(t*.4)*2:strollStep(p,dt),x=p.laneX+(p.dodge||0),z=p.laneZ-walk,bx=p.group.position.x,bz=p.group.position.z,w=worldCoordinates(x,z);
  const tau=(state.time*.9+p.phase)%1.4,air=p.hop&&tau<.6;p.group.position.set(w.x,pavingY(x,z)+(air?2.94*tau-4.905*tau*tau:0),w.z);
  p.group.rotation.y=a2Rail.heading+(p.dir<0?Math.PI:0);p.group.userData.action={air};
  const stepD=Math.hypot(p.group.position.x-bx,p.group.position.z-bz);p._moved=(p._moved||0)+(stepD<1?stepD:0);
  p.group.visible=Math.abs(STOPS[1].s-subjectS)<plazaVis;if(cosmetic){if(p.group.visible)posePedestrian(p.group,p._moved,simDt,pedStep(p.group));p._moved=0;}}
 for(const p of plazaCats){
  if(p.wait>0)p.wait-=dt;else{p.x+=p.dir*p.speed*dt;if(Math.abs(p.x)>=p.span){p.x=Math.sign(p.x)*p.span;p.dir=-p.dir;p.wait=1.5+((p.phase*7)%2.5);}}
  const s=p.s+p.x,bx=p.group.position.x,bz=p.group.position.z;p.group.visible=Math.abs(s-subjectS)<petVis;
  if((p.group.visible&&p.wait<=0)||!p._placed){const r=sample(s),pos=point(s,p.lat);p.group.position.set(pos.x,groundAt(pos.x,pos.z,s).y+.01,pos.z);p.group.rotation.y=r.heading+(p.dir<0?Math.PI:0);p._placed=true;}
  const stepD=Math.hypot(p.group.position.x-bx,p.group.position.z-bz);p._moved=(p._moved||0)+(stepD<1?stepD:0);
  if(cosmetic){if(p.group.visible)posePet(p.group,p._moved,simDt,pedStep(p.group));p._moved=0;}
 }
}

const travelDirection=()=>state.returning?-1:1;
const platformCrowdOffset=(st,side,phase)=>side*((st.island?1.82:8.35)+(phase%2)*.45);
const boardingSide=(tram,st)=>(tram.flipped?-1:1)*(st?.id==='A10'?-1:1);
const terminalDeparture=()=>phase2&&travelDirection()===1&&state.phase==='terminus'&&state.index===STOPS.length-1;
const terminalTurnMark=()=>END_STOP-4;
function journeySpawn(id){
 const start=cityRoadStarts.find(s=>s.id===id);
 if(start){
  const {x,y,z,heading}=start;
  return {freeX:x,freeY:y+.16,freeZ:z,freeS:project(x,z),freeHeading:heading,freePitch:0,freeWalk:1,freeCar:1};
 }
 if(id===highwaySpawn.id&&!corridorWorld){
  const {x,y,z}=route10Spawn;
  return {freeX:x,freeY:y+.16,freeZ:z,freeS:project(x,z),freeHeading:.22,freePitch:0,freeWalk:1,freeCar:1};
 }
 const st=extensionSpawns.find(s=>s.id===id);
 if(!st){const at=freeSpawn(id);return BASE_STOPS.some(s=>s.id===id)?{...at,freeY:at.freeY+7,freePitch:-.22}:at;}// above the planting, looking along the platforms
 const q=sample(st.s);
 if(st.id==='A10'){
  const x=q.x-q.tx*63-q.lx*29,z=q.z-q.tz*63-q.lz*29,freeY=q.y+21;
  return {freeX:x,freeY,freeZ:z,freeS:st.s,freeHeading:Math.atan2(x-q.x,z-q.z),
   freePitch:Math.atan2(q.y+1.8-freeY,Math.hypot(q.x-x,q.z-z)),freeWalk:0};
 }
 const lat=st.platformEdge+st.width*.43;
 return {freeX:q.x+q.lx*lat,freeY:q.y+1.9,freeZ:q.z+q.lz*lat,freeS:st.s,freeHeading:q.heading,freePitch:0,freeWalk:0};
}
const stopCentre=(st,dir=travelDirection())=>st.s+(st.platforms?.find(p=>p.side===dir)?.centerOffset||0);
const stopTarget=(st,dir=travelDirection())=>stationStopTarget(st,dir);
function dockError(st){
 const dir=travelDirection(),centre=point(stopCentre(st)),frame=sample(st.s),doors=[],side=boardingSide(vehicle,st),edge=st.platformEdge??7.05;
 for(const d of vehicle.doors.filter(d=>d.side===side)){const pos=d.node.parent.localToWorld(d.base.clone()),delta=pos.clone().sub(centre),along=delta.x*frame.tx+delta.z*frame.tz,lateral=(delta.x*frame.lx+delta.z*frame.lz)*dir;doors.push({along,lateral,floor:pos.y-sample(stopCentre(st)+along).y});}
 const error=Math.abs(state.s-stopTarget(st)),maxGap=Math.max(...doors.map(d=>Math.abs(edge-d.lateral)));
 return {valid:state.doorSide===side&&doorsFit(doors,{length:st.length||89.6,edge},1)&&error<=8,maxGap,error,doors};
}
// ---- Driving HUD: timetable, service board, coaching, fast-forward and stop markers. ----
const round5=t=>Math.round(t/5)*5,setHTML=(el,html)=>{if(el.__html!==html){el.__html=html;el.innerHTML=html;}};
function clockText(t){const [h,m]=(SCENARIOS[state.condition]?.time||'22:30').split(':').map(Number),x=((Math.floor(h*3600+m*60+t)%86400)+86400)%86400;return [x/3600|0,(x/60|0)%60,x%60].map(n=>String(n).padStart(2,'0')).join(':');}
// Timetable calibration (2026-09-22): 11 headless clean-cruise autopilot runs (desktop cruise 39/30 km/h north, 32 km/h branch drive south; doors opened on stopping,
// closed when boarding completes, departure as soon as they lock) over signal phase offsets 0-35 s, 2 s crew reaction, rain and signals disabled.
// RUN = slowest measured stop-to-stop run (s) arriving at each stop; the up-to-40 s spread is red phases at Crossing road/D6 and trams queued ahead.
// Segment = RUN x 1.12 and dwell = required dwell + 8 s door handling (+ ramp/request), each rounded to 5 s, so a clean cruise arrives a little early at every stop.
// The first departure allows 15 s extra to settle in. Each departure re-tightens the next due time to min(planned, departure + segment), so lateness carries forward but early running is not banked.
const RUN={1:[0,93,74,83,74,104,122],'-1':[110,89,73,71,100,142,0]};
const boardingTime=()=>raining(state.condition)?10:8;// people walk aboard
const dwellFor=(k,dir)=>(k===journeyTerminus(STOPS,dir)?18:boardingTime()+k*.3)+8+(state.mode==='access'&&k%2===0?6:0)+(state.mode==='priority'&&k%2===1?5:0);
function makeSchedule(){state.schedule=[];state.nextDue=null;if(!['service','access','priority'].includes(state.mode)||!STOPS[state.index])return;const dir=travelDirection(),end=journeyTerminus(STOPS,dir),here=Math.abs(stopTarget(STOPS[state.index])-state.s)<30,origin=here?state.index:state.index-dir;let t=state.time,pos=state.s;
 for(let k=origin;STOPS[k];k+=dir){const st=STOPS[k];if(k===origin)state.schedule.push({id:st.id,index:k,arrive:t,depart:t+=here?round5(dwellFor(k,dir))+15:10,origin:true});else{const target=stopTarget(st),distance=Math.abs(target-pos),baseRun=RUN[dir][k],run=baseRun&&STOPS[k-dir].s<=BASE_LENGTH?baseRun*Math.min(1,distance/Math.abs(target-stopTarget(STOPS[k-dir]))):distance/7+18;const segment=round5(run*1.12),dwell=round5(dwellFor(k,dir));state.schedule.push({id:st.id,index:k,segment,dwell,planned:t+segment,arrive:t+=segment,depart:t+=dwell});pos=target;}if(k===end)break;}}
// Coaching state machine: exactly one next action in plain words, naming keyboard keys or touch buttons ('mobile').
function coach(st,d,loop,explore){const p=(text,action,key=text)=>[text,1,key,action],m=(k,t)=>mobile?t:k,stopped=Math.abs(state.v)<.1,doorsOpen=state.door>.01||state.doorTarget>0,dir=travelDirection();
 if(state.crashed)return p('Press Recover vehicle to return to the road / 按救援返回道路','recover');
 if(loop)return state.loopDone?['Loop complete',0]:state.park?p('Press Go to start the loop / 按 Go 出發','go'):['Follow the Nai Wai loop and stop at the completion marker',0];
 if(state.tinYingDistance!==null){
  if(state.park&&state.tinYingDirection===1&&state.tinYingDistance>=TIN_YING_RAMP.turnbackStart)
   return p(m('Press K to change cab and return','Change cab to return'),'cab');
  if(state.park)return p('Go · Tin Ying access road / 天影路旁支線','go');
  return [state.tinYingDirection===1?'Tin Ying access · W accelerate, S brake':'Returning to the elevated guideway',0,'tin-ying'];
 }
 if(nearTinYingTurn())return p(state.tinYingSelected?'Tin Ying ramp selected · slow to 28 km/h':m('J · Take the ramp beside Tin Ying Road','Take the Tin Ying access ramp'),'depot','tin-ying-turn');
 if(state.depotRoute)return stopped&&state.park?[m(state.depotOutbound?'Choose the exit ([ left · ] right), then release the brake (Space)':'In the depot · press K to change cab, then choose an exit','In the depot · tap Change cab, then choose an exit'),1]:['Depot route · follow the guidance',0,'depot'];
 if(st&&!explore){
  const terminus=state.index===journeyTerminus(STOPS,dir),ack=state.mode==='priority'&&state.index%2===1&&!state.requestAck;
  if(state.phase==='terminus'){
   if(terminalDeparture()&&state.s<terminalTurnMark()-1)return state.park?p('Press Go to reach the turnback mark / 按 Go 前往折返點','go'):['Continue to the turnback mark / 前往折返點',0];
   return p('Press Change cab for the return trip / 按 Change cab 回程','cab');
  }
  if(state.phase==='boarding'&&!doorsOpen)return dockError(st).valid?p('Press Doors to resume boarding / 按 Doors 繼續上落客','doors'):['Return to the stop mark, then open Doors / 返回停車位置後開門',1];
  if(state.phase==='boarding')return state.mode==='access'&&state.index%2===0&&state.ramp<.98?p('Menu → Settings → Driving → Boarding ramp / 開啟選項 → 上落斜板','ramp'):[`Passengers ${terminus?'alighting':'boarding'} · ${Math.min(99,Math.floor(state.dwell/(state.requiredDwell||1)*100))}% · keep the doors open`,1,'boarding'];
  if(state.phase==='departure'&&!state.doorTarget&&state.door>.001)return ['Doors closing · please wait / 車門關閉中，請稍候',1,'doors-closing'];
  if(state.phase==='departure')return state.ramp>.01?p('Menu → Settings → Driving → Boarding ramp to retract it / 收回斜板','ramp'):state.hold>0?[`Hold for departure clearance · ${Math.ceil(state.hold)} s`,1,'hold']:p('Press Doors to close them / 按 Doors 關門','doors');
  const e=dockError(st),near=d<60&&d>-45,off=`${Math.abs(d).toFixed(1)} m ${d>0?'short of':'past'} the stop mark`,wrongSide=state.doorSide!==boardingSide(vehicle,st);
  if(doorsOpen){
   if(e.valid)return ack?p('Menu → Settings → Driving → Acknowledge request / 確認乘客要求','priority'):['Doors opening · passenger exchange starts',0];
   if(!near)return p('Press Doors to close them before moving / 按 Doors 關門','doors');
   if(wrongSide)return p('Press Doors to close them, then X to switch sides','doors');
   if(e.error<=8)return p('Press Doors to close them before realigning / 按 Doors 關門','doors');
   return [`Doors are open but you are ${off} · ${m(`close the doors (E) and ${d>0?'move forward (W)':'reverse (R)'}`,`tap Doors to close them, then ${d>0?'tap Go to move up':'tap Go to continue'}`)}`,1,'doors-off','doors'];
  }
  if(stopped&&near){
   if(e.valid)return ack?p('Menu → Settings → Driving → Acknowledge request / 確認乘客要求','priority'):p('Press Doors to let passengers on / 按 Doors 開門上落客','doors','on-mark');
   // On the mark at the A10 island the doors change sides: say so before treating a cruising tram as held.
   if(wrongSide&&st.id==='A10'&&e.error<=8&&Math.abs(d)<1)return p('Press Doors to open towards the island / 按 Doors 開啟島式月台一側車門','doors','on-mark');
   if(state.cruise&&!state.park)return [`Cruise is holding for ${holdReason()} · it moves up to the mark when clear`,0,'hold'];
   if(wrongSide&&st.id==='A10'&&e.error<=8)return p('Press Doors to open towards the island / 按 Doors 開啟島式月台一側車門','doors','on-mark');
   if(wrongSide)return ['Door side is set to the wrong platform · press X to switch',1];
   if(e.error<=8)return [m('Not against the platform · steer closer (A/D) or turn on guidance (G)','Not against the platform · tap Go to realign'),1];
   return [`Stopped ${off} · ${d>0?m(`${state.park?'release the brake (Space) and ':''}creep forward (W)`,'tap Go to move up to the mark'):m(`${state.park?'release the brake (Space) and ':''}reverse (R)`,'tap Go to continue · this stop will be missed')}`,1,'off-mark'];
  }
  if(!stopped&&d<=300&&d>-8)return state.cruise?[`Cruise stops at the STOP board · ${Math.max(0,d).toFixed(0)} m · then open the doors`,0,'approach-cruise']:p(`Press Stop to brake · STOP board ${Math.max(0,d).toFixed(0)} m / 按 Stop 減速`,'stop','approach');
 }
 if(doorsOpen)return p('Press Doors to close them before driving / 按 Doors 關門','doors');
 if(stopped&&state.cruise&&!state.park)return [`Cruise is holding for ${holdReason()}`,0,'hold'];
 if(stopped)return p(help==='full'?'Press Go — drive and stop automatically / 按 Go 自動行駛及停站':'Press Go to set off · you stop at the STOP board','go','depart-'+help);
 return state.cruise?[st&&!explore?`Cruise is driving · ${st.name} in ${Math.max(0,d).toFixed(0)} m`:'Cruise is driving',0,'cruise']:[help==='speed'?m('W/S or the speedometer set the speed · the computer steers','Drag the speed bar to set your speed · the computer steers'):help==='off'?m('W accelerate · S brake · A/D steer · V cruise','Joystick steers · drag the speed bar to set your speed'):m('W accelerate · S brake · A/D steer · V cruise','Tap Go to drive'),0,'manual-'+help];
}
// Also to anyone who will have walked into the lane by the time the tram gets there.
const playerYields=c=>c.active&&crosserInPath(c.lat,c.dir,state.lat,2.35,2.2+Math.max(0,Math.min(12,1.3*(c.s-state.s)*travelDirection()/Math.max(3,Math.abs(state.v)))));
function holdReason(){const dir=travelDirection(),hold=branchHold(state.s,dir,ai);if(hold!==null&&Math.abs(state.s-hold)<2)return 'A9 junction clearance';if(signalObjects.some(g=>!g.underpass&&signalAt(g)!=='go'&&(g.centre-state.s)*dir>0&&(g.centre-state.s)*dir<80))return 'the red signal';if(crossers.some(c=>playerYields(c)&&(c.s-state.s)*dir>0&&(c.s-state.s)*dir<60))return 'crossing pedestrians';return 'the vehicle ahead';}
// Service board (Densha de Go style): stopping/passing banner, stop-mark distance and precision bar, clock, timetable and load.
function serviceBoard(st,d,loop,explore){const service=!loop&&!explore&&!state.depotRoute&&!noCab()&&!!st,dir=travelDirection(),due=state.nextDue,banner=$('#stop-banner'),ahead=x=>(stopTarget(x,dir)-state.s)*dir,skip=service&&STOPS.find(x=>state.skipped.includes(x.id)&&ahead(x)>-10&&ahead(x)<300),stopping=service&&state.phase!=='terminus'&&d<=300&&d>-8;
 $('#board').hidden=!service;$('#next-distance').hidden=service;banner.hidden=!(skip||stopping);$('#next').hidden=!banner.hidden;banner.classList.toggle('pass',!!skip);
 if(skip)setHTML(banner,`<small>${say('Passing','通過')}</small><b>${say(skip.name,skip.zh+'站')}</b>`);else if(stopping)setHTML(banner,`<small>${say('Stopping at','停車')}${state.index===journeyTerminus(STOPS,dir)?say(' · terminus',' · 總站'):''}</small><b>${say(st.name,st.zh+'站')}</b>`);
 if(!service)return;
 // Grade the stop only once the vehicle has settled (or run past the mark); while still rolling in, the bar shows where the nose is without crying 'TOO SHORT'.
 const late=!!due&&due.left<0,off=-d,precise=Math.abs(d)<=30,settled=Math.abs(state.v)<1.5||off>=0,grade=!settled?'near':Math.abs(off)<=.5?'perfect':Math.abs(off)<=2?'good':Math.abs(off)<=8?'ok':'off';
 word('#clock-now',clockText(state.time));word('#clock-due',due?`${due.kind==='depart'?'DEP':'ARR'} ${clockText(due.due)}`:'');
 const narrow=innerWidth<480;$('#time-cell').classList.toggle('late',late);word('#time-label',late?'遲 LATE':due?.kind==='depart'?(narrow?'發車 DEPART':'發車 DEPART IN'):(narrow?'尚餘 TIME':'尚餘 TIME LEFT'));word('#mark-label',narrow?'停車位置 STOP':'停車位置 STOP MARK');word('#time-left',due?`${late?'−':''}${Math.abs(Math.round(due.left))} s`:'—');
 $('#precision').hidden=!precise;$('#mark-cell').dataset.grade=precise?grade:'';word('#stop-mark',precise&&settled?`${off>=.05?'+':off<=-.05?'−':'±'}${Math.abs(off).toFixed(1)} m`:d<0?`${Math.round(-d)} m past`:d>=1000?`${(d/1000).toFixed(2)} km`:`${Math.round(d)} m`);
 if(precise){$('#precision i').style.left=`${50+clamp(off,-10,10)*5}%`;$('#precision-label').dataset.grade=grade;word('#precision-label',grade==='near'?'STOP AHEAD':grade==='perfect'?'PERFECT':grade==='good'?'GOOD':grade==='ok'?(off<0?'SHORT':'OVER'):off<0?'TOO SHORT':'TOO FAR');}
 word('#onboard',state.pax);word('#board-score',Math.round(state.score));
}
let ffRate=1;
// Fast-forward multiplies simulation substeps only; it is available whenever the game is running.
function ffBlock(){return state.screen==='driving'?'':'paused';}
// Layout self-check (debug hook): visible HUD panels/controls whose boxes intersect each other or leave the viewport.
function hudOverlaps(){const els=[...document.querySelectorAll('#line-map,#next-panel,#instruction,#toast,#hud-tools>button,#car-radio>summary,#act-row>button,#speedo,#drive-pad>button,#camera,#dwell,#joystick,#touch-pad>button')].filter(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&el.getBoundingClientRect().width>0),name=el=>el.id||el.dataset.action,out=[];
 for(const [i,el] of els.entries()){const a=el.getBoundingClientRect();if(a.left<0||a.top<0||a.right>innerWidth||a.bottom>innerHeight)out.push([name(el),'viewport']);for(const other of els.slice(i+1)){const b=other.getBoundingClientRect();if(a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5)out.push([name(el),name(other)]);}}return out;}
// Painted white stop line at every station and direction, on the nose line of a correctly docked vehicle.
function markTexture(draw,w,h){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;}
function makeStopMarkers(){const cjk='"PingFang HK","Noto Sans CJK TC","Microsoft JhengHei",sans-serif';
 const paint=markTexture(x=>{x.fillStyle='#f4f4ee';x.fillRect(0,26,256,40);},256,384);
 const road=new T.MeshStandardMaterial({map:paint,emissive:0xffffff,emissiveMap:paint,emissiveIntensity:.12,transparent:true,roughness:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
 const mark=new T.PlaneGeometry(3,4.5);
 STOPS.forEach((st,i)=>{for(const dir of [1,-1]){const s=stopTarget(st,dir)+dir*NOSE,r=sample(s),g=new T.Group();g.name=`Stop mark ${st.id} ${dir===1?'northbound':'southbound'}`;g.position.set(r.x,r.y,r.z);g.rotation.set(Math.atan(r.grade)*dir,r.heading+(dir===1?0:Math.PI),0,'YXZ');
  // Local frame: −z is the travel direction and −x the platform side.
  const line=new T.Mesh(mark,road);line.rotation.x=-Math.PI/2;line.position.set(-Math.abs(laneOffset(s,dir)),.018,1.734);line.renderOrder=2;
  line.receiveShadow=true;g.add(line);stations[i].root.attach(g);}});
}

const headlights=[-1,1].map(side=>{const light=new T.SpotLight(0xe5efff,0,65,.4,.6,1.5);light.userData.side=side;scene.add(light,light.target);return light;});
function weather(){const rain=raining(state.condition),night=dark(state.condition);streetLightTick=0;peopleGlowTick=0;atmosphere.setCondition(state.condition);corridorWeather?.(rain);setWetWeather(state.condition,rain,night);facadeLighting?.(night);shadowForce=true;sunShadow(gfx.settings.shadow!==0);// moonlight (0.12) shadows are barely visible but re-render the whole scene into a 4096² map every frame
 environment.weather(rain);environment.setNight(night);extensionWorld?.night(night);extensionStations?.night(night);lightVillageWindows(villageHouses,night);scene.userData.nightLights=treeNight.value=tramNight.value=night?1:0;trafficLights(night);railway?.setNight(night);environment.markingMaterial.emissive.set(0xece8d3);environment.markingMaterial.emissiveIntensity=night?.22:0;for(const m of environment.nightMaterials){m.emissive.copy(m.color);m.emissiveIntensity=night?.8:0;}environment.materials.lamp.emissiveIntensity=night?2.4:0;setInteriorLighting(night);setBillboardLighting(scene,night);for(const actor of [...traffic,...cyclists,...(playerCar.group?[playerCar]:[])])actor.group.traverse(n=>{if(!n.isMesh)return;const mn=n.material?.name;if(['light','red'].includes(mn)){n.material.emissive.copy(n.material.color);n.material.emissiveIntensity=night?4:.35;}else if(mn==='minibus_cabin'||mn==='minibus_sign'){n.material.emissiveIntensity=night?1.8:.50;}});scene.traverse(n=>{if(n.isLight&&n!==sun&&n!==ambient&&!n.userData.daylight){if(!night)n.intensity=0;n.visible=night&&n.name!=='Tuen Ma headlight beam';}});$('#night').textContent=night?'Scene: Day':'Scene: Night';blockGlow(night,new Set(stations.slice(0,BASE_STOPS.length).map(s=>s.root)));}
function setInteriorLighting(night){for(const tram of [vehicle,...ai,...depotVehicles].filter(Boolean)){const level=tram.isDepot?.18:1.35;for(const section of tram.sections)section.traverse(n=>{if(n.name==='Passenger ceiling light')n.intensity=night?6*level:0;if(n.name==='Interior ceiling LED'){n.visible=night;n.material.color.setHex(tram.isDepot?0x625f58:0xfff0da);}if(n.name==='Interior light spill')n.visible=night&&!tram.isDepot;if(!n.isMesh||!n.material?.emissive||n.material.userData.kit)return;const m=n.material;if(m.name==='glass'){m.transparent=true;m.opacity=night?.32:.92;m.depthWrite=false;m.emissive.set(night?0x8b9b8d:0);m.emissiveIntensity=night?.15*level:0;}else if(m.name==='cabin_led'){m.emissive.set(0xffeed5);m.emissiveIntensity=night?3*level:0;}else if(!['light','red','led_orange'].includes(m.name)&&!m.name.startsWith('btn_')&&!n.name.startsWith('cab_display')){m.emissive.copy(m.color);const saloon=n.parent?.name.startsWith('passenger_interior');m.emissiveIntensity=(night?(saloon?.39:m.name==='blue'||m.name==='yellow'?.39:.048):saloon?.14:0)*level;/* saloon lights stay on by day */}});}
 for(const station of stations.slice(0,BASE_STOPS.length))station.root.traverse(n=>{if(n.name==='Station canopy LED')n.visible=night;if(n.isMesh&&n.material?.emissive&&n.material.name!=='light'&&!n.name.startsWith('Billboard')){n.material.emissive.copy(n.material.color);n.material.emissiveIntensity=night?(n.material.name.startsWith('sign_text')?1.8:.12):(n.material.name.startsWith('sign_text')?.25:0);}});
}
// ponytail: two nearby headlight sources bound mobile GPU cost; distant actors retain emissive lamps.
const roadHeadlights=Array.from({length:2},()=>{const l=new T.SpotLight(0xe8f1ff,0,45,.48,.65,1.3);l.name='Other vehicle headlight';scene.add(l,l.target);return l;});
function lightRoadUsers(night){
 const candidates=[...traffic.map(c=>({root:c.group,length:c.length})),...cyclists.map(c=>({root:c.group,length:1.2,bike:true})),...ai.filter(a=>a.active).map(a=>({root:a.sections[0],length:11})),...(railway?.trains||[]).map(t=>({root:t.cars[0].root,length:24}))].filter(c=>c.root.visible).sort((a,b)=>a.root.position.distanceToSquared(camera.position)-b.root.position.distanceToSquared(camera.position));
 roadHeadlights.forEach((light,i)=>{const c=candidates[i];light.intensity=night&&c?(c.bike?24:180):0;if(!night||!c)return;c.root.updateWorldMatrix(true,false);light.position.copy(c.root.localToWorld(new T.Vector3(0,c.bike?1.05:.9,-c.length/2-.08)));light.target.position.copy(c.root.localToWorld(new T.Vector3(0,.03,-c.length/2-22)));});
}
// ponytail: six nearby unshadowed lamps bound GPU cost; pavement glow remains for distant lamps.
let streetLightTick=0;
const streetLights=Array.from({length:mobile?0:6},()=>{const light=new T.PointLight(0xffe4bb,0,30,2);light.name='Local street illumination';scene.add(light);return light;});
function lightStreetObjects(night){
 if(mobile||!night){streetLights.forEach(light=>light.intensity=0);return;}
 if(streetLightTick++%6)return;
 // The few real lights go to lamps nearest the people in view, not to the camera: people 30–60 m ahead at a platform
 // or crossing were left unlit when every light sat on lamps around the camera (pavement glow alone is baked).
 const people=[...walkerObjects,...crossers,...plazaPeople,...cyclists,...cityWalkers,...(player.group?[player]:[])].map(a=>a.group).filter(g=>g&&g.visible&&g.position.distanceToSquared(camera.position)<130*130).map(g=>g.position);
 const lamps=[];
 for(const p of environment.lampPositions){
  const distanceSq=camera.position.distanceToSquared(p);
  if(distanceSq>=140*140)continue;
  const d=Math.sqrt(distanceSq);
  let near=Infinity;
  for(const g of people){const dx=g.x-p.x,dz=g.z-p.z;near=Math.min(near,dx*dx+dz*dz);}
  lamps.push({p,score:people.length?Math.sqrt(near)+d*.08:d});
 }
 const fade=lampFade(lamps.map(q=>q.score),streetLights.length),lit=lamps.map((q,i)=>({...q,k:fade[i]})).filter(q=>q.k>0).sort((a,b)=>a.score-b.score);
 streetLights.forEach((light,i)=>{const q=lit[i];if(!q){light.intensity=0;return;}const p=q.p,h=Math.max(1,p.y-(p.groundY??=sample(project(p.x,p.z)).groundY));light.position.set(p.x,p.y-.15,p.z);light.distance=Math.min(36,Math.max(12,h*2.8));light.intensity=Math.min(160,8*h)*q.k;});}
// Keep the nighttime shader light count stable; moving lamps change intensity, not visibility.
function lightScene(){const night=dark(state.condition);glowPeople(night);if(night){lightRoadUsers(true);lightStreetObjects(true);}for(const l of headlights){l.intensity=night&&!noCab()?120:0;if(vehicle){l.position.copy(vehicle.sections[0].localToWorld(new T.Vector3(l.userData.side*.85,1,-5.4)));l.target.position.copy(vehicle.sections[0].localToWorld(new T.Vector3(l.userData.side*1.5,.1,-45)));}}}
$('#night').onclick=()=>{state.condition=dark(state.condition)?'morning':'night';$('#condition').value=state.condition;weather();void renderer.compileAsync(scene,camera);};
$('#headway').onchange=()=>{state.headway=Number($('#headway').value)===210?210:300;resetStreetLife();const p=fleetPlan(state.headway);toast(`${p.count} running services${p.convoy===2?' · two-vehicle convoys':''}`);};

async function startJourney(mode=$('#mode').value){
 if(state.screen==='loading')return;
 show('loading');
 $('#load').classList.remove('hidden');
 await worldBuilt;
 loadingScreen.depart();
 // Give the browser a paint between the menu click and synchronous journey setup.
 await nextLoadingFrame();
 await nextLoadingFrame();
 try{
  const start=mode==='free'?journeySpawn($('#spawn-location').value):null,at=start?{x:start.freeX,z:start.freeZ}:sample(STOPS[0].s);
  if(!LITE)await westernTerrain.prepare(at.x,at.z);// Lite keeps the plain hills
  reset(mode);
  // Night has some hundred shaders of its own. Made here, behind the loading screen, or the first seconds of the drive freeze for them.
  {const screen=state.screen;state.screen='loading';prepareNear(vehicle.sections[0].position,90,true);try{await Promise.race([renderer.compileAsync(scene,camera),new Promise(done=>setTimeout(done,12000))]);}finally{state.screen=screen;}last=lastNow=performance.now();}
  draw(performance.now());
  loadingScreen.finish();
  $('#load').classList.add('hidden');
 }catch(error){failLoading(error);}
}
function reset(mode=$('#mode').value){if(!ready)return;
 if(!['service','passenger','free'].includes(mode))mode='service';
 for(const a of ai)delete a.control;resetAvatar();audio.cancelAnnouncement();if(vehicle.flipped){vehicle.sections.reverse();vehicle.flipped=false;}vehicle.isAI=false;state.returning=false;state.depotRoute=false;state.depotSelected=false;state.depotOutbound=false;state.depotExitDir=1;state.branchCurve=depotCurve;vehicle.terminal=null;Object.assign(state,{screen:'driving',trip:0,parkingAwarded:[],announced:[],contextSpoken:[],speedSetting:0,mode,tinYingDistance:null,tinYingSelected:false,condition:$('#condition').value,s:stopTarget(STOPS[0]),v:0,lat:5.4,steer:0,yaw:0,park:true,door:0,doorTarget:0,doorSide:1,ramp:0,rampTarget:0,index:0,phase:'approach',dwell:0,pax:0,score:0,energy:0,regen:0,battery:92,time:0,cruise:false,dial:false,guide:help!=='off',mobileBrake:false,cam:corridorWorld&&mode==='service'?1:0,indicator:0,accel:0,travel:0,served:[],skipped:[],missed:[],incidents:0,penalties:0,crashed:false,eventLog:[],priority:false,loopS:0,loopDone:false,requestAck:false,hold:0,lastKerb:-10,lastCrash:-10,lastHarsh:-10,speedingT:0,freeSpeed:0,walkTip:false,frameTimes:[],frames:0});$('#speed-control').value=0;$('#target-speed').value=0;keys.clear();vehicle.yaws.fill(0);vehicle.posed=false;resetOrbit();firstCamera=true;walkerObjects.forEach(p=>p.progress=0);resetStreetLife();traffic.forEach((c,i)=>{c.lat=c.start;c.v=0;});signalObjects.forEach(s=>s.passed=false);if(mode==='free'){Object.assign(state,journeySpawn($('#spawn-location').value));orbit.pitch=state.freePitch;state.s=state.freeS;state.lat=1.9;}ffRate=1;state.arrivals=[];makeSchedule();document.body.dataset.mode=mode;weather();show('driving');poseTram(vehicle,state.s,state.lat,false,0,mode==='turnback');audio.initAudio();
 if(tipsEnabled)toast(mode==='free'?mobile?'Free roam · joystick to move · drag to look':'Free roam · WASD move · Shift boost · Space/Ctrl altitude':'Welcome aboard · E to open the left doors at Nai Wai');
 if(mode==='free'&&state.freeWalk){// a start on foot or at the wheel
  state.mode='explore';document.body.dataset.mode='explore';toggleAvatar();const q=groundAt(state.freeX,state.freeZ,state.freeS);
  Object.assign(player,{x:state.freeX,z:state.freeZ,y:q.y,s:q.s,heading:state.freeHeading});orbit.yaw=state.freeHeading;show('driving');
  if(state.freeCar){playerCar.lightsOn=dark(state.condition);const lane=nearestLane(player.x,player.z,Infinity,state.freeHeading);if(lane){placeCar(lane);enterCar();}else toast('No clear driving lane available');}
 }
 // The next tram towards Chung Fu that is on its way or at a stop, with the passenger already aboard.
 if(mode==='passenger'){const t=ai.filter(a=>a.active&&a.dir===1&&!a.terminal).sort((a,b)=>a.s-b.s)[0];if(t)board(t,true);else toast('No tram is running just now');}
}
function show(screen){if(screen!=='driving'){carRadio.close();carMouseLook=false;}if(screen==='menu'){document.body.dataset.town='';resetAvatar();if(['driving','paused','complete'].includes(state.screen))menuStage('choose');}if(screen!=='driving'){document.exitPointerLock?.();if(state.avatar==='car'){keys.clear();releaseStick();}}if(screen!=='menu'&&homeOpen)homePanel(null);state.screen=screen;$('#menu').classList.toggle('hidden',screen!=='menu');$('#hud').classList.toggle('hidden',!['driving','paused'].includes(screen));$('#pause-sheet').classList.toggle('hidden',screen!=='paused');if(screen==='paused')pmOpened();if(screen==='driving')lockMouse();$('#report').classList.toggle('hidden',screen!=='complete');document.body.dataset.screen=screen;for(const el of document.querySelectorAll('#camera,#dwell'))el.classList.toggle('hidden',state.mode==='free'||state.mode==='passenger'&&el.id!=='camera');}
function penalty(message,points=20){state.score=Math.max(0,state.score-points);state.penalties++;(state.eventLog ||= []).push({time:state.time,message,points});toast(message+' −'+points);audio.playWarning();}
// Trilingual like every other announcement: braking/curves use the recorded handrail message.
function passengerComfort(){
 const hazard=handrailHazard(state.v,state.accel,curveRadius(state.s));
 if(hazard&&!state.handrailHazard&&state.time-(state.lastHandrail??-Infinity)>=45){state.lastHandrail=state.time;audio.announce('handrail');}
 state.handrailHazard=hazard;
}
function action(name){if(name==='camera'&&state.avatar==='ride'){rideView();return;}if(name==='camera'&&state.mode!=='free'){state.cam=(state.cam+1)%CAMERAS.length;resetOrbit();firstCamera=true;shadowForce=true;toast(CAMERAS[state.cam]);return;}if(name==='sound'){state.muted=!state.muted;audio.setMuted(state.muted);return;}if(name==='pause'){ffRate=1;if(state.screen==='driving')show('paused');else if(state.screen==='paused')show('driving');audio.setDrive(0,false);return;}if(name==='ff'){if(state.screen==='driving'){ffRate=ffRate===1?2:ffRate===2?4:1;toast(ffRate>1?`Fast-forward ${ffRate}×`:'Fast-forward off · 1×');}return;}if(state.screen!=='driving'||['free','control'].includes(state.mode))return;
 switch(name){case'go':if(!state.speedSetting)setDial(mobile||help!=='full'?30:39);if(state.crashed){action('recover');return;}if(tractionLocked({...state,park:false})){toast('Close doors before departure / 請先關門');return;}state.guide=help!=='off';state.park=false;state.mobileBrake=false;state.cruise=help==='full';state.dial=help!=='full';break;
 case'depot':if(nearTinYingTurn()&&state.tinYingDistance===null){
  state.tinYingSelected=!state.tinYingSelected;
  toast(state.tinYingSelected?'Tin Ying access selected · slow to 28 km/h / 已選擇天影路旁支線':'Chung Fu main line selected');
  return;
 }if(state.returning||state.tinYingDistance!==null)return;state.depotSelected=!state.depotSelected;toast(state.depotSelected?'Depot route selected · follow the guidance into the apron':'Main line selected');break;
 case'depot-left':case'depot-right':if(Math.abs(state.v)>.05||state.door>.01){toast('Stop and close doors before selecting an exit');return;}if(!state.depotRoute){toast('Choose an exit after driving inside the depot');return;}state.depotExitDir=name==='depot-left'?1:-1;if(state.depotOutbound&&state.park){state.branchCurve=depotExitCurve(vehicle.sections[0].position,state.depotExitDir);state.branchDistance=0;toast('Depot exit selected');return;}action('cab');break;
 case'cab':if(Math.abs(state.v)>.05||state.door>.01){toast('Stop and close doors before changing cab');return;}if(state.tinYingDistance!==null){
  if(state.tinYingDirection!==1||state.tinYingDistance<TIN_YING_RAMP.turnbackStart){
   toast('Change cab at the at-grade turnback / 在地面折返處換駕駛室');return;
  }
  state.tinYingDirection=-1;
  state.tinYingDistance-=21.2;state.tinYingReverseAt=state.tinYingDistance;
  vehicle.sections.reverse();vehicle.flipped=!vehicle.flipped;vehicle.trail=null;
  state.doorSide=-1;state.park=true;state.cruise=false;
  poseTinYing();toast('Cab changed · drive back up to the guideway');return;
 }if(state.depotRoute){if(state.depotOutbound)return;vehicle.sections.reverse();vehicle.flipped=!vehicle.flipped;state.depotOutbound=true;state.branchCurve=depotExitCurve(vehicle.sections[0].position,state.depotExitDir||1);state.branchDistance=0;state.park=true;toast('Opposite cab active · choose exit left to Industry Park or right to Nai Wai');return;}const end=journeyTerminus(STOPS,travelDirection()),st=STOPS[end];if(terminalDeparture()&&state.s<terminalTurnMark()-1){toast('Continue to the turnback mark before changing cab');return;}if(Math.abs(state.s-stopTarget(st))>75&&!(end===STOPS.length-1&&state.s>=END_STOP-35)){toast('Change cab at a terminus or inside the depot');return;}audio.cancelAnnouncement();const oldDir=travelDirection();vehicle.sections.reverse();vehicle.flipped=!vehicle.flipped;state.s-=oldDir*21.2;state.returning=oldDir===1;state.direction=travelDirection();state.index=end+state.direction;state.mode='service';document.body.dataset.mode='service';state.phase='approach';state.trip=(state.trip||0)+1;signalObjects.forEach(s=>s.passed=false);state.served=[];state.skipped=[];state.missed=[];state.doorSide=vehicle.flipped?-1:1;state.lat=state.returning?returnOffset(state.s):laneOffset(state.s);state.park=true;state.cruise=false;vehicle.isAI=state.returning;vehicle.posed=false;vehicle.trail=null;poseTram(vehicle,state.s,state.lat,state.returning);makeSchedule();toast('Cab changed · next stop '+STOPS[state.index].name);break;
 case'express':{const st=STOPS[state.index];if(!st||st.terminus)return;if((st.s-state.s)*travelDirection()<90){toast('Choose express before the station fork');return;}state.skipped.push(st.id);state.index+=travelDirection();state.phase='approach';toast(st.name+' bypass selected / 不停站');break;}
 case'stop':setDial(0);state.cruise=state.dial=false;state.mobileBrake=true;break;
 case'park':if(!state.park&&Math.abs(state.v)>.3)penalty('Emergency brake applied',5);state.park=!state.park;break;
 case'doors':if(Math.abs(state.v)>.05){toast('Stop before opening doors / 請先停車');return;}if(state.ramp>.01){toast('Retract ramp before closing doors / 請收回斜板');return;}state.park=true;if(!state.doorTarget&&STOPS[state.index]?.id==='A10'&&Math.abs(stopTarget(STOPS[state.index])-state.s)<10)state.doorSide=boardingSide(vehicle,STOPS[state.index]);state.doorTarget=1-state.doorTarget;if(!state.doorTarget)audio.announce('doors');audio.playDoors(!!state.doorTarget);
  {const st=STOPS[state.index];if(state.doorTarget&&st&&state.phase==='approach'&&!['explore','turnback'].includes(state.mode)){const e=dockError(st),d=(stopTarget(st)-state.s)*travelDirection();if(!e.valid)toast(Math.abs(d)>=60?'Doors opened away from a platform · close them before driving':e.error>8?`Doors opened ${Math.abs(d).toFixed(1)} m ${d>0?'short of':'past'} the stop mark · close them and move ${d>0?'forward':'back'}`:'Doors opened but not against the platform · close them and realign');}}break;
 case'cruise':setHelp(HELP[(HELP.indexOf(help)+1)%3]);toast({full:'Full cruise · the computer steers and keeps the speed',speed:'Steering only · you set the speed on the speedometer',off:mobile?'Cruise off · steer with the joystick, set the speed on the speedometer':'Cruise off · A/D steer, W/S or the speedometer for speed'}[help],5);break;
 case'guide':setHelp(help==='off'?'speed':'off');toast(state.guide?'Lane guidance on':'Manual steering / 手動轉向');break;
 case'side':if(state.door>.01)return;state.doorSide*=-1;toast(state.doorSide===1?'Doors: left platform':'Doors: right platform');break;
 case'ramp':if(state.door<.98||Math.abs(state.v)>.05||!state.park){toast('Ramp needs open doors and parking brake');return;}state.rampTarget=1-state.rampTarget;break;
 case'priority':if(state.mode!=='priority'){toast('Priority requests are available in the request challenge');return;}state.requestAck=true;state.priority=true;toast('Request acknowledged · signal clearance still required');break;
 case'recover':if(!state.crashed)return;{const edge=roadSection(state.s);Object.assign(state,{v:0,accel:0,lat:state.mode==='turnback'?0:clamp(1.9,edge.left+1.35,edge.right-1.35),yaw:0,steer:0,park:true,door:0,doorTarget:0,ramp:0,rampTarget:0,cruise:false,crashed:false});vehicle.yaws.fill(0);vehicle.posed=false;rampMesh.visible=false;poseTram(vehicle,state.mode==='turnback'?state.loopS:state.s,state.lat,false,0,state.mode==='turnback');firstCamera=true;toast('Vehicle recovered to the road / 車輛已返回道路');}break;
 case'indicator':state.indicator=(state.indicator+1)%3;audio.setIndicator(state.indicator!==0);break;
 }
}
const keyActions={Period:'ff',Space:'park',KeyE:'doors',KeyV:'cruise',KeyG:'guide',KeyC:'camera',KeyP:'pause',KeyY:'recover',KeyF:'go',KeyT:'stop',KeyK:'cab',KeyJ:'depot',KeyL:'express',BracketLeft:'depot-left',BracketRight:'depot-right',KeyM:'sound',KeyB:'ramp',KeyQ:'priority',KeyX:'side',KeyZ:'indicator'};
addEventListener('keydown',e=>{if(!ready&&state.screen!=='menu'||state.screen==='loading')return;if(e.repeat&&['KeyP','Escape','Enter'].includes(e.code))return;const sheet=state.screen==='paused'?pauseSheet:state.screen==='menu'&&homeOpen?homeSheet:null;if(sheet){const field=['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName);if((!field||e.code==='Escape')&&sheet.key(e))return;}if(state.screen==='driving'&&!['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)&&!e.target.isContentEditable){
 if(e.target.closest?.('#car-radio')&&['Space','Enter'].includes(e.code))return;
 if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&['Slash','Comma'].includes(e.code)){
  e.preventDefault();if(!e.repeat)carRadio.step(e.code==='Slash'?'station':'song',e.shiftKey?-1:1);return;
 }
}if(['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName)||e.target.isContentEditable)return;if(state.screen==='menu'&&e.code!=='KeyT'&&!homeOpen&&homeKey(e))return;if(e.code==='Escape'&&state.avatar==='car'&&(carMouseLook||document.pointerLockElement===canvas)){keys.clear();carMouseLook=false;if(document.pointerLockElement===canvas)document.exitPointerLock();return;}if(e.code==='Escape'&&state.screen==='driving'){e.preventDefault();action('pause');return;}if(e.code==='Escape'){document.exitPointerLock?.();keys.clear();return;}
 if(state.screen==='driving'&&state.avatar==='car'){
  if(e.repeat)return;
  const actions={KeyR:recoverCar,KeyL:switchLights,KeyH:()=>$('#clean-view').click(),KeyU:()=>$('#clean-view').click(),KeyP:()=>action('pause'),KeyM:()=>action('sound'),Enter:toggleAvatar};
  if(actions[e.code]){e.preventDefault();actions[e.code]();return;}
  if(['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space'].includes(e.code)){e.preventDefault();keys.add(e.code);}
  return;
 }
 if(state.screen==='menu'){const pick=document.querySelector(`.pick-row button[data-hotkey="${e.key.toUpperCase()}"]`);if(pick){e.preventDefault();pick.click();return;}}if(e.target.tagName==='BUTTON'&&['Space','Enter'].includes(e.code)&&!(e.code==='Enter'&&state.screen==='driving'))return;if(e.code==='Enter'&&state.screen==='driving')e.preventDefault();if(e.repeat)return;if(e.code==='Comma'){shuffleMusic();return;}const shortcuts={KeyO:'#options-button',KeyI:'#line-map',KeyU:'#clean-view',KeyN:'#night'};if(state.screen==='menu'&&e.code==='KeyM'){$('#menu-music').click();return;}if(state.screen==='driving'&&shortcuts[e.code]){e.preventDefault();$(shortcuts[e.code]).click();return;}if(['paused','complete'].includes(state.screen)&&e.code==='Backspace'){e.preventDefault();$((state.screen==='paused'?'#pause-sheet':'#report')+' .menu-return').click();return;}if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();keys.add(e.code);if(e.repeat)return;if(e.code==='Enter'){if(state.screen==='menu'||state.screen==='complete')startJourney();else if(state.screen==='paused')action('pause');else if(state.screen==='driving'){lockMouse();}}if(e.code==='KeyE'&&state.screen==='driving'&&state.avatar!=='drive'){talk();return;}if(e.code==='KeyX'&&state.screen==='driving'&&state.avatar==='foot'){toggleSit();return;}if(state.screen==='driving'&&state.avatar==='ride'&&(e.code==='KeyX'||e.code==='KeyC')){if(e.code==='KeyX')toggleRideSit();else rideView();return;}if(keyActions[e.code]&&(state.mode!=='free'&&state.avatar==='drive'||['pause','sound','ff'].includes(keyActions[e.code])))action(keyActions[e.code]);if(e.code==='KeyH'&&state.mode!=='free'&&state.avatar==='drive')audio.playHorn(true);});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyH')audio.playHorn(false);});addEventListener('blur',()=>{releaseStick();keys.clear();audio.playHorn(false);if(state.screen==='driving'&&!window.__sgmts?.proof)action('pause');});
$('#clean-view').onclick=()=>{const b=$('#clean-view'),clean=document.body.classList.toggle('clean-view'),label=clean?'Show interface':'Hide interface';b.setAttribute('aria-pressed',String(clean));b.setAttribute('aria-label',label);b.title=label+' · U';b.innerHTML=ICONS[clean?'show':'hide'];};
function setUiTheme(theme){document.body.dataset.uiTheme=theme;loadingScreen.setTheme(theme);for(const logo of document.querySelectorAll('.brand-logo,.hm-logo,.pm-logo'))logo.src=logoBase+theme+'.webp';for(const button of document.querySelectorAll('.theme-toggle')){button.textContent=theme==='light'?'☾ Dark theme':'☀ Light theme';button.setAttribute('aria-pressed',String(theme==='dark'));}try{localStorage.setItem('sgmts-ui-theme',theme);}catch{}}
let savedUiTheme='light';try{if(localStorage.getItem('sgmts-ui-theme')==='dark')savedUiTheme='dark';}catch{}setUiTheme(savedUiTheme);
document.addEventListener('click',e=>{if(e.target.closest('.theme-toggle'))setUiTheme(document.body.dataset.uiTheme==='light'?'dark':'light');});
// Touch activation is granted on click/touchend, not the initial pointerdown.
for(const type of ['pointerdown','click','keydown'])addEventListener(type,()=>audio.initAudio());
function saveMusicChoices(){try{localStorage.setItem('sgmts-music',JSON.stringify({menuMusic:state.menuMusic,gameMusic:state.gameMusic,sharedRadio:true}));}catch{}}
for(const [id,key] of [['menu-track','menuMusic'],['game-track','gameMusic'],['journey-track','gameMusic']]){
 const select=$('#'+id);
 for(const [value,label] of [['auto','Automatic · 配合場景'],['off','Music off · 關閉音樂']])select.add(new Option(label,value));
 if(key==='gameMusic')for(const station of RADIO_STATIONS)select.add(new Option(station.name,station.id));
 for(const [category,label] of [['cantonese','Cantopop'],['loading','Loading & menu'],['gameplay','Gameplay'],['original','Original soundtrack']]){
  const group=document.createElement('optgroup');group.label=label;
  for(const track of audio.MUSIC_TRACKS.filter(t=>t.category===category))group.append(new Option(track.title,track.id));select.append(group);
 }
 select.value=state[key];
 select.onchange=()=>{state[key]=select.value;if(key==='gameMusic')state.radioTrack=null;if(key==='gameMusic')for(const id of ['game-track','journey-track'])$('#'+id).value=state.gameMusic;saveMusicChoices();audio.updateMusic(state);audio.initAudio();};
}
// Dedicated shuffle-music buttons (menu + HUD, key ","): jump to a random other track, remembered like the pickers.
function shuffleMusic(){
 const key=['loading','menu'].includes(state.screen)?'menuMusic':'gameMusic',
  current=audio.musicChoice({...state,screen:state.screen==='paused'?'driving':state.screen}).id,
  pool=audio.MUSIC_TRACKS.filter(t=>t.id!==current),next=pool[Math.floor(Math.random()*pool.length)];
 state.muted=false;audio.setMuted(false);state[key]=next.id;
 $('#menu-track').value=state.menuMusic;for(const id of ['game-track','journey-track'])$('#'+id).value=state.gameMusic;
 saveMusicChoices();audio.updateMusic(state);audio.initAudio();toast('♫ '+next.title,3);
}
const menuShuffle=document.createElement('button');
menuShuffle.type='button';menuShuffle.textContent='🔀 Shuffle music';menuShuffle.onclick=shuffleMusic;
$('#choose-screen .launch').prepend(menuShuffle);
$('#menu-music').onclick=async()=>{state.muted=false;audio.setMuted(false);if(state.menuMusic==='off'){state.menuMusic='auto';$('#menu-track').value='auto';saveMusicChoices();}audio.updateMusic(state);const playing=await audio.initAudio();$('#menu-music').textContent=playing?'♫ Menu music on':'♫ Tap to retry music';};
const buttonKeys={'ff':'.','recover':'Y','go':'F','stop':'T','doors':'E','park':'Space','cruise':'V','guide':'G','ramp':'B','priority':'Q','express':'L','depot':'J','cab':'K','depot-left':'[','depot-right':']'};
for(const b of document.querySelectorAll('[data-action]'))if(buttonKeys[b.dataset.action]){const key=buttonKeys[b.dataset.action];b.title=(b.getAttribute('aria-label')||b.firstChild.textContent).trim()+' · '+key;b.setAttribute('aria-keyshortcuts',key);}
// One style for every shortcut: the corner badge below (no inline key chips).
for(const [sel,key] of [['#resume','Enter'],['#pause-sheet .menu-return','⌫'],['#report .menu-return','Enter'],['#begin','Enter']])$(sel).setAttribute('aria-keyshortcuts',key);
for(const [id,key] of Object.entries({'camera':'C','options-button':'P','line-map':'I','clean-view':'U','night':'N','menu-music':'M'})){$('#'+id).title=($('#'+id).getAttribute('aria-label')||$('#'+id).textContent.trim())+' · '+key;$('#'+id).setAttribute('aria-keyshortcuts',key);}
// Every button shows its keyboard shortcut as a corner badge (CSS ::after on data-hotkey, so it survives label changes).
{const byAction={...buttonKeys,camera:'C',side:'X',indicator:'Z',pause:'P',sound:'M'},byPad={Enter:'Enter',KeyE:'E',Space:'Space',ControlLeft:'Ctrl'},byId={'menu-music':'M'};
 for(const b of document.querySelectorAll('button')){const key=b.getAttribute('aria-keyshortcuts')||byAction[b.dataset.action]||byPad[b.dataset.key]||byId[b.id];if(!key)continue;
  b.dataset.hotkey=key;b.setAttribute('aria-keyshortcuts',key);if(!b.title.includes(' · '))b.title=(b.getAttribute('aria-label')||b.textContent.trim())+' · '+key;if(getComputedStyle(b).position==='static')b.style.position='relative';}}
$('#begin').onclick=()=>startJourney();$('#resume').onclick=()=>action('pause');$('#camera').onclick=()=>action('camera');document.querySelectorAll('[data-action]').forEach(el=>el.onclick=()=>{if(state.screen==='paused')action('pause');action(el.dataset.action);el.blur();});document.querySelectorAll('.menu-return').forEach(el=>el.onclick=()=>{keys.clear();state.v=0;audio.setDrive(0,false);audio.cancelAnnouncement();state.s=stopTarget(STOPS[1]);state.lat=5.4;show('menu');});$('#condition').onchange=()=>{state.condition=$('#condition').value;weather();};
// Opening: title (any key / tap) → chooser. Option buttons drive the hidden selects the rest of the game reads.
// 'choose' is the home screen with the Journey panel open (Time of day); 'title' is the bare home screen.
const menuStage=stage=>{$('#menu').dataset.stage=stage;document.body.dataset.menuStage=stage;if(stage==='choose'?homeOpen!=='journey':homeOpen==='journey')homePanel(stage==='choose'?'journey':null);};
function syncOptions(){$('#spawn-picker').hidden=$('#mode').value!=='free';for(const row of document.querySelectorAll('.pick-row')){const sel=$('#'+row.dataset.for);for(const b of row.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.value===sel.value));}}
for(const row of document.querySelectorAll('.pick-row'))for(const b of row.querySelectorAll('button'))b.onclick=()=>{const sel=$('#'+row.dataset.for);sel.value=b.dataset.value;sel.dispatchEvent(new Event('change'));syncOptions();};
// Home menu (cinematic title): ↑/↓ move the highlight, Enter or a tap chooses. Journey setup is the old chooser panel; Esc / Back returns here.
const homeItems=[...document.querySelectorAll('.hm-menu .mbtn')],HOME_TIPS=['Stop on the mark, then open the doors · 準確停站再開門','Press C to change camera view · 按 C 切換視角','Cruise control holds your speed down the line · 巡航可穩定車速','Rain lengthens braking distance · 雨天煞車距離更長','Press I for the route map · 按 I 查看路線圖'];
let homeFocus=0,tipIndex=0;
const setHomeFocus=i=>{homeFocus=(i+homeItems.length)%homeItems.length;homeItems.forEach((b,n)=>b.classList.toggle('focus',n===homeFocus));};
// Start journey opens Time of day (Gordon, 17 Nov); its Begin button starts the run.
function homeGo(what,enter=false){if(what==='begin'||what==='choose')homePanel('journey',enter);else if(what==='settings'||what==='controls')homePanel(what,enter);}
let homeOpen=null;
// Time of day / Settings / Controls open the full-screen menu sheet (same layout as the pause menu); Esc closes it back to the title.
function homePanel(which,enter=false){homeOpen=which;if(!which){homeSheet.hide();$('#menu').dataset.stage='title';return;}homeSheet.show(which,enter);$('#menu').dataset.stage=which==='journey'?'choose':'title';}
function homeKey(e){if(e.code==='ArrowDown'||e.code==='ArrowUp'){e.preventDefault();const focused=homeItems.includes(document.activeElement);setHomeFocus(homeFocus+(e.code==='ArrowDown'?1:-1));if(focused)homeItems[homeFocus].focus();return true;}if(e.code==='Enter'||e.code==='Space'){
 const focused=homeItems.indexOf(document.activeElement);
 if(focused<0&&document.activeElement?.tagName==='BUTTON')return false;
 e.preventDefault();homeGo(homeItems[focused<0?homeFocus:focused].dataset.go,true);return true;
 }return false;}
homeItems.forEach((b,n)=>{b.onmouseenter=()=>setHomeFocus(n);b.onfocus=()=>setHomeFocus(n);b.onclick=()=>{setHomeFocus(n);homeGo(b.dataset.go);};});

$('#hm-fullscreen').onclick=toggleFullscreen;$('#hm-music').onclick=()=>$('#menu-music').click();
const showTip=()=>{$('#hm-tip').textContent=HOME_TIPS[tipIndex++%HOME_TIPS.length];};showTip();setInterval(()=>{if(state.screen==='menu')showTip();},8000);

// ── Shared Settings / Controls panels (home menu and pause menu) ──
// A real keyboard: every key the game uses is lit and labelled (orange = driving, green = on foot, blue = interface).
const KB_ROWS=[
 [['Esc','ui','選單',1.5],['1'],['2'],['3'],['4'],['5'],['6'],['7'],['8'],['9'],['0','ui','視角'],['-','ui','縮'],['=','ui','放']],
 [['Tab',,,1.5],['Q','drive','確認'],['W','drive','油門'],['E','drive','車門'],['R','drive','倒車'],['T','drive','停車'],['Y','drive','復位'],['U','ui','隱藏'],['I','ui','地圖'],['O','ui','選單'],['P','ui','選單'],['[','drive','左出'],[']','drive','右出']],
 [['Caps',,,1.8],['A','drive','左轉'],['S','drive','煞車'],['D','drive','右轉'],['F','drive','行駛'],['G','drive','導向'],['H','drive','喇叭'],['J','drive','車廠'],['K','drive','換車頭'],['L','drive','跳站'],[';'],["'"]],
 [['Shift',,,2.3],['Z','drive','指示燈'],['X','drive','車門側'],['C','drive','視角'],['V','drive','巡航'],['B','drive','斜板'],['N','ui','夜景'],['M','ui','靜音'],[',','ui','換歌'],['.','drive','快轉']],
 [['Ctrl',,,1.6],['Alt',,,1.2],['Space','drive','駐車',6],['Enter',,,2.2]]];
const kbKey=([k,cat,zh,...rest])=>{let w=1,cat2='',zh2='';if(typeof rest[0]==='number')w=rest[0];else if(rest.length)[cat2,zh2,w=1]=rest;
 return `<div class="kk ${cat?'on c-'+cat:''} ${cat2?'c2-'+cat2:''}" style="flex:${w} 1 0"><b>${k}</b>${zh?`<i>${zh}</i>`:''}${zh2?`<em>${zh2}</em>`:''}</div>`;};
const KB_HTML=`<div class="kb">${KB_ROWS.map(r=>`<div class="kr">${r.map(kbKey).join('')}</div>`).join('')}</div><div class="kb-legend"><span class="c-drive">駕駛 Drive</span><span class="c-ui">介面 Interface</span></div>`;
const panels={settings:document.createElement('section'),controls:document.createElement('section')};
// Panels live in a hidden store while no menu shows them, so their elements (music pickers…) stay in the document.
const store=document.createElement('div');store.hidden=true;document.body.append(store);const parkPanels=()=>store.append(...Object.values(panels));
panels.settings.className=panels.controls.className='panel-sheet';parkPanels();
panels.controls.innerHTML=`<h2>操作說明 <small>CONTROLS</small></h2><div class="tabs"><button type="button" class="on" data-tab="kb">鍵盤 Keyboard</button><button type="button" data-tab="touch">觸控 Touch</button></div><div data-pane="kb">${KB_HTML}</div><div data-pane="touch" hidden><div class="kc-grid"><div class="kc"><span class="kc-keys"><kbd>E</kbd></span><span class="kc-name">車門 <i>Doors</i></span></div><div class="kc"><span class="kc-keys"><kbd>C</kbd></span><span class="kc-name">視角 <i>Camera</i></span></div><div class="kc"><span class="kc-keys"><kbd>☝</kbd></span><span class="kc-name">拖動 <i>Drag to look</i></span></div><div class="kc"><span class="kc-keys"><kbd>▶ ■</kbd></span><span class="kc-name">行駛 停車 <i>Go · Stop</i></span></div></div></div>`;
panels.controls.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{panels.controls.querySelectorAll('.tabs button').forEach(x=>x.classList.toggle('on',x===b));panels.controls.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==b.dataset.tab);});
// Settings rows reuse the game's own controls (graphics, mute, tips, theme, music pickers) so nothing is duplicated.
let volume=1;try{volume=Math.max(0,Math.min(1,Number(localStorage.getItem('sgmts-volume')??1)));}catch{}audio.setVolume(volume);
const row=(zh,en,control)=>{const r=document.createElement('div');r.className='srow';r.innerHTML=`<span class="slabel">${zh}<small>${en}</small></span>`;r.append(control);return r;};
const seg=(items,current,pick)=>{const w=document.createElement('div');w.className='seg';for(const [value,label] of items){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.value=value;b.onclick=()=>pick(value);w.append(b);}w.sync=()=>{for(const b of w.children)b.classList.toggle('on',b.dataset.value===String(current()));};w.sync();return w;};
const toggle=(on,flip)=>{const b=document.createElement('button');b.type='button';b.className='sw';b.setAttribute('role','switch');b.onclick=()=>{flip();b.sync();};b.sync=()=>b.setAttribute('aria-checked',String(on()));b.sync();return b;};
const sound=toggle(()=>!state.muted,()=>action('sound')),tipsSwitch=toggle(()=>tipsEnabled,()=>setTips(!tipsEnabled));
const themeSeg=seg([['light','淺色'],['dark','深色']],()=>document.body.dataset.uiTheme,v=>{setUiTheme(v);themeSeg.sync();});
const vol=Object.assign(document.createElement('input'),{type:'range',min:0,max:100,value:Math.round(volume*100)});vol.setAttribute('aria-label','Volume');vol.oninput=()=>{volume=vol.value/100;audio.setVolume(volume);try{localStorage.setItem('sgmts-volume',String(volume));}catch{}};
// Sun position: degrees away from the time-of-day preset, remembered between visits. Dragging is cheap; letting go re-bakes reflections.
const sunSlider=(key,label,min,max)=>{const i=Object.assign(document.createElement('input'),{type:'range',min,max,step:1,value:Number(readSetting(key,0))||0});i.setAttribute('aria-label',label);const apply=settled=>{writeSetting(key,i.value);atmosphere.setSunShift(Number(sunAz.value),Number(sunEl.value),settled);};i.oninput=()=>apply(false);i.onchange=()=>apply(true);return i;};
const sunAz=sunSlider('sgmts-sun-az','Sun direction',-180,180),sunEl=sunSlider('sgmts-sun-el','Sun height',-30,30);
atmosphere.setSunShift(Number(sunAz.value),Number(sunEl.value),true);
const sunReset=Object.assign(document.createElement('button'),{type:'button',textContent:'重設 Reset',onclick:()=>{sunAz.value=sunEl.value=0;sunAz.oninput();sunEl.oninput();sunEl.onchange();}});
const music=$('#choose-screen .music-picker');music.querySelector('label[for=menu-track]').textContent='選單音樂';music.querySelector('label[for=game-track]').textContent='遊戲音樂';
helpSeg=seg([['full','全自動 Full'],['speed','只轉向 Steering only'],['off','關 Off']],()=>help,setHelp);
const languageSeg=seg([['en','English'],['zh','中文']],language,setLanguage);languageSeg.setAttribute('data-as-is','');onLanguage(()=>{languageSeg.sync();pmCard();stretch();});
const languageRow=document.createElement('div');languageRow.className='language-row';languageRow.append(row('語言','Language',languageSeg));const stretch=()=>dispatchEvent(new Event('resize'));
// Everything that is not needed on the move, in four tabs. The vehicle's own controls only mean something during a journey.
{const pane=(id,...items)=>{const p=document.createElement('div');p.dataset.pane=id;p.className='pane';p.append(...items);return p;};
 const tabs=document.createElement('div');tabs.className='tabs';tabs.innerHTML='<button type="button" data-tab="drive">駕駛 Driving</button><button type="button" data-tab="sound">聲音 Sound</button><button type="button" data-tab="view">顯示 Display</button><button type="button" data-tab="graphics">畫質 Graphics</button>';
 const vehicleButtons=$('#buttons'),detail=document.createElement('div');detail.id='service-details';detail.append($('#score-panel'),$('#telemetry'));vehicleButtons.insertAdjacentHTML('beforeend','<button data-action="side">車門側 Door side</button>');
 const gfxPanel=$('#gfx-panel');gfxPanel.hidden=false;gfxPanel.querySelector('h3').remove();
 panels.settings.append(Object.assign(document.createElement('h2'),{innerHTML:'設定 <small>SETTINGS</small>'}),languageRow,tabs,
  pane('drive',row('巡航','Cruise',helpSeg),row('提示','Tips',tipsSwitch),row('班次','Headway',$('#headway')),vehicleButtons,detail),
  pane('sound',row('聲音','Sound',sound),row('音量','Volume',vol),music,journeyMusic),
  pane('view',row('介面','Theme',themeSeg),row('時間','Time of day',$('#night')),row('太陽方向','Sun direction',sunAz),row('太陽高度','Sun height',sunEl),row('','',sunReset)),
  pane('graphics',gfxPanel));
 $('#top-actions').remove();
 const open=id=>{for(const b of tabs.children)b.classList.toggle('on',b.dataset.tab===id);for(const p of panels.settings.querySelectorAll('[data-pane]'))p.hidden=p.dataset.pane!==id;if(id==='graphics')gfx.sync();};
 for(const b of tabs.children)b.onclick=()=>open(b.dataset.tab);open('drive');}
{const holder=document.createElement('div');holder.hidden=true;holder.append($('#menu-music'),...document.querySelectorAll('#choose-screen .launch button:not(#begin):not(#choose-back):not(#menu-music)'));$('#choose-screen').append(holder);}
panels.journey=document.createElement('section');panels.journey.className='panel-sheet journey';panels.journey.append(Object.assign(document.createElement('h2'),{innerHTML:'駕駛班次 <small>SGMTS DRIVE</small>'}),$('#choose-screen .panel'));parkPanels();
const refreshSettings=()=>{gfx.sync();sound.sync();tipsSwitch.sync();themeSeg.sync();};

// ── Menu sheets: the pause menu and the title's panels share one layout and one keyboard model ──
// ↑/↓ move, Enter picks, Esc backs out. Inside a panel ↑/↓ walk its controls and Enter changes the highlighted one (←/→ nudge sliders and pickers).
const SHEET_UNITS='.seg,.sw,select,input[type=range],.srow>button,.pane #buttons button,.gfx-chips button,.gfx-check input,.gfx-row input[type=checkbox],.pick-row button,.tabs button,.launch button';
const unitsOf=host=>[...host.querySelectorAll(SHEET_UNITS)].filter(u=>u.getClientRects().length);
function stepUnit(u,dir,amount=10){
 if(u.matches('select')){u.selectedIndex=(u.selectedIndex+dir+u.options.length)%u.options.length;u.dispatchEvent(new Event('change',{bubbles:true}));}
 else if(u.matches('input[type=range]')){const v=Number(u.value)+dir*amount;u.value=v>Number(u.max)?0:v<0?u.max:v;u.dispatchEvent(new Event('input',{bubbles:true}));}
 else if(u.matches('.seg')){const b=[...u.children],i=b.findIndex(x=>x.classList.contains('on'));b[(i+dir+b.length)%b.length].click();}
 else u.click();}
const fullMap=createFullMap({route:routeMap,branch:rampMap,river:riverMap,stops:STOPS,sample,depot:Array.from({length:31},(_,i)=>depotCurve.getPointAt(i/30)),live:()=>{
 const tangent=(s,flip)=>{const r=sample(s);return Math.atan2(r.tx,-r.tz)+(flip?Math.PI:0);},foot=state.avatar!=='drive'&&state.avatar!=='ride',at=foot?player:state.mode==='free'?sample(state.freeS):vehicle?.sections[0].position||sample(state.s);
 return {you:{x:at.x,z:at.z,angle:foot?-player.heading:tangent(state.s,state.returning)},
  others:ai.filter(a=>a.active).map(a=>({x:a.sections[0].position.x,z:a.sections[0].position.z,angle:tangent(a.s,a.dir!==1)})),
  signals:signalObjects.filter(g=>!g.underpass).map(g=>{const c=sample(g.centre);return {x:c.x,z:c.z,phase:signalAt(g),name:g.name.replace('Road ','').replace('Crossing road','J1')};})};}});
panels.map=fullMap.root;const panelApi={map:fullMap};parkPanels();
function makeSheet(root,{pick,leave,keys}){
 const items=[...root.querySelectorAll('.pm-list .mbtn')],host=root.querySelector('.pm-host'),card=root.querySelector('.pm-card'),S={root,focus:0,open:null,unit:-1,direct:false};
 S.setFocus=i=>{S.focus=(i+items.length)%items.length;items.forEach((b,n)=>b.classList.toggle('focus',n===S.focus));};
 S.mark=()=>{for(const u of host.querySelectorAll('.kf'))u.classList.remove('kf');const u=S.unit>=0&&!panelApi[S.open]&&unitsOf(host)[S.unit];if(u)u.classList.add('kf');};
 S.panel=(which,enter=false)=>{parkPanels();S.open=which;S.direct=false;S.unit=which&&enter?0:-1;if(which){refreshSettings();host.replaceChildren(panels[which]);}host.hidden=!which;if(card)card.hidden=!!which;if(which)panelApi[which]?.open();S.mark();};
 S.choose=(n,enter)=>{S.setFocus(n);pick(items[n].dataset.pm,enter);};
 S.back=()=>{if(S.open&&card&&!S.direct)S.panel(null);else leave();};
 S.key=e=>{
  if(keys?.(e,S))return true;
  const c=e.code,vert=c==='ArrowDown'||c==='ArrowUp',dir=c==='ArrowDown'||c==='ArrowRight'?1:-1;
  if(c==='Escape'){e.preventDefault();document.activeElement?.blur?.();S.back();return true;}
  if(S.unit>=0){
   if(panelApi[S.open])return panelApi[S.open].key(e);
   const us=unitsOf(host),u=us[S.unit];
   if(vert){e.preventDefault();S.unit=(S.unit+dir+us.length)%us.length;S.mark();return true;}
   if(c==='ArrowLeft'||c==='ArrowRight'){if(u?.matches('select,.seg,input')){e.preventDefault();stepUnit(u,dir,5);}return true;}
   if(c==='Enter'||c==='Space'){e.preventDefault();if(u)stepUnit(u,1);return true;}
   return false;}
  if(vert){e.preventDefault();S.setFocus(S.focus+dir);return true;}
  if(c==='Enter'||c==='Space'){e.preventDefault();S.choose(S.focus,true);return true;}
  return false;};
 items.forEach((b,n)=>{b.onmouseenter=()=>{if(S.unit<0)S.setFocus(n);};if(!b.onclick)b.onclick=()=>S.choose(n,false);});
 host.addEventListener('pointerdown',()=>{S.unit=-1;S.mark();});
 return S;}

// Pause menu (Esc): list on the left, a status card or the Map / Settings / Controls panel on the right.
function pmCard(){const i=nearestStation(state.s),st=STOPS[i];$('#pm-card').innerHTML=`<small>目前位置 · NEAR</small><h2>${st.zh||st.nameZh}</h2><p>${st.name||st.nameEn}</p><div class="pm-stats"><div><b>${String(Math.round(state.score)).padStart(4,'0')}</b><small>分數 SCORE</small></div><div><b>${state.pax}</b><small>乘客 ON BOARD</small></div><div><b>${clockText(state.time)}</b><small>時間 CLOCK</small></div></div>`;}
const pauseSheet=makeSheet($('#pause-sheet'),{
 pick:(what,enter)=>{if(what==='resume')action('pause');else if(what==='title')$('#pause-sheet .menu-return').click();else if(what==='fullscreen')toggleFullscreen();else pauseSheet.panel(what,enter);},
 leave:()=>action('pause'),
 keys:(e,S)=>{if(e.code==='KeyP'||(e.code==='KeyI'&&S.open==='map')){e.preventDefault();action('pause');return true;}return false;}});
// Called whenever the pause screen opens.
function pmOpened(){pauseSheet.panel(null);pauseSheet.setFocus(0);pmCard();}
// The round map, the I key and Pause → Map all open the same full map.
function openMap(){if(state.screen==='driving')action('pause');if(state.screen!=='paused')return;pauseSheet.setFocus(1);pauseSheet.panel('map',true);pauseSheet.direct=true;}

// Title sheet: Start / Time of day & mode / Settings / Controls, in the pause menu's layout.
const homeSheetEl=document.createElement('div');homeSheetEl.id='home-sheet';homeSheetEl.className='modal hidden pm';
homeSheetEl.innerHTML=`<header class="pm-head"><img class="pm-logo" src="${logoBase}dark.webp" alt="SGMTS Drive"><span class="pm-title"><b>主選單</b><small>MAIN MENU</small></span></header><nav class="pm-list" aria-label="Main menu">${[['begin','play','開始行程','START JOURNEY'],['settings','gear','設定','SETTINGS'],['controls','pad','操作說明','CONTROLS'],['back','back','返回','BACK']].map(([k,icon,zh,en])=>`<button type="button" class="mbtn" data-pm="${k}">${HOME_ICON[icon]}<span class="mbtn-label"><b>${zh}</b><small>${en}</small></span></button>`).join('')}</nav><section class="pm-stage"><div class="pm-host" hidden></div></section><footer class="pm-keys"><kbd>↑ ↓</kbd>移動 <kbd>Enter</kbd>選擇 <kbd>Esc</kbd>返回</footer>`;
document.body.append(homeSheetEl);
const homeSheet=makeSheet(homeSheetEl,{
 pick:(what,enter)=>{if(what==='begin')homePanel('journey',enter);else if(what==='back')homePanel(null);else homePanel(what,enter);},
 leave:()=>homePanel(null)});
homeSheet.show=(which,enter)=>{homeSheetEl.classList.remove('hidden');homeSheet.setFocus(['begin','settings','controls'].indexOf(which==='journey'?'begin':which));homeSheet.panel(which,enter);};
homeSheet.hide=()=>{homeSheetEl.classList.add('hidden');homeSheet.panel(null);};
syncOptions();menuStage('title');
// No menu scrolls: a sheet that overflows its screen shrinks (--fit) until everything fits. Re-run when content or size changes.
function fitMenu(root){
 if(!root||root.classList.contains('hidden')||(root.matches('dialog')&&!root.open))return;
 const over=()=>[root,...root.querySelectorAll('.pm-list,.pm-stage,.pm-host,.pm-card,.panel-sheet')].some(n=>n.scrollHeight>n.clientHeight+1||!n.matches('.pm-list')&&n.scrollWidth>n.clientWidth+4);
 let f=1;root.style.setProperty('--fit','1');
 while(over()&&f>.35){f-=.03;root.style.setProperty('--fit',f.toFixed(2));}
}
{const roots=['#pause-sheet','#home-sheet','#report'].map($);let queued=false;
 const fitAll=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;roots.forEach(fitMenu);});};
 for(const r of roots){new MutationObserver(fitAll).observe(r,{attributes:true,attributeFilter:['class','open']});if(!r.matches('#report'))new MutationObserver(fitAll).observe(r,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']});}
 addEventListener('resize',fitAll);}
// Phones: every label stays on one line, shrinking its font (not below 8 px) until it fits its box.
const FIT_ONE_LINE='.emblem-top,.press,#menu-music,#begin,#next,#next-distance,#service-label,.cell span,.cell b';
function fitOneLine(only){if(!mobile)return;for(const e of only instanceof Set?only:document.querySelectorAll(FIT_ONE_LINE)){if(!e.getBoundingClientRect().width)continue;e.style.whiteSpace='nowrap';e.style.removeProperty('font-size');let size=parseFloat(getComputedStyle(e).fontSize);
 const room=()=>{const box=e.matches('#hud-stack *')?innerWidth-24:e.clientWidth;return e.scrollWidth>box+1;};while(room()&&size>8){size-=.5;e.style.setProperty('font-size',size+'px','important');}}}
if(mobile){addEventListener('resize',()=>requestAnimationFrame(()=>fitOneLine()));new MutationObserver(list=>{const hit=new Set();for(const m of list){const n=m.target.nodeType===3?m.target.parentElement:m.target;const e=n?.closest?.(FIT_ONE_LINE);if(e)hit.add(e);else if(m.type==='attributes'&&m.attributeName!=='class'||n?.id==='menu')hit.add(null);}
  if(hit.has(null))requestAnimationFrame(()=>fitOneLine());else if(hit.size)requestAnimationFrame(()=>fitOneLine(hit));}).observe(document.body,{subtree:true,childList:true,characterData:true,attributeFilter:['data-stage','hidden']});requestAnimationFrame(()=>fitOneLine());}
function finish(){$('#report h1').textContent='Journey complete.';state.v=0;state.park=true;let count=state.served.length,grade=state.mode==='turnback'?(state.loopDone?'A':'—'):count===STOPS.length&&state.penalties<3?'A':count>=STOPS.length-2?'B':'C';$('#report-grade').textContent=grade;let best=0;try{best=Math.max(Number(localStorage.getItem('sgmts-drawing-best')||0),state.score);localStorage.setItem('sgmts-drawing-best',String(best));}catch{}
 $('#report-data').innerHTML=[['Stations served',`${count} / ${STOPS.length}`],['Journey time',`${Math.floor(state.time/60)}m ${Math.floor(state.time%60)}s`],['Energy used',state.energy.toFixed(2)+' kWh'],['Regeneration',state.regen.toFixed(2)+' kWh'],['Passenger load',state.pax],['Service score',state.score],['Personal best',best],['Penalties',state.penalties]].map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join('');show('complete');audio.setDrive(0,false);}
function service(dt){if(['explore','turnback'].includes(state.mode))return;const st=STOPS[state.index];if(!st)return;
 const dir=travelDirection(),target=stopTarget(st),distance=(target-state.s)*dir,error=dockError(st),aligned=error.valid,terminus=state.index===journeyTerminus(STOPS,dir);
 const key=`${state.trip||0}:${state.index}`;state.parkingAwarded??=[];state.announced??=[];
 const entry=state.schedule?.find(e=>e.index===state.index),atStop=state.phase!=='approach'||entry?.origin&&Math.abs(distance)<8,due=atStop?entry?.depart:entry?.arrive;state.nextDue=entry&&state.phase!=='terminus'?{id:st.id,kind:atStop?'depart':'arrive',due,left:due-state.time}:null;
 if(!st.route&&state.phase==='approach'&&distance>12&&distance<Math.max(160,Math.abs(state.v)*22)&&!state.announced.includes(key)){state.announced.push(key);audio.announce(`next-${st.id}${terminus?'-terminus':''}`).then(played=>{if(!played)state.announced=state.announced.filter(k=>k!==key);});}

 if(state.park&&Math.abs(state.v)<.08&&aligned&&!state.parkingAwarded.includes(key)){const points=parkingScore(error.error,true);state.score+=points;state.parkingAwarded.push(key);toast(`Good stop · +${points} · ${st.name}`);}
 if(distance < -45&&state.phase==='approach'){state.missed.push(st.id);penalty('Missed '+st.name,100);if(terminus){state.phase='terminus';state.v=0;state.park=true;}else state.index+=dir;state.dwell=0;return;}
 if(state.phase==='approach'&&Math.abs(state.v)<.08&&state.park&&aligned&&state.door>.98){
  if(state.mode==='priority'&&state.index%2===1&&!state.requestAck){toast('Q · acknowledge the passenger request');return;}
  if(!entry?.origin)(state.arrivals??=[]).push({id:st.id,trip:state.trip||0,due:entry?.arrive,actual:state.time,late:entry?state.time-entry.arrive:0});
  state.phase='boarding';state.dwell=0;state.requiredDwell=terminus?18:boardingTime()+state.index*.3;audio.playChime();if(terminus&&!st.route)audio.announce('arrived-'+st.id);else if(state.mode==='access')audio.announce('gap');else if(state.pax>80)audio.announce('alight');
 }
 if(state.phase==='boarding'){
  const rampNeeded=state.mode==='access'&&state.index%2===0;
  if(aligned&&state.park&&state.door>.98&&Math.abs(state.v)<.08&&(!rampNeeded||state.ramp>.98))state.dwell+=dt;
  if(state.dwell>=state.requiredDwell){state.phase='departure';state.pax=terminus?0:Math.min(180,Math.round(state.pax*.7)+12+state.index*3);state.hold=state.mode==='priority'?3:0;if(state.pax>120&&!state.contextSpoken.includes('lean')){state.contextSpoken.push('lean');audio.announce('lean');}audio.playDeparture();}
 }
 if(state.phase==='departure'){
  state.hold=Math.max(0,state.hold-dt);
  // Advance the timetable only once the controls can actually release traction.
  if(!tractionLocked({...state,park:false})){state.served.push(st.id);state.requestAck=false;state.priority=false;state.score+=20;if(terminus){state.phase='terminus';state.park=true;state.cruise=false;toast(st.name+(terminalDeparture()?' terminus · Continue to the turnback mark':' terminus · Change cab for the return service'));}else{state.index=nextStationIndex(state.index,dir,STOPS.length);state.phase='approach';const next=state.schedule?.find(e=>e.index===state.index);if(next?.segment){next.arrive=Math.min(next.arrive,state.time+next.segment);next.depart=Math.min(next.depart,next.arrive+next.dwell);}toast(st.name+' served · depart when ready');}}
 }
}

const viewS=()=>state.screen==='menu'&&attract.subject?attract.subject.s:state.avatar!=='drive'?player.s:state.mode==='free'?state.freeS:state.s;
function updateStationVisibility(s){
 const eye=state.mode==='free'&&state.screen!=='menu'?{x:state.freeX,z:state.freeZ}:camera.position;
 for(const station of stations){
  const {root,extension}=station;
  root.visible=extension?Math.hypot(root.position.x-eye.x,root.position.z-eye.z)<600:Math.abs(station.s-s)<600;
 }
}
function updateFree(dt){
 const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),strafe=(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0),lift=(keys.has('Space')?1:0)-(keys.has('ControlLeft')||keys.has('ControlRight')?1:0),speed=keys.has('ShiftLeft')||keys.has('ShiftRight')?65:18;
 const moving=forward||strafe||lift,motion=freeStep(state.freeX,state.freeY,state.freeZ,state.freeHeading+orbit.yaw,forward,strafe,lift,speed,dt);state.freeX=motion.x;state.freeY=motion.y;state.freeZ=motion.z;state.freeS=clamp(project(motion.x,motion.z,phase2?state.freeS:undefined),0,LENGTH);state.freeY=Math.max(state.freeY,sample(state.freeS).groundY+1.2);state.freeSpeed=moving?speed:0;
}
function update(dt){state.time+=dt;let onLoop=state.mode==='turnback',p=sample(state.s),v0=state.v,lat0=state.lat;
 if(state.mode==='free'){updateFree(dt);return;}
 if(state.mode==='passenger')return;
 if(state.tinYingDistance!==null){updateTinYing(dt);return;}
 if(state.tinYingSelected&&state.s>=tinYingJoin&&state.s<tinYingJoin+1){
  Object.assign(state,{tinYingDistance:0,tinYingDirection:1,tinYingSelected:false,v:Math.min(8,state.v)});
  updateTinYing(dt);return;
 }
 if(state.returning||state.depotRoute){updateBranch(dt);if(!state.depotRoute)service(dt);return;}
 if(state.depotSelected&&state.s>=DEPOT.s-45&&state.s<DEPOT.s){state.depotRoute=true;state.branchCurve=depotCurve;state.depotOutbound=false;state.branchDistance=0;updateBranch(dt);return;}
 const junctionHold=branchHold(state.s,1,ai);
 let accel=keys.has('KeyW')||keys.has('ArrowUp'),brake=state.mobileBrake||keys.has('KeyS')||keys.has('ArrowDown'),reverse=keys.has('KeyR');
 if(reverse)accel=false;if(accel||brake||reverse)state.cruise=state.dial=false;
 if(state.dial&&!state.park){const want=Math.min(state.speedSetting??0,onLoop?12:60)/3.6;accel=state.v<want-.15;brake=state.v>want+.1;}
 const next=STOPS[state.index],target=terminalDeparture()?terminalTurnMark():next?stopTarget(next):LENGTH,limit=40;
 if(state.cruise){let desired=Math.min(speedAhead(state.s),Math.min(state.speedSetting||limit-1,onLoop?12:60)/3.6),decel=raining(state.condition)?.72:.95;
  if(next&&!['explore','turnback'].includes(state.mode)&&target-state.s>-8)desired=Math.min(desired,Math.sqrt(2*decel*Math.max(0,target-state.s-.15)));
  if(state.tinYingSelected)desired=Math.min(desired,Math.sqrt(64+2*decel*Math.max(0,tinYingJoin-state.s)));
  if(state.depotSelected)desired=Math.min(desired,Math.sqrt(16+2*decel*Math.max(0,DEPOT.s-45-state.s)));
  const sig=nextSignal();if(sig&&(signalAt(sig)!=='go'||((state.time+sig.offset)%42+42)%42+Math.max(3,state.v/decel)>25))desired=Math.min(desired,Math.sqrt(2*decel*Math.max(0,sig.s-state.s-8)));
  const pedestrian=crossers.filter(c=>playerYields(c)&&c.s-state.s>0).sort((a,b)=>a.s-b.s)[0];if(pedestrian&&!onLoop)desired=Math.min(desired,Math.sqrt(2*decel*Math.max(0,pedestrian.s-state.s-9)));
  if(!onLoop)desired=Math.min(desired,Math.sqrt(2*decel*Math.max(0,Math.min(junctionHold??Infinity,followingStop(state.s,1,ai))-state.s)));
  if(onLoop)desired=Math.min(desired,Math.sqrt(2*.8*Math.max(0,LOOP.length-state.loopS-1)));
  if(state.mode==='explore')desired=Math.min(desired,Math.sqrt(2*.8*Math.max(0,END_STOP-state.s)));
  cruiseTarget=desired;accel=state.v<desired-.15;brake=state.v>desired+.1;
  if(desired<.1&&Math.abs(state.v)<.22)state.v=0;
 }
 state.door=smooth(state.door,state.doorTarget,dt*2.8);if(Math.abs(state.door-state.doorTarget)<.003)state.door=state.doorTarget;
 state.ramp=smooth(state.ramp,state.rampTarget,dt*1.5);if(Math.abs(state.ramp-state.rampTarget)<.003)state.ramp=state.rampTarget;
 const interlock=tractionLocked(state);
 if(!onLoop&&state.v>0&&END_STOP-state.s<state.v*state.v/4+(terminalDeparture()?2:4)){accel=false;brake=true;}
 let force=(accel?1.25/(1+state.pax/700):0)-(state.v>0? .11+.00065*state.v**2:state.v<0?-.11:0)-9.81*Math.sin(Math.atan(p.grade));
 if(brake){if(Math.abs(state.v)>.05)force-=Math.sign(state.v)*(state.cruise||state.dial?1.6:raining(state.condition)?1.65:2.5);else {force=0;state.v=0;}}
 if(reverse&&!brake)force-=state.v>.05?2.5:.75;
 if(interlock){state.v=Math.sign(state.v)*Math.max(0,Math.abs(state.v)-2.5*dt);force=0;}else state.v=clamp(state.v+force*dt,-2.5,60/3.6);
 if(v0>0&&state.v<0&&!keys.has('KeyR')&&!accel)state.v=0;
 if(v0<0&&state.v>0&&!accel)state.v=0;
 if(state.mobileBrake&&Math.abs(state.v)<.1){state.v=0;state.park=true;state.mobileBrake=false;}
 state.accel=(state.v-v0)/dt;
// The stick answers gently near its middle; at speed the wheels turn less, as on the real vehicle.
 const steer=stick!==null&&ownWheel()?-Math.sign(stickX)*stickX*stickX:(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)-(keys.has('KeyD')||keys.has('ArrowRight')?1:0);
 state.steer=smooth(state.steer,steer,dt*5);if(!steer&&Math.abs(state.steer)<.002)state.steer=0;
 if(onLoop){const base=LOOP.sample(state.loopS),heading=Math.atan2(-base.tx,-base.tz)+state.yaw;let wheel=state.steer*MAX_WHEEL_ANGLE;
  if(state.guide&&!steer)wheel=clamp(Math.atan(6.2/LOOP.radius)-state.yaw*.8-state.lat*.12,-.65,.65);
  state.wheelAngle=wheel;const motion=driveStep(base.x+base.tz*state.lat,base.z-base.tx*state.lat,heading,state.v,wheel,dt),origin=LOOP.sample(0),ux=(origin.x-LOOP.center.x)/LOOP.radius,uz=(origin.z-LOOP.center.z)/LOOP.radius,dx=motion.x-LOOP.center.x,dz=motion.z-LOOP.center.z,angle=Math.atan2(dx*origin.tx+dz*origin.tz,dx*ux+dz*uz);
  state.loopS=Math.max(0,state.loopS+angleDelta(angle,state.loopS/LOOP.radius)*LOOP.radius);state.lat=LOOP.radius-Math.hypot(dx,dz);const next=LOOP.sample(state.loopS);state.yaw=angleDelta(motion.heading,Math.atan2(-next.tx,-next.tz));
  if(Math.abs(state.lat)>1.8){state.lat=clamp(state.lat,-1.8,1.8);state.v=0;state.park=true;}
  if(state.loopS>LOOP.length-1.5&&Math.abs(state.v)<.2){state.loopDone=true;state.score=Math.max(100,800-Math.round(state.time));finish();}
 }else{
  let wheel=state.steer*Math.min(MAX_WHEEL_ANGLE,Math.atan(6.2*2/Math.max(1,state.v*state.v))),heading=p.heading+state.yaw;
  // Reversing pursues a lane point behind the cab; aiming ahead while backing would swing the cab round.
  if(state.guide&&!steer){const back=state.v<0?-1:1,ahead=clamp(5+Math.abs(state.v)*.25,5,8),dest=state.s+back*ahead,desired=laneOffset(dest,1,state.skipped||[]),aim=point(dest,desired),here=point(state.s,state.lat),alpha=angleDelta(Math.atan2(-(aim.x-here.x),-(aim.z-here.z)),heading+(back<0?Math.PI:0));wheel=clamp(back*Math.atan2(2*6.2*Math.sin(alpha),ahead),-.65,.65);}
  state.wheelAngle=wheel;const here=point(state.s,state.lat),motion=driveStep(here.x,here.z,heading,state.v/Math.sqrt(1+p.grade*p.grade),wheel,dt);
  state.s=clamp(projectFrame(motion.x,motion.z,state.s),0,END_STOP);
  if(junctionHold!==null&&state.s>junctionHold){state.s=junctionHold;state.v=0;}const r=sample(state.s);state.lat=(motion.x-r.x)*r.lx+(motion.z-r.z)*r.lz;state.yaw=angleDelta(motion.heading,r.heading);
  const edge=roadSection(state.s);if(state.lat<edge.left+1.35||state.lat>edge.right-1.35){state.lat=clamp(state.lat,edge.left+1.35,edge.right-1.35);if(ownWheel()){// steering by hand: it scrapes along the kerb, turned back along it
    state.yaw*=Math.max(0,1-6*dt);state.v=Math.max(Math.min(state.v,2.2),state.v-5*dt);if(state.time-(state.lastKerb||-10)>5){penalty('Kerb contact · steer away',5);state.lastKerb=state.time;}
   }else{state.v=0;state.park=true;state.crashed=true;if(state.time-(state.lastKerb||-10)>4){penalty('Kerb contact · use Recover if stuck',15);state.lastKerb=state.time;}}}
  if(terminalDeparture()&&state.s>=terminalTurnMark()-.4&&Math.abs(state.v)<.25){state.v=0;state.park=true;state.cruise=false;}
  if(state.s>=END_STOP-.1||(state.mode==='explore'&&END_STOP-state.s<5&&Math.abs(state.v)<.15)){state.v=0;state.park=true;if(state.mode==='explore')toast('End of line · Change cab to return to Nai Wai');}
 }
 vehicle.yaws[0]=state.yaw;
 poseTram(vehicle,onLoop?state.loopS:state.s,state.lat,false,state.door,onLoop);
 rampMesh.visible=state.ramp>.001;const front=vehicle.sections[0];rampMesh.position.copy(front.localToWorld(new T.Vector3(-1.35-state.ramp*.5,.32,1.09)));rampMesh.rotation.y=front.rotation.y;rampMesh.scale.x=Math.max(.01,state.ramp);
 for(const sig of signalObjects.filter(s=>!s.underpass)){if(state.s+5.6>sig.s&&!sig.passed){sig.passed=true;if(signalAt(sig)==='stop'&&state.v>.5)penalty('Red signal passed',120);}}
 recordDriveTelemetry(dt,p.grade);
 if(state.accel<-2.8&&Math.abs(state.v)>2&&state.time-(state.lastHarsh||-10)>5){penalty('Harsh braking · passenger comfort',8);state.lastHarsh=state.time;}
 passengerComfort();
 if(state.v*3.6>limit+4){state.speedingT=(state.speedingT||0)+dt;if(state.speedingT>5){penalty('Speed limit exceeded',30);state.speedingT=0;}}else state.speedingT=0;
 service(dt);
}
const rampMesh=meshBox(1.4,.06,1.15,0xd6bb54);rampMesh.visible=false;scene.add(rampMesh);
function contact(group,width,length,height,label){
 if(state.mode==='control'||noCab()||state.mode==='turnback'||state.screen!=='driving'||state.crashed)return;
 const b={x:group.position.x,z:group.position.z,heading:group.rotation.y,hw:width/2,hl:length/2};
 if(vehicle.sections.some(g=>verticalOverlap({yBottom:g.position.y,yTop:g.position.y+3.5},{yBottom:group.position.y,yTop:group.position.y+height})&&boxesOverlap({cx:g.position.x,cz:g.position.z,heading:g.rotation.y,hw:1.27,hl:5.3},b))){state.v=0;state.park=true;state.crashed=true;penalty(label+' contact · use Recover to return to the road',150);state.eventLog.at(-1).contact={label,s:state.s,lat:state.lat,other:group.name,x:group.position.x,z:group.position.z};state.incidents++;}
}
const terminalLength=terminalCurve.getLength();
function terminalStep(a,dt){
 if(state.mode==='control'&&a.control&&(a.control.hold||a.control.terminated||a.control.speed===0)){a.v=0;return;}
 if(a.terminal==='reverse'){a.turnTime+=dt;if(a.turnTime<8||ai.some(o=>o!==a&&o.active&&o.dir===-1&&Math.abs(o.s-(a.s-21.2))<45))return;a.sections.reverse();a.flipped=!a.flipped;a.s-=21.2;a.dir=-1;a.stopIndex=STOPS.length-1;a.served=[];a.terminal=null;a.dwell=0;a.v=0;return;}
 const blocked=a!==vehicle&&state.mode!=='control'&&!noCab()&&state.s<85||ai.some(o=>o!==a&&o.active&&o.dir===1&&o.s<85);if(blocked){a.v=0;return;}
 if(a!==vehicle&&state.mode!=='control'&&!noCab()){const p=terminalCurve.getPointAt(clamp(a.loopDistance/terminalLength,0,1)),t=terminalCurve.getTangentAt(clamp(a.loopDistance/terminalLength,0,1));if(vehicle.sections.some(g=>{const d=g.position.clone().sub(p);return d.length()<24&&d.dot(t)>-2;})){a.v=0;return;}}
 a.v=Math.min(4,state.mode==='control'?a.control.speed/3.6:4,a.v+dt);a.loopDistance=Math.min(terminalLength,a.loopDistance+a.v*dt);
 a.sections.forEach((g,i)=>{const distance=a.loopDistance-i*SPACING;let p,t;if(distance<0){const r=sample(35-distance);p=point(35-distance,laneOffset(35-distance,-1));t=new T.Vector3(-r.tx,0,-r.tz);}else{const u=Math.min(1,distance/terminalLength);p=terminalCurve.getPointAt(u);t=terminalCurve.getTangentAt(u);}g.position.copy(p);g.position.y+=.025;g.rotation.set(0,Math.atan2(-t.x,-t.z)+(a.flipped?Math.PI:0),0);if(i){const prior=a.sections[i-1].localToWorld(new T.Vector3(0,.9,a.flipped?-5.3:5.3)),front=g.localToWorld(new T.Vector3(0,.9,a.flipped?5.3:-5.3));g.position.add(prior.sub(front));}});
 a.updateBellows();
 if(a.loopDistance>=terminalLength){nextDispatch[1]=state.time+state.headway;a.dir=1;a.s=35;a.lat=1.9;a.stopIndex=0;a.served=[];a.terminal=null;a.posed=false;}
}
function actors(dt,{cosmetic=true,simDt=dt}={}){const subjectS=viewS();

 const obstacles=state.mode!=='control'&&!noCab()&&state.mode!=='turnback'?vehicle.sections.map(g=>{const s=project(g.position.x,g.position.z,state.s),p=sample(s);return {s,lat:(g.position.x-p.x)*p.lx+(g.position.z-p.z)*p.lz,y:g.position.y};}):[];
 const participants=ai.filter(a=>a.active),activeSignals=signalObjects.filter(s=>!s.underpass);if(state.mode!=='control'&&!noCab()&&state.mode!=='turnback'&&!state.depotRoute&&(state.tinYingDistance===null||state.tinYingDistance<16))participants.push({s:state.s,dir:state.returning?-1:1,active:true});
 for(const a of ai){
  if(!a.active){a.sections.forEach(g=>g.visible=false);continue;}
  if(a.terminal){terminalStep(a,dt);for(const g of a.sections)g.visible=Math.abs(a.s-subjectS)<520;continue;}
  const st=STOPS[a.stopIndex],target=st?stopTarget(st,a.dir):a.dir===1?END_STOP-4:35;
  let stop=target;const limit=line=>{if((line-a.s)*a.dir>=-.01&&(line-stop)*a.dir<0)stop=line;};
  const junctionHold=branchHold(a.s,a.dir,participants,a);if(junctionHold!==null)limit(junctionHold);
  for(const sig of activeSignals)if(signalAt(sig)!=='go')limit(sig.centre-a.dir*(sig.stop+6));
  for(const c of crossers)if(c.active&&crosserInPath(c.lat,c.dir,a.lat))limit(c.s-a.dir*9);
  const following=followingStop(a.s,a.dir,participants,a);if((following-stop)*a.dir<0)stop=following;
  for(const o of obstacles)if(Math.abs(o.lat-a.lat)<2.8&&Math.abs(o.y-sample(a.s).y)<3.5&&(o.s-a.s)*a.dir>=-6){const line=o.s-a.dir*16;if((line-stop)*a.dir<0)stop=line;}
  if(a.dir===1&&ai.some(o=>o!==a&&o.terminal==='reverse'))limit(END_STOP-100);
  if(a.dir===-1&&(ai.some(o=>o!==a&&o.terminal==='loop')||vehicle.terminal==='loop'))limit(85);
  if(a.dwell>0){a.dwell=Math.max(0,a.dwell-dt);a.v=0;a.door=Math.min(1,a.dwell,10-a.dwell);if(!a.dwell){a.pax=STOPS[a.stopIndex]?.terminus?0:Math.min(180,Math.round((a.pax||20)*.7)+12+a.stopIndex*3);a.stopIndex+=a.dir;}}
  else{const speedLimit=Math.min(8.3,speedAhead(a.s,a.dir));const move=approachStep(a.s,a.v,a.dir,speedLimit,stop,dt);a.s=move.position;a.v=move.speed;a.door=0;if(st&&Math.abs(a.s-target)<.03){a.dwell=10;a.served.push(st.id);}if(!st&&(a.s-target)*a.dir>-.03){a.terminal=a.dir===1?'reverse':'loop';a.turnTime=0;a.loopDistance=0;a.v=0;}}
  a.lat=a.dir===-1?returnOffset(a.s):laneOffset(a.s);
  const vis=a.active&&Math.abs(a.s-subjectS)<520;
  if(cosmetic&&(vis||!a.posed))poseTram(a,a.s,a.lat,a.dir===-1,a.door);
  for(const g of a.sections){g.visible=vis;if(vis&&(cosmetic||Math.abs(a.s-state.s)<60))contact(g,2.54,10.6,3.5,'ART');}
 }
 // City traffic: one step of the lane-graph cars (recycled around the camera, out of its view), then their models follow.
 const cityLive=state.mode!=='control'&&cityTraffic;
 if(cosmetic){
  if(cityLive){const dir=camera.getWorldDirection(_camDir),fl=Math.hypot(dir.x,dir.z)||1,blockers=noCab()?[]:vehicle.sections.map(b=>({x:b.position.x,z:b.position.z,r:5.5,w:1.5}));
   if(state.avatar==='foot'&&state.mode!=='free')blockers.push({x:player.x,z:player.z,r:.8,w:.5});if(playerCar.active)blockers.push({x:playerCar.x,z:playerCar.z,r:2.4,w:1});
   const env={focus:{x:camera.position.x,z:camera.position.z},view:{x:camera.position.x,z:camera.position.z,fx:dir.x/fl,fz:dir.z/fl},blockers};
   for(let t=Math.min(simDt,1.5);t>1e-4;t-=.1)cityTraffic.step(Math.min(.1,t),env);cityPeople.step(Math.min(simDt,.25),env);cityCats?.step(Math.min(simDt,.25),env);}
  for(const w of cityWalkers){const h=w.h;w.group.visible=!!(cityLive&&h.path)&&Math.hypot(h.x-camera.position.x,h.z-camera.position.z)<150;
   if(w.group.visible){w.group.position.set(h.x,h.y+.02,h.z);w.group.rotation.y=Math.atan2(-h.tx,-h.tz);posePedestrian(w.group,h.moved,simDt,pedStep(w.group));}}
  for(const a of cityCatActors){const c=a.c;a.group.visible=!!(cityLive&&c.path)&&Math.hypot(c.x-camera.position.x,c.z-camera.position.z)<(mobile?75:110);
   if(a.group.visible){a.group.position.set(c.x,c.y+.01,c.z);a.group.rotation.y=Math.atan2(-c.tx,-c.tz);posePet(a.group,c.moved,simDt,pedStep(a.group));}}
  for(const d of dogs){const nearMaster=d.master.group.visible&&d.master.group.position.distanceToSquared(camera.position)<(mobile?5625:12100);if(!nearMaster){d.group.visible=false;d.leash.visible=false;d.init=false;}else updateDogFollower(d,d.master.group,simDt,d.groundY,pedStep(d.master.group));}
  parkingLotLife?.update(Math.min(simDt,.1),camera.position,playerCar);
 }
 for(const c of traffic){if(c.life){const car=c.life;c.v=car.v;c.cross=car.piece?.kind==='cross'?car.piece.crossing.junction:null;
   if(cosmetic){c.group.visible=!!(cityLive&&car.piece)&&Math.hypot(car.x-camera.position.x,car.z-camera.position.z)<380;
    if(c.group.visible){c.group.position.set(car.x,car.y+.03,car.z);c.group.rotation.y=Math.atan2(-car.tx,-car.tz);
     if(c.kind!=='minibus'){if(!c._wheelPivots){c._wheelPivots=[];c.group.traverse(n=>{if(n.name?.startsWith('road-wheel-'))c._wheelPivots.push(n);});}const near=c.group.position.distanceToSquared(camera.position)<9025;for(const w of c._wheelPivots)w.visible=near;}}}
   if(c.group.visible)contact(c.group,c.width,c.length,c.height,'Traffic');continue;}
  if(cityLive){c.group.visible=false;c.v=0;continue;}
  if(state.mode==='control'&&c.releaseAt){if(state.time<c.releaseAt){c.v=0;continue;}c.releaseAt=0;}if(c.curve){const length=c.curve.getLength(),u=clamp(c.routeDistance/length,0,1),p=c.curve.getPointAt(u),t=c.curve.getTangentAt(u),front=c.routeDistance+c.length/2;let stop=c.routeDistance+1e6;const hold=line=>{if(front<=line+.3&&line-front<45)stop=Math.min(stop,Math.max(c.routeDistance,line-c.length/2));};
  // Route traffic (lanes baked into the curves): queue behind anything in the lane; hold at each signal or give-way line on the route.
  for(const o of traffic){if(o===c)continue;const d=o.group.position.clone().sub(p),ahead=d.x*t.x+d.z*t.z;if(ahead>0&&ahead<30&&Math.abs(d.x*t.z-d.z*t.x)<2.2&&Math.abs(d.y)<3)stop=Math.min(stop,Math.max(c.routeDistance,c.routeDistance+ahead-(o.length+c.length)/2-3));}
  for(const h of c.holds||[])if(!h.go())hold(h.at);
  if(state.mode!=='control'&&!noCab())for(const body of vehicle.sections){const delta=body.position.clone().sub(p),ahead=delta.x*t.x+delta.z*t.z,cross=Math.abs(delta.x*t.z-delta.z*t.x);if(ahead>0&&cross<4&&Math.abs(delta.y)<4)stop=Math.min(stop,c.routeDistance+Math.max(0,ahead-c.length/2-7));}
  const move=approachStep(c.routeDistance,c.v,1,c.speed||11,stop,dt);c.routeDistance=move.position;c.v=move.speed;if(c.routeDistance>length){c.routeDistance=0;}const v=clamp(c.routeDistance/length,0,1),q=c.curve.getPointAt(v),h=c.curve.getTangentAt(v);c.group.position.copy(q);c.group.position.y+=.08;c.group.rotation.y=Math.atan2(-h.x,-h.z);c.group.visible=Math.abs(project(q.x,q.z)-subjectS)<500;if(cosmetic&&c.group.visible&&c.kind!=='minibus'){if(!c._wheelPivots){c._wheelPivots=[];c.group.traverse(n=>{if(n.name?.startsWith('road-wheel-'))c._wheelPivots.push(n);});}const near=c.group.position.distanceToSquared(camera.position)<9025;for(const w of c._wheelPivots)w.visible=near;}if(c.group.visible)contact(c.group,c.width,c.length,c.height,'Traffic');continue;}
 }
 if(cosmetic){
  for(const c of traffic){if(!c.group.visible){c.steer=0;c.prevYaw=undefined;continue;}const yaw=c.group.rotation.y;if(c.prevYaw!==undefined&&simDt>1e-4){const dYaw=Math.atan2(Math.sin(yaw-c.prevYaw),Math.cos(yaw-c.prevYaw)),target=Math.abs(c.v)>.2?Math.max(-.48,Math.min(.48,Math.atan((c.length*.5)*(dYaw/simDt)/Math.max(Math.abs(c.v),1.5)))):0;c.steer=smooth(c.steer||0,target,Math.min(1,simDt*8));}c.prevYaw=yaw;animateRoadWheels(c.group,c.v*simDt,c.steer||0);}
  updateStreetLife(simDt,subjectS,true,simDt);
  const pedVis=mobile?150:220;
  updateCrowds(simDt,subjectS,pedVis,true);
  for(const p of walkerObjects){if(p.crowd)continue;// the two children, who stroll
   const nearStop=Math.abs(STOPS[p.station].s-subjectS)<pedVis;
   if(!nearStop){p.group.visible=false;p._moved=0;continue;}
   const bx=p.group.position.x,bz=p.group.position.z;
   {const st=STOPS[p.station],R=p.patrolRadius??(p.roaming?35:3),speed=p.patrolSpeed??(p.roaming?1.3:1),centre=p.patrolCentre??stopCentre(st,p.side)+(p.phase-6)*4;
    p.x??=Math.sin(p.phase*9)*R;p.dir??=p.phase%2?1:-1;p.wait??=0;
    if(giveWay(p,sample(centre+p.x),simDt,1.3)){if(p.wait>0)p.wait-=simDt;else{p.x+=p.dir*speed*simDt;if(Math.abs(p.x)>=R){p.x=Math.sign(p.x)*R;p.dir=-p.dir;p.wait=p.roaming?3:6;}}}
    const q=centre+p.x;p.group.position.copy(point(q,platformCrowdOffset(st,p.side,p.phase)+p.dodge));p.group.position.y+=.32+PLATFORM_RISE;p.group.rotation.y=sample(q).heading+(p.dir<0?Math.PI:0);p.group.visible=nearStop;}
   const stepD=Math.hypot(p.group.position.x-bx,p.group.position.z-bz);p._moved=(p._moved||0)+(stepD<1?stepD:0);
   if(p.group.visible)posePedestrian(p.group,p._moved,simDt,pedStep(p.group));
   p._moved=0;
  }
 }

 if(cosmetic){
  for(const sig of signalObjects)for(const head of sig.heads){const phase=head.axis==='pedestrian'?(head.crossing==='side'?((state.mode==='control'?aspect(sig.control,'road'):signalAt(sig,true))==='stop'?'go':'stop'):state.mode==='control'?aspect(sig.control,'ped'):signalAt(sig)==='stop'?'go':'stop'):signalAt(sig,head.axis==='side'),lit=phase==='go'?2:phase==='amber'?1:0;head.bulbs.forEach((b,i)=>b.material.color.setHex(i===lit?[0xff4633,0xffd65b,0x55ff95][i]:0x1a2120));}
  // City crossroads heads follow the city traffic's stages: red+amber before green and amber after it; the green man flashes for 5 s.
  if(cityTraffic)for(const h of environment.citySignals){if(h.midblock==null)h.n??=cityLanes.nodes.filter(n=>n.signal).reduce((a,n)=>Math.hypot(n.x-h.node.x,n.z-h.node.z)<Math.hypot(a.x-h.node.x,a.z-h.node.z)?n:a);
   const s=h.midblock==null?stageAt(h.n,cityTraffic.clock):midblockStage(h.midblock,cityTraffic.clock),on=h.midblock!=null?s.stage===h.stage:h.ped?(h.stage==='major'?s.stage==='major':/^arm/.test(s.stage)):s.stage===h.stage,soon=!h.ped&&s.stage===null&&s.next===h.stage&&s.left<=2;
   const lit=h.ped?[!on,false,on&&(s.left>5||elapsed%.6<.3)]:[!on,on?s.left<=3:soon,on&&s.left>3];// soon implies red, so red + amber
   h.bulbs.forEach((b,i)=>b.material.color.setHex(lit[i]?[0xff4633,0xffd65b,0x55ff95][i]:0x1a2120));}
 }

}
// The platform camera, on the desk's right-hand screen while the tram stands at a station. The rest of the cab's screens are drawn (cab.js): three
// live cameras cost a phone as much as the view ahead.
const FEED_SIZE=[320,232],feedTarget=new T.WebGLRenderTarget(...FEED_SIZE);feedTarget.texture.colorSpace=T.SRGBColorSpace;
const feedCamera=new T.PerspectiveCamera(60,FEED_SIZE[0]/FEED_SIZE[1],.3,mobile?90:140);
feedCamera.userData.isFeed=true;
// The feeds are drawn the way the main view is, or every material would be compiled a second time, on the move, for them alone: seconds of stall on a
// phone. In Smooth that is straight to screen colours (three treats an XR target so), which `isVideoTexture` tells the display to decode; in
// Cinematic it is linear, like the composer's own buffers.
let feedsDirect=null;
function matchFeeds(direct){
 if(direct===feedsDirect)return;feedsDirect=direct;
 {const t=feedTarget;t.dispose();t.isXRRenderTarget=t.texture.isVideoTexture=direct;t.texture.internalFormat=direct?'RGBA8':null;t.texture.update=()=>{};}
 for(const display of vehicle.cabDisplays)display.material.needsUpdate=true;
}
let cockpitWheel=0,cabGlassKey='';const UP_Y=new T.Vector3(0,1,0),feedQ=new T.Quaternion(),_feedDir=new T.Vector3(),_feedLeft=new T.Vector3(),_feedPos=new T.Vector3(),_feedAt=new T.Vector3();
const feedDue=cabSchedule(LITE?6:mobile?9:30);feedCamera.layers.set(MIRROR);if(LITE)feedCamera.far=55;
const cockpitLive=()=>state.screen==='driving'&&state.cam===1&&state.avatar==='drive'&&state.mode!=='free'&&state.mode!=='control';
function renderFeed(){
 matchFeeds(!atmosphere.cinematic);
 const g=vehicle.sections[0],p=g.position,dir=_feedDir.set(0,0,vehicle.flipped?1:-1).applyQuaternion(g.quaternion),left=_feedLeft.set(-1,0,0).applyQuaternion(g.quaternion),pos=_feedPos,at=_feedAt;
 {// platform side, the same shot as the platform camera
  const side=state.doorSide;pos.copy(p).addScaledVector(left,side*5.3).addScaledVector(dir,2);pos.y+=2.1;at.copy(p).addScaledVector(left,side*1.335);at.y+=1.55;feedCamera.fov=60;}
 feedCamera.position.copy(pos);feedCamera.lookAt(at);feedCamera.updateProjectionMatrix();
 const auto=renderer.shadowMap.autoUpdate,need=renderer.shadowMap.needsUpdate;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
 // A visible display sampling its own render target produces a WebGL feedback loop.
 const previous=renderer.getRenderTarget(),target=feedTarget;
 const screens=vehicle.cabDisplays.filter(n=>n.visible&&n.material.map===target.texture);
 for(const screen of screens)screen.visible=false;
 setSplatsVisibleForFeed(true);kitCity?.userData.details(false);// chosen for the view ahead: hundreds of pieces, none of them in the mirror
 try{renderer.setRenderTarget(target);renderer.render(scene,feedCamera);}
 finally{
  renderer.setRenderTarget(previous);
  for(const screen of screens)screen.visible=true;
  setSplatsVisibleForFeed(false);kitCity?.userData.details(true);
  renderer.shadowMap.autoUpdate=auto;renderer.shadowMap.needsUpdate=need;
 }
}
// The steering wheel follows the real front-axle angle (key steering and lane guidance alike), every frame.
function updateWheel(){cockpitWheel+=((state.wheelAngle||0)-cockpitWheel)*.25;for(const {node,base} of vehicle.steering)node.quaternion.copy(base).multiply(feedQ.setFromAxisAngle(UP_Y,-cockpitWheel*4.5));}
// What the desk shows: speed, battery, range, load, temperatures, the next stop, the doors, and the tram on its road drawn from behind.
const cabWeather=createCabWeather(),_cabAt=new T.Vector3(),_cabTo=new T.Vector3();let cabExtras=null,cabPicture=null,cabPictureTurn=0,cabDrawn=0;
function cabView(){
 const front=vehicle.sections[0],turn=vehicle.flipped?-1:1,dir=travelDirection(),local=(x,y,z)=>{front.worldToLocal(_cabAt.set(x,y,z));return [_cabAt.x*turn,_cabAt.y,_cabAt.z*turn];};
 const yawOf=g=>{const a=local(g.position.x,g.position.y,g.position.z).slice(),f=g.getWorldDirection(_cabTo),b=local(g.position.x+f.x,g.position.y+f.y,g.position.z+f.z);return Math.atan2(b[0]-a[0],b[2]-a[2]);};
 const at=(g,more)=>{const [x,y,z]=local(g.position.x,g.position.y,g.position.z);return {x,y,z,yaw:yawOf(g),...more};},near=g=>g?.visible&&g.position.distanceToSquared(front.position)<6400;
 const others=[];for(const t of traffic)if(near(t.group))others.push(at(t.group,{l:t.length||4.5,w:t.width||1.9,h:t.height||1.5}));
 for(const t of ai)if(t.active)for(const g of t.sections)if(near(g))others.push(at(g,{l:9.6,w:2.64,h:3.3,tram:true}));
 for(const c of crossers)if(near(c.group)){const [x,y,z]=local(c.group.position.x,c.group.position.y,c.group.position.z);others.push({x,y,z,person:true});}
 const shown=others.filter(o=>o.z>-75&&o.z<24&&Math.abs(o.x)<26);
 let road=null;if(!state.depotRoute&&state.tinYingDistance===null&&state.mode!=='turnback'){
  const left=[],right=[],middle=[],lanes=[[],[]],path=[],step=4,from=Math.ceil(state.s*dir/step)*step;
  for(let k=-24;k<=76;k+=step){const s=clamp((from+k)*dir,0,LENGTH),r=sample(s),sec=roadSection(s),lane=dir===1?laneOffset(s):returnOffset(s),y=vehicle.sections[0].position.y+(r.y-sample(state.s).y),on=l=>local(r.x+r.lx*l,y+.02,r.z+r.lz*l);
   left.push(on(sec.left*dir));right.push(on(sec.right*dir));middle.push(on(0));const q=Math.min(3.8,sec.right-.4);lanes[0].push(on(-q));lanes[1].push(on(q));if(k>=-2&&k<=Math.max(10,Math.abs(state.v)*4.5))path.push(on(lane));}
  const phase=Math.round(from/step)&1;road={left,right,path:path.length>1?path:null,lines:[{pts:middle},{pts:lanes[0],dash:true,phase},{pts:lanes[1],dash:true,phase}]};}
 const sig=dir===1&&road?nextSignal():null,aspectNow=sig&&sig.s-state.s<140?signalAt(sig):null;
 return {night:dark(state.condition),road,others:shown,tram:vehicle.sections.map(g=>at(g)),braking:(state.accel||0)<-.25,signal:{go:'#5fdc95',amber:'#ffc247',stop:'#ff6b5e'}[aspectNow]};
}
function cabData(moving){
 const dir=travelDirection(),st=STOPS[state.index],here=!!st&&['boarding','departure'].includes(state.phase),loop=state.mode==='turnback',line=!loop&&!state.depotRoute&&state.tinYingDistance===null&&state.mode!=='explore',d=st&&line?Math.max(0,(stopTarget(st,dir)-state.s)*dir):null,due=line?state.nextDue:null;
 const open=state.door>.1,kmh=Math.round(Math.abs(state.v)*3.6);
 return {say,kmh,limit:loop?15:40,set:state.cruise||state.dial?state.speedSetting:0,power:Math.round((state.power||0)/300*12)/12,
  state:open?[say('DOORS OPEN','車門開啟'),'#ffc247']:state.park?[say('BRAKE ON','已煞車'),'#ffc247']:state.cruise?[say('CRUISE','自動巡航'),'#5fdc95']:[say('READY','可行駛'),'#5fdc95'],
  battery:Math.round(state.battery),range:Math.round(state.battery*.9),inside:24,outside:WEATHER[state.condition]?.temp??29,pax:state.pax,open,side:state.doorSide,
  station:st&&line?say(st.name,st.zh):loop?say('Turning loop','掉頭環路'):state.depotRoute?say('Depot','車廠'):say('End of line','終點'),here:here&&line,
  distance:here&&line?say('Boarding','上落客'):d===null?'—':d>=1000?(d/1000).toFixed(1)+' km':(d<100?Math.round(d/5)*5:Math.round(d/10)*10)+' m',late:due?due.left<-5?say('Running late','稍有延誤'):say('On time','準時'):'',view:moving?cabView():null};
}
function updateCockpit(now=performance.now()){
 if(!vehicle)return;const inside=cockpitLive(),key=inside?'in':scene.userData.nightLights?'night':'day',opacity=inside?.035:.40;if(key!==cabGlassKey||vehicle.glazing[0]?.material.opacity!==opacity){cabGlassKey=key;for(const g of vehicle.glazing)g.material.opacity=opacity;}
 setCabLight(state.condition,dark(state.condition));const mine=vehicle.sections[0].userData.cab;
 for(const c of vehicle.cabs){const live=inside&&c===mine;c.fit.visible=live||!LITE;for(const m of c.plates)m.visible=live||!LITE;c.feed.visible=live&&atPlatform();c.rain.visible=c.rain.visible&&live;if(c.feed.material.map!==feedTarget.texture){c.feed.material.map=feedTarget.texture;c.feed.material.needsUpdate=true;}}
 if(LITE){cabExtras??=vehicle.sections.flatMap(g=>{const l=[];g.traverse(o=>{if(/^(steering_wheel_rim|Next stop display)$/.test(o.name))l.push(o);});return l;});const show=inside||noCab()||state.avatar!=='drive';for(const o of cabExtras)o.layers.mask=show?1:UNSEEN;}// too small to read from the street
 if(!inside&&cabDrawn&&(LITE||now-cabDrawn<1000))return;// seen from the street they may be a second old
 const moving=now-cabDrawn>(inside?LITE?95:62:900);if(moving)cabDrawn=now;vehicle.cabScreens.update(cabData(moving),moving);
}
const atPlatform=()=>['boarding','departure'].includes(state.phase)&&Math.abs(state.v)<.3||state.door>.01;
// Rain on the windscreen and its wiper, each picture. The drops look into a copy of the last picture.
function updateCabWeather(dt){
 const cab=vehicle.sections[0].userData.cab,inside=cockpitLive();
 if(cabWeather.update(dt,{cab,inside,falling:rainEffect.visible,raining:raining(state.condition)&&!state.depotRoute,camera,haze:cabHaze.copy(scene.fog.color).convertLinearToSRGB(),night:dark(state.condition),linear:atmosphere.cinematic,speed:Math.abs(state.v)})&&cabPicture)cab.rain.material.uniforms.uScene.value=cabPicture;
}
const cabHaze=new T.Color();
function keepPicture(){
 if(!vehicle?.sections[0].userData.cab.rain.visible||cabPictureTurn++%(LITE?3:1))return;const {width,height}=renderer.domElement;
 if(cabPicture?.image.width!==width||cabPicture.image.height!==height){cabPicture?.dispose();cabPicture=new T.FramebufferTexture(width,height);cabPicture.magFilter=cabPicture.minFilter=T.LinearFilter;}
 renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(cabPicture);
}
const camPos=new T.Vector3(),look=new T.Vector3();let firstCamera=true;
const orbit={yaw:0,pitch:0,zoom:1};let drag=null,carMouseLook=false;
function resetOrbit(){orbit.yaw=state.avatar==='foot'?player.heading:0;orbit.pitch=0;orbit.zoom=1;player.walkInput=null;}
const canvas=renderer.domElement;canvas.style.touchAction='none';
// On foot / cycling / riding the mouse steers the camera by default (pointer hidden); Esc releases it. Must run inside a key or click.
function lockMouse(){if(mobile||state.avatar==='car'||state.mode==='control'||state.screen!=='driving'||state.avatar==='drive'||document.pointerLockElement===canvas)return;canvas.requestPointerLock?.()?.catch?.(()=>{});}
canvas.addEventListener('click',()=>{
 if(mobile||state.mode==='control'||state.screen!=='driving'||document.pointerLockElement===canvas)return;
 // Keep movement inside the scene usable in browsers that decline pointer capture.
 carMouseLook=state.avatar==='car';
 canvas.requestPointerLock?.()?.catch?.(()=>{if(!carMouseLook)toast('Click the scene again to enable mouse look');});
});
canvas.addEventListener('pointerdown',e=>{if(state.screen!=='driving'||(!mobile&&state.avatar!=='car'))return;drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
const mouseLook=(dx,dy)=>{orbit.yaw-=dx*.003;if(dx)player.walkInput=null;orbit.pitch=clamp(orbit.pitch-dy*.003,-1.1,1.1);};
canvas.addEventListener('pointermove',e=>{if(state.screen!=='driving'||document.pointerLockElement||carMouseLook)return;if(!drag)return;mouseLook(e.clientX-drag.x,e.clientY-drag.y);drag={x:e.clientX,y:e.clientY};});
document.addEventListener('mousemove',e=>{if(state.screen==='driving'&&(document.pointerLockElement===canvas||(carMouseLook&&e.target===canvas)))mouseLook(e.movementX,e.movementY);});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement)carMouseLook=false;if(tipsEnabled&&document.pointerLockElement)toast('Mouse look · Esc releases the pointer');});
canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();orbit.zoom=clamp(orbit.zoom*Math.exp(e.deltaY*.001),.25,3);},{passive:false});
addEventListener('keydown',e=>{if(['INPUT','SELECT'].includes(e.target.tagName))return;if(e.code==='Digit0')resetOrbit();if(['Equal','Minus'].includes(e.code))orbit.zoom=clamp(orbit.zoom*(e.code==='Equal'?.85:1.18),.25,3);});

// ---- On foot: the driver walks (third person), rides any ART as a passenger, cycles the track and chats. ----
// Phones reach all of this through the touch pad (joystick + ⏏ / 💬 / ▲), which presses the same keys.
const player={x:0,y:0,z:0,s:0,heading:0,v:0,jumpY:0,vy:0,group:null,tram:null,bike:null,talks:new Map(),rideTalks:0},bikes=[];let colliders=[];
// People talk (bubbles) and are solid (crowd): everyone on foot, seated people as fixed obstacles, riders a little wider.
const bubbles=createBubbles(scene,camera),crowdPeople=()=>[...walkerObjects,...crossers,...plazaPeople,...joggers].map(p=>({group:p.group})).concat(sitters.map(p=>({group:p.group,fixed:true})),[...cyclists,...scooters].map(p=>({group:p.group,r:.5})),dogs.map(d=>({group:d.group,r:.22})),cats().map(c=>({group:c.group,r:.18}))),
 solid=createCrowd({people:crowdPeople,camera,speak:(group,line)=>bubbles.say(group,line)});
let chatterT=2,hornHeld=false,walkPeak=0;const talkReady=new WeakMap();
// Every few seconds one nearby person says something that fits the weather, the hour or a tram at the platform (half of walkers stay quiet).
function chatter(dt){chatterT-=dt;if(chatterT>0)return;chatterT=2.5+Math.random()*3;
 const near=crowdPeople().filter(p=>!p.group.userData.pet&&p.group.visible&&(talkReady.get(p.group)??0)<elapsed&&p.group.position.distanceTo(camera.position)<22);if(!near.length)return;
 const p=near[Math.floor(Math.random()*near.length)],standing=!p.fixed;if(standing&&Math.random()<.4)return;
 talkReady.set(p.group,elapsed+10+Math.random()*8);bubbles.say(p.group,pickLine({condition:state.condition,tramNear:state.phase==='boarding',standing:!p.fixed}));}
// A honk turns the nearest person's head with an annoyed remark.
function hornReaction(){const p=crowdPeople().filter(q=>q.group.visible&&q.group.position.distanceTo(camera.position)<18).sort((a,b)=>a.group.position.distanceTo(camera.position)-b.group.position.distanceTo(camera.position))[0];if(p&&Math.random()<.5){const pet=p.group.userData.pet;bubbles.say(p.group,pet==='dog'?'woof':pet==='rat'?'squeak':pet?'meow':'honk');}}
function makeAvatar(){player.group??=streetModel('pedestrian_0');player.group.name='player-driver';player.group.visible=false;scene.add(player.group);
 // Walls come from real geometry (collision.js); trunks stay as simple posts.
 colliders=[...environment.trees.map(t=>({x:t.x,z:t.z,radius:t.radius})),...environment.bins.map(b=>({x:b.x,z:b.z,radius:.33}))];
 // Park beside each station access, leaving the centre of the ramp clear.
 for(const st of BASE_STOPS)for(const platform of st.platforms)for(const dir of [-1,1]){
  if(st.id==='A1'&&dir===-1)continue;
  const access=stationAccess(st,platform,dir),s=clamp(access.end+dir*2,4,LENGTH-4),r=sample(s),lat=platform.side*(roadSection(s).right+2.8),x=r.x+r.lx*lat,z=r.z+r.lz*lat;
  const group=streetModel('cyclist'),b={group,wheels:['bike_wheel_front','bike_wheel_rear'].map(k=>group.getObjectByName(k)),s,lat:1.6,dir:1,v:0,phase:0,parking:{x,z,y:groundAt(x,z,s).y,heading:r.heading},station:st.id};
  const oldRider=group.getObjectByName('seated_rider');oldRider?.removeFromParent();const rider=colleague(GORDON);rider.name='seated_rider';rider.getObjectByName('contact shadow')?.removeFromParent();characterLighting(rider);litPeople.push(rider);group.add(skipWhenHidden(rider));
  group.name='parked-bike';poseCyclist(b,0);b.stand=standIn(group,{stop:/^seated_rider$/,model:'bike',any:true});scene.add(group);bikes.push(b);parkBike(b,true);
 }
}
function parkBike(b,parked){b.group.getObjectByName('seated_rider').visible=!parked;b.stand?.show(parked);placeBike(b);}
function placeBike(b){if(b.parking){b.group.position.set(b.parking.x,b.parking.y+.035,b.parking.z);b.group.rotation.y=b.parking.heading;return;}const r=cycleSample(b.s);b.group.position.set(r.x+r.lx*b.lat,r.groundY+cycleBridgeHeight(b.s)+.035,r.z+r.lz*b.lat);b.group.rotation.y=r.heading+(b.dir===1?0:Math.PI);}

function resetAvatar(){releaseStick();if(player.liftRide){
 const {lift}=player.liftRide;poseLift(lift,lift.base);player.liftRide=null;
}if(player.sit)standUp();if(player.tram)rideGlass(player.tram,false);if(player.bike){player.bike.v=0;parkBike(player.bike,true);}Object.assign(player,{tram:null,bike:null});state.avatar='drive';if(player.group)player.group.visible=false;playerCar.active=false;playerCar.v=0;if(playerCar.group)playerCar.group.visible=false;}
const near2d=(p,max)=>Math.hypot(p.x-player.x,p.z-player.z)<max;
function nearestTram(){let best=null,bd=6;for(const t of [...(noCab()?[]:[vehicle]),...ai.filter(a=>a.active)])for(const g of t.sections){const d=Math.hypot(g.position.x-player.x,g.position.z-player.z);if(d<bd&&Math.abs(g.position.y-player.y)<3){bd=d;best=t;}}return best;}
const nearestBike=()=>bikes.filter(b=>b!==player.bike&&near2d(b.group.position,2.5)).sort((a,b)=>a.group.position.distanceTo(player.group.position)-b.group.position.distanceTo(player.group.position))[0];
function nearestPerson(){const people=[...walkerObjects,...crossers,...plazaPeople,...sitters,...joggers,...cityWalkers,...dogs,...cats()].map(p=>p.group);let best=null,bd=3;people.forEach((g,id)=>{const d=Math.hypot(g.position.x-player.x,g.position.z-player.z);if(g.visible&&d<bd){bd=d;best={g,id};}});return best;}
// Step out beside a section on its outer side (platform side at a stop), never into the carriageway centre.
function leave(g,hint){const right=new T.Vector3(1,0,0).applyQuaternion(g.quaternion).setY(0).normalize(),spot=[1,-1].map(k=>{const p=g.position.clone().addScaledVector(right,k*2.4);return {p,k,g:groundAt(p.x,p.z,hint,g.position.y)};}).sort((a,b)=>hint>BASE_LENGTH?b.g.y-a.g.y:Math.abs(b.g.lat)-Math.abs(a.g.lat))[0];
 Object.assign(player,{jumpY:0,vy:0,x:spot.p.x,z:spot.p.z,y:spot.g.y,s:spot.g.s,v:0,tram:null});player.heading=Math.atan2(-right.x*spot.k,-right.z*spot.k);state.avatar='foot';player.walkInput=null;orbit.yaw=player.heading;player.group.visible=true;firstCamera=true;}
function toggleAvatar(){if(corridorWorld&&state.mode==='service'||player.liftRide)return;// the driver stays in the cab; walking belongs to the other two modes
 if(state.mode==='free'||!player.group)return;if(player.sit)standUp();
 if(state.avatar==='drive'){if(Math.abs(state.v)>.2){toast('Stop the vehicle before getting out / 請先停車');return;}state.cruise=false;state.park=true;audio.setDrive(0,false);orbit.pitch=0;orbit.zoom=1;leave(vehicle.sections[0],state.s);toast('On foot · WASD walk · Shift run · Space jump · X sit · mouse look · Enter at a parked bike or stopped ART · E talk',7);return;}
 if(state.avatar==='ride'){alight();return;}
 if(state.avatar==='car'){if(Math.abs(playerCar.v)>.5){toast('Stop the car before getting out / 請先停車');return;}// out on the driver's (right) side
  const x=playerCar.x+Math.cos(playerCar.yaw)*(playerCar.width/2+.65),z=playerCar.z-Math.sin(playerCar.yaw)*(playerCar.width/2+.65),g=groundAt(x,z,project(x,z));Object.assign(player,{x,z,y:g.y,s:g.s,v:0,heading:playerCar.yaw});releaseStick();keys.clear();carMouseLook=false;state.avatar='foot';document.body.dataset.avatar='foot';playerCar?.group?.driveLights(playerCar.lightsOn);player.walkInput=null;orbit.yaw=player.heading;player.group.visible=true;return;}
 if(playerCar.active&&Math.hypot(playerCar.x-player.x,playerCar.z-player.z)<Math.max(4.5,playerCar.length/2+1)){enterCar();return;}
 if(state.avatar==='bike'){const b=player.bike;b.v=0;parkBike(b,true);player.bike=null;const r=cycleSample(b.s),q=b.group.position.clone().addScaledVector(new T.Vector3(r.lx,0,r.lz),-b.dir*1.1),g=groundAt(q.x,q.z,b.s);Object.assign(player,{x:q.x,z:q.z,y:g.y,s:g.s,v:0});releaseStick();keys.clear();state.avatar='foot';document.body.dataset.avatar='foot';playerCar?.group?.driveLights(playerCar.lightsOn);player.walkInput=null;orbit.yaw=player.heading;player.group.visible=true;return;}
 const bike=nearestBike(),tram=bike?null:nearestTram();
 if(bike){bike.parking=null;bike.s=rideablePosition(bike.s);const r=cycleSample(bike.s);bike.dir=-Math.sin(orbit.yaw)*r.tx-Math.cos(orbit.yaw)*r.tz>=0?1:-1;bike.lat=bike.dir*.85;bike.v=0;player.bike=bike;parkBike(bike,false);orbit.yaw=bike.group.rotation.y;state.avatar='bike';player.group.visible=false;toast('Cycling · W pedal · S brake (again to turn round) · A/D change side');return;}
 if(tram===vehicle){state.avatar='drive';player.group.visible=false;resetOrbit();firstCamera=true;toast('Back in the cab / 返回駕駛室');return;}
 if(tram){if(Math.abs(tram.v)>.5){toast('Wait for it to stop / 請等車停定');return;}board(tram,false);return;}
 {const q=playerCar.group&&state.mode==='explore'&&cityLanes?nearestLane(player.x,player.z,25):null;if(q){placeCar(q);toast('Your car is on the road beside you · Enter to drive / 你的車已停在旁邊，按 Enter 駕駛',5);return;}}
 toast('Walk up to an ART vehicle or a parked bike, then press Enter');}
// X sits: on the nearest free bench within 1.8 m, otherwise on the ground. Any movement key or Space stands up.
function toggleSit(){if(player.liftRide)return;if(state.avatar!=='foot')return;if(player.sit){standUp();return;}if(player.jumpY>0)return;
 const seat=seats.filter(q=>!q.taken&&Math.hypot(q.x-player.x,q.z-player.z)<1.8&&Math.abs(q.y-player.y)<1).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
 player.v=0;if(seat){Object.assign(player,{x:seat.x,y:seat.y,z:seat.z,heading:seat.heading});seat.taken=true;player.seat=seat;player.sit={sit:seat.seat};player.group.position.set(seat.x,seat.y+.02,seat.z);player.group.rotation.y=seat.heading;toast('Sitting on the bench · move to stand');}
 else{player.sit={sit:0,ground:true};toast('Sitting down · move to stand');}}
function standUp(){if(player.seat)player.seat.taken=false;player.seat=null;player.sit=null;player.group.userData.action={};}
// Riding: the passenger has a place in the train frame (Z along the saloon through the gangways, x across) and is seated or standing in the aisle.
const RIDE_SECTIONS=['section_front','section_mid','section_rear'],rideSection=(t,Z)=>t.sections.find(g=>g.name===RIDE_SECTIONS[sectionOf(Z)]);
const rideInside=()=>state.avatar==='ride'&&!player.ride.outside;
// Outside values match setInteriorLighting(); the inside view re-applies every frame because a day/night switch resets them.
function rideGlass(t,inside){if(t.insideUniform)t.insideUniform.value=inside?1:0;for(const glass of t.glazing)glass.material.opacity=inside?INSIDE_GLASS_OPACITY:dark(state.condition)?.32:.92;}
// Boarding from the platform starts standing at the nearest doorway; passenger mode starts seated facing the direction of travel.
function board(tram,seated){const fwd=tram.flipped?1:-1;let Z=PITCH;
 if(!seated){const at=new T.Vector3(player.x,player.y,player.z),g=tram.sections.reduce((a,b)=>b.position.distanceToSquared(at)<a.position.distanceToSquared(at)?b:a);Z=RIDE_SECTIONS.indexOf(g.name)*PITCH+clamp(g.worldToLocal(at).z,-4.5,4.5);}
 player.tram=tram;player.rideTalks=0;player.ride={Z,x:0,seat:null,yaw:fwd===-1?0:Math.PI,cues:{},outside:false};state.avatar='ride';player.group.visible=false;orbit.zoom=1;firstCamera=true;rideGlass(tram,true);
 orbit.yaw=0;orbit.pitch=0;
 toast(mobile?'Passenger · joystick to walk · drag to look · get off at any stop':'Passenger · WASD walk the aisle · X sit down · C outside view · Enter alight when stopped',7);}
function sitAt(i){const q=RIDE_SEATS[i];Object.assign(player.ride,{seat:i,Z:seatZ(q),x:q.x,yaw:Math.atan2(-q.face[0],-q.face[1])});orbit.yaw=0;orbit.pitch=0;}
function toggleRideSit(){const r=player.ride;if(r.seat!==null){r.seat=null;r.x=0;r.yaw+=orbit.yaw;orbit.yaw=0;toast('Standing · WASD walk the aisle · X sit down');return;}
 const i=nearestSeat(r.Z,r.x,riderSeats,2.4);if(i===null){toast('No seat within reach · walk along the aisle / 附近冇空位');return;}sitAt(i);toast('Seated · X to stand up / 已坐低');}
function alight(){const t=player.tram;if(Math.abs(t.v)>.3){toast('Wait until the vehicle stops / 請等車停定');return;}rideGlass(t,false);const car=rideSection(t,player.ride.Z);leave(car,t.s);player.heading=orbit.yaw=car.rotation.y;toast('Alighted / 已下車');}// facing along the platform: facing away from the tram, the camera would be left inside it
// On-board audio follows the ridden vehicle: next-stop call, chime and doors at each stop, terminus message; subtitles in the toast.
function playCue(cue,st){if(cue==='chime'){audio.playChime();return;}if(cue==='doors-open'||cue==='doors-close'){audio.playDoors(cue==='doors-open');return;}if(!st?.route||!/^next-|^arrived-/.test(cue))audio.announce(cue);
 if(cue!=='doors'){const [zh,,en]=announcementText(st,cue.startsWith('arrived')?'arrived':'next',cue.endsWith('terminus'));toast(`${zh} · ${en}`,6);}}
const nearbyLift=p=>extensionStations?.liftAt(p)??pedestrianLiftAt(p)??liftAt(p);
function poseLift(lift,...args){if(lift.pose)lift.pose(...args);else environment.poseLift(lift,...args);}
function liftDestination({lift,stop,to}){
 return to?.label??(stop==='street'
  ?(lift.id==='A8'?'Platform / 月台':'Footbridge / 天橋')
  :'Street level / 地面');
}
function useLift(call){
 const {lift,stop,from,to}=call,up=stop==='street';
 if(player.sit)standUp();
 player.v=player.vy=player.jumpY=0;
 player.liftRide={...call,up,time:0,at:{x:player.x,z:player.z},
  originY:from?.y??(up?lift.base:lift.deck),targetY:to?.y??(up?lift.deck:lift.base),
  landing:to??(up?lift.bridge:lift.street)};
 poseLift(lift,player.liftRide.originY);
}
function tickLift(dt){
 const ride=player.liftRide,{lift,up,at,from,to,landing,originY,targetY}=ride;
 const ease=(start,end)=>{const u=clamp((ride.time-start)/(end-start),0,1);return u*u*(3-2*u);};
 ride.time+=dt;
 const board=ease(.52,1.32),travel=ease(1.85,5.15),exit=ease(5.7,6.55);
 const originDoor=ease(0,.5)*(1-ease(1.32,1.83)),exitDoor=ease(5.16,5.68)*(1-ease(6.55,7.04));
 player.y=originY+(targetY-originY)*travel;
 player.x=at.x+(lift.car.x-at.x)*board+(landing.x-lift.car.x)*exit;
 player.z=at.z+(lift.car.z-at.z)*board+(landing.z-lift.car.z)*exit;
 player.group.position.set(player.x,player.y+.02,player.z);
 if(from)poseLift(lift,player.y,from.door,to.door,originDoor,exitDoor);
 else poseLift(lift,player.y,up?originDoor:exitDoor,up?exitDoor:originDoor);
 if(ride.time>=7.04){player.liftRide=null;toast(liftDestination(ride));}
}
function talk(){if(player.liftRide)return;
 if(state.avatar==='foot'){const nearby=nearbyLift(player);if(nearby){useLift(nearby);return;}}
 if(state.avatar==='ride'){toast('Passenger: “'+passengerLine(99,player.rideTalks++,{condition:state.condition,riding:true})+'”');return;}
 const p=nearestPerson();if(!p){toast('Nobody close enough to talk to');return;}const n=player.talks.get(p.g)||0;player.talks.set(p.g,n+1);
 if(state.avatar==='foot')player.heading=Math.atan2(player.x-p.g.position.x,player.z-p.g.position.z);
 const pet=p.g.userData.pet;if(pet){const key=pet==='dog'?'woof':pet==='rat'?'squeak':'meow',who=pet==='dog'?'Dog: “汪汪！ · Woof!”':pet==='rat'?'Rat: “吱吱！ · Squeak!”':'Cat: “喵～ · Meow~”';toast(who);bubbles.say(p.g,key,3);return;}
 {const line=passengerLine(p.id,n,{condition:state.condition});toast('Passenger: “'+line+'”');bubbles.say(p.g,['',line],4);}}
function padLabel(){if(state.avatar==='drive'&&state.mode!=='free'&&stick!==null&&!ownWheel())releaseStick();
 const key=state.avatar==='foot'?avatarPrompt()[2]:state.avatar,label={drive:'Walk',ride:'Alight',bike:'Park',car:'Get out','car-near':'Drive','bike-near':'Ride','tram-near':nearestTram()===vehicle?'Drive':'Board'}[key]||'Enter';
 const atLift=key==='lift';$('#pad-talk b').textContent=atLift?'↕':'💬';$('#pad-talk small').textContent=atLift?'Lift':'Talk';$('#pad-talk').setAttribute('aria-label',atLift?'Use lift / 乘升降機':'Talk');
 $('#pad-enter small').textContent=label;if(state.avatar==='ride')$('#pad-sit small').textContent=player.ride.seat===null?'Sit':'Stand';$('#pad-up small').textContent=state.mode==='free'?'Up':'Jump';}
function avatarPrompt(){if(state.avatar==='ride'){const r=player.ride,t=player.tram;
  if(r.seat!==null)return ['Seated · X stand up · WASD stand and walk · C view · E chat',1,'ride'];
  // Near a doorway: say plainly whether Enter gets you off now.
  if(DOORWAYS[sectionOf(r.Z)].some(z=>Math.abs(r.Z-sectionOf(r.Z)*PITCH-z)<1.1))return [Math.abs(t.v)<.3?'Enter · exit the vehicle / 按 Enter 下車':'Enter to exit once the vehicle stops / 停車後按 Enter 下車',1,'ride'];
  if(nearestSeat(r.Z,r.x,riderSeats,2.4)!==null)return ['X · sit down / 按 X 坐低 · WASD walk the aisle · C view',1,'ride'];
  return ['Standing · WASD walk the aisle to a free seat · C view · E chat',1,'ride'];}
 if(state.avatar==='car')return ['',0,'car'];
 if(state.avatar==='bike')return ['Cycling · W pedal · S brake, again to turn round · Enter to park the bike',1,'bike'];
 if(state.avatar==='foot'){
  if(player.liftRide)return ['Lift · '+liftDestination(player.liftRide),1,'lift'];
  const near=nearbyLift(player);if(near)return ['E · Lift · '+liftDestination(near),1,'lift'];
 }
 if(playerCar.active&&Math.hypot(playerCar.x-player.x,playerCar.z-player.z)<Math.max(4.5,playerCar.length/2+1))return ['Enter · drive the car / 按 Enter 駕駛',1,'car-near'];
 if(nearestBike())return ['Enter · take the bike',1,'bike-near'];const tram=nearestTram();
 if(tram)return [tram===vehicle?'Enter · take the driver’s seat':'Enter · board this ART / 按 Enter 上車',1,'tram-near'];
 if(nearestPerson())return ['E · talk to this person',1,'talk'];
 const bike=bikes.map(b=>Math.hypot(b.group.position.x-player.x,b.group.position.z-player.z)).sort((a,b)=>a-b)[0];
 return [`On foot · WASD walk · Shift run · Space jump · X sit · mouse look · Enter near a bike or stopped ART${bike<400?` · nearest parked bike ${Math.round(bike)} m (station access)`:''}`,0,'foot'];}
function updateAvatar(dt){if(player.liftRide){tickLift(dt);return;}const has=(...c)=>c.some(k=>keys.has(k)),f=(has('KeyW','ArrowUp')?1:0)-(has('KeyS','ArrowDown')?1:0),side=(has('KeyD','ArrowRight')?1:0)-(has('KeyA','ArrowLeft')?1:0),run=has('ShiftLeft','ShiftRight');
 if(state.avatar==='ride'){const t=player.tram,r=player.ride,g=rideSection(t,r.Z);Object.assign(player,{x:g.position.x,y:g.position.y,z:g.position.z,s:t.s});if(!t.active&&!t.terminal){rideGlass(t,false);leave(g,player.s);return;}
  // Standing passengers walk the aisle relative to where they look; seated ones stay put until X.
  if(r.seat!==null&&(f||side)){r.seat=null;r.x=0;r.yaw+=orbit.yaw;orbit.yaw=0;}
  if(r.seat===null&&(f||side)){const Y=r.yaw+orbit.yaw,k=(run?2.2:1.2)*dt;Object.assign(r,aisleStep(r.Z,r.x,(-f*Math.cos(Y)-side*Math.sin(Y))*k,(-f*Math.sin(Y)+side*Math.cos(Y))*k));}
  const st=t.terminal?null:STOPS[t.stopIndex];for(const cue of rideCues(r.cues,{stop:st,dir:t.dir,distance:st?(stopTarget(st,t.dir)-t.s)*t.dir:0,dwell:t.dwell,stops:STOPS}))playCue(cue,st);return;}
 if(state.avatar==='car'){
  const c=playerCar,throttle=stick===null?f:-stickY,steer=stick===null?-side:-stickX,brake=has('Space');
  const input={throttle,steer,brake,boost:run},steps=Math.ceil(dt/.02),yawBeforeTurn=c.yaw;
  for(let i=0;i<steps;i++){stepCar(c,input,dt/steps,carWorld);if(c.hit)c.bumps=(c.bumps||0)+1;}
  poseCar(dt);animateRoadWheels(c.group,c.v*dt,c.steer);c.group.rotateWheels(c.v*dt,c.steer);
  c.group.driveLights(c.lightsOn,brake||c.v*throttle<-.1,c.v<-.1);c.input=input;
  if(carMouseLook||document.pointerLockElement===canvas)orbit.yaw+=c.yaw-yawBeforeTurn;
  else if(!drag&&Math.abs(c.v)>.5){const angle=c.yaw+(c.v<0?Math.PI:0)-orbit.yaw;orbit.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*3);}
  Object.assign(player,{x:c.x,y:c.y,z:c.z,s:project(c.x,c.z),heading:c.yaw});return;
 }
 if(state.avatar==='bike'){const b=player.bike;
  // S brakes; pressed again at a standstill it turns the bike around.
  if(f<0&&b.v===0&&!b.turning){b.dir*=-1;b.lat=-b.lat;}b.turning=f<0;
  b.v=f>0?Math.min(run?9:6.5,b.v+2.2*dt):Math.max(0,b.v-(f<0?5:.8)*dt);
  const section=cyclingSection(b.s),next=b.s+b.dir*b.v*dt;b.s=clamp(next,section.start,section.end);if(b.s!==next)b.v=0;b.lat=clamp(b.lat-side*b.dir*1.4*dt,-1.7,1.7);placeBike(b);poseCyclist(b,dt);if(b.v>.5)orbit.yaw+=Math.atan2(Math.sin(b.group.rotation.y-orbit.yaw),Math.cos(b.group.rotation.y-orbit.yaw))*Math.min(1,dt*2.5);Object.assign(player,{x:b.group.position.x,y:b.group.position.y,z:b.group.position.z,s:b.s,heading:b.group.rotation.y});return;}
 if(player.sit){if(f||side||has('Space'))standUp();else{player.group.userData.action=player.sit;posePedestrian(player.group,0,dt);return;}}
 const moving=f||side,target=moving?(run?5:1.7):0;player.v=moving?Math.min(target,player.v+8*dt):Math.max(0,player.v-10*dt);
 followWalking(player,orbit,f,side,dt);
 // Moving trams are obstacles too: three posts per articulated section.
 const trams=[vehicle,...ai.filter(a=>a.active)].flatMap(t=>t.sections).filter(g=>near2d(g.position,20)).flatMap(g=>[-3.6,0,3.6].map(z=>{const q=g.localToWorld(new T.Vector3(0,0,z));return {x:q.x,z:q.z,radius:1.3};}));
 // Space jumps: enough to clear the 1.2 m pedestrian panels.
 if(has('Space')&&player.jumpY===0&&player.vy===0)player.vy=JUMP_SPEED;if(player.vy||player.jumpY){player.vy-=GRAVITY*dt;player.jumpY=Math.max(0,player.jumpY+player.vy*dt);if(player.jumpY===0)player.vy=0;}
 const belt=!player.jumpY&&extensionStations?.escalatorAt(player);
 const dx=(-Math.sin(player.heading)*player.v+(belt?.x??0))*dt,dz=(-Math.cos(player.heading)*player.v+(belt?.z??0))*dt;
 const before=player.group.position.clone(),move=wallSlide({...player,y:player.y+player.jumpY},dx,dz),step=walkStep(player,move.x,move.z,[...colliders.filter(c=>near2d(c,60)),...trams,...solid.circles(player.x,player.z)],environment.fences.filter(f=>Math.abs(f.ax-player.x)<8&&Math.abs(f.az-player.z)<8));
 if(step.blocked)player.v=0;else{const rise=step.y-player.y;Object.assign(player,step);if(rise>0&&player.jumpY>0)player.jumpY=Math.max(0,player.jumpY-rise);}player.group.position.set(player.x,player.y+player.jumpY+.02,player.z);player.group.rotation.y=player.heading;player.group.userData.action={air:player.jumpY>.02||player.vy>0};posePedestrian(player.group,Math.hypot(player.group.position.x-before.x,player.group.position.z-before.z),dt);}
// Orbit rig behind the character; aim() pulls it in before any wall gets between camera and subject.
// Inside the ridden vehicle: eye at seated or standing height in the section's own frame, so the view rides with the body.
function rideCamera(){const r=player.ride,g=rideSection(player.tram,r.Z),q=r.seat===null?null:RIDE_SEATS[r.seat],Y=r.yaw+orbit.yaw,P=orbit.pitch;
 const eye=g.localToWorld(new T.Vector3(q?r.x*.8:r.x,q?q.y+SIT_EYE:FLOOR_Y+STAND_EYE,r.Z-sectionOf(r.Z)*PITCH)),dir=new T.Vector3(-Math.sin(Y)*Math.cos(P),Math.sin(P),-Math.cos(Y)*Math.cos(P)).applyQuaternion(g.quaternion);
 rideGlass(player.tram,true);camera.fov=82;camera.near=.05;camera.updateProjectionMatrix();return {target:eye,focus:eye.clone().addScaledVector(dir,10)};}
function rideView(){const r=player.ride;r.outside=!r.outside;rideGlass(player.tram,!r.outside);firstCamera=true;toast(r.outside?'Outside view · C to go back inside':'Inside view / 車廂視角');}
function avatarCamera(){if(rideInside())return rideCamera();const ride=state.avatar==='ride',bike=state.avatar==='bike',car=state.avatar==='car',dist=(ride?17:car?(playerCar.cam?.distance??playerCar.length*1.7):bike?5.5:4.2)*orbit.zoom,e=clamp(.28-orbit.pitch,-.25,1.3),focus=new T.Vector3(player.x,player.y+(ride?2.6:car?(playerCar.cam?.height??playerCar.height*.65):bike?1.5:player.group?.userData.height*.886||1.55),player.z),back=new T.Vector3(Math.sin(orbit.yaw)*Math.cos(e),Math.sin(e),Math.cos(orbit.yaw)*Math.cos(e));
 const target=focus.clone().addScaledVector(back,dist);target.y=Math.max(target.y,groundAt(target.x,target.z,player.s,player.y).y+.35);camera.fov=55;camera.near=.2;camera.updateProjectionMatrix();return {target,focus};}

// Menu attract mode: live AI service with a cinematic camera. Cuts every 7 s between five shots and hops to another
// moving tram every second cut: low lead (key-art hero angle), side dolly, rising crane, slow orbit, low chase.
const attract={subject:null,shot:-1,since:99,cut:false,frame:null,fov:40};
function attractShot(dt){
 const moving=ai.filter(a=>a.active&&a.v>2);attract.since+=dt;
 if(!attract.subject||!attract.subject.active||attract.since>7){if(!moving.length)return false;attract.shot=(attract.shot+1)%5;
  if(!attract.subject||!attract.subject.active||attract.shot%2===0){const others=moving.filter(a=>a!==attract.subject);attract.subject=(others.length?others:moving)[Math.floor(Math.random()*(others.length||moving.length))];}
  attract.since=0;attract.cut=true;}
 const a=attract.subject,f=a.sections[0].position,r=a.sections[a.sections.length-1].position,dir=f.clone().sub(r).setY(0).normalize(),left=new T.Vector3(dir.z,0,-dir.x),t=attract.since,y=f.y;
 const at=(d,l,h)=>f.clone().addScaledVector(dir,d).addScaledVector(left,l).setY(y+h);
 const shots=[
  ()=>({target:at(26-t*1.2,3.2,1.1),focus:at(0,-.4,2.4),fov:34}),       // low, head-on: headlights charging at the lens
  ()=>({target:at(10-t*3.2,10.5,4.6),focus:at(-2,0,1.8),fov:38}),           // side dolly past the articulations
  ()=>({target:at(-30,-9,4+t*3.4),focus:at(25,0,1.5),fov:46}),         // crane rising behind, looking up the line
  ()=>{const ang=.6+t*.22;return {target:f.clone().addScaledVector(dir,Math.cos(ang)*24).addScaledVector(left,Math.sin(ang)*24).setY(y+10),focus:at(-6,0,2),fov:40};},
  ()=>({target:at(-16,2.2,3.4),focus:at(40,0,2.6),fov:44})];           // low chase
 attract.frame=shots[attract.shot]();attract.fov=attract.frame.fov;return true;}
// Portrait phones: stand back along the platform with a wide lens so every door of the train is in shot.
const platformWide=()=>innerWidth<innerHeight,platformFov=()=>Math.min(110,2*Math.atan(Math.tan(36*Math.PI/180)*innerHeight/innerWidth)*180/Math.PI);
// Chase-camera obstruction is tested from the roof of the middle section, so a wall or passing train pulls the camera in over the roof, never through the cab.
const cabLookDirection=new T.Vector3();
const holdPoint=(p,dir)=>p.clone().addScaledVector(dir,-10.6).add(new T.Vector3(0,4,0));
let chaseLow=0;// 1 under the roof of the A9 terminal
function aim(dt){const g=vehicle.sections[0],p=g.position,dir=new T.Vector3(0,0,vehicle.flipped?1:-1).applyQuaternion(g.quaternion),left=new T.Vector3(-1,0,0).applyQuaternion(g.quaternion);let target,focus;
 if(state.screen==='menu'&&attractShot(dt)){({target,focus}=attract.frame);camera.fov=attract.fov;camera.near=.3;camera.updateProjectionMatrix();}
 else if(state.screen==='menu'){target=p.clone().addScaledVector(dir,23).addScaledVector(left,-3.5);target.y+=3.6;focus=p.clone().addScaledVector(dir,-14).addScaledVector(left,7);focus.y+=1.3;}
 else if(state.avatar!=='drive'){({target,focus}=avatarCamera());}
 else if(state.mode==='free'){const heading=state.freeHeading+orbit.yaw,cp=Math.cos(orbit.pitch),forward=new T.Vector3(-Math.sin(heading)*cp,Math.sin(orbit.pitch),-Math.cos(heading)*cp);target=new T.Vector3(state.freeX,state.freeY,state.freeZ);focus=target.clone().addScaledVector(forward,60);camera.fov=60;camera.near=.3;camera.updateProjectionMatrix();}
 // The eye is anchored inside the Blender cab; only the view direction changes.
 else if(state.cam===1){target=g.userData.driverEye.getWorldPosition(new T.Vector3());focus=target.clone().addScaledVector(dir,60);focus.y-=corridorWorld?7+clamp(state.accel,-2,2)*.55:14;}
 else if(state.cam===2){target=p.clone().addScaledVector(dir,-35).addScaledVector(left,-20);target.y+=72;focus=p.clone().addScaledVector(dir,12);}
 else if(state.cam===3&&platformWide()){target=p.clone().addScaledVector(dir,-33).addScaledVector(left,state.doorSide*5.2);target.y+=2.4;focus=p.clone().addScaledVector(dir,-17).addScaledVector(left,state.doorSide*1.3);focus.y+=1.4;}
 else if(state.cam===3){target=p.clone().addScaledVector(left,state.doorSide*5.3).addScaledVector(dir,2);target.y+=2.1;focus=p.clone().addScaledVector(left,state.doorSide*1.335);focus.y+=1.55;}
 // Chase view like a driving game: behind and above the tail, looking past the nose so the road ahead is visible.
 else {const tail=vehicle.sections[vehicle.sections.length-1],tailDir=new T.Vector3(0,0,vehicle.flipped?1:-1).applyQuaternion(tail.quaternion);const low=sample(state.s).covered||sample(Math.max(0,state.s-42)).covered;chaseLow=firstCamera?(low?1:0):clamp(chaseLow+(low?1:-1)*dt/1.6,0,1);const u=chaseLow*chaseLow*(3-2*chaseLow);
 target=tail.position.clone().addScaledVector(tailDir,-30+15*u);target.y+=10-5.95*u;focus=p.clone().addScaledVector(dir,24);focus.y-=.6;}
 if(state.screen!=='menu'&&state.mode!=='free'&&state.avatar==='drive'){
  const offset=target.clone().sub(focus),sph=new T.Spherical().setFromVector3(offset);sph.theta+=orbit.yaw;sph.phi=clamp(sph.phi+orbit.pitch,.08,Math.PI-.12);sph.radius*=orbit.zoom;
  if(state.cam===1){const dir=focus.clone().sub(target).normalize().applyAxisAngle(new T.Vector3(0,1,0),orbit.yaw);dir.y+=orbit.pitch;focus=target.clone().addScaledVector(dir,60);camera.fov=clamp(72*orbit.zoom,40,95);camera.near=NEAR[1];}else {target.copy(focus).add(new T.Vector3().setFromSpherical(sph));target.y=Math.max(target.y,(state.tinYingDistance===null?sample(state.s).y:p.y)+.7);camera.fov=state.cam===3&&platformWide()?platformFov():48;camera.near=NEAR[state.cam];}camera.updateProjectionMatrix();
 }
 const k=firstCamera||attract.cut||state.mode==='free'||state.avatar!=='drive'||state.cam===1?1:1-Math.exp(-dt*(state.cam===1?18:4));attract.cut=false;if(firstCamera)resetView();camPos.lerp(target,k);look.lerp(focus,k);
 // Chase views never sit behind a wall; the vehicle being followed or ridden is see-through to this test.
 if(state.screen==='driving'&&state.avatar==='drive'&&state.mode!=='free'&&hudTick%3===0)prepareNear(p.clone().addScaledVector(dir,85),55);
 if(state.screen==='driving'&&!rideInside()&&(state.avatar!=='drive'||state.mode!=='free'&&state.cam===0))camPos.copy(clearView(state.avatar==='drive'?holdPoint(p,dir):look,camPos,state.avatar==='drive'?vehicle.sections:state.avatar==='ride'?player.tram.sections:[],dt,state.avatar==='drive'?dir.clone().multiplyScalar(state.v*1.8):null));
 camera.position.copy(camPos);
 if(corridorWorld&&state.avatar==='drive'&&state.cam===1&&state.screen==='driving'&&state.mode!=='free'){
  const wanted=focus.clone().sub(target).normalize();
  cabLookDirection.lerp(wanted,firstCamera?1:1-Math.exp(-dt*12)).normalize();
  look.copy(camPos).addScaledVector(cabLookDirection,60);
 }
 camera.lookAt(look);firstCamera=false;
 const subject=state.screen==='menu'&&attract.subject?attract.subject.sections[0].position:state.mode==='free'?target:state.avatar!=='drive'?focus:p;placeSun(subject);}
// Shadow frustum follows the subject along the sun direction, snapped to whole shadow texels so edges do not crawl.
const lightRotation=new T.Quaternion(),lightInverse=new T.Quaternion(),lightPoint=new T.Vector3(),_sunMat=new T.Matrix4(),_sunZero=new T.Vector3(),_sunUp=new T.Vector3(0,1,0);
function placeSun(subject){const d=ATMOS.uSunDir.value,texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;lightRotation.setFromRotationMatrix(_sunMat.lookAt(d,_sunZero,_sunUp));lightInverse.copy(lightRotation).invert();
 lightPoint.copy(subject).applyQuaternion(lightInverse);lightPoint.x=Math.round(lightPoint.x/texel)*texel;lightPoint.y=Math.round(lightPoint.y/texel)*texel;lightPoint.applyQuaternion(lightRotation);
 if(lightPoint.distanceToSquared(sun.target.position)>1e-4)sunMovedSinceShadow=true;
 sun.target.position.copy(lightPoint);sun.position.copy(lightPoint).addScaledVector(d,220);}
// Platform displays: every running vehicle (and the driver's own on a service run), turnarounds included. Redrawn once a second near the viewer.
// Saloon displays for vehicles near the camera (both blink phases are cached per vehicle), and riders on the nearest one.
function updateSaloonScreens(){const blink=Math.floor(state.time*2)%2===0;
 for(const t of ai)if(t.active&&t.screens&&t.sections[1].position.distanceToSquared(camera.position)<900)drawTramScreens(t,{stops:STOPS,next:t.terminal?-1:t.stopIndex,dir:t.dir,here:t.dwell>0,blink});
 if(vehicle?.screens&&!noCab()&&vehicle.sections[1].position.distanceToSquared(camera.position)<900)drawTramScreens(vehicle,{stops:STOPS,next:state.index,dir:travelDirection(),here:state.phase==='boarding',blink});}
function updateRiders(dt){if(!riders)return;let t=state.avatar==='ride'?player.tram:null;
 if(!t&&state.screen==='driving'){let best=625;for(const a of ai)if(a.active&&!a.terminal)for(const g of a.sections){const d=g.position.distanceToSquared(camera.position);if(d<best){best=d;t=a;}}}
 riders.focus(t,player.ride?.seat);riderSeats=riders.update(dt,{side:t?.flipped?1:-1,avoid:state.avatar==='ride'?player.ride.seat:null});}
function updateArrivalBoards(){const second=Math.floor(state.time);if(second===boardClock||state.mode==='control')return;boardClock=second;const near=viewS();
 const fleet=ai.filter(a=>a.active).map(a=>a.terminal==='loop'?{s:35,dir:1,dwell:(terminalLength-a.loopDistance)/4}:a.terminal==='reverse'?{s:a.s-21.2,dir:-1,dwell:Math.max(0,8-a.turnTime)}:a);
 if(!noCab()&&!state.depotRoute&&state.mode!=='turnback')fleet.push({s:state.s,dir:travelDirection(),dwell:state.phase==='boarding'?Math.max(1,state.requiredDwell-state.dwell):0});
 const clock=clockText(state.time).slice(0,5);for(const b of arrivalBoards)if(Math.abs(b.st.s-near)<450)drawArrivalBoard(b,{rows:arrivalRows(b.st,b.dir,fleet,4,STOPS),clock,condition:state.condition});}
// What turned up for a situation goes again after a while: a touch, a mouse move or a new situation brings it back. Only the button the game is
// waiting for stays.
const LINGER=8000,since={},when={};let woken=0;
const linger=(name,key)=>{if(since[name]!==key){since[name]=key;when[name]=performance.now();}},lingers=name=>performance.now()-Math.max(when[name]??0,woken)<LINGER;
for(const type of ['pointerdown','pointermove'])addEventListener(type,e=>{if(e.target.closest?.('#joystick,#drive-pad'))return;if(type==='pointerdown'||e.pointerType==='mouse'&&!document.pointerLockElement)woken=performance.now();},{capture:true,passive:true});
const word=(at,text)=>{const el=typeof at==='string'?$(at):at;text=String(text);if(el.said===text)return;el.said=text;el.textContent=text;};
// Who drives. full: the computer steers and keeps the speed and the stops. speed: it only steers. off: the driver does both. Kept between visits.
// state.dial: hold the speed set on the speedometer (speed and off); the pedals W/S let go of it.
const ownWheel=()=>help==='off'&&state.avatar==='drive'&&state.screen==='driving'&&state.mode!=='free'&&!state.returning&&!state.depotRoute&&state.tinYingDistance===null;
function setDial(v){state.speedSetting=v;$('#speed-control').value=v;$('#target-speed').value=v;}
function setHelp(next){
 help=next;writeSetting('sgmts-cruise',help);state.guide=help!=='off';
 const rolling=Math.abs(state.v)>.3&&!state.mobileBrake&&!state.park;
 if(help==='full'){state.cruise=rolling;state.dial=false;if(rolling&&state.speedSetting<20)setDial(30);}
 else{state.cruise=false;state.dial=rolling;if(rolling)setDial(Math.max(5,Math.round(state.v*3.6)));}// no jump in speed
 helpSeg?.sync();
}
// The situation on the line, for the buttons, the board and the line map (drive-hud.js).
const canChangeCab=()=>{if(state.tinYingDistance!==null)return state.tinYingDirection===1&&state.tinYingDistance>=TIN_YING_RAMP.turnbackStart;if(['turnback','explore'].includes(state.mode)||state.depotRoute||terminalDeparture()&&state.s<terminalTurnMark()-1)return false;
 const end=journeyTerminus(STOPS,travelDirection()),past=state.phase==='terminus'||end===STOPS.length-1&&state.s>=END_STOP-35;return past&&(Math.abs(state.s-stopTarget(STOPS[end]))<=75||end===STOPS.length-1&&state.s>=END_STOP-35);};
function situation(st,d,loop,explore){
 const ride=state.avatar==='ride',t=ride?player.tram:null,dir=ride?t.dir:travelDirection(),driving=state.avatar==='drive'&&!['free','passenger','control'].includes(state.mode),prev=STOPS[state.index-dir],onLine=!loop&&!state.depotRoute&&state.tinYingDistance===null;
 const f={driving,crashed:state.crashed,stopped:Math.abs(state.v)<.05,doorsOpen:state.door>.01||state.doorTarget>0,phase:state.phase,d:st&&onLine?d:Infinity,toStop:st&&onLine?(st.s-state.s)*dir:Infinity,terminus:!!st?.terminus||state.index===journeyTerminus(STOPS,dir),
  behind:prev&&onLine?(state.s-stopTarget(prev,dir))*dir:Infinity,depotAhead:dir===1&&onLine&&!explore?DEPOT.s-45-state.s:null,sideRoad:nearTinYingTurn()&&state.tinYingDistance===null,cabReady:canChangeCab(),inDepot:!!state.depotRoute,fast:ffRate>1,ownHands:help!=='full',
  passing:STOPS.some(x=>state.skipped.includes(x.id)&&(stopTarget(x,dir)-state.s)*dir>-10&&(stopTarget(x,dir)-state.s)*dir<300)};
 const want=hudActions(f);linger('act',want.join()+(f.stopped?'|':''));const held=currentPrompt[1]&&currentPrompt[3];
 for(const b of $('#act-row').children){b.classList.toggle('gone',!lingers('act')&&b.dataset.action!==held);}for(const b of $('#act-row').children){const on=want.includes(b.dataset.action);if(b.hidden===on)b.hidden=!on;b.classList.toggle('active',b.dataset.action==='ff'&&ffRate>1||b.dataset.action==='cruise'&&help==='full'||b.dataset.action==='depot'&&(state.depotSelected||state.tinYingSelected)||b.dataset.action==='doors'&&state.doorTarget>0);}
 word($('#act-row [data-action="ff"] b'),ffRate>1?'Fast '+ffRate+'×':'Fast');
 linger('board',ride?[t.stopIndex,t.dwell>0,$('#next-panel').hidden].join():[state.index,boardShown(f),f.phase,Math.abs(f.d)<=30,f.passing].join());$('#next-panel').classList.toggle('gone',!lingers('board'));
 if(!ride)$('#next-panel').hidden=!boardShown(f)&&!(driving&&(loop||state.tinYingDistance!==null));
 const s=ride?t.s:driving?state.s:viewS(),marks=STOPS.map(x=>stopTarget(x,dir)),place=linePlace(s,marks),next=ride?(t.terminal?-1:t.stopIndex):driving?Math.max(0,Math.min(STOPS.length-1,state.index)):Math.round(place),left=STOPS[next]?(marks[next]-s)*dir:null;
 drawLine({stops:STOPS,language:language(),place,dir,next,at:driving?state.phase!=='approach'||left!==null&&Math.abs(left)<8&&f.stopped:ride?t.dwell>0:Math.abs(place-next)<.06,distance:left,skipped:state.skipped});
}
function hud(){document.body.dataset.wheel=String(ownWheel());document.body.dataset.depot=String(!!state.depotRoute);document.body.dataset.avatar=state.avatar;if(mobile)padLabel();updateCockpit();let st=STOPS[state.index],target=st?stopTarget(st):LENGTH,d=(target-state.s)*travelDirection(),loop=state.mode==='turnback',explore=state.mode==='explore';
 word('#service-label',state.mode==='free'?'FREE CAMERA · VEHICLE INDEPENDENT':state.returning?'LINE 01 · SOUTHBOUND':'LINE 01 · NORTHBOUND');
 serviceBoard(st,d,loop,explore);situation(st,d,loop,explore);
 if(state.mode==='free'){word('#next','Free roam / 自由探索');word('#next-distance',`Ch. ${toChainage(state.freeS).toFixed(0)} m · altitude ${state.freeY.toFixed(0)} m`);word('#signal-status','Vehicle-independent camera');setHTML($('#telemetry'),`<span>MOVE SPEED <b>${state.freeSpeed.toFixed(0)} m/s</b></span><span>ALTITUDE <b>${state.freeY.toFixed(1)} m</b></span><span>CHAINAGE <b>${toChainage(state.freeS).toFixed(0)} m</b></span><span>BOOST <b>${keys.has('ShiftLeft')||keys.has('ShiftRight')?'ON':'OFF'}</b></span>`);contextualPrompt('WASD move · Shift boost · Space/Ctrl altitude');return;}
 if(state.avatar==='ride'){const t=player.tram,nx=t.terminal?null:STOPS[t.stopIndex],left=nx?(stopTarget(nx,t.dir)-t.s)*t.dir:0;$('#board').hidden=$('#stop-banner').hidden=true;$('#next').hidden=$('#next-distance').hidden=false;
  word('#service-label',t.dir===1?'LINE 01 · TO 產業園 INDUSTRY PARK':'LINE 01 · TO 泥圍 NAI WAI');word('#next',nx?`Next / 下一站 · ${nx.zh} ${nx.name}`:'Terminus turnaround / 終點站掉頭');word('#next-distance',t.dwell>0?'Doors open / 車門已開':`${Math.max(0,left).toFixed(0)} m · ${Math.round(Math.abs(t.v)*3.6)} km/h`);$('#next-panel').hidden=!(t.dwell>0||nx&&left<300);contextualPrompt(...avatarPrompt());return;}
 drawSpeed({kmh:Math.round(Math.abs(state.v)*3.6),limit:loop?15:40,set:state.cruise||state.dial||mobile?state.speedSetting:0});word('#next',loop?'泥圍 · Terminal loop':explore?'Explore / 全線探索':st?(st.zh===st.name?st.name:`${st.zh} · ${st.name}`):`${STOPS.at(-1).zh} · 終點`);word('#next-distance',loop?`${Math.max(0,LOOP.length-state.loopS).toFixed(0)} m to complete circuit`:explore?`${Math.max(0,END_STOP-state.s).toFixed(0)} m to end of line · Ch. ${toChainage(state.s).toFixed(0)} m`:`${Math.abs(d).toFixed(0)} m ${d<0?'behind':'ahead'} · Ch. ${toChainage(state.s).toFixed(0)} m`);
 if(state.tinYingDistance!==null){
  word('#next','天影路旁支線 · Tin Ying access');
  word('#next-distance',Math.ceil(Math.max(0,state.tinYingDirection>0?TIN_YING_RAMP.length-state.tinYingDistance-6:state.tinYingDistance))+' m');
 }
 if(state.depotRoute){word('#next','Depot / 車廠');word('#next-distance',Math.max(0,(state.branchCurve||depotCurve).getLength()-state.branchDistance).toFixed(0)+(state.depotOutbound?' m to main line':' m into depot'));}
 let sig=nextSignal();word('#signal-status',sig?`${signalAt(sig)==='go'?'● Proceed':'● Prepare to stop'} · ${(sig.s-state.s).toFixed(0)} m`:'● Clear corridor');$('#signal-status').style.color=sig&&signalAt(sig)!=='go'?'#e8b471':'#91c8ad';const crossing=crossers.find(c=>playerYields(c)&&c.s>state.s&&c.s-state.s<150);if(crossing){word('#signal-status',`Yield to pedestrians · ${(crossing.s-state.s).toFixed(0)} m / 禮讓行人`);$('#signal-status').style.color='#e8b471';}word('#score',String(state.score).padStart(4,'0'));word('#pax',state.pax+' passengers / 乘客');word('#schedule',`${clockText(state.time)} · ${state.nextDue?(state.nextDue.left<0?`${Math.round(-state.nextDue.left)} s late`:'On schedule'):'No timetable'}`);
 setHTML($('#telemetry'),`<span>Battery <b>${state.battery.toFixed(1)}%</b></span><span>${state.power<0?'Regenerative braking':'Traction power'} <b>${Math.abs(state.power||0).toFixed(0)} kW</b></span><span>Gradient <b>${(sample(state.s).grade*100).toFixed(1)}%</b></span><span>Energy recovered <b>${state.regen.toFixed(2)} kWh</b></span>`);
 contextualPrompt(...(state.avatar!=='drive'?avatarPrompt():coach(st,d,loop,explore)));$('#dwell').classList.toggle('active',state.phase==='boarding');$('#dwell i').style.width=`${Math.min(100,state.dwell/(state.requiredDwell||1)*100)}%`;$('#dwell span').textContent='PASSENGER EXCHANGE';
 word($('#act-row [data-action="cruise"] b'),HELP_LABEL[help]);document.querySelector('[data-action="ramp"]').style.display=state.mode==='access'?'':'none';document.querySelector('[data-action="priority"]').style.display=state.mode==='priority'?'':'none';}
const rainEffect=createRain();
shelterBridgeRain(rainEffect.material);scene.add(rainEffect);
let facadeLighting,reflectRoad;
let finishWorld;const worldBuilt=new Promise(resolve=>finishWorld=resolve);
const nextLoadingFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
// The world is built behind the menu in slices: hand the thread back whenever one has run long enough to be felt.
let sliceStart=performance.now();const channel=new MessageChannel();
async function breathe(){
 if(performance.now()-sliceStart<24)return;
 await new Promise(resolve=>{channel.port1.onmessage=resolve;channel.port2.postMessage(0);});
 sliceStart=performance.now();
}
async function inSlices(stages){for(;;){const step=stages.next();if(step.done)return step.value;await breathe();}}
function failLoading(error){
 ready=false;
 errors.push(String(error));
 show('loading');
 $('#load').classList.remove('hidden');
 loadingScreen.fail(error.message);
 audio.updateMusic({screen:'error'});
 console.error(error);
}
async function boot(){try{let loaded=0;
 let stageStart=performance.now();
 function startupStage(name){
  const end=performance.now();
  performance.measure('sgmts startup: '+name,{start:stageStart,end});
  stageStart=end;
 }
 // ponytail: only starter models block startup; remaining cast, pets and schoolkids stream in quietly after menu/drive start.
 const people=TRIPO_PEOPLE.map(c=>'characters/tripo/'+c.path);
 const petFile=f=>'characters/tripo/pets/'+f,vehicleFile=f=>'vehicles/tripo/'+f;
 const world=['street-kit.glb','tuen-ma-train.glb','village-houses.glb','san-wai-landsd.glb',LAU_FAU_SHAN_ASSET,LANDSD_INFRASTRUCTURE_ASSET,WEST_ROUTE10_TERRAIN_ASSET,HSK_VILLAGES_ASSET,...(phase2?[A8_LANDSD_ASSET,HA_TSUEN_LANDSD_ASSET,'chung-fu.glb',...TSW_NEIGHBOURS.map(tile=>tile.asset)]:[]),...BASE_STOPS.map(st=>`station-${st.id}.glb`)];
 const files=[...world,...people.filter((_,i)=>starterCast(i)),...TRIPO_VEHICLE_FILES.map(vehicleFile)];
 const modelUrl=file=>corridorWorld&&corridorScenery.has(file)&&MeshoptDecoder.supported?asset('corridor/'+file):(MeshoptDecoder.supported&&(((mobile||LITE)&&mobileModels[file])||packedModels[file]))||(file.startsWith('hk-modern/')?import.meta.env.BASE_URL+file:asset(file));
 const [models,lots,furniture,assetManifest,,,naiWaiPhoto,cityGround,,featureTrees]=await Promise.all([
  loadStartupModels(files,file=>loader.loadAsync(modelUrl(file)),loadingScreen.download,mobile?2:6),
  fetch(import.meta.env.BASE_URL+'lots/lots.json').then(r=>r.ok?r.json():{lots:[]}).then(d=>d.lots,()=>[]),
  fetch(import.meta.env.BASE_URL+'street/furniture.json').then(r=>r.ok?r.json():Promise.reject(r.status)).then(data=>phase2?withoutLandsDRoads(data):data).catch(e=>{console.warn('No street furniture data',e);return NO_FURNITURE;}),
  fetch(asset('asset-manifest.json')).then(r=>{if(!r.ok)throw Error('Asset manifest unavailable');return r.json();}),
  loadModernKit({url:modelUrl('hk-modern/kit.glb'),loader}),
  loadKitTram(import.meta.env.BASE_URL+'assets/tram/'),
  new T.TextureLoader().loadAsync(asset(NAI_WAI_ORTHOPHOTO)),
  phase2?loader.loadAsync(modelUrl(CITY_TERRAIN_ASSET)).then(g=>g.scene,()=>null):null,
  corridorWorld&&phase2?loadBaked(import.meta.env.BASE_URL):null,
  corridorWorld&&!mobile?loadFeatureTrees(import.meta.env.BASE_URL,breeze,treeNight):undefined// phones keep the lighter painted trees
 ]);
 startupStage('load models');
 manifest=assetManifest;
 naiWaiPhoto.flipY=false;
 naiWaiPhoto.colorSpace=T.SRGBColorSpace;
 naiWaiPhoto.anisotropy=mobile?2:6;
 await breathe();
 colleagueModels=people.map((f,i)=>starterCast(i)?models.get(f):undefined);
 await breathe();
 const cached={loadAsync:file=>models.get(file)};
 vehicleModels=await loadTripoVehicles(cached,vehicleFile,colleagueModels[TRIPO_PEOPLE.findIndex(c=>c.file==='p03-young-woman-rigged.glb')]);
 await breathe();
 player.group=colleague(GORDON);player.group.name='Player · Gordon';characterLighting(player.group);litPeople.push(player.group);
 await breathe();
 streetKit=models.get('street-kit.glb').scene;const freight=vehicleModels.get('van').clone(true);freight.name='truck';streetKit.getObjectByName('truck')?.removeFromParent();streetKit.add(freight);loadingScreen.update(1,'Building streets');await nextLoadingFrame();
 // OZP streets and lot buildings come first, so the environment keeps its scenery off their roads and paving.
 // City rebuild 2: buildings are plots cut from the street frontages (src/city/blocks.js). They are planned first, from data
 // alone, so the environment keeps hills and planting off them like any built lot.
 const westTerrain=westernTerrain=buildWestRoute10Terrain(models.get(WEST_ROUTE10_TERRAIN_ASSET).scene,mobile?2:6,{
  load:file=>loader.loadAsync(modelUrl(file)),register:root=>{applySatelliteImagery(satelliteVisible,root);addSolidRoot(root);{const land=[];root.traverse(m=>{if(m.isMesh)land.push(m);});for(const m of land)cutUp(m,480);}shadowForce=true;}
 });
 await breathe();
 const districts=[
  buildLandsDDistrict(models.get(LAU_FAU_SHAN_ASSET).scene,LAU_FAU_SHAN_BOUNDS,mobile?2:6,'Lau Fau Shan · LandsD terrain'),
  westTerrain,
 ];
 await breathe();
 if(phase2)districts.push(
  buildLandsDDistrict(models.get(A8_LANDSD_ASSET).scene,A8_LANDSD_BOUNDS,mobile?2:6,'A8 and A9 · LandsD district'),
  buildLandsDDistrict(models.get(HA_TSUEN_LANDSD_ASSET).scene,HA_TSUEN_LANDSD_BOUNDS,mobile?2:6,'Ha Tsuen and Tin Shui Wai · LandsD district')
 );
 await breathe();
 const infrastructure=models.get(LANDSD_INFRASTRUCTURE_ASSET).scene;
 await breathe();
 infrastructure.name='LandsD railway, highway and Nai Wai';
 await breathe();
 const {contains:inHskVillageReplacement}=hskVillageReplacement(lots);
 await breathe();
 const villageIds=new Set([...hskVillageSourceIds,...hskVillageRoadConflictIds]);
 removeLandsDFeatures(infrastructure,villageIds);
 groundLandsDNeighbourhood(infrastructure,renderedGround);
 await breathe();
 infrastructure.traverse(mesh=>{if(mesh.isMesh)mesh.castShadow=mesh.receiveShadow=true;});
 await breathe();
 scene.add(infrastructure);
 freezeStatic(infrastructure);
 await breathe();
 const supersededFeatures=new Set([...landsdInfrastructureIds,...landsdOmittedHighwayIds,...landsdRemovedBuildingIds,...landsdRetainedBuildingIds,...villageIds]);
 await breathe();
 for(const district of districts){
  await breathe();
  removeLandsDFeatures(district.root,supersededFeatures);
  await breathe();
  scene.add(district.root);
 }
 await breathe();
 const clear=(x,z,r)=>!districts.some(district=>district.contains(x,z,r))&&(!phase2||phase2Clear(x,z,r));
 await breathe();
 const clearScenery=(x,z,r)=>clear(x,z,r)&&landsdInfrastructureClear(x,z,r);
 await breathe();
 const allCityBlocks=cityPlots(furniture.network,lots);
 await breathe();
 const drawn=cityMask=networkMask(furniture.network,renderedGround,allCityBlocks.roads);
 await breathe();
 const railEnabled=furniture.network?.roads.some(r=>r.id==='city-castle-peak-hsk');
 await breathe();
 const railClash=poly=>railEnabled&&castlePeakTrackReserve.overlapsCarriageway(poly);
 await breathe();
 const transportClash=poly=>drawn.overlapsCarriageway(poly)||railClash(poly);
 await breathe();
 const offRail=(x,z,r)=>!railEnabled||!castlePeakTrackReserve.onStreet(x,z,r);
 await breathe();
 const excluded=new Set();
 removeLandsDTransportConflicts(infrastructure,transportClash,excluded);
 await breathe();
 for(const district of districts)removeLandsDTransportConflicts(district.root,transportClash,excluded);
 await breathe();
 const planned=phase2?lots.filter(l=>l.phase2Development):[];
 await breathe();
 const markedRoads=phase2?allCityBlocks.roads.filter(({r})=>r.phase2Plan):[];
 await breathe();
 const roadCuts=markedRoads.map(({r,F})=>({r,earth:roadEarthworks(
  {length:F.at(-1).d,sample:s=>frameAt(F,s)},halfWidth(r)+(r.retainSurveyGrade?3:1),
  r.retainSurveyGrade?(r.id.endsWith('-link')?3:32):9,0,F.at(-1).d,
  {slope:r.retainSurveyGrade?Math.tan(Math.PI/6):undefined})}));
 // The two parallel roads have separate formation levels. Coarse western
 // terrain triangles must fall below D8 even where the upper street is nearer.
 const d8=allCityBlocks.roads.find(o=>o.r.id==='city-d8-west');
 await breathe();
 const frontageCut=roadCuts.find(o=>o.r.id==='city-route10-west-service')?.earth;
 await breathe();
 const lowerCut=d8&&roadEarthworks({length:d8.F.at(-1).d,sample:s=>frameAt(d8.F,s)},21,21);
 await breathe();
 const cutRoads=(x,z,y)=>{
  let grade=y,gap=Infinity;
  for(const {r,earth} of roadCuts){
   const p=earth.project(x,z);
   if(!p||p.d>=gap)continue;
   gap=p.d;
   const level=earth.grade(x,z,y);
   grade=r.retainSurveyGrade?level:Math.min(y,level);
  }
  if(z<-1750&&z>-2240&&x<-90&&x>-285&&lowerCut){
   const lower=lowerCut.project(x,z);
   if(lower){
    // Carry the lower formation behind the retaining face, so no
    // interpolated triangle rises through the gap in front of it.
    const width=lower.lateral>0?34:21;
    const blend=Math.max(0,Math.min(1,(width+8-lower.d)/8,(-1750-z)/22,(z+2240)/22));
    grade+=blend*Math.min(0,lower.y-.65-grade);
   }
   const upper=frontageCut?.project(x,z);
   if(upper&&upper.d<19)grade=Math.min(grade,upper.y-.7);
  }
  // Extend into both approaches to take in the large survey triangles
  // straddling the ends of the existing junction.
  if(onD1(x,z,14))grade=Math.min(grade,crossingY(d1Crossing.j,x,z)-.65);
  return phase2?shekPoExcavation(x,z,grade):grade;
 };
 await breathe();
 if(planned.length||markedRoads.length){
  await breathe();
  for(const district of districts){
   district.gradeLand?.((x,z,y)=>castlePeakTrackGround(x,z,cutRoads(x,z,phase2?a9Site(x,z,y):y)));
   const replaced=new Set();
   district.root.traverse(mesh=>{
    if(mesh.userData.category!=='building')return;
    for(const {id,bounds:[x,,z,X,,Z]} of mesh.userData.features??[]){
     const centre=new T.Vector3((x+X)/2,0,(z+Z)/2).applyMatrix4(mesh.matrixWorld);
     if(planned.some(l=>pointInPolygon([centre.x,centre.z],l.poly)))replaced.add(id);
    }
   });
   removeLandsDFeatures(district.root,replaced);
   for(const id of replaced)excluded.add(id);
  }
 }
 await breathe();
 const planGround=(x,z)=>districts.find(d=>d.contains(x,z))?.height(x,z)??renderedGround(x,z);
 await breathe();
 const allowedPlan=(x,z,r)=>phase2Clear(x,z,r)&&sceneryClear(x,z,r)&&landsdInfrastructureClear(x,z,r)&&!drawn.buildingBlocked(x,z,r)&&offRail(x,z,r);
 await breathe();
 const phase2Development=planned.length?{ground:planGround,allowed:allowedPlan,allowedLow:allowedPlan}:null;
 startupStage('set up districts and street plots');
 await breathe();
 const cityBlocks=Object.assign(allCityBlocks.filter(p=>{
  const radius=Math.hypot(p.w,p.d)*.5;
  if(corridorWorld&&driveDistance(...p.c,radius)>1080){driveStats.omitted++;return false;}
  return (planned.some(l=>l.id===p.lot)||clear(...p.c,radius))&&!conflictsWithLandsDInfrastructure(p.poly)&&!transportClash(p.poly)&&
   (p.group!=='village'||!inHskVillageReplacement(...p.c,radius));
 }),{roads:allCityBlocks.roads});
 // The line itself is a street too: frontage along both sides, on the ground beside or below it.
 const corridorFrontage=corridorPlots(furniture.network,lots,allCityBlocks.roads,[...allCityBlocks]);
 await breathe();
 for(const {F} of corridorFrontage.edges)for(const f of F)if(f.elevated)f.y=planGround(f.x,f.z);
 cityBlocks.push(...corridorFrontage.plots.filter(p=>{
  const land=[];
  for(const a of [-.5,-.25,0,.25,.5])for(const b of [-.5,-.25,0,.25,.5])land.push(planGround(p.c[0]+p.u[0]*a*p.w+p.v[0]*b*p.d,p.c[1]+p.u[1]*a*p.w+p.v[1]*b*p.d));
  const top=Math.max(...land);
  if(top-Math.min(...land)>5)return false;
  p.y=Math.max(p.row===3?-Infinity:p.y,top+.14);
  return !railClash(p.poly)&&(p.group!=='village'||!inHskVillageReplacement(...p.c,Math.hypot(p.w,p.d)*.5));
 }));
 // Buildings no view from the line ever shows (scripts/find-unseen.mjs).
 const unseenPlots=new Set(unseen.plots);
 await breathe();
 for(let i=cityBlocks.length;i--;)if(unseenPlots.has(cityBlocks[i].id))cityBlocks.splice(i,1);
 // A survey building gives way to the plot that replaces it.
 const surveyBox=poly=>{const xs=poly.map(q=>q[0]),zs=poly.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);return {c:[(x0+x1)/2,(z0+z1)/2],u:[1,0],hw:(x1-x0)/2,hd:(z1-z0)/2};};
 await breathe();
 const underPlot=poly=>{const box=surveyBox(poly);return cityBlocks.some(p=>Math.hypot(p.c[0]-box.c[0],p.c[1]-box.c[1])<p.w+p.d+box.hw+box.hd&&overlap(p.rect,box,1));};
 await breathe();
 for(const district of districts)removeLandsDTransportConflicts(district.root,underPlot,excluded);
 cityPlotsDrawn=cityBlocks;
 await breathe();
 const plotLand=cityBlocks.map(p=>{const g=p.gap/2+1,q=(a,b)=>[p.c[0]+p.u[0]*a+p.v[0]*b,p.c[1]+p.u[1]*a+p.v[1]*b];return {id:p.id,zone:'plot',style:'residential',model:{type:'massing'},poly:[q(-p.w/2-g,-p.d/2-8),q(p.w/2+g,-p.d/2-8),q(p.w/2+g,p.d/2+4),q(-p.w/2-g,p.d/2+4)]};});
 // District behind each kerb for the street furniture rules: the OZP use of the nearest plot (sandbox res / com / ind).
 const DISTRICT={residential:'res',village:'res',civic:'res',commercial:'com',mixed:'com',enterprise:'ind',industry:'ind',utility:'ind'};
 await breathe();
 const districtAt=(x,z)=>{let best=null,bd=35;for(const p of cityBlocks){const d=Math.hypot(p.c[0]-x,p.c[1]-z);if(d<bd){bd=d;best=p;}}return DISTRICT[best?.group]||'res';};
 await breathe();
 const grade=phase2?(x,z)=>phase2GroundGrade(x,z,renderedGround(x,z)):renderedGround;
 await breathe();
 const sanWai=models.get('san-wai-landsd.glb').scene;
 removeLandsDFeatures(sanWai,landsdRemovedBuildingIds);
 removeLandsDTransportConflicts(sanWai,transportClash,excluded);
 await breathe();
 const terrainPlan=cityTerrainPlan(districts,westTerrain,phase2);
 await breathe();
 const terrainGeometry=cachedCityTerrain(cityGround,furniture.network);
 await breathe();
 const beforeEnv=new Set(scene.children);environment=await inSlices(environmentStages(scene,streetKit,{occupied:occupiedBy([...lots,...plotLand]),furniture,districtAt,lazyNight:true,sanWai,naiWaiPhoto,
  villageAllowed:(x,z,r)=>!inHskVillageReplacement(x,z,r),
  drawBackdropHills:false,buildingAllowed:poly=>!conflictsWithLandsDInfrastructure(poly)&&!transportClash(poly),...terrainPlan,terrainGeometry,backdropCutouts:[...terrainPlan.terrainCutouts,...westTerrain.bounds],sceneryAllowed:clearScenery,crossingAllowed,...(phase2?{extension:true,streetClearance:phase2StreetClearance}:{})}));const envRoots=scene.children.filter(c=>!beforeEnv.has(c));const greenBins=addGreenBins({scene,items:furniture.items,loader,modelUrl:modelUrl('green-bin.glb')}),furnitureModelsGroup=await loadFurnitureModels(furniture,{loader,url:src=>import.meta.env.BASE_URL+'street/models/'+src});scene.add(furnitureModelsGroup);loadingScreen.update(2,'Loading surroundings');await nextLoadingFrame();
 startupStage('build streets and terrain');
 await breathe();
 const underpass=buildD6Underpass(allCityBlocks.roads,renderedGround,environment.materials);scene.add(underpass);freezeStatic(underpass);
 await breathe();
 const villageModel=models.get(HSK_VILLAGES_ASSET).scene;
 removeLandsDTransportConflicts(villageModel,transportClash,excluded);
 await breathe();
 const {root:villages,blocked:villageBlocked}=buildHskVillages(villageModel,{streetMask:drawn,ground:grade});
 await breathe();
 for(const id of villageBlocked)excluded.add(id);
 await breathe();
 scene.add(villages);
 freezeStatic(villages);
 await breathe();
 const frontageClear=villageFrontageClear(cityBlocks);
 await breathe();
 villageHouses=villageHouseLibrary(models.get('village-houses.glb').scene);
 await breathe();
 const lotGroup=await buildLots(lots.filter(l=>!kitLot(l)&&!authoredTowers(l)&&!l.phase2Development),{kit:streetKit,phase2Development,villageHouses,villageRoads:villageRoadLayout(cityBlocks.roads,drawn),villageFrontageClear:(x,z,r)=>!inHskVillageReplacement(x,z,r)&&frontageClear(x,z,r),ground:grade,footprintAllowed:poly=>!railClash(poly)&&!drawn.reachesStreet(poly,2),allowed:(x,z,r)=>clearScenery(x,z,r)&&sceneryClear(x,z,r)&&!drawn.buildingBlocked(x,z,r)&&offRail(x,z,r),allowedKept:(x,z,r)=>clearScenery(x,z,r)&&sceneryClear(x,z,r),allowedLow:(x,z,r)=>clearScenery(x,z,r)&&sceneryClear(x,z,r,true)&&!drawn.blocked(x,z,r),modelUrl:src=>import.meta.env.BASE_URL+'lots/models/'+src});scene.add(lotGroup);
 startupStage('build village and lot geometry');
 // City rebuild: residential, commercial, mixed-use, industrial, enterprise-park and village lots from the sandbox modern kit.
 const kitSites=cityBlocks.map(p=>({id:p.id,shellOnly:corridorWorld&&driveDistance(...p.c,Math.hypot(p.w,p.d)*.5)>215,poly:p.poly.map(([x,z])=>({x,z})),edges:p.roles.map(role=>({role})),yaw:p.yaw,y:p.y-.15,modern:p.type,seed:p.seed}));// kit ground floor (y 0.15) on the plinth
 driveStats.shells=kitSites.filter(p=>p.shellOnly).length;
 await breathe();
 kitCity=renderModernBuildings(kitSites,{near:LITE?-1e9:mobile?180:200,staticCity:true});scene.add(kitCity);await kitCity.userData.ready;
 // Every plot stands on a paved plinth flush with its street's footway, with a forecourt out to the footway (blocks.js
 // plotPaving): hardscape runs unbroken from the kerb to the building, and no building stands in grass.
 let plotPavingMesh=null;{const {pos,idx}=plotPaving(cityBlocks,[...cityBlocks.roads,...corridorFrontage.edges]),geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  plotPavingMesh=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xb9b3a4,roughness:.95,side:T.DoubleSide}));plotPavingMesh.name='Plot paving';plotPavingMesh.receiveShadow=true;scene.add(plotPavingMesh);
  const pavedHeight=surfaceSampler([plotPavingMesh]);setLotSampler((x,z)=>pavedHeight(x,z)??lotGroup.userData.villageHeight(x,z));}
 await breathe();
 let planOverlay=null;
 // The City plan overlay (parcels, footprints, paving) stays available for checking at ?debug=city; the ⚙ Graphics button took its place.
 if(new URLSearchParams(location.search).get('debug')==='city'){const warnings=cityDiagnostics(lots,furniture);planOverlay=cityOverlay(lots,lotGroup.userData.cityPlan,renderedGround);scene.add(planOverlay);if(warnings.length)console.warn('City plan:\n'+warnings.join('\n'));}
 await breathe();
 await breathe();
 environment.nightMaterials.push(...lotNightMaterials());renderer.localClippingEnabled=true;railway=createRailway(scene,models.get('tuen-ma-train.glb').scene);
 await breathe();
 const advertAnisotropy=Math.min(mobile?2:8,renderer.capabilities.getMaxAnisotropy());
 await breathe();
 const buildingAdvertsPromise=addBuildingAdverts(scene,asset,advertAnisotropy);
 await breathe();
 const stationAdverts=[];
 await breathe();
 for(const st of BASE_STOPS){loadingScreen.update(3+loaded,'Loading station',loaded);await nextLoadingFrame();const g=models.get(`station-${st.id}.glb`);const root=g.scene,stationY=sample(st.s).y;root.updateMatrixWorld(true);root.traverse(n=>{if(!n.isMesh)return;const transform=n.matrixWorld.clone(),inverse=transform.clone().invert(),positions=n.geometry.attributes.position,v=new T.Vector3();for(let i=0;i<positions.count;i++){v.fromBufferAttribute(positions,i).applyMatrix4(transform);v.y+=profileHeight(toChainage(st.s-v.z))-DATUM-stationY;v.applyMatrix4(inverse);positions.setXYZ(i,v.x,v.y,v.z);}positions.needsUpdate=true;n.geometry.computeVertexNormals();n.geometry.computeBoundingSphere();});root.position.copy(point(st.s));root.rotation.y=sample(st.s).heading;root.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true;if(/_tile$/.test(n.name)){n.material=n.material.clone();n.material.color.set(0xffffff);n.material.map=[environment.materials.walkGrey.map,environment.materials.walkBuff.map,environment.materials.walk.map][Number(st.id.slice(1))%3];n.material.roughness=.97;const p=n.geometry.attributes.position,uv=[];n.updateWorldMatrix(true,false);for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld);uv.push(v.x/5,v.z/5);}n.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));}if(/_platform_.*_light$/.test(n.name))n.visible=false;}});for(const platform of st.platforms){
  // Hangs clear of the roof underside (as low as 3.11 m on the pitched A3–A7 roofs) and follows the same gradient as the roof, so it never pokes through.
  const geo=new T.BoxGeometry(.18,.05,72,1,1,36).translate(-platform.side*(7.05+st.width*.5),3.0+PLATFORM_RISE,-platform.centerOffset),p=geo.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+sample(st.s-p.getZ(i)).y-sample(st.s).y);
  const strip=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xfff1dd}));strip.name='Station canopy LED';strip.visible=false;root.add(strip);}arrivalBoards.push(...addArrivalScreens(root,st,s=>sample(s).y));stationAdverts.push(addStationAdverts(root,st,manifest.stations.find(m=>m.id===st.id).platforms,asset(`adverts/${st.id}.webp`),advertAnisotropy,s=>sample(s).y));scene.add(root);stations.push({root,s:st.s});loadingScreen.update(3+(++loaded),'Loading station',loaded);
 }
 await breathe();
 if(phase2){
  const neighbours=TSW_NEIGHBOURS.map(tile=>({...tile,source:models.get(tile.asset).scene}));
  await breathe();
  const core=models.get('chung-fu.glb').scene;
  for(const source of [core,...neighbours.map(tile=>tile.source)])removeLandsDFeatures(source,supersededFeatures);
  await breathe();
  const chungFu=buildChungFuTile(core,mobile?2:6,neighbours);
  await breathe();
  removeLandsDTransportConflicts(chungFu.root,transportClash,excluded);
  await breathe();
  chungFu.gradeLand(cutRoads);
  await breathe();
  scene.add(buildShekPoChannel(allCityBlocks.roads,environment.materials));
  const tinWahRoad=markedRoads.find(({r})=>r.tinWahApproach);
  await breathe();
  extensionWorld=buildPhase2World(scene,{chungFu,districts,tinWahRoad,materials:environment.materials,
   returnLink:phase2ReturnLink,streetAt:drawn.onStreet,roadGrade:environment.roadGrade});
  await breathe();
  extensionStations=buildPhase2Stations({
   stops:PHASE2_STOPS,sample:st=>(st.id==='A9'?PHASE2_A9_LOOP:PHASE2_MAIN).sample(st.s),
   terrainHeight:(x,z)=>extensionWorld.groundAt(x,z,-Infinity)??phase2GroundGrade(x,z,renderedGround(x,z)-.24),
  });
  await breathe();
  scene.add(extensionStations.root);
  await breathe();
  extensionStations.shelterRain(rainEffect.material);
  for(const st of extensionSpawns){
   const root=extensionStations.root.children.find(root=>root.userData.station===st.id||root.name.startsWith(st.id));
   stations.push({root,s:st.s,extension:true});arrivalBoards.push(...addArrivalScreens(root,st,s=>sample(s).y));loadingScreen.update(3+(++loaded),'Loading station',loaded);
  }
 }
 await breathe();
 if(!corridorWorld){
  route10=buildRoute10Carriageways(infrastructure,environment.materials);
  await breathe();
  scene.add(route10.root);
  freezeStatic(route10.root);
  const groundMeshes=[];
  scene.traverse(mesh=>{if(mesh.isMesh&&mesh.userData.cityTerrain)groundMeshes.push(mesh);});
  const highwayGround=surfaceSampler(groundMeshes);
  scene.userData.groundedHighwayPiers=seatRoute10Piers(infrastructure,(x,z)=>
   highwayGround(x,z)??cutRoads(x,z,renderedGround(x,z)-.24));
 }
 await breathe();
 scene.userData.landsdExcluded=[...excluded];
 applySatelliteImagery(satelliteVisible,scene);
 setExtensionGround((x,z,hint,y)=>{
   const highway=Number.isFinite(y)?route10?.height(x,z):null;
   if(highway!=null&&Math.abs(highway-y)<2.2)return {s:project(x,z,hint),lat:0,y:highway};
   const district=districts.find(d=>d.contains(x,z));
   if(!phase2||hint<BASE_LENGTH-20&&!inTinShuiWaiStrip(x,z)){
    if(!district||onD1(x,z))return null;
    const s=project(x,z,hint),p=sample(s),lat=(x-p.x)*p.lx+(z-p.z)*p.lz;
    if(district.bounds===A8_LANDSD_BOUNDS&&Math.abs(lat)<roadSection(s).right+.3&&s<BASE_LENGTH-4
     &&(!Number.isFinite(y)||p.y<=y+.8))return null;
    const height=district.height(x,z),street=streetHeight(x,z);
    const level=street!==null&&(!Number.isFinite(y)||street<=y+.6)?street:height;
    return level===null?null:{s,lat,y:level};
   }
   const s=project(x,z,hint),p=sample(s),lat=(x-p.x)*p.lx+(z-p.z)*p.lz;
   const access=extensionStations.groundAt?.(x,z,y);
   if(access!=null)return {s,lat,y:access};
   const st=extensionSpawns.find(st=>Math.abs(s-st.s)<=st.footprintLength/2);
   if(st&&(!Number.isFinite(y)||p.y-y<1.8)){
    const off=Math.abs(lat),edge=st.platformEdge;
    if(st.id!=='A10'&&off>=edge-.06&&off<=edge+st.width)return {s,lat,y:p.y+.32};
   }
   const height=extensionWorld.groundAt(x,z,y),street=streetHeight(x,z);
   if(!inTinShuiWaiStrip(x,z)&&street!==null&&(!Number.isFinite(y)||street<=y+.6)&&(height===null||street>height))return {s,lat,y:street};
   return height===null?null:{s,lat,y:height};
 },crossingAllowed);
 installDirectionSigns(scene,environment,kitCity,lotGroup);
 await breathe();
 vehicle=setupTram();
 await Promise.all([buildingAdvertsPromise,...stationAdverts]);loadingScreen.update(4+STOPS.length,'Preparing service',STOPS.length);await nextLoadingFrame();
 await breathe();
 for(let i=0;i<17;i++){await breathe();const dir=i%2?-1:1;ai.push({...setupTram(true),dir,homeDir:dir,active:false});}
 // Five stabled ARTs in their painted bays (src/depot.js); sections 10.6 m apart behind the bay's front end.
 PARKED_BAYS.forEach((bay,n)=>{const parked=setupTram(true);parked.isDepot=true;parked.sections.forEach((g,i)=>{const back=6.1+i*SPACING;g.position.set(bay.front.x-bay.dir.x*back,DEPOT_Y+.08,bay.front.z-bay.dir.z*back);g.rotation.y=Math.atan2(-bay.dir.x,-bay.dir.z);/* model nose is local −z, as sample().heading */g.name='depot-vehicle-'+(n+1)+'-section-'+i;});depotVehicles.push(parked);});
 makeSignals();await breathe();makeTraffic();await breathe();makeStreetLife();await breathe();riders=createRiders({make:i=>{const g=streetModel('pedestrian_'+(i*7+2)%PEDESTRIAN_COUNT);g.name='saloon-rider';const shadow=g.getObjectByName('contact shadow');if(shadow)shadow.visible=false;return skipWhenHidden(g);},pose:posePedestrian});makeScooters();makeStopMarkers();await breathe();makeAvatar();
 await breathe();
 for(const r of envRoots)freezeStatic(r);
 await breathe();
 if(extensionWorld)freezeStatic(extensionWorld.root);
 await breathe();
 if(extensionStations)freezeStatic(extensionStations.root);
 freezeStatic(lotGroup);if(planOverlay)freezeStatic(planOverlay);
 await breathe();
 for(const h of [...environment.citySignals,...environment.signals])if(!h.sharedPole)freezeStatic(h.group);
 await breathe();
 for(const st of stations)freezeStatic(st.root);
 freezeStatic(kitCity);freezeStatic(plotPavingMesh);freezeStatic(furnitureModelsGroup);
 await breathe();
 for(const r of greenBins)freezeStatic(r);
 await breathe();
 for(const a of depotVehicles)for(const g of a.sections)freezeStatic(g);
 await breathe();
 if(railway?.root){const movingRail=new Set([...railway.trains.map(t=>t.group),...railway.viaductLights.flatMap(l=>[l,l.target])]);railway.root.updateMatrixWorld(true);railway.root.matrixAutoUpdate=false;for(const child of railway.root.children)if(!movingRail.has(child))freezeStatic(child);}
 await breathe();
 for(const a of ai)for(const g of a.sections)skipWhenHidden(g);
 await breathe();
 for(const t of [vehicle,...ai])for(const it of t?.interiors||[])skipWhenHidden(it.node);
 await breathe();
 for(const a of [...traffic,...cityWalkers,...walkerObjects,...sitters,...crossers,...cyclists,...plazaPeople,...joggers,...scooters,...bikes])skipWhenHidden(a.group);
 await breathe();
 if(player.group)skipWhenHidden(player.group);
 await breathe();
 const footways=[];scene.traverse(mesh=>{if(mesh.userData.corridorPaving)footways.push(mesh);});
 await breathe();
 corridorFootway=surfaceSampler(footways);
 await breathe();
 streetBlocked=streetObstacles(environment.fences,[...colliders,...environment.drivePosts,...environment.signals.filter(s=>!s.sharedPole).map(s=>s.group.position)]);
 await breathe();
 if(corridorWorld){
  await breathe();
  driveStats.removedBuildings=trimSurvey(scene,driveDistance);
  if(unseen.meshes.length){// the same for static meshes, by name and place
   const keys=new Set(unseen.meshes),box=new T.Box3(),c=new T.Vector3(),drop=[];
   scene.updateMatrixWorld(true);
   scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||o.matrixAutoUpdate)return;
    if(o.isInstancedMesh){o.computeBoundingBox();box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}else box.setFromObject(o);
    box.getCenter(c);if(keys.has([o.name,Math.round(c.x),Math.round(c.z)].join('|')))drop.push(o);});
   for(const o of drop)o.removeFromParent();driveStats.unseen=drop.length;
  }
  // Planting: every older tree is redrawn as a leaf tree, then the verges, reserves and open spaces are planted.
  const older=harvestTrees(scene),fields=['x','y','z','h','r'],pack=list=>Float64Array.from(list.flatMap(t=>[...fields.map(k=>t[k]),t.shrub?-2:t.kind??-1]));// last: species, −1 any, −2 a shrub
  await breathe();
  const planted=baked('planting',()=>{
  const footprints=[...cityBlocks.map(p=>p.poly),...(lotGroup.userData.cityPlan||[]).flatMap(l=>l.footprints)],survey=new T.Box3();
  scene.traverse(o=>{if(!o.isMesh||!['building','tower','midrise','lowrise','podium','bridge','footbridge'].includes(o.userData.category))return;
   const boxes=o.userData.features?.filter(f=>f.bounds).map(f=>[f.bounds.slice(0,3),f.bounds.slice(3)])??[];
   for(const [a,b] of boxes.length?boxes:[[null]]){if(a){survey.min.fromArray(a);survey.max.fromArray(b);survey.applyMatrix4(o.matrixWorld);}else survey.setFromObject(o);
    const {min:p,max:q}=survey;if(q.x-p.x<160&&q.z-p.z<160)footprints.push([[p.x,p.z],[q.x,p.z],[q.x,q.z],[p.x,q.z]]);}});
  const line=Array.from({length:Math.ceil(LENGTH/16)},(_,i)=>sample(i*16));
  // Past A9 the roads and paths are Phase 2's own meshes, which the checks below do not know: nothing may stand on one.
  const paved=[],ray=new T.Raycaster(),from=new T.Vector3(),down=new T.Vector3(0,-1,0);ray.far=2.4;
  scene.traverse(o=>{if(o.isMesh&&/^Tin (Ying|Wah) Road .*(carriageway|footway|footpath|kerb|paving|markings)/.test(o.name))paved.push(o);});
  const offPaving=t=>{if(!inTinShuiWaiStrip(t.x,t.z))return true;const e=t.shrub?t.r:t.kind===0?t.r*.5:.8;// a banyan stands on its hanging roots too
   return ![[0,0],[e,0],[-e,0],[0,e],[0,-e]].some(([x,z])=>{ray.set(from.set(t.x+x,t.y+1.2,t.z+z),down);return ray.intersectObjects(paved,false).length;});};
  return pack([...older,...corridorPlanting({edges:corridorFrontage.edges,line,stations:STOPS.map(st=>st.s),footprints,
   blocked:(x,z,r)=>drawn.blocked(x,z,r)||!offRail(x,z,r)||driveDistance(x,z)<4+r||(inTinShuiWaiStrip(x,z)?inChungFuChannel(x,z):!phase2Clear(x,z,r)||!sceneryClear(x,z,r,true)||!landsdInfrastructureClear(x,z,r)),
   ground:(x,z)=>inTinShuiWaiStrip(x,z)?extensionWorld.groundAt(x,z,-Infinity)??NaN:planGround(x,z)})].filter(offPaving));
  });
  await breathe();
  const items=Array.from({length:planted.length/6},(_,i)=>{const k=planted[i*6+5],t={shrub:k===-2};if(k>=0)t.kind=k;fields.forEach((k,j)=>t[k]=planted[i*6+j]);return t;});
  // The A2 square's own trees and hedges (a2-square-life.js); phones draw every other shrub, a little wider.
  {let n=0;for(const t of environment.squareLife.planting)if(!t.shrub||!mobile||n++%2===0)items.push(t.shrub&&mobile?{...t,r:t.r*1.3}:t);}
  await breathe();
  const surfaces=environment.materials,plan=baked('ground plan',()=>{scene.updateMatrixWorld(true);return computeGroundPlan({scene,line:Array.from({length:Math.ceil(LENGTH/4)},(_,i)=>sample(i*4)),ground:(s=>{s.delete(environment.squareLife.turf);return s;})(groundMaterials(scene,surfaces)),slab:plotPavingMesh,trees:items.filter(t=>!t.shrub),plots:cityBlocks});});
  await breathe();
  loadPlan(plan);scene.add(createGroundCover(plan));
  for(let i=0;i<plan.shrubs.length;i+=mobile?18:6){const [x,y,z,h,r,kind]=plan.shrubs.subarray(i,i+6);items.push({x,y,z,h,r,kind,shrub:true});}
  driveStats.beds=plan.shrubs.length/6;
  await breathe();
  leafTrees=createLeafTrees(items,featureTrees);scene.add(leafTrees.root);driveStats.planting=leafTrees.count;
  await breathe();
  if(!mobile){const at=sample(STOPS[TRIAL_STOP].s),line=Array.from({length:161},(_,i)=>sample(STOPS[TRIAL_STOP].s-160+i*2)),ground=environment.materials;
   lawn=createLawn(baked('lawn',()=>{scene.updateMatrixWorld(true);return lawnPatches(scene,m=>m===ground.grass||m===ground.terrain,at,(x,z)=>groundPlanned(plan,x,z)?99:Math.min(...line.map(q=>Math.hypot(q.x-x,q.z-z))));}));scene.add(lawn.root);driveStats.lawn=lawn.patches;}
  await breathe();
  paintSurvey(scene);
  scene.userData.driveStats=driveStats;
  const mats=environment.materials;
  await breathe();
  const aggregate=finishDrive(scene,mats,vehicle,{length:LENGTH,sample,laneOffset,roadSection});
  await breathe();
  paveForecourt(plotPavingMesh.material,aggregate);surveyGround(scene,new T.Color(0x55663c),aggregate);// the average of the line's own grass texture
  await breathe();
  corridorWeather=installCorridorSurfaces(mats,[routeMap,rampMap],aggregate);
  await breathe();
  reflectRoad=roadReflections(scene,renderer,camera,mats);installWetTrial(mats,aggregate);
 }
 await breathe();
 facadeLighting=lightWindows(scene);
 await breathe();
 if(corridorWorld&&!captureWorld)joinStill(scene);
 await breathe();
 if(corridorWorld&&!captureWorld){// what cannot be seen from the tram's routes is not drawn
  const skip=new Set([sky,atmosphere.night,atmosphere.clouds,rainEffect,...environment.groups,leafTrees?.root,lawn?.root]);// the sky goes with the camera; one sees between leaves
  const seen=baked('seen from the line',()=>{
   if(!startupParams.has('bake'))return null;
   const route=(length,sample)=>({length,at:s=>{const q=sample(s);return {...q,y:q.y??renderedGround(q.x,q.z)};}}),branch=c=>{const L=c.getLength();return route(L,s=>{const q=c.getPointAt(Math.min(1,s/L)),t=c.getTangentAt(Math.min(1,s/L));return {x:q.x,z:q.z,tx:t.x,tz:t.z};});};
   return surveySeen(renderer,scene,skip,kitCity,[route(LENGTH,sample),route(LOOP.length,s=>LOOP.sample(s)),route(TIN_YING_RAMP.length,s=>TIN_YING_RAMP.sample(s)),branch(depotCurve),branch(depotInner)]);});
  sight=createSight(scene,skip,kitCity,seen);kitCity.userData.quicken?.(renderer);
  // Things that move, and fittings with their own updates, go by the ground they stand on and by how far they can be made out.
  const under=(o,skip)=>{const l=[];o.traverse(m=>{if(m.isMesh&&!skip?.has(m))l.push(m);});return l;};
  const show=list=>{const masks=new Map();return on=>{for(const m of list())if(on)m.layers.mask=masks.get(m)??m.layers.mask;else{masks.set(m,m.layers.mask);m.layers.mask=UNSEEN;}};};
  const watch=(o,radius,limit,at=()=>o.position,list=()=>under(o))=>sight?.watch({at,radius,limit,show:show(list)});
  for(const t of railway.trains)for(const {root,bogies} of t.cars){const at=()=>root.position,gear=new Set(bogies.flatMap(b=>under(b))),body=under(root,gear);watch(root,13,250,at,()=>gear);watch(root,13,1500,at,()=>body);}
  for(const a of traffic)if(a.group)watch(a.group,6,mobile?450:700);
  const middle=new T.Box3();scene.updateMatrixWorld(true);
  scene.traverse(m=>{
   if(m.isInstancedMesh&&/^(parked |ramp (trucks|wheels))/.test(m.name)&&m.boundingSphere)watch(m,m.boundingSphere.radius,mobile?600:900,()=>m.boundingSphere.center);
   else if(m.isMesh&&!m.isSkinnedMesh&&/^(Station adverts|Billboard|Arrival screen|Lift door|Fence banner)/.test(m.name)){const s=middle.setFromObject(m).getBoundingSphere(new T.Sphere());if(s.radius<60)watch(m,s.radius,700,()=>s.center);}
  });
 }
 await breathe();
 collectSolids(scene,[sky,rainEffect,player.group,...[...walkerObjects,...crossers,...plazaPeople,...joggers,...cyclists,...bikes,...scooters,...cityWalkers,...dogs,...cats()].map(a=>a.group),...dogs.map(d=>d.leash)]);resetStreetLife();state.s=stopTarget(STOPS[1]);state.lat=5.4;poseTram(vehicle,state.s,state.lat);environment.update(state.s);weather();tuneShadows();
 startupStage('build stations, vehicles and service');
 // Render the title's actual camera view behind the film, including its first shader compilation. Someone who has already
 // chosen Begin is waiting on the loader and goes straight on.
 let waiting=state.screen;state.screen='menu';if(LITE)halvePictures(scene);
 const shaders=atmosphere.precompile(()=>draw(performance.now()));state.screen=waiting;await shaders;if(corridorWorld&&!mobile&&!atmosphere.cinematic)atmosphere.warmCorners();startupStage('compile shaders');if(corridorWorld)markStreet(scene);const lighter=startupParams.has('bake')?await recordShapes(scene):null,outlines=baked('lite shapes',()=>lighter);
 // The full version gets the same savings where they do not show: gentler limits, and the tram and stations as they were made.
 lighterShapes(scene,outlines,LITE?undefined:/^section_|^kit_|platform|station|^A\d/i);copies=nearCopies(scene,LITE?undefined:fullReach);mirrorView(scene,vehicle.sections,!LITE);tallShadows(scene,LITE?2.4:1);farDetail=detailCull(scene,true,sight,LITE?liteReach:mobile?undefined:fullReach,LITE?things=>{joinedPlain=joinPlain(things,copies,liteReach);blockGlow(dark(state.condition),new Set(stations.slice(0,BASE_STOPS.length).map(s=>s.root)));}:null);
 waiting=state.screen;state.screen='menu';
 frame(performance.now());
 state.screen=waiting;
 startupStage('render the menu');
 if(startupParams.has('bake'))window.__bake=takeRecording();
 restHidden(scene);if(LITE)shortWalk(renderer,scene);
 ready=true;
 finishWorld();
 if(waiting==='menu')loadingScreen.finish();
 $('#film').classList.add('done');setTimeout(()=>$('#film').remove(),900);
 // A saved town or passenger link now opens the same drive, preserving the selected weather.
 if(!captureWorld){
  const url=new URL(location.href),launch=url.searchParams.get('launch');
  const condition=url.searchParams.get('condition');
  if([...$('#condition').options].some(o=>o.value===condition))$('#condition').value=condition;
  for(const key of ['world','launch','condition','spawn-location','start-vehicle'])url.searchParams.delete(key);
  if(url.href!==location.href)history.replaceState(null,'',url);
  syncOptions();
  if(launch&&state.screen==='menu')requestAnimationFrame(()=>startJourney());
 }
 const siteQuery=startupParams.get('inspectSite');
 if(siteQuery){
  const point=siteQuery.split(',').map(Number);
  if(point.length===3&&point.every(Number.isFinite)&&Math.abs(point[0])<5000&&Math.abs(point[1])<5000){
   const [x,z]=point,d=Math.max(45,Math.min(155,point[2])),s=project(x,z+d);
   reset('free');Object.assign(state,{mode:'free',avatar:'drive',freeWalk:false,freeX:x,freeZ:z+d,freeS:s,freeY:renderedGround(x,z)+d*1.25,freeHeading:0});
   document.body.dataset.mode='free';Object.assign(orbit,{yaw:0,pitch:-Math.atan(1.25)});environment.update(s);shadowForce=true;
  }
 }
 if(import.meta.env.DEV&&startupParams.has('landsdCapture')){
  import('./landsd-review/capture.js').then(m=>m.captureReviewGame({
   scene,kitCity,lotGroup,envRoots,stations,extensionWorld,paving:plotPavingMesh,materials:environment.materials
  })).then(buffer=>{
   const link=document.createElement('a');
   link.download='sgmts-city.glb';link.href=URL.createObjectURL(new Blob([buffer],{type:'model/gltf-binary'}));link.click();
   setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  }).catch(error=>{window.landsdCaptureError=error.message;console.error(error);});
 }
 if(startupParams.has('ozpCapture')){
  import('./comparison/capture.js').then(m=>m.captureComparison({scene,lots,environment,lotGroup,kitCity,stations,roads:cityBlocks.roads})).then(data=>{
   window.ozpComparison=data;
   if(parent!==window)parent.postMessage({type:'sgmts-ozp-capture',data},location.origin);
  }).catch(error=>{window.ozpCaptureError=error.message;if(parent!==window)parent.postMessage({type:'sgmts-ozp-capture',error:error.message},location.origin);});
 }
 $('#load').classList.add('hidden');
 const details=[
  ...people.flatMap((file,i)=>starterCast(i)?[]:[{file,install:source=>installColleague(i,source)}]),
  ...TRIPO_PETS.map(spec=>({file:petFile(spec.file),install:source=>addPetSpecies(spec,source)})),
  {file:'characters/tripo/schoolboy-white-uniform-blue-backpack-walk.glb',install:source=>makeStationChild(source,'Boy')},
  {file:'characters/tripo/schoolgirl-blue-uniform-walk.glb',install:source=>makeStationChild(source,'Girl')}
 ];
 requestAnimationFrame(()=>streamSceneDetails(details,file=>loader.loadAsync(modelUrl(file))));
 }catch(error){failLoading(error);}}

// ponytail: phone GPU budget. People (contact blob under each) and instanced beds (trees, railings, ramp trucks) stop casting into the shadow pass,
// and the shadow map refreshes every other frame. Phones and slow devices also shed resolution: the governor lowers the pixel ratio while frames stay slow.
if(mobile)autoFullscreen(()=>toast('Tip · Share ▸ Add to Home Screen for full screen · 加到主畫面可全螢幕',7));
// Only what stands tall throws a shadow. Rails, sleepers and wires are long, not tall.
function tallShadows(scene,least){const box=new T.Box3();scene.traverse(m=>{if(!m.isMesh||!m.castShadow||m.matrixAutoUpdate)return;if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);if(box.max.y-box.min.y<least||/rail(?!ing)|sleeper|wire|kerb|hedge/i.test(m.name))m.castShadow=false;});}
function tuneShadows(){renderer.shadowMap.autoUpdate=false;scene.traverse(n=>{if(n.isSkinnedMesh||(mobile&&n.isInstancedMesh)||/^railing plate /.test(n.name))n.castShadow=false;
 // Nothing hangs on the characters' bones, yet every view walked all 2,700 of them. Hidden, they still move their figure.
 if(n.isBone&&!n.parent?.isBone){let bare=true;n.traverse(k=>{if(!k.isBone)bare=false;});if(bare)n.visible=false;}});}
// Apply the governor's verdict: pixel ratio, then scenery distance and shadows as it sheds load.
function applyGovernor(){
 if(gfx.settings.scale==='auto'&&renderer.getPixelRatio()!==governor.ratio){
  renderer.setPixelRatio(governor.ratio);atmosphere.setSize(innerWidth,innerHeight);
 }
 const keep=1-.15*governor.shed;setSceneryScale(keep);setGraphics(atmosphere.cinematic);governor.suspend(1);}
let lastNow=0,lastAsk=0;
document.addEventListener('visibilitychange',()=>{last=lastNow=performance.now();governor.suspend();pace?.hitch(2);if(document.hidden)keys.clear();});
// A phone's screen asks for 120 pictures a second. Drawing them all only heats it until it slows itself down: every second one is enough.
function frame(now){if(pace){pace.refresh(now-lastAsk);lastAsk=now;}if(pace?!pace.due(now-last):mobile&&now-last<10.5){requestAnimationFrame(frame);return;}if(document.hidden){requestAnimationFrame(frame);return;}if(state.screen==='loading'){if(ready)requestAnimationFrame(frame);return;}renderer.info.reset();const t0=performance.now();draw(now);lastCpu=performance.now()-t0;const i=renderer.info;
 gfx.frame(now-lastNow,lastCpu,{calls:i.render.calls,triangles:i.render.triangles,width:renderer.domElement.width,height:renderer.domElement.height,ratio:renderer.getPixelRatio(),geometries:i.memory.geometries,textures:i.memory.textures,govRatio:governor.ratio,shed:governor.shed});lastNow=now;requestAnimationFrame(frame);}
function draw(now){
 const rawFrame=now-last,autoScale=gfx.settings.scale==='auto';
 if(state.screen==='driving'&&(autoScale||gfx.settings.far==='auto')){
  if(pace?.tick(rawFrame,rawFrame/1000,governor.shed===3)){governor=newGovernor(pace.ms);applyGovernor();}
  else if((!pace||pace.settled)&&governor.tick(rawFrame,lastCpu,rawFrame/1000,autoScale))applyGovernor();
 }else{governor.suspend(1);pace?.hitch(2);}
 const dt=clamp(rawFrame/1000,.001,.05);last=now;elapsed+=dt;
 const simDt=dt*(window.__sgmts?.simulationRate??1)*ffRate;
 if(state.screen==='driving'){if(ffRate>1){const why=ffBlock();if(why){ffRate=1;toast('Fast-forward off · '+why);}}let rest=simDt;while(rest>0){let d=Math.min(rest,mobile?1/30:1/60);if(state.avatar==='drive')update(d);else{const held=[...keys];keys.clear();update(d);held.forEach(k=>keys.add(k));}actors(d,{cosmetic:rest<=d+1e-9,simDt});if(state.avatar!=='drive')updateAvatar(d);rest-=d;}updateRiders(simDt);if(state.frameTimes.length<90000)state.frameTimes.push(rawFrame);else state.frameTimes[state.frames%90000]=rawFrame;state.frames++;}
 if(state.screen==='menu'){state.time+=dt;actors(dt);poseTram(vehicle,state.s,state.lat);}
 updateScooters(state.screen==='driving'||state.screen==='menu'?dt:0);distinctPeople();
 if(state.screen==='driving'||state.screen==='menu'){const foot=state.avatar==='foot'&&!player.sit&&state.screen==='driving';walkPeak=Math.max(player.v,walkPeak*.85);
  solid.update(dt,foot?{x:player.x,z:player.z,speed:walkPeak}:null);chatter(dt);if(keys.has('KeyH')&&!hornHeld){hornHeld=true;hornReaction();}else if(!keys.has('KeyH'))hornHeld=false;}
 bubbles.update(dt);
 showDestination(vehicle,travelDirection()===1);for(const a of ai)if(a.active)showDestination(a,a.dir===1);
 const subjectS=state.mode==='turnback'?0:viewS();
 updateStationVisibility(subjectS);extensionStations?.animateEscalator(now*.001);for(const b of bikes){
  const range=mobile?160:240;
  b.group.visible=b===player.bike||Math.abs(b.s-subjectS)<range&&b.group.position.distanceToSquared(camera.position)<range*range;
 }
 if(state.mode!=='control'||state.screen==='menu')aim(dt);
 const autoFar=captureWorld?3500:6000;// the whole city, always: a nearer limit, or one that moves with the load, slices towers into view
 const far=gfx.settings.far==='auto'?autoFar:gfx.settings.far;
 if(camera.far!==far){camera.far=far;camera.updateProjectionMatrix();}
 setView(renderer,camera);environment.update(subjectS,elapsed,camera.position);copies?.update(camera.position);farDetail?.(camera.position,1-.15*governor.shed,raining(state.condition)?600:1900);if(kitCity?.userData.lod)kitCity.userData.lod.near=LITE?-1e9/* painted walls only: nothing to pop in */:(mobile?180:200)*(raining(state.condition)?.7:1);// rain hides sooner
 breeze.value=elapsed*1.1;leafTrees?.update(camera);lawn?.update(camera);atmosphere.corners=governor.shed>1?0:FX.uFx.value.w*trialAt(camera.position.x,camera.position.z);
 railway.update(state.time,camera);const worldSoundLevel=state.screen==='driving'?1:state.screen==='menu'?.3:0;audio.updateRailwaySound(railway.trains,camera,worldSoundLevel,dt);
 if(state.screen==='driving'&&!LITE)westernTerrain.update(camera.position.x,camera.position.z,now);
 {const cam=camera.position,dist=o=>o?cam.distanceTo(o):1e9,pos=a=>a.group?.visible===false?null:a.group?.position||a.sections?.[0].position;
  const driving=state.screen==='driving'&&state.mode!=='free'&&state.avatar==='drive';
  audio.setDrive(driving?Math.abs(state.v)*3.6:0,driving&&(keys.has('KeyW')||keys.has('ArrowUp')||keys.has('KeyF')||state.cruise),driving&&!state.park);
  const c=playerCar,atWheel=state.screen==='driving'&&state.avatar==='car';
  if(atWheel){reflectCar??=carReflections(renderer,scene);reflectCar(c.group,Math.abs(c.v)>.5,now);}
  const direction=camera.getWorldDirection(townLook);
  const listener=atWheel?{x:cam.x,y:cam.y,z:cam.z,fx:direction.x,fy:direction.y,fz:direction.z}:null;
  audio.setRoadDrive({active:atWheel,vehicle:c.id,speed:c.v,steer:c.steer,throttle:c.input?.throttle??0,boost:c.input?.boost,handbrake:c.input?.brake,bumps:c.bumps??0,
   listener,traffic:atWheel?cityTraffic.cars.filter(o=>o.piece).map(o=>({ref:o.id,kind:o.kind,x:o.x,y:o.y,z:o.z,v:o.v})):[],
   weather:raining(state.condition)?'rain':'clear',night:dark(state.condition),distance:c.group?cam.distanceTo(c.group.position):8});
  audio.updateWorldSound({people:[...walkerObjects,...crossers,...plazaPeople,...cyclists,...scooters].map(a=>dist(pos(a))),cars:atWheel?[]:traffic.map(a=>dist(pos(a))),trams:ai.filter(a=>a.active).map(a=>dist(pos(a)))},worldSoundLevel);}lightScene();audio.updateMusic(state);if(state.screen==='driving')carRadio.refresh();if(state.screen==='menu'||state.screen==='paused'){const track=audio.musicStatus().find(t=>t.target>0),choice=state.screen==='menu'?state.menuMusic:state.gameMusic,label=state.muted?'Sound muted':track?.error?'Music unavailable · choose another track':track?.playing?'Now playing: '+track.title:choice==='off'?'Music off':state.screen==='paused'?'Music paused':'Choose music to listen';for(const id of ['music-playing','journey-music-playing'])if($('#'+id).textContent!==label)$('#'+id).textContent=label;const buttonLabel=track?.playing&&!state.muted?'♫ Music on':'♫ Play menu music';if($('#menu-music').textContent!==buttonLabel)$('#menu-music').textContent=buttonLabel;}// ponytail: hide saloon/cab detail beyond 30 m (the third-person camera sits ~40 m back); interiors are unreadable through tinted glass there.
 for(const t of [vehicle,...ai,...depotVehicles])t.lod(Math.min(...t.sections.map(g=>g.position.distanceTo(camera.position))));for(const a of depotVehicles)for(const g of a.sections)g.visible=Math.abs(subjectS-DEPOT.s)<450;if(hudTick++%5===0)hud();updateArrivalBoards();updateSaloonScreens();
 if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('#toast').classList.remove('visible');}
 const track=sample(subjectS);
 const covered=track.covered&&state.avatar==='drive'&&state.cam!==2;
 rainEffect.visible=raining(state.condition)&&!covered;
 if(rainEffect.visible){
  rainEffect.position.copy(camera.position);
  rainEffect.userData.time.value=elapsed;
 }
 atmosphere.update(dt,elapsed,renderedGround(look.x,look.z));updateCabWeather(dt);
 {vehicle.sections.forEach(g=>g.visible=!noCab());updateWheel();if(sun.castShadow&&sun.shadow.intensity){shadowTick++;// In step with what moves: a tram that has left its own shadow a picture behind crosses it, and its sunlit side blinks.
  const interval=Math.abs(state.v)>.02||sunMovedSinceShadow||ai.some(a=>a.active&&a.v>.02&&Math.abs(a.s-subjectS)<110)?1:4;if(shadowForce||shadowTick%interval===0){renderer.shadowMap.needsUpdate=true;shadowForce=false;sunMovedSinceShadow=false;}else renderer.shadowMap.needsUpdate=false;}else renderer.shadowMap.needsUpdate=false;
  corridorWeather?.track(vehicle.sections);
  if(corridorWorld)updateWet({renderer,scene,camera,s:subjectS,time:elapsed,lamps:environment.lampPositions,signals:environment.signals,sections:vehicle.sections,direct:!atmosphere.cinematic});
  const refreshFeed=feedDue(now,cockpitLive()&&atPlatform(),state.park&&Math.abs(state.v)<.01&&!state.doorTarget&&state.door===0);
  const gloss=reflectRoad&&atmosphere.cinematic&&governor.shed<2?
   (raining(state.condition)?1:dark(state.condition)?.6:0):0;
  if(!gloss)reflectRoad?.(track,elapsed,0);
  // A single main view can use Three's ordinary render path unchanged.
  if(!refreshFeed&&!gloss){atmosphere.render();keepPicture();return;}
  renderViews(scene,()=>{
   if(refreshFeed)renderFeed();
   if(gloss){
    const car=state.avatar==='car'?playerCar:null;
    const surface=car?{x:car.x,y:car.y,z:car.z,tx:-Math.sin(car.yaw),tz:-Math.cos(car.yaw),grade:Math.tan(car.ride.p)}:track;
    reflectRoad(surface,elapsed,gloss);
   }
   atmosphere.render();keepPicture();
  });
 }
}
addEventListener('resize',()=>{governor.suspend(1);renderer.setSize(innerWidth,innerHeight);atmosphere.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
setUiTheme(document.body.dataset.uiTheme);
window.__sgmts={THREE:T,lite:LITE,pace,get governor(){return governor;},get sight(){return sight;},get joinedPlain(){return joinedPlain;},view:VIEW,wet:WET,effects:setEffects,lanes:{lane:laneOffset,back:returnOffset},get leafTrees(){return leafTrees;},get lawn(){return lawn;},get riders(){return riders;},get parkingLotLife(){return parkingLotLife;},get cityTraffic(){return cityTraffic;},playerCar,get cityPeople(){return cityPeople;},get cityCats(){return cityCats;},dogs,cats,updateRiders,bubbles,solid,crowdPeople,player,fitOneLine,state,atmosphere,STOPS,LENGTH,END_STOP,sample,LOOP,renderer,scene,camera,errors,reset,action,stopTarget,dockError,get ready(){return ready;},get vehicle(){return vehicle;},get manifest(){return manifest;},get signals(){return signalObjects;},get environment(){return environment;},get railway(){return railway;},railwaySoundStatus:audio.railwaySoundStatus,get traffic(){return traffic;},get ai(){return ai;},get crossers(){return crossers;},get cyclists(){return cyclists;},actors,update,terminalStep,terminalLength,weather,lightScene,nextDispatch,get depotVehicles(){return depotVehicles;},get walkers(){return walkerObjects;},get sitters(){return sitters;},get joggers(){return joggers;},get plazaPeople(){return plazaPeople;},seats,toggleSit,player,bikes,toggleAvatar,talk,updateAvatar,orbit,keys,aim,get stations(){return stations;},CAMERAS,signalAt,JUNCTIONS,setCamera:n=>{state.cam=n;resetOrbit();firstCamera=true;shadowForce=true;},pose:()=>poseTram(vehicle,state.s,state.lat),musicStatus:audio.musicStatus,announcementStatus:audio.announcementStatus,announce:audio.announce,proof:false,simulationRate:1,get ff(){return ffRate;},ffBlock,hudOverlaps,coach:()=>{const st=STOPS[state.index];return coach(st,st?(stopTarget(st)-state.s)*travelDirection():0,state.mode==='turnback',state.mode==='explore');},makeSchedule,clockText,NOSE,laneOffset,roadSection,get plots(){return cityPlotsDrawn;}};
show('menu');$('#load').classList.add('hidden');
boot();

function poseTinYing(){
 const dir=state.tinYingDirection;
 let previous=null;
 for(const [i,section] of vehicle.sections.entries()){
  const s=state.tinYingDistance-i*SPACING*dir;
  const f=s>=0?TIN_YING_RAMP.sample(s):sample(tinYingJoin+s);
  const change=dir===-1?clamp((state.tinYingReverseAt-s)/38,0,1):0;
  const lateral=1.9*(1-2*change*change*(3-2*change));
  section.position.set(f.x+f.lx*lateral,f.y+.025,f.z+f.lz*lateral);
  section.rotation.set(Math.atan(f.grade),f.heading,0,'YXZ');
  if(previous){
   const hitch=previous.localToWorld(new T.Vector3(0,.9,dir*5.3));
   section.position.add(hitch.sub(section.localToWorld(new T.Vector3(0,.9,-dir*5.3))));
  }
  previous=section;
 }
 vehicle.updateBellows();
}
function updateTinYing(dt){
 const dir=state.tinYingDirection,s=state.tinYingDistance,v=state.v;
 const brake=state.mobileBrake||keys.has('KeyS')||keys.has('ArrowDown');
 const go=keys.has('KeyW')||keys.has('ArrowUp')||state.cruise||state.dial;
 const yieldAtTop=dir<0&&ai.some(a=>a.active&&Math.abs(a.s-tinYingJoin)<55);
 const end=dir>0?TIN_YING_RAMP.length-6:yieldAtTop?22:-21.3;
 const remaining=Math.max(0,(end-s)*dir);
 const grade=s>=0?TIN_YING_RAMP.sample(s).grade:sample(tinYingJoin+s).grade;
 const limit=Math.min(8,Math.sqrt(2*1.5*remaining));
 const accel=tractionLocked(state)||brake||v>limit?-2.5:go?1.1:-.16;
 state.v=clamp(v+accel*dt,0,Math.max(v,limit));
 state.tinYingDistance=s+dir*Math.min(remaining,state.v*dt);
 state.s=tinYingJoin+Math.min(0,state.tinYingDistance);
 state.accel=(state.v-v)/dt;
 poseTinYing();
 if(remaining<.08){
  state.v=0;
  if(dir>0){state.park=true;state.cruise=false;}
  else if(!yieldAtTop){
   state.tinYingDistance=null;state.returning=true;state.lat=returnOffset(state.s);state.yaw=0;
   vehicle.isAI=true;vehicle.posed=false;
  }
 }
 if(state.mobileBrake&&state.v<.1){state.park=true;state.mobileBrake=false;}
 recordDriveTelemetry(dt,grade*dir);
 passengerComfort();
}
function poseBranch(curve,distance){const length=curve.getLength();vehicle.sections.forEach((g,i)=>{const u=clamp((distance-i*SPACING)/length,0,1),p=curve.getPointAt(u),t=curve.getTangentAt(u);if(distance-i*10.6<0)p.addScaledVector(t,distance-i*10.6);g.position.copy(p);g.position.y+=.025;g.rotation.set(0,Math.atan2(-t.x,-t.z)+(vehicle.flipped?Math.PI:0),0);if(i){const prior=vehicle.sections[i-1].localToWorld(new T.Vector3(0,.9,vehicle.flipped?-5.3:5.3)),front=g.localToWorld(new T.Vector3(0,.9,vehicle.flipped?5.3:-5.3));g.position.add(prior.sub(front));}});
 vehicle.updateBellows();
}
function recordDriveTelemetry(dt,grade){const f=energyFlow(state.v,state.accel,grade,state.pax,dt);state.travel+=Math.abs(state.v)*dt;state.energy+=f.consumed;state.regen+=f.recovered;state.battery=clamp(state.battery-f.net/360*100,0,100);state.power=f.power;}
// The depot is a detour within Drive. Resume the timetable in the chosen
// direction and clear the entry request before rejoining the service road.
function resumeDepotService(){
 const dir=state.depotExitDir||1;
 Object.assign(state,{s:DEPOT.s+dir*55,direction:dir,returning:dir===-1,depotRoute:false,
  depotSelected:false,depotOutbound:false,phase:'approach',yaw:0,doorSide:vehicle.flipped?-1:1});
 state.lat=laneOffset(state.s,dir);
 const next=STOPS.findIndex(st=>st.s>state.s);
 state.index=dir===1?next:next-1;
 if(state.returning){
  state.trip++;state.served=[];state.skipped=[];state.missed=[];
  signalObjects.forEach(sig=>sig.passed=false);
 }
 vehicle.isAI=state.returning;vehicle.posed=false;vehicle.trail=null;
 makeSchedule();
}
function updateBranch(dt){const v0=state.v,braking=state.mobileBrake||keys.has('KeyS')||keys.has('ArrowDown'),manual=keys.has('KeyW')||keys.has('ArrowUp');
 if(manual||braking)state.cruise=state.dial=false;
 const go=state.cruise||state.dial||manual,locked=tractionLocked(state),next=STOPS[state.index],limit=40;
 state.door=smooth(state.door,state.doorTarget,dt*2.8);if(Math.abs(state.door-state.doorTarget)<.003)state.door=state.doorTarget;
 state.ramp=smooth(state.ramp,state.rampTarget,dt*1.5);if(Math.abs(state.ramp-state.rampTarget)<.003)state.ramp=state.rampTarget;
 const cap=state.depotRoute?4:Math.min(speedAhead(state.s,-1),(state.cruise||state.dial?Math.min(state.speedSetting||limit-1,60):60)/3.6);
 state.v=Math.max(0,Math.min(Math.max(cap,state.v),state.v+(locked||braking?-2.5:state.v>cap?-1.6:go?1.1:-.15)*dt));if(braking&&state.v<.1){state.v=0;state.park=true;state.mobileBrake=false;}

 if(state.depotRoute){const curve=state.branchCurve||depotCurve;const movement=approachStep(state.branchDistance,state.v,1,state.v,curve.getLength(),dt);state.branchDistance=movement.position;state.v=movement.speed;poseBranch(curve,state.branchDistance);state.s=project(vehicle.sections[0].position.x,vehicle.sections[0].position.z);if(state.branchDistance>=curve.getLength()){if(state.depotOutbound){resumeDepotService();}else{state.v=0;state.park=true;}}}else if(vehicle.terminal==='loop'){vehicle.v=state.v;if(!locked&&!braking)terminalStep(vehicle,dt);state.v=vehicle.v;if(!vehicle.terminal){state.returning=false;vehicle.isAI=false;state.s=35;state.lat=laneOffset(35);state.yaw=0;state.index=0;vehicle.posed=false;}}else{let stop=35;const next=STOPS[state.index];if(next&&state.mode!=='explore')stop=stopTarget(next);for(const sig of signalObjects.filter(s=>!s.underpass)){const line=sig.centre+sig.stop;if(line<=state.s+.03&&signalAt(sig)!=='go')stop=Math.max(stop,line);}stop=Math.max(stop,branchHold(state.s,-1,ai)??-Infinity,followingStop(state.s,-1,ai));for(const c of crossers)if(playerYields(c)&&c.s<state.s)stop=Math.max(stop,c.s+9);const move=approachStep(state.s,state.v,-1,state.v,stop,dt);state.s=move.position;state.v=move.speed;state.lat=returnOffset(state.s);poseTram(vehicle,state.s,state.lat,true,state.door);for(const d of vehicle.doors){d.node.position.copy(d.base);if(d.side===state.doorSide)d.node.position.z+=state.door*.75*(d.node.name.endsWith('_0')?1:-1);}if(state.s<=35.03&&state.mode==='explore'){vehicle.terminal='loop';vehicle.loopDistance=0;vehicle.dir=-1;vehicle.s=35;vehicle.active=true;nextDispatch[1]=0;}}
 state.accel=(state.v-v0)/dt;recordDriveTelemetry(dt,sample(state.s).grade);passengerComfort();}

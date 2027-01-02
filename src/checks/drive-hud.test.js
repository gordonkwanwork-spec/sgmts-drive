// Which buttons are on screen, situation by situation (Gordon, 2 January 2027).
import assert from 'node:assert/strict';
import {hudActions,boardShown,linePlace} from '../drive-hud.js';
const f=o=>({driving:true,crashed:false,stopped:false,doorsOpen:false,phase:'approach',d:600,toStop:566,terminus:false,behind:400,depotAhead:null,sideRoad:false,cabReady:false,inDepot:false,fast:false,passing:false,...o});
const is=(o,...want)=>assert.deepEqual(hudActions(f(o)),want);
is({});assert(!boardShown(f()),'between stations: nothing extra, no board');
is({d:0,toStop:-34,stopped:true,behind:Infinity},'doors');is({d:0,toStop:-34,stopped:true,phase:'boarding',doorsOpen:true},'doors');
is({behind:0,stopped:true},'cruise','ff');is({behind:120},'cruise','ff');
is({d:290,toStop:256},'express');is({d:100,toStop:66});is({d:290,toStop:256,terminus:true});
is({fast:true},'ff');is({ownHands:true},'cruise');
is({depotAhead:300},'depot');is({depotAhead:-5});
is({phase:'terminus',stopped:true,d:0,cabReady:true},'cab');is({phase:'terminus',d:0,cabReady:true});
is({inDepot:true,stopped:true},'depot-left','depot-right');is({inDepot:true});
is({crashed:true,stopped:true,d:0},'recover');is({stopped:true,d:300,toStop:266,behind:300},'express');// at a red light: no doors
assert.deepEqual(hudActions(f({driving:false})),[]);
assert(boardShown(f({d:299}))&&boardShown(f({d:0,phase:'boarding'}))&&boardShown(f({passing:true}))&&!boardShown(f({d:301}))&&!boardShown(f({phase:'terminus',d:0})));
assert.equal(linePlace(50,[0,100,300]),.5);assert.equal(linePlace(200,[0,100,300]),1.5);assert.equal(linePlace(-5,[0,100]),0);assert.equal(linePlace(900,[0,100]),1);
console.log('Driving interface: every button in its own situation, board, line map.');

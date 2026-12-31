// The ground plan on a small made-up scene: paving joins two neighbours, a bed stands behind the footway, and nothing is planted on the street.
import assert from 'node:assert/strict';
import * as T from 'three';
import {computeGroundPlan,planned} from '../city/ground-plan.js';
const scene=new T.Scene(),grass=new T.MeshBasicMaterial(),flat=(name,material,x,z,w,d,y)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,y,z),material);m.name=name;scene.add(m);return m;};
flat('land',grass,0,0,300,300,0);flat('footway',new T.MeshBasicMaterial(),6,0,4,240,.1);const slab=flat('Plot paving',new T.MeshBasicMaterial(),30,-15,20,20,.15);
const merged=slab.geometry.clone();slab.geometry=merged;flat('Plot paving 2',new T.MeshBasicMaterial(),30,15,20,20,.15).userData.category='building';
scene.updateMatrixWorld(true);
const plan=computeGroundPlan({scene,line:Array.from({length:41},(_,i)=>({x:0,z:-80+i*4})),ground:new Set([grass]),slab,trees:[{x:-20,z:0,r:4}],plots:[]});
let joined=0,beds=0;for(let z=-4;z<=4;z++)joined+=planned(plan,30,z);assert.ok(joined>=8,'the gap between two premises is paved or planted');
for(let z=-70;z<70;z+=2)beds+=planned(plan,9.6,z);assert.ok(beds>40,'beds behind the footway');
assert.ok(plan.shrubs.length/6>100);for(let i=0;i<plan.shrubs.length;i+=6)assert.ok(Math.abs(plan.shrubs[i+2])>118||Math.abs(plan.shrubs[i]-6)>2,'no shrub on the footway');
for(const list of [plan.shrubs,plan.edging,plan.fences])assert.ok(list.every(Number.isFinite));
console.log('Ground plan joins paving, plants behind the footway and keeps off it.');

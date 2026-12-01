import assert from "node:assert/strict";
import { supportsLevelStarter } from "../src/features/automation3d/levelMeasurements";
import { WELD_BOX, weldRecipe, semiWeldOrder } from "../src/features/automation3d/levelWeldRecipe";
import { LevelCycle, capsuleClearance, segmentDistance, operatorBeats } from "../src/features/automation3d/levelSimulation";
assert.deepEqual(WELD_BOX.size,[.660,.165,.458]);assert.equal(WELD_BOX.openTop,true);
for(const [variant,count,spots] of [["A",20,45],["B",18,42]] as const){
 const p=weldRecipe(variant);assert.equal(p.length,count);assert.equal(new Set(p.map(x=>x.id)).size,count);assert.equal(p.reduce((n,x)=>n+x.spots,0),spots);
 const semi=new LevelCycle("semi",variant);assert.equal(semi.last,null);while(semi.cycles<1)semi.step(1/60);assert.equal(semi.last?.spots,spots);assert.ok((semi.last?.cycleTime??0)>3);assert.equal(semi.last?.tightest,null);
 const order=semiWeldOrder(p);assert.ok(order.findIndex(x=>x.after)>order.map(x=>x.type).lastIndexOf("clip"));
 assert.equal(operatorBeats(p).filter(b=>b.part).length,count);
 const full=new LevelCycle("full",variant);assert.equal(full.beats.filter(b=>b.action==="Vision locate").length,count);assert.equal(full.beats.filter(b=>b.action==="Place self-locating part").length,count);
 assert.ok(full.beats.filter(b=>/Vision|Pick from|Place self|Release and leave/.test(b.action)).every(b=>!b.busy.includes("Welder")));
 while(full.cycles<1)full.step(1/60);assert.equal(full.last?.spots,spots);assert.ok((full.last?.cycleTime??0)> (semi.last?.cycleTime??0));
}
const a=weldRecipe("A");assert.equal(a.filter(p=>p.type==="clip").length,6);assert.equal(a.filter(p=>p.type==="rear-plate").length,2);assert.equal(a.filter(p=>p.type==="corner").length,2);assert.equal(a.find(p=>p.type==="front-plate")?.size[0],.56);assert.equal(a.find(p=>p.type==="hanger")?.size[0],.62);assert.equal(a.find(p=>p.type==="harness")?.size[0],.62);assert.equal(a.filter(p=>p.after==="clip").length,2);
assert.equal(segmentDistance([0,0,0],[1,0,0],[.5,-1,0],[.5,1,0]),0);
assert.equal(segmentDistance([0,0,0],[0,0,0],[0,1,0],[0,1,0]),1);
const overlap=[{owner:"A",name:"arm",a:[0,0,0],b:[1,0,0],r:.1},{owner:"B",name:"arm",a:[.5,-1,0],b:[.5,1,0],r:.1}] as Parameters<typeof capsuleClearance>[0];assert.equal(capsuleClearance(overlap).gap,-.2);
const sim=new LevelCycle("semi","A");sim.observe(overlap);sim.observe(overlap);assert.equal(sim.clashes,1);assert.equal(sim.tightest,-.2);sim.observe([]);sim.observe(overlap);assert.equal(sim.clashes,2);
console.log("Level recipe, parallel loading, dependency and clearance tests passed");

assert.equal(supportsLevelStarter("Spot welding a sheet-metal box with 20 child parts"),true);
assert.equal(supportsLevelStarter("CNC machine tending"),false);
assert.equal(supportsLevelStarter("MIG welding a sheet-metal box"),false);
assert.equal(supportsLevelStarter("Spot welding a single seam"),false);

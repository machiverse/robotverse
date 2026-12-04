import * as THREE from "three";
import { WELD_BOX, type WeldPart } from "./levelWeldRecipe";
import { LevelCycle, type Capsule, type V3 } from "./levelSimulation";
export interface LevelSceneContext {
  scene: THREE.Scene;
  materials: Record<string, THREE.MeshStandardMaterial>;
  buildArm: (scale:number, dims:Record<string,number>, paint:THREE.Material, trim:THREE.Material, cable:THREE.Material)=>{root:THREE.Group;j6:THREE.Group;joints:THREE.Group[]};
  bakeStatic: (g:THREE.Group)=>unknown;
}
const v = (a:readonly number[])=>new THREE.Vector3(a[0],a[1],a[2]);
const smooth = (t:number)=>t*t*(3-2*t);
const normal = (p:WeldPart)=>new THREE.Vector3(p.wall==="left"?-1:p.wall==="right"?1:0,0,p.wall==="rear"?-1:p.wall==="front"?1:0);
export function createLevelScene(ctx:LevelSceneContext, cycle:LevelCycle) {
  const {materials:M}=ctx;
  const group=new THREE.Group();group.userData.dynamic=true;ctx.scene.add(group);
  const staticGroup=new THREE.Group();group.add(staticGroup);
  const geometries=new Set<THREE.BufferGeometry>();
  const box=(parent:THREE.Object3D,size:readonly number[],at:readonly number[],mat=M.steel)=>{
    const geo=new THREE.BoxGeometry(size[0],size[1],size[2]);geometries.add(geo);
    const m=new THREE.Mesh(geo,mat);m.position.copy(v(at));m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  };
  const cylinder=(parent:THREE.Object3D,r:number,h:number,at:readonly number[],mat=M.frame)=>{
    const geo=new THREE.CylinderGeometry(r,r,h,20);geometries.add(geo);const m=new THREE.Mesh(geo,mat);m.position.copy(v(at));m.castShadow=true;parent.add(m);return m;
  };
  const body=(parent:THREE.Object3D)=>{
    const b=new THREE.Group();parent.add(b);b.userData.dynamic=true;
    const [w,h,d]=WELD_BOX.size,t=WELD_BOX.thickness;
    box(b,[w,t,d],[0,0,0]);box(b,[t,h,d],[-w/2,h/2,0]);box(b,[t,h,d],[w/2,h/2,0]);box(b,[w,h,t],[0,h/2,-d/2]);box(b,[w,h,t],[0,h/2,d/2]);
    // Hemmed top edges make the open top readable without closing it.
    for(const z of [-d/2,d/2])box(b,[w,0.007,0.008],[0,h,z]);
    return b;
  };
  const child=(parent:THREE.Object3D,p:WeldPart)=>{
    const g=new THREE.Group();g.userData.dynamic=true;parent.add(g);
    const n=normal(p);g.position.copy(v(p.at)).addScaledVector(n,p.inside?-0.004:0.006);
    if(p.wall==="left"||p.wall==="right")g.rotation.y=Math.PI/2;
    box(g,p.size,[0,0,0],M.machine);
    box(g,[p.size[0],0.008,0.018],[0,-p.size[1]/2, p.inside?(p.wall==="rear"?-0.009:0.009):0],M.steel);
    // Plate holes: a visible ring, not an invented part number.
    if(p.type==="m5"||p.type==="omega"){
      const geo=new THREE.TorusGeometry(0.004,0.0015,6,12);geometries.add(geo);const hole=new THREE.Mesh(geo,M.dark);hole.position.z=0.003;g.add(hole);
    }
    return g;
  };
  const table=(at:V3,size:V3)=>{box(staticGroup,size,at,M.frame);for(const dx of [-size[0]*.43,size[0]*.43])for(const dz of [-size[2]*.4,size[2]*.4])box(staticGroup,[.045,at[1],.045],[at[0]+dx,at[1]/2,at[2]+dz],M.frame);};
  table([-1.8,.8,1.8],[.95,.04,.65]);
  const stack:THREE.Group[]=[];for(let i=0;i<4;i++){const b=body(staticGroup);b.position.set(-1.8,.84+i*.05,1.8);stack.push(b);}
  table([1.5,.8,1.65],[1.25,.05,.8]);
  const trays=new THREE.Group();staticGroup.add(trays);
  cycle.parts.forEach((p,i)=>{const x=1.03+(i%5)*.23,z=1.4+Math.floor(i/5)*.17;box(trays,[.2,.012,.145],[x,.84,z],M.dark);const c=child(trays,p);c.position.set(x,.87,z);c.rotation.set(-Math.PI/2,0,0);c.scale.setScalar(Math.min(1,.18/p.size[0]));});
  box(staticGroup,[.55,1.1,.45],[-2.25,.55,-1.4],M.machine);box(staticGroup,[.3,.18,.025],[-2.25,.85,-1.16],M.smoked);
  const dresser=new THREE.Group();staticGroup.add(dresser);box(dresser,[.3,.7,.3],[-1.2,.35,-2.15],M.frame);cylinder(dresser,.08,.06,[-1.2,.73,-2.15],M.steel);
  const turntable=new THREE.Group();group.add(turntable);turntable.userData.dynamic=true;
  cylinder(turntable,1.22,.12,[0,.32,0],M.frame);
  box(turntable,[2.2,1.7,.07],[0,1.22,0],M.machine);
  cylinder(staticGroup,.35,.3,[0,.15,0],M.dark);
  const fixtures=[-1,1].map(side=>{
    const station=new THREE.Group();turntable.add(station);station.position.set(0,.52,side*.85);station.userData.dynamic=true;
    box(station,[.8,.16,.58],[0,0,0],M.frame);
    const tilt=new THREE.Group();station.add(tilt);tilt.position.y=.3;tilt.userData.dynamic=true;
    const rotary=new THREE.Group();tilt.add(rotary);rotary.userData.dynamic=true;
    cylinder(rotary,.22,.04,[0,-.06,0],M.dark);
    box(rotary,[.82,.025,.6],[0,-.025,0],M.weldTop);
    for(const x of [-.25,.25])for(const z of [-.16,.16]){box(rotary,[.055,.02,.055],[x,.002,z],M.steel);cylinder(rotary,.009,.034,[x*.9,.025,z],M.steel);}
    const clamps=[[-.38,-.21],[.38,-.21],[-.38,.21],[.38,.21]].map(([x,z])=>{
      const c=new THREE.Group();rotary.add(c);c.position.set(x,.035,z);c.userData.dynamic=true;
      box(c,[.05,.03,.055],[0,0,0],M.frame);box(c,[.11,.016,.02],[x<0?.04:-.04,.025,0],M.steel);box(c,[.024,.11,.024],[0,.07,0],M.accent);return c;
    });
    const b=body(rotary);b.position.y=.025;
    const children=cycle.parts.map(p=>child(b,p));
    const swing=new THREE.Group();rotary.add(swing);swing.userData.dynamic=true;
    box(swing,[.86,.025,.04],[0,.13,0],M.frame);
    for(const x of [-.39,.39])box(swing,[.06,.04,.09],[x,.13,0],M.dark);
    const spotMarks=cycle.parts.flatMap(p=>Array.from({length:p.spots},(_,i)=>{
      const geo=new THREE.SphereGeometry(.003,6,4);geometries.add(geo);const m=new THREE.Mesh(geo,M.dark);m.position.copy(v(p.at));m.position.x+=(i-(p.spots-1)/2)*Math.min(.025,p.size[0]/Math.max(1,p.spots));m.position.addScaledVector(normal(p),.008);b.add(m);return m;
    }));
    return {station,tilt,rotary,b,children,clamps,swing,spotMarks};
  });
  // Operator is the same schematic articulated figure as the supplied reference.
  const operator=new THREE.Group();group.add(operator);operator.position.set(0,0,1.8);
  const legs=[-.1,.1].map(x=>box(operator,[.13,.85,.16],[x,.45,0],M.dark));
  box(operator,[.38,.55,.24],[0,1.2,0],M.accent);box(operator,[.4,.35,.25],[0,1.24,0],M.amber);
  cylinder(operator,.12,.22,[0,1.65,0],M.body);cylinder(operator,.145,.04,[0,1.78,0],M.body);
  const hands=[-.24,.24].map(x=>{const a=new THREE.Group();operator.add(a);a.position.set(x,1.44,0);box(a,[.09,.5,.1],[0,-.25,0],M.accent);box(a,[.08,.08,.08],[0,-.53,0],M.dark);return a;});
  const carryBody=body(group);carryBody.visible=false;
  const carryPart=new THREE.Group();group.add(carryPart);box(carryPart,[.06,.025,.025],[0,0,0],M.machine);carryPart.visible=false;
  for(const x of [-.85,.85]){box(staticGroup,[.05,1.9,.05],[x,.95,1.25],M.dark);box(staticGroup,[.018,1.6,.018],[x,.98,1.22],M.accent);}
  box(staticGroup,[.28,.9,.22],[.7,.45,1.65],M.machine);
  for(const x of [.62,.78])cylinder(staticGroup,.025,.016,[x,.91,1.65],M.accent);
  const arm=(base:V3,scale:number,name:string,kind:"weld"|"handler"|"cobot"="weld")=>{
    const dims={h1:.45*scale,a1:.15*scale,L2:.7*scale,L3:.75*scale,d6:.09*scale};
    const a=ctx.buildArm(scale,dims,M.body,M.frame,M.dark);a.root.position.copy(v(base));group.add(a.root);
    const gun=new THREE.Group();a.j6.add(gun);gun.userData.dynamic=true;
    box(gun,[.13,.15,.22],[0,0,.1],M.frame);
    box(gun,[.045,.32,.045],[0,.14,.2],M.steel);box(gun,[.045,.045,.2],[0,.29,.28],M.steel);
    box(gun,[.04,.28,.04],[0,.15,.36],M.steel);
    const electrode=cylinder(gun,.012,.09,[0,0,.36],M.steel);electrode.rotation.x=Math.PI/2;
    const moving=box(gun,[.024,.04,.08],[0,.025,.36],M.amber);
    const cable=new THREE.CatmullRomCurve3([new THREE.Vector3(0,-.05,0),new THREE.Vector3(.12,.05,.1),new THREE.Vector3(.08,.25,.2)]);const geo=new THREE.TubeGeometry(cable,12,.012,6,false);geometries.add(geo);gun.add(new THREE.Mesh(geo,M.dark));
    const weldToolChildren=[...gun.children];
    if(kind!=="weld") {
      weldToolChildren.forEach(c=>c.visible=false);
      box(gun,kind==="handler"?[.28,.035,.05]:[.06,.05,.1],[0,0,kind==="handler"?.6:.26],M.frame);
      if(kind==="handler")box(gun,[.055,.055,.6],[0,0,.3],M.frame);
      for(const x of kind==="handler"?[-.11,.11]:[0])for(const y of kind==="handler"?[-.08,.08]:[0]) {
        const cup=cylinder(gun,kind==="handler"?.035:.012,.04,[x,y,kind==="handler"?.68:.34],M.dark);cup.rotation.x=Math.PI/2;
      }
      if(kind==="cobot"){box(gun,[.065,.06,.065],[.07,.06,.16],M.machine);box(gun,[.03,.03,.006],[.07,.06,.2],M.smoked);}
    }
    let lastTarget=v([base[0],1.25,base[2]+.55]),start=lastTarget.clone(),key="";
    const pose=(target:THREE.Vector3,n:THREE.Vector3,k:number,newKey:string)=>{
      if(key!==newKey){start.copy(lastTarget);key=newKey;}
      lastTarget.lerpVectors(start,target,smooth(k));
      const flange=lastTarget.clone().addScaledVector(n,kind==="handler"?.7:.36);
      const radial=flange.clone().sub(v(base));radial.y=0;radial.normalize();
      const wrist=flange.clone().addScaledVector(radial,-dims.d6);
      const dx=wrist.x-base[0],dz=wrist.z-base[2],r=Math.hypot(dx,dz)-dims.a1,y=wrist.y-base[1]-dims.h1,D=Math.hypot(r,y);
      const alpha=Math.atan2(y,r)+(kind==="handler"?-1:1)*Math.acos(THREE.MathUtils.clamp((dims.L2*dims.L2+D*D-dims.L3*dims.L3)/(2*dims.L2*Math.max(D,1e-6)),-1,1));
      const beta=Math.atan2(y-dims.L2*Math.sin(alpha),r-dims.L2*Math.cos(alpha));
      const q=[Math.atan2(-dz,dx),alpha-Math.PI/2,beta-(alpha-Math.PI/2),0,-beta,0];
      a.joints[0].rotation.y=q[0];a.joints[1].rotation.z=q[1];a.joints[2].rotation.z=q[2];a.joints[3].rotation.x=q[3];a.joints[4].rotation.z=q[4];
      a.root.updateWorldMatrix(true,true);
      gun.quaternion.copy(a.j6.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),n.clone().negate()));
      if(cycle.level==="full"&&kind==="weld") {
        const forward=n.clone().negate(),side=new THREE.Vector3(1,0,0);side.addScaledVector(forward,-side.dot(forward)).normalize();
        const cross=new THREE.Vector3().crossVectors(side,forward).normalize();
        const world=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(cross,side,forward));
        gun.quaternion.copy(a.j6.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(world);
      }
      moving.position.y=cycle.beat.action==="Squeeze and weld"?.012:.075;
      gun.updateWorldMatrix(true,true);
    };
    const capsules=():Capsule[]=>{
      const pts=[a.joints[1],a.joints[2],a.joints[4],a.j6].map(j=>j.getWorldPosition(new THREE.Vector3()).toArray() as V3);
      const local=(x:number,y:number,z:number)=>gun.localToWorld(new THREE.Vector3(x,y,z)).toArray() as V3;
      const links:Capsule[]=[{owner:name,name:"upper arm",a:pts[0],b:pts[1],r:.14*scale},{owner:name,name:"forearm",a:pts[1],b:pts[2],r:.10*scale},{owner:name,name:"wrist",a:pts[2],b:pts[3],r:.07*scale}];
      if(kind!=="weld") return [...links,...(kind==="handler"?[{owner:name,name:"vacuum stem",a:local(0,0,0),b:local(0,0,.6),r:.04}]:[]),{owner:name,name:kind==="handler"?"vacuum bar":"gripper",a:local(kind==="handler"?-.14:0,0,kind==="handler"?.6:.26),b:local(kind==="handler"?.14:0,0,kind==="handler"?.68:.36),r:kind==="handler"?.04:.03},...(kind==="cobot"?[{owner:name,name:"wrist camera",a:local(.07,.06,.13),b:local(.07,.06,.2),r:.045}]:[])];
      return [{owner:name,name:"upper arm",a:pts[0],b:pts[1],r:.14*scale},{owner:name,name:"forearm",a:pts[1],b:pts[2],r:.10*scale},{owner:name,name:"wrist",a:pts[2],b:pts[3],r:.07*scale},
        {owner:name,name:"gun body",a:local(0,0,0),b:local(0,0,.22),r:.08},{owner:name,name:"C-frame",a:local(0,0,.2),b:local(0,.29,.2),r:.03},{owner:name,name:"C-frame",a:local(0,.29,.2),b:local(0,.29,.36),r:.03},{owner:name,name:"C-frame",a:local(0,.29,.36),b:local(0,.015,.36),r:.025},{owner:name,name:"electrode",a:local(0,0,.3),b:local(0,0,.4),r:.012}];
    };
    return {a,gun,pose,capsules};
  };
  if(cycle.level==="full") {
    turntable.visible=false;operator.visible=false;carryBody.visible=false;carryPart.visible=false;
    // Full station has no turntable or operator furniture: remove these load-side fixtures from view.
    staticGroup.children.forEach(o=>{const b=new THREE.Box3().setFromObject(o);if(b.max.z>1.1 || b.max.x< -1.5 || (b.max.y<.4&&b.min.x>-.5))o.visible=false;});
    const fullStatic=new THREE.Group();group.add(fullStatic);
    const inverted:THREE.Group[]=[];
    box(fullStatic,[.85,.05,.65],[-1.55,.5,.9],M.frame);
    for(let i=0;i<4;i++){const b=body(fullStatic);b.rotation.x=Math.PI;b.position.set(-1.55,.72+i*.045,.9);inverted.push(b);}
    box(fullStatic,[.8,.14,1.8],[-.65,.65,1.75],M.frame);
    for(let i=0;i<14;i++){const r=cylinder(fullStatic,.035,.74,[-.65,.75,1+i*.11],M.steel);r.rotation.z=Math.PI/2;}
    const pocketTypes=[...new Set(cycle.parts.map(p=>p.type))];
    const pockets=new Map<string,THREE.Vector3>();
    pocketTypes.forEach((type,i)=>{const x=1.1+(i%3)*.22,z=.6+Math.floor(i/3)*.23;box(fullStatic,[.2,.03,.19],[x,.72,z],M.frame);box(fullStatic,[.16,.006,.15],[x,.74,z],M.dark);pockets.set(type,new THREE.Vector3(x,.77,z));const p=cycle.parts.find(p=>p.type===type);if(p){const m=child(fullStatic,p);m.position.set(x,.78,z);m.rotation.x=Math.PI/2;m.scale.setScalar(Math.min(1,.15/p.size[0]));}});
    const welder=arm([0,0,-1.8],1.2,"Welder"),handler=arm([-1.5,0,.35],1.15,"Handler","handler"),cobot=arm([1.65,.15,-.1],.9,"Cobot","cobot");
    const b=body(group),children=cycle.parts.map(p=>child(b,p));
    const riser=cylinder(group,.014,1,[0,0,0],M.steel);
    const vacuumFoot=new THREE.Group();group.add(vacuumFoot);
    box(vacuumFoot,[.18,.02,.12],[0,-.025,0],M.frame);
    for(const x of [-.065,.065])for(const z of [-.04,.04])cylinder(vacuumFoot,.022,.022,[x,-.012,z],M.dark);
    const picked=new THREE.Group();cobot.gun.add(picked);box(picked,[.06,.025,.025],[0,0,.36],M.machine);
    const marker=new THREE.Mesh(new THREE.SphereGeometry(.018,10,6),M.amber);geometries.add(marker.geometry);group.add(marker);
    let rotation=new THREE.Quaternion(),fromRotation=rotation.clone(),rotationKey="";
    const bodyCentre=new THREE.Vector3(0,1.2,0);
    const homeW=new THREE.Vector3(0,1.45,-1.35),homeC=new THREE.Vector3(1.25,1.4,.2);
    function renderFull(){
      const beat=cycle.beat,k=cycle.progress,key=`${cycle.cycles}:${cycle.stepIndex}`,p=beat.part;
      const presenting=beat.action.startsWith("Roll")||beat.action.startsWith("Present outside");
      if(p&&presenting){
        if(rotationKey!==key){fromRotation.copy(rotation);rotationKey=key;}
        const yaw=p.wall==="left"?-Math.PI/2:p.wall==="right"?Math.PI/2:p.wall==="front"?Math.PI:0;
        const next=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),p.inside?-Math.PI/4:Math.PI/2).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw));
        rotation.slerpQuaternions(fromRotation,next,smooth(k));
      }
      if(beat.action==="Pick inverted body with bottom vacuum") {bodyCentre.set(-1.55,.84,.9);rotation.setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI);}
      else if(beat.action==="Lift and hold body"){bodyCentre.lerpVectors(new THREE.Vector3(-1.55,.84,.9),new THREE.Vector3(0,1.2,0),smooth(k));rotation.slerpQuaternions(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),Math.PI),new THREE.Quaternion(),smooth(k));}
      else if(beat.action==="Unload onto outfeed conveyor"){bodyCentre.lerpVectors(new THREE.Vector3(0,1.2,0),new THREE.Vector3(-.65,.76,1.25),smooth(k));rotation.slerp(new THREE.Quaternion(),Math.min(1,k*.08));}
      b.position.copy(bodyCentre);b.quaternion.copy(rotation);b.visible=beat.action!=="Release vacuum and return";
      const up=new THREE.Vector3(0,1,0).applyQuaternion(rotation);
      handler.pose(bodyCentre.clone().add(new THREE.Vector3(0,-.24,0)),new THREE.Vector3(-1,0,0),1,key);
      const beamEnd=handler.gun.localToWorld(new THREE.Vector3(0,0,.7)),footPoint=bodyCentre.clone().addScaledVector(up,-.035);
      const riserDirection=footPoint.clone().sub(beamEnd);
      riser.position.copy(beamEnd).lerp(footPoint,.5);riser.scale.y=riserDirection.length();riser.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),riserDirection.normalize());
      vacuumFoot.position.copy(bodyCentre);vacuumFoot.quaternion.copy(rotation);
      vacuumFoot.visible=beat.action!=="Release vacuum and return";riser.visible=vacuumFoot.visible;
      group.updateWorldMatrix(true,true);
      // Body bottom and vacuum gripper share the same target; orientation/presentation belongs to the held body.
      const partIndex=p?cycle.parts.indexOf(p):-1;
      const placed=beat.action==="Release and leave shared zone"||/Outside approach|Squeeze|Retract|Welder return home/.test(beat.action);
      children.forEach((c,i)=>c.visible=i<partIndex||(i===partIndex&&placed)||beat.action.startsWith("Unload"));
      const partPoint=p?b.localToWorld(v(p.at)):bodyCentre.clone();
      const out=p?normal(p).transformDirection(b.matrixWorld):new THREE.Vector3(0,0,-1);
      let cTarget=homeC.clone(),cNormal=new THREE.Vector3(0,1,0);
      const pocket=p?pockets.get(p.type):undefined;
      if(/Vision|Pick from/.test(beat.action)&&pocket){cTarget.copy(pocket).add(new THREE.Vector3(0,beat.action==="Vision locate"?.22:0,0));}
      if(beat.action==="Place self-locating part"){cTarget.copy(partPoint).addScaledVector(out,p?.inside?-.016:.012);cNormal.copy(p?.inside?out.clone().negate():out);}
      cobot.pose(cTarget,cNormal,k,key);
      picked.visible=beat.action==="Place self-locating part"||(beat.action==="Pick from kit tray"&&k>.8);
      const weldActive=/Outside approach|Squeeze|Retract/.test(beat.action);
      const wTarget=homeW.clone();
      if(weldActive){wTarget.copy(partPoint);if(p)wTarget.add(new THREE.Vector3((Number(beat.spot??0)-(p.spots-1)/2)*Math.min(.025,p.size[0]/p.spots),0,0).transformDirection(b.matrixWorld).multiplyScalar(.015));wTarget.addScaledVector(out,beat.action==="Squeeze and weld"?.006:.14);}
      welder.pose(wTarget,weldActive?out:new THREE.Vector3(0,0,-1),k,key);
      marker.visible=beat.action==="Squeeze and weld";marker.position.copy(wTarget);
      inverted[3].visible=beat.action==="Pick inverted body with bottom vacuum"&&k<.8;
      cycle.observe([...welder.capsules(),...handler.capsules(),...cobot.capsules(),{owner:"Handler",name:"vacuum riser",a:beamEnd.toArray() as V3,b:footPoint.toArray() as V3,r:.014},{owner:"Handler",name:"bottom vacuum foot",a:vacuumFoot.localToWorld(new THREE.Vector3(-.09,-.025,0)).toArray() as V3,b:vacuumFoot.localToWorld(new THREE.Vector3(.09,-.025,0)).toArray() as V3,r:.04}]);
    }
    group.traverse(o=>{if(o instanceof THREE.Group&&o!==group&&o!==staticGroup&&!o.userData.dynamic)ctx.bakeStatic(o);});
    ctx.bakeStatic(fullStatic);ctx.bakeStatic(staticGroup);
    function step(dt:number){let t=dt;while(t>1e-8){const d=Math.min(t,1/60);cycle.step(d);renderFull();t-=d;}}
    renderFull();
    return {step,snapshot:()=>cycle.snapshot(),dispose(){group.removeFromParent();group.traverse(o=>{if(o instanceof THREE.Mesh)geometries.add(o.geometry);});geometries.forEach(g=>g.dispose());}};
  }
  const welder=arm([0,0,-2.25],1.12,"Welder");
  const wallYaw=(p?:WeldPart)=>p?.wall==="left"?-Math.PI/2:p?.wall==="right"?Math.PI/2:p?.wall==="front"?Math.PI:0;
  let previousYaw=0,yaw=0,yawKey="";
  function render(){
    const beat=cycle.beat,load=cycle.loadState,k=cycle.progress;
    turntable.rotation.y=cycle.station*Math.PI+(beat.action==="Index turntable 180°"?smooth(k)*Math.PI:0);
    const weld=fixtures[cycle.station],loading=fixtures[1-cycle.station];
    // Counter-rotate local station frames after indexing so the gun always approaches from outside.
    weld.station.rotation.y=-cycle.station*Math.PI;loading.station.rotation.y=-cycle.station*Math.PI;
    weld.station.position.z=cycle.station===0?-.85:.85;loading.station.position.z=cycle.station===0?.85:-.85;
    loading.tilt.rotation.x=-20*Math.PI/180;weld.tilt.rotation.x=0;
    const rk=`${cycle.cycles}:${cycle.stepIndex}`;
    if(beat.action.startsWith("Rotate")&&yawKey!==rk){previousYaw=yaw;yawKey=rk;}
    if(beat.action.startsWith("Rotate"))yaw=THREE.MathUtils.lerp(previousYaw,wallYaw(beat.part),smooth(k));
    weld.rotary.rotation.y=yaw;loading.rotary.rotation.y=0;
    weld.b.visible=true;loading.b.visible=load.index>=3;
    weld.clamps.forEach(c=>c.rotation.z=0);loading.clamps.forEach((c,i)=>c.rotation.z=load.index<3?1.2:load.index===3?1.2*(1-smooth(Math.min(1,load.progress*4-i))):0);
    const loadPart=Math.max(-1,load.index-4);
    loading.children.forEach((c,i)=>c.visible=i<loadPart||(i===loadPart&&load.progress>.8));
    weld.children.forEach(c=>c.visible=true);
    const earlierDone=cycle.beats.slice(0,cycle.stepIndex).filter(b=>b.action==="Squeeze and weld"&&b.part?.type==="clip").length===6;
    weld.swing.rotation.z=earlierDone?0:Math.PI/3;
    weld.children.forEach((c,i)=>{if(cycle.parts[i].after)c.visible=earlierDone;});
    weld.spotMarks.forEach((m,i)=>m.visible=i<cycle.spots);loading.spotMarks.forEach(m=>m.visible=false);
    let tx=0,tz=1.85;
    if(load.index===1){tx=-1.5* Math.sin(load.progress*Math.PI);tz=1.85;}else if(load.index>=4&&!load.ready){tx=1.2*Math.sin(load.progress*Math.PI);tz=1.6;}
    operator.position.set(tx,0,tz);operator.rotation.y=Math.PI;
    hands.forEach((h,i)=>h.rotation.x=(load.ready?.1:1.0)*Math.sin(load.progress*Math.PI)*(i===0?1:.85));legs.forEach((l,i)=>l.rotation.x=Math.sin(load.progress*Math.PI*2+i*Math.PI)*.12);
    carryBody.visible=load.index<=2;carryBody.position.set(tx,.98,tz-.35);carryBody.rotation.set(0,0,0);
    if(load.index===2)carryBody.position.lerp(loading.b.getWorldPosition(new THREE.Vector3()),smooth(load.progress));
    carryPart.visible=load.index>=4&&loadPart<cycle.parts.length&&!load.ready&&load.progress<.8;carryPart.position.set(tx,1.15,tz-.3);
    if(carryPart.visible){const c=loading.children[Math.max(0,loadPart)];if(c)carryPart.position.lerp(c.getWorldPosition(new THREE.Vector3()),smooth(load.progress));}
    stack[3].visible=load.index<2;
    group.updateWorldMatrix(true,true);
    const part=beat.part;
    let target=new THREE.Vector3(0,1.2,-1.6),n=new THREE.Vector3(0,0,-1);
    if(part&&!beat.action.startsWith("Rotate")&&beat.action!=="Close dependent swing nest"){
      const point=v(part.at);point.x+=(Number(beat.spot??0)-(part.spots-1)/2)*Math.min(.025,part.size[0]/part.spots);
      target=weld.b.localToWorld(point);n=normal(part).transformDirection(weld.b.matrixWorld);
      target.addScaledVector(n,beat.action==="Squeeze and weld"?.006:.12);
    }
    if(beat.action==="Home and dress tips")target.set(-1.2,.88,-2.15);
    welder.pose(target,n,k,rk);
    const caps=welder.capsules();
    // Explicit non-contact obstacles. Workpiece/electrode contact is intentional; not an arm-to-arm clash.
    caps.push({owner:"Operator",name:"torso",a:[tx,.5,tz],b:[tx,1.75,tz],r:.22});
    for(let x=-1;x<=1;x+=.25)caps.push({owner:"Divider",name:"wall",a:[x,.38,0],b:[x,2.05,0],r:.07});
    cycle.observe(caps);
  }
  fixtures.forEach(f=>{ctx.bakeStatic(f.b);ctx.bakeStatic(f.rotary);f.children.forEach(c=>ctx.bakeStatic(c));f.clamps.forEach(c=>ctx.bakeStatic(c));});
  ctx.bakeStatic(staticGroup);
  function step(dt:number){let t=dt;while(t>1e-8){const d=Math.min(t,1/60);cycle.step(d);render();t-=d;}}
  render();
  return {step,render,reset:()=>{},snapshot:()=>cycle.snapshot(),dispose(){group.removeFromParent();group.traverse(o=>{if(o instanceof THREE.Mesh)geometries.add(o.geometry);});geometries.forEach(g=>g.dispose());}};
}

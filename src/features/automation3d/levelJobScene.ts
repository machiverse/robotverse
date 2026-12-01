import * as THREE from "three";
import type { Capsule, V3 } from "./levelSimulation";
import type { LevelSceneContext } from "./levelScene";
import type { JobLevelCycle, Target } from "./levelJobCycle";
import type { SceneRobot, ToolKind } from "./levelJobSpec";

const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const smooth = (t: number) => t * t * (3 - 2 * t);
const UP = new THREE.Vector3(0, 1, 0);
const TOOL_LEN: Record<ToolKind, number> = { "spot-gun": .36, torch: .32, screwdriver: .3, nozzle: .26, spindle: .24, spray: .22, camera: .18, gripper: .18, vacuum: .2, handler: .26, cobot: .17 };
const TABLE = .8;
/** Data-driven level cell: layout, robots and beats come from the job spec; poses run in the shared arm factory. */
export function createJobLevelScene(ctx: LevelSceneContext, cycle: JobLevelCycle) {
  const { materials: M } = ctx, spec = cycle.spec, scene = cycle.scene, fam = spec.family;
  const group = new THREE.Group(); group.userData.dynamic = true; ctx.scene.add(group);
  const staticGroup = new THREE.Group(); group.add(staticGroup);
  const geometries = new Set<THREE.BufferGeometry>();
  const box = (parent: THREE.Object3D, size: readonly number[], at: readonly number[], mat = M.steel) => { const g = new THREE.BoxGeometry(size[0], size[1], size[2]); geometries.add(g); const m = new THREE.Mesh(g, mat); m.position.copy(v(at)); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  const cyl = (parent: THREE.Object3D, r: number, h: number, at: readonly number[], mat = M.frame, seg = 18) => { const g = new THREE.CylinderGeometry(r, r, h, seg); geometries.add(g); const m = new THREE.Mesh(g, mat); m.position.copy(v(at)); m.castShadow = true; parent.add(m); return m; };
  const dyn = (parent: THREE.Object3D = group) => { const g = new THREE.Group(); g.userData.dynamic = true; parent.add(g); return g; };
  const [sx, sy, sz] = spec.workpiece.size.value;
  const processFam = ["spot-weld", "seam-weld", "assembly", "dispense", "finishing", "painting"].includes(fam);
  const tending = fam === "machine-tending" || fam === "press-tending";
  const stacking = fam === "palletizing" || fam === "depalletizing" || fam === "case-packing";
  const handler = scene.robots.find(r => r.role === "handler"), placer = scene.robots.find(r => r.role === "placer"), proc = scene.robots.find(r => r.role === "process")!;
  // ---- layout
  const W = new THREE.Vector3(0, TABLE + sy / 2, 0);
  const HOLD = new THREE.Vector3(0, 1.02 + sy / 2, 0);
  const pts: Partial<Record<Target, THREE.Vector3>> = {};
  const bases: Record<string, V3> = {};
  const obstacles: Capsule[] = [];
  let door: THREE.Mesh | null = null;
  const conveyor = (from: V3, to: V3, w = .42) => { const a = v(from), b = v(to), len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(.5); const c = box(staticGroup, [len, .06, w], [mid.x, TABLE - .03, mid.z], M.dark); c.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); for (const s of [-1, 1]) { const rail = box(staticGroup, [len, .05, .03], [mid.x, TABLE + .01, mid.z], M.accent); rail.rotation.y = c.rotation.y; rail.position.addScaledVector(new THREE.Vector3(-Math.sin(-c.rotation.y), 0, Math.cos(-c.rotation.y)).multiplyScalar(s * w / 2), 1); } for (const t of [.1, .9]) { const p = a.clone().lerp(b, t); box(staticGroup, [.06, TABLE - .06, .06], [p.x, (TABLE - .06) / 2, p.z], M.frame); } };
  const curtain = (x: number, z: number, h = 1.8) => { box(staticGroup, [.05, h, .05], [x, h / 2, z], M.dark); box(staticGroup, [.016, h - .3, .016], [x, h / 2 + .05, z + .03], M.accent); };
  if (processFam) {
    bases[proc.name] = [0, 0, -1.0];
    if (handler) bases[handler.name] = [-1.45, 0, .15];
    if (placer) bases[placer.name] = [1.15, 0, .35];
    pts.work = W; pts.hold = HOLD;
    if (scene.level === "full") {
      if (handler) { pts.infeed = new THREE.Vector3(-1.05, TABLE + sy / 2, .95); pts.outfeed = new THREE.Vector3(-1.05, TABLE + sy / 2, -.8); conveyor([-1.05, 0, 1.6], [-1.05, 0, .75]); conveyor([-1.05, 0, -.6], [-1.05, 0, -1.5]); }
      else { conveyor([1.9, 0, 0], [-1.9, 0, 0], Math.max(.42, sz + .12)); }
      if (placer) { pts.tray = new THREE.Vector3(1.3, TABLE + .05, 1.05); box(staticGroup, [.6, TABLE, .45], [1.3, TABLE / 2, 1.05], M.frame); box(staticGroup, [.55, .04, .4], [1.3, TABLE + .02, 1.05], M.machine); }
    }
    if (proc.tool === "screwdriver") { pts.feeder = new THREE.Vector3(.65, TABLE + .12, -.75); box(staticGroup, [.22, TABLE + .08, .22], [.65, (TABLE + .08) / 2, -.75], M.machine); }
    if (proc.tool === "spot-gun" || proc.tool === "torch") box(staticGroup, [.22, .95, .22], [-.7, .475, -1.05], M.machine);
    if (handler && scene.level === "full" && !pts.work) pts.work = HOLD;
  } else if (tending) {
    bases[proc.name] = [0, 0, -.2];
    const press = fam === "press-tending";
    box(staticGroup, [1.6, 1.9, 1.1], [0, .95, -1.85], M.machine); box(staticGroup, [1.6, .5, .1], [0, 1.75, -1.25], M.machine);
    box(staticGroup, [.3, 1.9, .1], [-.65, .95, -1.25], M.machine); box(staticGroup, [.3, 1.9, .1], [.65, .95, -1.25], M.machine);
    obstacles.push({ owner: "Machine", name: "left door pillar", a: [-.65, 0, -1.22], b: [-.65, 1.9, -1.22], r: .15 }, { owner: "Machine", name: "right door pillar", a: [.65, 0, -1.22], b: [.65, 1.9, -1.22], r: .15 }, { owner: "Machine", name: "header", a: [-.8, 1.62, -1.22], b: [.8, 1.62, -1.22], r: .12 });
    box(staticGroup, [.2, .2, .2], [0, 1.08, -1.75], M.dark); if (!press) cyl(staticGroup, .09, .12, [0, 1.08, -1.6], M.steel).rotation.x = Math.PI / 2;
    door = box(dyn(), [1.0, 1.15, .04], [0, 1.05, -1.17], M.smoked);
    pts.machine = new THREE.Vector3(0, 1.08, -1.48); pts.home = new THREE.Vector3(0, 1.4, -.45);
    if (scene.level === "full") { pts.infeed = new THREE.Vector3(1.0, TABLE + sy / 2, .45); pts.outfeed = new THREE.Vector3(-1.0, TABLE + sy / 2, .45); conveyor([1.0, 0, 1.4], [1.0, 0, .3]); conveyor([-1.0, 0, .3], [-1.0, 0, 1.4]); }
    else { pts.tray = new THREE.Vector3(1.0, TABLE + sy / 2, .5); box(staticGroup, [.6, TABLE, .5], [1.0, TABLE / 2, .5], M.frame); for (const z of [0, 1.05]) curtain(1.42, z); }
  } else {
    bases[proc.name] = [0, .3, 0]; box(staticGroup, [.5, .3, .5], [0, .15, 0], M.frame);
    pts.infeed = new THREE.Vector3(1.05, TABLE + sy / 2, 0); conveyor([2.0, 0, 0], [.85, 0, 0], Math.max(.42, sz + .1));
    if (fam === "pick-place" || fam === "inspection") { pts.infeed.z = .35; pts.outfeed = new THREE.Vector3(-1.0, TABLE + sy / 2, .35); conveyor([-.85, 0, .35], [-2.0, 0, .35], Math.max(.42, sz + .1)); }
    if (fam === "inspection") { pts.camera = new THREE.Vector3(0, 1.3, -.8); box(staticGroup, [.08, 1.9, .08], [.35, .95, -.95], M.dark); box(staticGroup, [.45, .06, .06], [.15, 1.88, -.95], M.dark); box(staticGroup, [.12, .14, .12], [0, 1.78, -.85], M.machine); box(staticGroup, [.08, .02, .08], [0, 1.7, -.85], M.smoked); pts.reject = new THREE.Vector3(-.75, .62, -.55); box(staticGroup, [.4, .55, .4], [-.75, .275, -.55], M.amber); }
  }
  // Fixed hardware the arm must clear: fence posts in operator-free cells, plus feeders, cleaners and camera posts.
  if (!scene.operator) for (const [x, z] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 1.9], [2.1, 1.9], [0, -2.1]]) { box(staticGroup, [.06, 1.8, .06], [x, .9, z], M.accent); obstacles.push({ owner: "Fence", name: "post", a: [x, 0, z], b: [x, 1.8, z], r: .04 }); }
  if (pts.feeder) obstacles.push({ owner: "Screw feeder", name: "body", a: [.65, 0, -.75], b: [.65, TABLE - .2, -.75], r: .12 });
  if (proc.tool === "spot-gun" || proc.tool === "torch") obstacles.push({ owner: proc.tool === "torch" ? "Torch cleaner" : "Tip dresser", name: "body", a: [-.7, 0, -1.05], b: [-.7, .95, -1.05], r: .13 });
  if (fam === "inspection") obstacles.push({ owner: "Camera stand", name: "post", a: [.35, 0, -.95], b: [.35, 1.9, -.95], r: .05 });
  // Operator, light curtain and station hardware for the semi level.
  const unitPos: THREE.Vector3[] = [];
  let disc: THREE.Group | null = null, shuttle: THREE.Group | null = null;
  const opStand = new THREE.Vector3(), opReach = new THREE.Vector3();
  if (processFam && scene.level === "semi") {
    if (scene.station === "turntable") {
      const r = Math.max(.6, Math.hypot(sx, sz) / 2 + .2), off = r * .62;
      disc = dyn(); disc.position.set(0, 0, off);
      box(staticGroup, [.5, TABLE - .1, .5], [0, (TABLE - .1) / 2, off], M.frame);
      cyl(disc, r + .1, .06, [0, TABLE - .07, 0], M.steel, 40);
      box(disc, [2 * r + .2, .9, .04], [0, TABLE + .4, 0], M.smoked);
      unitPos.push(new THREE.Vector3(0, 0, -off), new THREE.Vector3(0, 0, off));
      opStand.set(0, 0, 2 * off + .85); opReach.set(0, 0, 2 * off);
      for (const x of [-.9, .9]) curtain(x, 2 * off + .45);
    } else if (scene.station === "shuttle") {
      shuttle = dyn(); const span = Math.max(1.4, sx + .5);
      box(staticGroup, [2 * span + 1.4, .08, .12], [0, TABLE - .14, -.25], M.dark); box(staticGroup, [2 * span + 1.4, .08, .12], [0, TABLE - .14, .25], M.dark);
      unitPos.push(new THREE.Vector3(-span / 2, 0, 0), new THREE.Vector3(span / 2, 0, 0));
      opStand.set(span, 0, 1.1); opReach.set(span, 0, .4);
      for (const s of [-1, 1]) { curtain(s * span * .75, .8); curtain(s * span * .75, -.8); }
    } else { unitPos.push(new THREE.Vector3(0, 0, 0)); opStand.set(0, 0, 1.35); opReach.set(0, 0, .55); curtain(-.8, .95); curtain(.8, .95); }
  } else if (scene.operator) {
    if (tending) { opStand.set(1.9, 0, .55); opReach.set(1.25, 0, .5); }
    else if (fam === "palletizing" || fam === "depalletizing") { opStand.set(0, 0, -2.15); opReach.set(0, 0, -1.65); curtain(-.8, -1.7); curtain(.8, -1.7); }
    else if (fam === "case-packing") { opStand.set(0, 0, -1.75); opReach.set(0, 0, -1.2); curtain(-.6, -1.4); curtain(.6, -1.4); }
    else { opStand.set(1.85, 0, .9); opReach.set(1.6, 0, .35); curtain(1.4, .9); }
  }
  if (processFam && scene.level === "semi" && !disc) for (const p of unitPos) box(staticGroup, [Math.max(.5, sx + .15), TABLE - .1, Math.max(.4, sz + .15)], [p.x, (TABLE - .1) / 2, p.z], M.frame);
  if (processFam && scene.level === "full" && handler) box(staticGroup, [.5, TABLE - .3, .5], [0, (TABLE - .3) / 2, 0], M.frame);
  // ---- workpiece units: main item, child parts on the top face, process marks
  // With a handler gripping the -x face, operations and placed parts stay clear of its gripper.
  const held = Boolean(handler) && scene.level === "full";
  const xSpan = (t: number, f: number) => held ? THREE.MathUtils.lerp(Math.min(-sx / 2 + .15, sx * .3), sx / 2 * f, t) : (t - .5) * sx * f;
  const opPoint = (i: number, n: number) => { const t = n <= 1 ? .5 : i / (n - 1); return new THREE.Vector3(xSpan(t, .7), sy / 2, ((i % 2) - .5) * sz * .35); };
  const partPoint = (i: number, n: number) => { const t = n <= 1 ? .5 : i / (n - 1); return new THREE.Vector3(xSpan(t, .75), sy / 2 + .012, (i % 2 ? .3 : -.3) * sz); };
  const makeUnit = (parent: THREE.Object3D) => {
    const g = dyn(parent); box(g, [sx, sy, sz], [0, 0, 0], fam === "painting" ? M.frame : M.steel);
    const parts = Array.from({ length: spec.parts.value }, (_, i) => box(g, [Math.min(.08, sx / 4), .024, Math.min(.05, sz / 4)], partPoint(i, spec.parts.value).toArray(), M.amber));
    const marks = Array.from({ length: Math.min(cycle.ops, 60) }, (_, i) => { const p = opPoint(i, cycle.ops); const m = proc.tool === "torch" ? box(g, [.012, .01, sz * .35], [p.x, p.y + .006, p.z + sz * .17], M.dark) : proc.tool === "nozzle" ? box(g, [sx * .8, .008, sz * .8], [0, sy / 2 + .002, 0], M.accent) : box(g, [.016, .008, .016], [p.x, p.y + .005, p.z], M.dark); m.visible = false; return m; });
    if (proc.tool === "nozzle") marks.forEach(m => { m.scale.set(1, 1, .04); });
    return { g, parts, marks };
  };
  const units: ReturnType<typeof makeUnit>[] = [];
  const unitParent = disc ?? shuttle ?? group;
  if (processFam) { const n = scene.level === "semi" ? unitPos.length : 1; for (let i = 0; i < n; i++) units.push(makeUnit(unitParent)); }
  // Kit tray / input / output items for handling families
  const item = dyn(); box(item, [sx, sy, sz], [0, 0, 0], fam === "palletizing" || fam === "depalletizing" || fam === "case-packing" ? M.amber : M.steel); item.visible = false;
  const waiting = dyn(); box(waiting, [sx, sy, sz], [0, 0, 0], (item.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial);
  const partCarry = dyn(); box(partCarry, [.07, .024, .045], [0, 0, 0], M.amber); partCarry.visible = false;
  // Pallet / case slots
  const slotPts: THREE.Vector3[] = []; const slotMeshes: THREE.Mesh[] = [];
  if (fam === "palletizing" || fam === "depalletizing") {
    const pc = new THREE.Vector3(0, 0, -1.0); box(staticGroup, [1.2, .14, .8], [pc.x, .07, pc.z], M.frame); pts.pallet = pc;
    if (scene.level === "full") conveyor([-.7, 0, -1.0], [-2.2, 0, -1.0], .9);
    const cols = Math.max(1, Math.floor(1.2 / sx)), rows = Math.max(1, Math.floor(.8 / sz)), per = cols * rows;
    for (let k = 0; k < cycle.ops; k++) { const L = Math.floor(k / per), j = k % per, c = j % cols, r = Math.floor(j / cols); slotPts.push(new THREE.Vector3(pc.x + (c - (cols - 1) / 2) * sx, .14 + sy * (L + .5), pc.z + (r - (rows - 1) / 2) * sz)); }
  } else if (fam === "case-packing") {
    const cc = new THREE.Vector3(0, TABLE, -.85); const cols = 3, rows = Math.max(1, Math.ceil(cycle.ops / 3)); const cw = cols * sx + .04, cd = rows * sz + .04;
    box(staticGroup, [Math.max(.6, cw + .2), TABLE, Math.max(.5, cd + .2)], [cc.x, TABLE / 2, cc.z], M.frame);
    const caseG = dyn(); caseG.position.copy(cc); box(caseG, [cw, .01, cd], [0, .005, 0], M.amber); for (const s of [-1, 1]) { box(caseG, [cw, sy * .8, .008], [0, sy * .4, s * cd / 2], M.amber); box(caseG, [.008, sy * .8, cd], [s * cw / 2, sy * .4, 0], M.amber); }
    pts.case = cc; for (let k = 0; k < cycle.ops; k++) slotPts.push(new THREE.Vector3(cc.x + ((k % cols) - (cols - 1) / 2) * sx, TABLE + .01 + sy / 2, cc.z + (Math.floor(k / cols) - (rows - 1) / 2) * sz));
  }
  for (const p of slotPts) { const m = box(group, [sx * .96, sy * .96, sz * .96], p.toArray(), M.amber); m.visible = false; slotMeshes.push(m); }
  // ---- operator figure
  const operator = dyn(); operator.visible = scene.operator;
  box(operator, [.36, .62, .22], [0, 1.2, 0], M.accent); cyl(operator, .11, .2, [0, 1.65, 0], M.body); box(operator, [.14, .85, .16], [-.1, .43, 0], M.dark); box(operator, [.14, .85, .16], [.1, .43, 0], M.dark);
  const armL = dyn(operator), armR = dyn(operator); armL.position.set(-.24, 1.45, 0); armR.position.set(.24, 1.45, 0); box(armL, [.09, .6, .09], [0, -.3, 0], M.accent); box(armR, [.09, .6, .09], [0, -.3, 0], M.accent);
  // ---- robots
  const arm = (r: SceneRobot) => {
    const base = bases[r.name] ?? [0, 0, -1], scale = r.tool === "cobot" ? .82 : 1;
    if (base[1] === 0 && !bases[r.name]) bases[r.name] = base;
    const dims = { h1: .45 * scale, a1: .15 * scale, L2: .7 * scale, L3: .75 * scale, d6: .09 * scale };
    const a = ctx.buildArm(scale, dims, r.tool === "cobot" ? M.steel : M.body, M.frame, M.dark); a.root.position.copy(v(base)); group.add(a.root);
    const tool = new THREE.Group(); tool.userData.dynamic = true; a.j6.add(tool);
    const L = TOOL_LEN[r.tool]; const caps: [number[], number[], number, string][] = [];
    const t = r.tool;
    if (t === "spot-gun") { box(tool, [.13, .15, .22], [0, 0, .1], M.frame); box(tool, [.045, .3, .045], [0, .14, .2], M.steel); box(tool, [.045, .045, .18], [0, .29, .28], M.steel); box(tool, [.04, .28, .04], [0, .15, .36], M.steel); caps.push([[0, 0, 0], [0, 0, .22], .08, "gun body"], [[0, .29, .2], [0, .29, .36], .03, "C-frame"]); }
    else if (t === "torch") { cyl(tool, .03, .08, [0, 0, .04], M.dark).rotation.x = Math.PI / 2; cyl(tool, .018, .26, [0, 0, .19], M.steel).rotation.x = Math.PI / 2; cyl(tool, .014, .04, [0, 0, .31], M.amber).rotation.x = Math.PI / 2; caps.push([[0, 0, 0], [0, 0, .3], .035, "torch"]); }
    else if (t === "screwdriver") { cyl(tool, .04, .2, [0, 0, .1], M.machine).rotation.x = Math.PI / 2; cyl(tool, .008, .1, [0, 0, .25], M.steel).rotation.x = Math.PI / 2; caps.push([[0, 0, 0], [0, 0, .3], .045, "screwdriver"]); }
    else if (t === "nozzle") { cyl(tool, .035, .16, [0, .05, .08], M.amber).rotation.x = Math.PI / 2; box(tool, [.06, .06, .1], [0, 0, .12], M.frame); cyl(tool, .006, .08, [0, 0, .22], M.steel).rotation.x = Math.PI / 2; caps.push([[0, 0, 0], [0, 0, .26], .05, "dispense valve"]); }
    else if (t === "spindle") { cyl(tool, .045, .18, [0, 0, .09], M.machine).rotation.x = Math.PI / 2; cyl(tool, .07, .02, [0, 0, .22], M.dark).rotation.x = Math.PI / 2; caps.push([[0, 0, 0], [0, 0, .24], .075, "spindle"]); }
    else if (t === "spray") { box(tool, [.07, .12, .14], [0, 0, .07], M.frame); cyl(tool, .015, .08, [0, 0, .18], M.steel).rotation.x = Math.PI / 2; caps.push([[0, 0, 0], [0, 0, .22], .06, "spray gun"]); }
    else if (t === "vacuum") { box(tool, [.06, .06, .12], [0, 0, .06], M.frame); box(tool, [Math.min(.4, sx), .03, Math.min(.32, sz)], [0, 0, .18], M.frame); caps.push([[0, 0, 0], [0, 0, .2], .05, "vacuum head"], [[-.15, 0, .18], [.15, 0, .18], .04, "vacuum plate"]); }
    else if (t === "handler") { box(tool, [.08, .08, .16], [0, 0, .08], M.frame); box(tool, [.04, .24, .2], [0, 0, .22], M.frame); caps.push([[0, 0, 0], [0, 0, .2], .06, "gripper body"], [[0, -.1, .24], [0, .1, .24], .04, "gripper plate"]); }
    else { box(tool, [.08, .07, .1], [0, 0, .05], M.frame); box(tool, [.015, .04, .08], [-.03, 0, .14], M.steel); box(tool, [.015, .04, .08], [.03, 0, .14], M.steel); if (t === "cobot") box(tool, [.05, .045, .05], [.065, .05, .07], M.machine); caps.push([[0, 0, 0], [0, 0, L], .05, t === "cobot" ? "gripper and camera" : "gripper"]); }
    const toward = (W.clone().sub(v(base))).setY(0).normalize();
    const home = r.role === "process" && pts.home ? pts.home.clone() : v(base).addScaledVector(toward, .45).setY(1.3);
    let last = home.clone(), start = home.clone(), key = "", lastN = UP.clone();
    const tcp = new THREE.Vector3(), nNow = UP.clone();
    const pose = (target: THREE.Vector3, n: THREE.Vector3, k: number, newKey: string) => {
      if (key !== newKey) { start.copy(last); key = newKey; lastN.copy(nNow); }
      // A raised mid-point keeps transfers above fixtures and parts.
      last.lerpVectors(start, target, smooth(k)); if (newKey.indexOf("move") >= 0) last.y += Math.sin(Math.PI * k) * .18;
      nNow.copy(lastN).lerp(n, smooth(k)).normalize(); tcp.copy(last);
      const flange = last.clone().addScaledVector(nNow, L);
      const radial = flange.clone().sub(v(base)); radial.y = 0; radial.normalize();
      const wrist = flange.clone().addScaledVector(radial, -dims.d6);
      const dx = wrist.x - base[0], dz = wrist.z - base[2], rr = Math.hypot(dx, dz) - dims.a1, y = wrist.y - base[1] - dims.h1, D = Math.hypot(rr, y);
      const alpha = Math.atan2(y, rr) + Math.acos(THREE.MathUtils.clamp((dims.L2 * dims.L2 + D * D - dims.L3 * dims.L3) / (2 * dims.L2 * Math.max(D, 1e-6)), -1, 1));
      const beta = Math.atan2(y - dims.L2 * Math.sin(alpha), rr - dims.L2 * Math.cos(alpha));
      a.joints[0].rotation.y = Math.atan2(-dz, dx); a.joints[1].rotation.z = alpha - Math.PI / 2; a.joints[2].rotation.z = beta - (alpha - Math.PI / 2); a.joints[3].rotation.x = 0; a.joints[4].rotation.z = -beta;
      a.root.updateWorldMatrix(true, true);
      tool.quaternion.copy(a.j6.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), nNow.clone().negate()));
      tool.updateWorldMatrix(true, true);
    };
    const capsules = (): Capsule[] => {
      const p = [a.joints[1], a.joints[2], a.joints[4], a.j6].map(j => j.getWorldPosition(new THREE.Vector3()).toArray() as V3);
      const local = (q: number[]) => tool.localToWorld(v(q)).toArray() as V3;
      return [{ owner: r.name, name: "upper arm", a: p[0], b: p[1], r: .14 * scale }, { owner: r.name, name: "forearm", a: p[1], b: p[2], r: .1 * scale }, { owner: r.name, name: "wrist", a: p[2], b: p[3], r: .07 * scale }, ...caps.map(([x, y, rad, name]) => ({ owner: r.name, name, a: local(x), b: local(y), r: rad }))];
    };
    pose(home, UP, 1, "init");
    return { r, pose, capsules, home, tcp, n: nNow };
  };
  const robots = scene.robots.map(arm);
  const byName = Object.fromEntries(robots.map(r => [r.r.name, r]));
  // ---- per-frame resolution of beats into poses
  const half = (n: THREE.Vector3) => Math.abs(n.x) * sx / 2 + Math.abs(n.y) * sy / 2 + Math.abs(n.z) * sz / 2;
  const holdIdx = cycle.beats.findIndex(b => b.target === "hold"), unloadIdx = cycle.beats.findIndex(b => /^Unload finished item/.test(b.action));
  let baked = false, frame = 0;
  const render = () => {
    const beat = cycle.beat, k = cycle.progress, i = cycle.stepIndex, opN = cycle.ops;
    const procUnitIndex = scene.level === "semi" && unitPos.length > 1 ? cycle.station : 0;
    // Station motion
    if (disc) disc.rotation.y = Math.PI * (cycle.station + cycle.indexProgress);
    if (shuttle) { const span = unitPos[1].x - unitPos[0].x, from = cycle.station === 0 ? span / 2 : -span / 2; shuttle.position.x = THREE.MathUtils.lerp(from, -from, smooth(cycle.indexProgress)); }
    units.forEach((u, idx) => { u.g.position.copy(unitPos[idx] ?? new THREE.Vector3()).setY(TABLE + sy / 2); if (disc && idx === 1) u.g.position.z = unitPos[1].z; });
    // Process-station workpiece placement in the full level
    const work = units[0];
    if (processFam && scene.level === "full" && work) {
      if (handler) {
        const h = byName[handler.name];
        if (i < holdIdx) { work.g.position.copy(pts.infeed!); if (beat.target === "infeed" && beat.robot === handler.name) {/* waiting to be gripped */} }
        else if (i > unloadIdx) work.g.position.copy(pts.outfeed!);
        else work.g.position.copy(h.tcp).addScaledVector(h.n, -half(h.n));
      } else {
        const first = i === 0 ? k : 1, lastB = i === cycle.beats.length - 1 && /conveyor carries/.test(beat.action) ? k : 0;
        work.g.position.set(1.6 * (1 - first) - 1.6 * lastB, TABLE + sy / 2, 0);
      }
    }
    // Child parts and marks
    units.forEach((u, idx) => {
      const isProc = idx === procUnitIndex;
      const loadIdx = scene.level === "semi" ? cycle.loadState.index : 0;
      u.parts.forEach((p, j) => {
        if (scene.level === "full") { const placeEnd = cycle.beats.findIndex(b => b.part === j && /^Place part/.test(b.action)); p.visible = i > placeEnd; }
        else p.visible = isProc && !(cycle.operating && !cycle.parallel) ? true : loadIdx > 3 + j;
      });
      u.marks.forEach((m, j) => {
        const vis = isProc && j < cycle.done && !/^Index|^Shuttle/.test(beat.action);
        m.visible = vis || (isProc && proc.tool === "nozzle" && j === cycle.done && beat.path);
        if (proc.tool === "nozzle" && m.visible) m.scale.z = j < cycle.done ? 1 : Math.max(.04, k);
      });
    });
    // Robots
    for (const rb of robots) {
      const active = beat.robot === rb.r.name;
      if (!active) { rb.pose(rb.tcp.clone(), rb.n.clone(), 1, `hold-${rb.r.name}`); continue; }
      let target = (beat.target && pts[beat.target]) ? pts[beat.target]!.clone() : rb.home.clone(), n = UP.clone(), moveKey = `move-${i}`;
      const t = beat.target;
      if (t === "home") target = rb.home.clone();
      if (rb.r.role === "handler") {
        n = new THREE.Vector3(-1, 0, 0);
        if (t === "infeed" || t === "outfeed") target = pts[t]!.clone().add(new THREE.Vector3(-sx / 2, 0, 0));
        if (t === "hold") target = HOLD.clone().add(new THREE.Vector3(-sx / 2, 0, 0));
        if (t === "home") n = UP.clone();
      } else if (rb.r.role === "placer") {
        if (t === "tray") target = pts.tray!.clone().add(new THREE.Vector3(((beat.part ?? 0) % 4 - 1.5) * .1, .03, 0));
        if (t === "work") { const wp = work ? work.g.position.clone() : W.clone(); target = wp.add(partPoint(beat.part ?? 0, spec.parts.value)).add(new THREE.Vector3(0, .02, 0)); }
      } else if (processFam && t === "work") {
        const wp = units[procUnitIndex]?.g.getWorldPosition(new THREE.Vector3()) ?? W.clone();
        const op = beat.op ?? 0, p = opPoint(op, opN);
        n = new THREE.Vector3(held ? .35 : 0, .8, -.6).normalize();
        target = wp.clone().add(p);
        if (beat.action === "Approach") target.addScaledVector(n, .08 * (1 - k));
        if (beat.action === "Retract") target.addScaledVector(n, .08 * k);
        if (beat.path) {
          if (proc.tool === "torch") target.z += sz * .35 * k;
          else if (proc.tool === "nozzle") { const per = 2 * (sx + sz) * .8, d = k * per, ax = sx * .4, az = sz * .4; const q = d < 2 * ax ? [-ax + d, -az] : d < 2 * ax + 2 * az ? [ax, -az + d - 2 * ax] : d < 4 * ax + 2 * az ? [ax - (d - 2 * ax - 2 * az), az] : [-ax, az - (d - 4 * ax - 2 * az)]; target.set(wp.x + q[0], wp.y + sy / 2, wp.z + q[1]); }
          else if (proc.tool === "spray") { n = UP.clone(); target.set(wp.x - sx * .5 + sx * k, wp.y + sy / 2 + .2, wp.z + (op % 3 - 1) * sz * .3); }
          else if (proc.tool === "spindle") { target.set(wp.x - sx * .45 + sx * .9 * k, wp.y + sy / 2, wp.z + (op % 2 ? 1 : -1) * sz * .42); }
        }
        moveKey = beat.action === "Approach" ? `move-${i}` : `seg-${i}`;
        if (beat.path || beat.action !== "Approach") { rb.pose(target, n, beat.path ? 1 : k, beat.path ? `path-${i}` : moveKey); continue; }
      } else if (t === "feeder") target = pts.feeder!.clone();
      else if (t === "machine") { n = new THREE.Vector3(0, 0, 1); target = pts.machine!.clone(); }
      else if (t === "pallet" || t === "case") { target = (slotPts[beat.op ?? 0] ?? pts[t]!).clone(); target.y += sy / 2; }
      else if (t === "infeed" || t === "outfeed" || t === "tray" || t === "reject") { target = pts[t]!.clone(); target.y += (t === "reject" ? .15 : sy / 2); }
      else if (t === "camera") target = pts.camera!.clone();
      rb.pose(target, n, k, moveKey);
    }
    // Carried items and waiting items
    const p = byName[proc.name];
    const carryItem = beat.carry === "item" && beat.robot === proc.name || (beat.robot === proc.name && /^Place|Present/.test(beat.action));
    item.visible = !processFam && carryItem;
    if (item.visible) item.position.copy(p.tcp).addScaledVector(p.n, -half(p.n));
    waiting.visible = !processFam && fam !== "depalletizing";
    if (waiting.visible) { const src = pts.infeed ?? pts.tray; if (scene.level === "semi" && tending) waiting.position.copy(pts.tray!); else if (src) waiting.position.copy(src); waiting.visible = !(beat.robot === proc.name && /^Pick/.test(beat.action) && k > .6) && !(carryItem); }
    if (fam === "depalletizing") { waiting.visible = false; }
    slotMeshes.forEach((m, j) => { m.visible = fam === "depalletizing" ? j >= cycle.done && !(j === cycle.done && (carryItem || (beat.target === "pallet" && k > .9))) : j < cycle.done; });
    if (door) { const open = /door opens/.test(beat.action) ? k : /door closes/.test(beat.action) ? 1 - k : /Unload finished part/.test(beat.action) ? 1 : 0; door.position.x = open * .95; }
    if (placer) { const c = byName[placer.name]; partCarry.visible = beat.robot === placer.name && beat.carry === "part"; if (partCarry.visible) partCarry.position.copy(c.tcp).add(new THREE.Vector3(0, -.015, 0)); }
    // Operator
    if (scene.operator) {
      const ls = cycle.loadState, busy = cycle.operating && !ls.ready;
      const reach = busy && /Load|Seat|Close|Place|Lay|Bring|Erect|Remove|Unload/.test(ls.beat.action);
      const stand = opStand.clone(); if (scene.station === "shuttle" && unitPos.length > 1) stand.x *= cycle.station === 0 ? 1 : -1;
      operator.position.copy(stand).lerp(opReach.clone().setX(stand.x), reach ? .25 * Math.sin(Math.PI * ls.progress) : 0); operator.position.y = 0;
      operator.lookAt(new THREE.Vector3(stand.x * .3, 0, 0));
      armL.rotation.x = armR.rotation.x = reach ? -1.1 - .3 * Math.sin(Math.PI * 2 * ls.progress) : -.1;
    }
    // Clearance observation
    const caps = robots.flatMap(r => r.capsules());
    if (scene.operator) { const o = operator.position; caps.push({ owner: "Operator", name: "body", a: [o.x, .2, o.z], b: [o.x, 1.65, o.z], r: .22 }); }
    if (disc) caps.push({ owner: "Divider", name: "wall", a: disc.localToWorld(new THREE.Vector3(-.8, TABLE + .4, 0)).toArray() as V3, b: disc.localToWorld(new THREE.Vector3(.8, TABLE + .4, 0)).toArray() as V3, r: .03 });
    cycle.observe([...caps, ...obstacles]);
    if (!baked && ++frame > 2) { ctx.bakeStatic(staticGroup); baked = true; }
  };
  render();
  const step = (dt: number) => { let left = Math.max(0, dt); while (left > 1e-9) { const d = Math.min(left, 1 / 30); cycle.step(d); left -= d; render(); } };
  return { step, snapshot: () => cycle.snapshot(), dispose() { group.removeFromParent(); group.traverse(o => { if (o instanceof THREE.Mesh) geometries.add(o.geometry); }); geometries.forEach(g => g.dispose()); } };
}

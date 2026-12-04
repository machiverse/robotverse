import { useEffect, useMemo, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { Quaternion, Vector3 } from "three";
import type { RobotModel } from "./robotModel";

export type RobotView = "iso" | "front" | "side" | "top";
type P3 = [number, number, number];

const UP = new Vector3(0, 1, 0);

/** A cylinder between two points (links, joints, motors). */
function Tube({ from, to, r, r2, color, metal = 0.15 }: { from: P3; to: P3; r: number; r2?: number; color: string; metal?: number }) {
  const { mid, quat, len } = useMemo(() => {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const dir = b.clone().sub(a);
    const l = dir.length();
    return { mid: a.clone().add(b).multiplyScalar(0.5), quat: new Quaternion().setFromUnitVectors(UP, dir.normalize()), len: l };
  }, [from, to]);
  return (
    <mesh position={mid} quaternion={quat} castShadow receiveShadow>
      <cylinderGeometry args={[r2 ?? r, r, len, 40]} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={metal} />
    </mesh>
  );
}

function Block({ min, max, color }: { min: P3; max: P3; color: string }) {
  const size: P3 = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const pos: P3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  return (
    <mesh position={pos} castShadow receiveShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.15} />
    </mesh>
  );
}

const STEEL = "#9aa3ad";
const DARK = "#23262c";

/** Six-axis industrial arm: lower arm upright, forearm level (the usual catalogue pose). */
function Articulated({ m }: { m: RobotModel }) {
  const R = m.reach;
  const k = m.bulk;
  const a1 = 0.118 * R, h = 0.25 * R, l2 = 0.406 * R, a3 = 0.085 * R, l4 = 0.483 * R, l6 = 0.081 * R;
  const yF = h + l2 + a3; // forearm axis height
  const x5 = a1 + l4; // wrist centre
  const w = 0.049 * R * k; // half width of the lower arm
  const sevenAxis = m.axes >= 7;
  return (
    <group>
      <Block min={[-0.145 * R * k, 0, -0.145 * R * k]} max={[0.145 * R * k, 0.014 * R, 0.145 * R * k]} color={DARK} />
      <Tube from={[0, 0.014 * R, 0]} to={[0, 0.125 * R, 0]} r={0.113 * R * k} color={DARK} />
      <Tube from={[0, 0.125 * R, 0]} to={[0, 0.178 * R, 0]} r={0.124 * R * k} color={m.body} />
      <Block min={[-0.12 * R * k, 0.178 * R, -0.094 * R * k]} max={[a1 + 0.08 * R * k, 0.212 * R, 0.094 * R * k]} color={m.body} />
      <Block min={[a1 - 0.09 * R * k, 0.212 * R, -0.094 * R * k]} max={[a1 + 0.08 * R * k, h + 0.02 * R, -w]} color={m.body} />
      <Block min={[a1 - 0.09 * R * k, 0.212 * R, w]} max={[a1 + 0.08 * R * k, h + 0.02 * R, 0.094 * R * k]} color={m.body} />
      <Tube from={[a1, h, -0.094 * R * k]} to={[a1, h, 0.094 * R * k]} r={0.075 * R * k} color={m.body} />
      {/* lower arm */}
      <Block min={[a1 - w, h, -0.87 * w]} max={[a1 + w, h + l2, 0.87 * w]} color={m.body} />
      <Tube from={[a1, h, -0.87 * w]} to={[a1, h, 0.87 * w]} r={0.07 * R * k} color={m.body} />
      {sevenAxis && <Tube from={[a1, h + l2 * 0.5, -1.15 * w]} to={[a1, h + l2 * 0.5, 1.15 * w]} r={0.06 * R * k} color={m.trim} />}
      {/* balancer */}
      {m.reach > 1.2 && <Tube from={[-0.098 * R * k, 0.226 * R, 0]} to={[a1 - 1.4 * w, h + l2 * 0.52, 0]} r={0.036 * R * k} color={m.body} />}
      {/* elbow housing */}
      <Tube from={[a1, h + l2, -0.087 * R * k]} to={[a1, h + l2, 0.087 * R * k]} r={0.072 * R * k} color={m.body} />
      <Block min={[a1 - 0.079 * R * k, h + l2, -0.072 * R * k]} max={[a1 + 0.098 * R * k, yF + 0.064 * R * k, 0.072 * R * k]} color={m.body} />
      {/* forearm, wrist, flange */}
      <Tube from={[a1 + 0.098 * R * k, yF, 0]} to={[a1 + 0.26 * R, yF, 0]} r={0.057 * R * k} color={m.body} />
      <Tube from={[a1 + 0.26 * R, yF, 0]} to={[x5 - 0.05 * R * k, yF, 0]} r={0.045 * R * k} color={m.body} />
      <Tube from={[x5, yF, -0.056 * R * k]} to={[x5, yF, 0.056 * R * k]} r={0.042 * R * k} color={m.body} />
      <Tube from={[x5, yF, 0]} to={[x5 + l6 - 0.008 * R, yF, 0]} r={0.032 * R * k} color={m.body} />
      <Tube from={[x5 + l6 - 0.008 * R, yF, 0]} to={[x5 + l6, yF, 0]} r={0.03 * R * k} color={STEEL} metal={0.6} />
      {/* motors */}
      <Tube from={[-0.045 * R * k, 0.212 * R, 0.068 * R * k]} to={[-0.045 * R * k, 0.3 * R, 0.068 * R * k]} r={0.028 * R * k} color={m.trim} />
      <Tube from={[a1, h, 0.094 * R * k]} to={[a1, h, 0.162 * R * k]} r={0.034 * R * k} color={m.trim} />
      <Tube from={[a1, h + l2, 0.087 * R * k]} to={[a1, h + l2, 0.15 * R * k]} r={0.032 * R * k} color={m.trim} />
      {[-0.042, 0, 0.042].map((z) => (
        <Tube key={z} from={[a1 - 0.079 * R * k, yF + 0.023 * R * k, z * R * k]} to={[a1 - 0.166 * R * k, yF + 0.023 * R * k, z * R * k]} r={0.0225 * R * k} color={m.trim} />
      ))}
    </group>
  );
}

/** Cobot: round joints and tube links, no balancer or exposed motors. */
function Cobot({ m }: { m: RobotModel }) {
  const R = m.reach;
  const r = 0.052 * R * m.bulk; // joint radius
  const h = 0.16 * R, l2 = 0.43 * R, l4 = 0.39 * R;
  const zS = 1.9 * r; // upper arm sits beside the shoulder
  const yE = h + l2;
  const sevenAxis = m.axes >= 7;
  return (
    <group>
      <Tube from={[0, 0, 0]} to={[0, 0.02 * R, 0]} r={1.5 * r} color={DARK} />
      <Tube from={[0, 0.02 * R, 0]} to={[0, h + r, 0]} r={r} color={m.body} />
      <Tube from={[0, h, -r]} to={[0, h, zS + r]} r={r} color={m.body} />
      <Tube from={[0, h, zS + r]} to={[0, h, zS + r + 0.012 * R]} r={r * 0.96} color={m.trim} />
      <Tube from={[0, h, zS]} to={[0, yE, zS]} r={r * 0.82} color={m.body} />
      {sevenAxis && <Tube from={[0, h + l2 * 0.48, zS]} to={[0, h + l2 * 0.56, zS]} r={r * 0.92} color={m.trim} />}
      <Tube from={[0, yE, zS + r]} to={[0, yE, -r * 0.2]} r={r * 0.92} color={m.body} />
      <Tube from={[0, yE, zS + r]} to={[0, yE, zS + r + 0.012 * R]} r={r * 0.88} color={m.trim} />
      <Tube from={[0, yE, 0]} to={[l4, yE, 0]} r={r * 0.68} color={m.body} />
      <Tube from={[l4, yE, -r * 0.75]} to={[l4, yE, r * 1.5]} r={r * 0.7} color={m.body} />
      <Tube from={[l4, yE + r * 0.7, r * 0.9]} to={[l4, yE - r * 1.5, r * 0.9]} r={r * 0.68} color={m.body} />
      <Tube from={[l4 - r * 0.7, yE - r * 1.5, r * 0.9]} to={[l4 + r * 1.5, yE - r * 1.5, r * 0.9]} r={r * 0.66} color={m.body} />
      <Tube from={[l4 + r * 1.5, yE - r * 1.5, r * 0.9]} to={[l4 + r * 1.5 + 0.012 * R, yE - r * 1.5, r * 0.9]} r={r * 0.6} color={STEEL} metal={0.6} />
    </group>
  );
}

/** Four-axis palletizer: parallel links keep the wrist flange facing the floor. */
function Palletizer({ m }: { m: RobotModel }) {
  const R = m.reach;
  const k = m.bulk;
  const a1 = 0.1 * R, h = 0.27 * R, l2 = 0.42 * R, l4 = 0.5 * R;
  const yE = h + l2;
  const xW = a1 + l4;
  const w = 0.046 * R * k;
  return (
    <group>
      <Block min={[-0.15 * R * k, 0, -0.15 * R * k]} max={[0.15 * R * k, 0.014 * R, 0.15 * R * k]} color={DARK} />
      <Tube from={[0, 0.014 * R, 0]} to={[0, 0.13 * R, 0]} r={0.115 * R * k} color={DARK} />
      <Tube from={[0, 0.13 * R, 0]} to={[0, 0.19 * R, 0]} r={0.125 * R * k} color={m.body} />
      <Block min={[-0.13 * R * k, 0.19 * R, -0.09 * R * k]} max={[a1 + 0.08 * R * k, h + 0.02 * R, -w]} color={m.body} />
      <Block min={[-0.13 * R * k, 0.19 * R, w]} max={[a1 + 0.08 * R * k, h + 0.02 * R, 0.09 * R * k]} color={m.body} />
      <Tube from={[a1, h, -0.09 * R * k]} to={[a1, h, 0.09 * R * k]} r={0.07 * R * k} color={m.body} />
      <Block min={[a1 - w, h, -0.8 * w]} max={[a1 + w, yE, 0.8 * w]} color={m.body} />
      {/* parallel link behind the lower arm */}
      <Tube from={[a1 - 0.11 * R * k, h + 0.01 * R, 0]} to={[a1 - 0.11 * R * k, yE + 0.01 * R, 0]} r={0.014 * R * k} color={m.trim} />
      <Tube from={[a1 - 0.13 * R * k, yE + 0.01 * R, 0]} to={[a1, yE, 0]} r={0.018 * R * k} color={m.trim} />
      <Tube from={[a1, yE, -0.08 * R * k]} to={[a1, yE, 0.08 * R * k]} r={0.064 * R * k} color={m.body} />
      {/* forearm and its parallel link */}
      <Block min={[a1 - 0.1 * R * k, yE - 0.75 * w, -0.7 * w]} max={[xW, yE + 0.75 * w, 0.7 * w]} color={m.body} />
      <Tube from={[a1 + 0.02 * R, yE + 0.075 * R * k, 0]} to={[xW, yE + 0.075 * R * k, 0]} r={0.012 * R * k} color={m.trim} />
      <Tube from={[xW, yE, -0.055 * R * k]} to={[xW, yE, 0.055 * R * k]} r={0.045 * R * k} color={m.body} />
      <Block min={[xW - 0.035 * R * k, yE - 0.1 * R, -0.035 * R * k]} max={[xW + 0.035 * R * k, yE + 0.085 * R * k, 0.035 * R * k]} color={m.body} />
      <Tube from={[xW, yE - 0.1 * R, 0]} to={[xW, yE - 0.14 * R, 0]} r={0.05 * R * k} color={m.trim} />
      <Tube from={[xW, yE - 0.14 * R, 0]} to={[xW, yE - 0.15 * R, 0]} r={0.045 * R * k} color={STEEL} metal={0.6} />
      <Tube from={[a1, h, 0.09 * R * k]} to={[a1, h, 0.16 * R * k]} r={0.034 * R * k} color={m.trim} />
      <Tube from={[a1, h, -0.09 * R * k]} to={[a1, h, -0.16 * R * k]} r={0.034 * R * k} color={m.trim} />
    </group>
  );
}

/** SCARA: two horizontal links and a vertical quill. */
function Scara({ m }: { m: RobotModel }) {
  const R = m.reach;
  const k = Math.min(m.bulk, 1.15);
  const l1 = 0.52 * R, l2 = 0.48 * R;
  const h = 0.42 * R; // underside of the first link
  const t = 0.11 * R * k; // link height
  const w = 0.1 * R * k; // link half width
  const x2 = l1, x3 = l1 + l2;
  return (
    <group>
      <Block min={[-0.2 * R * k, 0, -0.16 * R * k]} max={[0.14 * R * k, 0.03 * R, 0.16 * R * k]} color={DARK} />
      <Block min={[-0.17 * R * k, 0.03 * R, -0.12 * R * k]} max={[0.02 * R * k, h + t, 0.12 * R * k]} color={m.body} />
      <Tube from={[0, 0.03 * R, 0]} to={[0, h, 0]} r={0.12 * R * k} color={m.body} />
      <Tube from={[0, h, 0]} to={[0, h + t, 0]} r={w * 1.15} color={m.body} />
      <Block min={[0, h, -w]} max={[x2, h + t, w]} color={m.body} />
      <Tube from={[x2, h, 0]} to={[x2, h + t, 0]} r={w} color={m.body} />
      <Tube from={[x2, h + t, 0]} to={[x2, h + 2 * t, 0]} r={w * 0.95} color={m.body} />
      <Block min={[x2, h + t, -0.85 * w]} max={[x3, h + 2 * t, 0.85 * w]} color={m.body} />
      <Tube from={[x3, h + t, 0]} to={[x3, h + 2.9 * t, 0]} r={w * 0.85} color={m.body} />
      <Tube from={[x2, h + 2 * t, 0]} to={[x2, h + 2.7 * t, 0]} r={w * 0.55} color={m.trim} />
      {/* quill */}
      <Tube from={[x3, h - 0.26 * R, 0]} to={[x3, h + 4.2 * t, 0]} r={0.022 * R * k} color={STEEL} metal={0.7} />
      <Tube from={[x3, h - 0.26 * R, 0]} to={[x3, h - 0.275 * R, 0]} r={0.04 * R * k} color={m.trim} />
      <Tube from={[x3, h + 4.2 * t, 0]} to={[x3, h + 4.35 * t, 0]} r={0.035 * R * k} color={DARK} />
    </group>
  );
}

/** Delta: three arms and parallel rods hanging from a frame; the catalogue reach is the working diameter. */
function Delta({ m }: { m: RobotModel }) {
  const D = m.reach;
  const top = 1.25 * D, yP = 0.42 * D;
  const rb = 0.2 * D, la = 0.36 * D, rp = 0.075 * D, rf = 0.62 * D;
  const arms = [0, 1, 2].map((i) => (i * 2 * Math.PI) / 3 + Math.PI / 2);
  const posts = [0, 1, 2].map((i) => (i * 2 * Math.PI) / 3 + Math.PI / 2 + Math.PI / 3);
  return (
    <group>
      {posts.map((a, i) => {
        const p: P3 = [rf * Math.cos(a), 0, rf * Math.sin(a)];
        const n = posts[(i + 1) % 3];
        return (
          <group key={a}>
            <Tube from={p} to={[p[0], top + 0.08 * D, p[2]]} r={0.022 * D} color={DARK} />
            <Tube from={[p[0], top + 0.08 * D, p[2]]} to={[rf * Math.cos(n), top + 0.08 * D, rf * Math.sin(n)]} r={0.02 * D} color={DARK} />
            <Tube from={[p[0], top + 0.08 * D, p[2]]} to={[0, top + 0.08 * D, 0]} r={0.018 * D} color={DARK} />
          </group>
        );
      })}
      <Tube from={[0, top, 0]} to={[0, top + 0.1 * D, 0]} r={rb * 1.15} color={m.body} />
      <Tube from={[0, top - 0.05 * D, 0]} to={[0, top, 0]} r={rb * 0.8} color={m.trim} />
      {arms.map((a) => {
        const c = Math.cos(a), s = Math.sin(a);
        const shoulder: P3 = [rb * c, top - 0.02 * D, rb * s];
        const elbow: P3 = [(rb + la * 0.82) * c, top - 0.02 * D - la * 0.55, (rb + la * 0.82) * s];
        const off = 0.035 * D;
        return (
          <group key={a}>
            <Tube from={[shoulder[0] - s * 0.05 * D, shoulder[1], shoulder[2] + c * 0.05 * D]} to={[shoulder[0] + s * 0.05 * D, shoulder[1], shoulder[2] - c * 0.05 * D]} r={0.04 * D} color={m.trim} />
            <Tube from={shoulder} to={elbow} r={0.022 * D} color={m.body} />
            {[-1, 1].map((sgn) => (
              <Tube
                key={sgn}
                from={[elbow[0] - sgn * s * off, elbow[1], elbow[2] + sgn * c * off]}
                to={[rp * c - sgn * s * off, yP, rp * s + sgn * c * off]}
                r={0.008 * D}
                color={STEEL}
                metal={0.5}
              />
            ))}
          </group>
        );
      })}
      <Tube from={[0, yP - 0.012 * D, 0]} to={[0, yP + 0.012 * D, 0]} r={rp * 1.25} color={m.trim} />
      <Tube from={[0, yP - 0.05 * D, 0]} to={[0, yP - 0.012 * D, 0]} r={0.03 * D} color={STEEL} metal={0.6} />
      {m.axes >= 4 && <Tube from={[0, yP, 0]} to={[0, top - 0.05 * D, 0]} r={0.01 * D} color={STEEL} metal={0.6} />}
    </group>
  );
}

/** Centre of interest and overall size per family, used to frame the camera. */
function frame(m: RobotModel): { target: P3; span: number } {
  const R = m.reach;
  if (m.family === "delta") return { target: [0, 0.7 * R, 0], span: 1.7 * R };
  if (m.family === "scara") return { target: [0.4 * R, 0.4 * R, 0], span: 1.35 * R };
  return { target: [0.25 * R, 0.4 * R, 0], span: 1.25 * R };
}

function Rig({ m, view, spin }: { m: RobotModel; view: RobotView; spin: boolean }) {
  const { camera } = useThree();
  const controls = useRef<React.ElementRef<typeof OrbitControls>>(null);
  const { target, span } = frame(m);
  useEffect(() => {
    const d = span * 2.05;
    const dir: Record<RobotView, P3> = { iso: [0.72, 0.5, 0.82], front: [1, 0.02, 0], side: [0, 0.02, 1], top: [0.001, 1, 0] };
    const v = new Vector3(...dir[view]).normalize().multiplyScalar(d);
    camera.position.set(target[0] + v.x, target[1] + v.y, target[2] + v.z);
    camera.near = span / 100;
    camera.far = span * 60;
    camera.updateProjectionMatrix();
    controls.current?.target.set(...target);
    controls.current?.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, m.reach, m.family]);
  return <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={span * 0.6} maxDistance={span * 7} maxPolarAngle={Math.PI / 2 - 0.02} autoRotate={spin} autoRotateSpeed={0.9} />;
}

interface Props {
  model: RobotModel;
  view: RobotView;
  showReach: boolean;
  spin: boolean;
  onInteract: () => void;
}

/** WebGL scene for one Directory robot. Loaded on demand (see Robot3DView). */
export default function Robot3DScene({ model: m, view, showReach, spin, onInteract }: Props) {
  const R = m.reach;
  const envelope = m.family === "delta" ? R / 2 : R;
  const grid = envelope * 2.6;
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ fov: 32, position: [2, 1.5, 2] }} onPointerDown={onInteract} onWheel={onInteract} gl={{ antialias: true, alpha: true }}>
      <hemisphereLight args={["#ffffff", "#8a8f9a", 0.85]} />
      <directionalLight position={[R * 1.6, R * 3, R * 2]} intensity={1.5} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-R * 1.5} shadow-camera-right={R * 1.5} shadow-camera-top={R * 1.5} shadow-camera-bottom={-R * 1.5} shadow-camera-far={R * 10} />
      <directionalLight position={[-R * 2, R, -R]} intensity={0.35} />
      {m.family === "articulated" && <Articulated m={m} />}
      {m.family === "cobot" && <Cobot m={m} />}
      {m.family === "palletizer" && <Palletizer m={m} />}
      {m.family === "scara" && <Scara m={m} />}
      {m.family === "delta" && <Delta m={m} />}
      <gridHelper args={[grid, 12, "#8b93a1", "#8b93a1"]} position={[0, 0.0005, 0]} material-transparent material-opacity={0.3} />
      <ContactShadows position={[0, 0.001, 0]} scale={envelope * 2.6} far={R * 2} blur={2.2} opacity={0.32} />
      {showReach && (
        <group rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
          <mesh>
            <circleGeometry args={[envelope, 96]} />
            <meshBasicMaterial color="#6d3fd0" transparent opacity={0.1} depthWrite={false} />
          </mesh>
          <mesh>
            <ringGeometry args={[envelope * 0.992, envelope, 128]} />
            <meshBasicMaterial color="#6d3fd0" />
          </mesh>
        </group>
      )}
      <Rig m={m} view={view} spin={spin} />
    </Canvas>
  );
}

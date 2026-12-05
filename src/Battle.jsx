import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const SLOT_COLORS = ['#ff7a59', '#4cc9f0', '#ffd166', '#b388ff'];
const now = () => performance.now() / 1000;

// Original "clashling": round body, big eyes, two horns, tail. Built from primitives.
function Clashling({ color, position, facing, target, lungeAt, hitAt, fainted, phase }) {
  const g = useRef();
  const body = useRef();
  const base = new THREE.Vector3(...position);
  const toward = new THREE.Vector3(...target).sub(base).setY(0).normalize();

  useFrame(() => {
    const t = now();
    const p = base.clone();
    p.y += Math.sin(t * 2.2 + phase) * 0.06; // idle bob
    const la = t - (lungeAt ?? -9);
    if (la < 0.6) p.addScaledVector(toward, Math.sin((la / 0.6) * Math.PI) * 1.2);
    const ha = t - (hitAt ?? -9);
    if (ha < 0.5) { p.x += Math.sin(ha * 60) * 0.12 * (1 - ha / 0.5); }
    if (fainted) p.y -= 0.6;
    g.current.position.copy(p);
    g.current.rotation.z = fainted ? 1.2 : 0;
    body.current.material.emissive.set(ha < 0.35 && Math.floor(ha * 20) % 2 === 0 ? '#ff2a2a' : '#000000');
  });

  return (
    <group ref={g} rotation={[0, facing, 0]}>
      <mesh ref={body} position={[0, 0.7, 0]} castShadow>
        <sphereGeometry args={[0.7, 32, 24]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.45, 0.35]} scale={[1, 0.7, 0.6]}>
        <sphereGeometry args={[0.45, 24, 16]} />
        <meshStandardMaterial color="#fff4e0" roughness={0.7} />
      </mesh>
      {[-0.25, 0.25].map((x) => (
        <group key={x} position={[x, 0.95, 0.55]}>
          <mesh><sphereGeometry args={[0.16, 16, 12]} /><meshStandardMaterial color="white" /></mesh>
          <mesh position={[0, 0, 0.11]}><sphereGeometry args={[0.08, 12, 8]} /><meshStandardMaterial color="#111" /></mesh>
        </group>
      ))}
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} position={[x, 1.35, 0]} rotation={[0, 0, -x * 1.2]}>
          <coneGeometry args={[0.13, 0.45, 12]} />
          <meshStandardMaterial color="#2b2233" />
        </mesh>
      ))}
      <mesh position={[0, 0.5, -0.75]} rotation={[-1.1, 0, 0]}>
        <coneGeometry args={[0.15, 0.6, 12]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </group>
  );
}

function Platform({ position, color }) {
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[1.9, 48]} />
      <meshStandardMaterial color={color} roughness={0.9} />
    </mesh>
  );
}

// near = my team's slots (seen from behind), far = opponent slots (facing camera).
export default function Battle({ near, far, anim, hp }) {
  const nearPos = (k, n) => [-1.8 + (n === 2 ? (k ? 0.9 : -0.9) : 0), 0, 2.2 + (n === 2 ? (k ? -0.4 : 0.4) : 0)];
  const farPos = (k, n) => [2.2 + (n === 2 ? (k ? 0.9 : -0.9) : 0), 0, -3 + (n === 2 ? (k ? -0.3 : 0.3) : 0)];
  const farCenter = [2.2, 0, -3], nearCenter = [-1.8, 0, 2.2];
  return (
    <Canvas shadows camera={{ position: [-0.3, 2.9, 9], fov: 45 }} onCreated={({ camera }) => camera.lookAt(0.3, 0.5, -0.8)}>
      <color attach="background" args={['#9fd8ff']} />
      <fog attach="fog" args={['#9fd8ff', 12, 28]} />
      <hemisphereLight args={['#ffffff', '#5a7a3a', 1.2]} />
      <directionalLight position={[4, 8, 5]} intensity={1.6} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#8fcf6a" />
      </mesh>
      <Platform position={[nearCenter[0], 0.01, nearCenter[2]]} color="#d9c08a" />
      <Platform position={[farCenter[0], 0.01, farCenter[2]]} color="#d9c08a" />
      {near.slots.map((slot, k) => (
        <Clashling key={slot} phase={k} color={SLOT_COLORS[slot]} position={nearPos(k, near.slots.length)} facing={Math.PI}
          target={farCenter} lungeAt={anim.lunge[slot]} hitAt={anim.hit[near.team]} fainted={hp[near.team] <= 0} />
      ))}
      {far.slots.map((slot, k) => (
        <Clashling key={slot} phase={k + 2} color={SLOT_COLORS[slot]} position={farPos(k, far.slots.length)} facing={-0.5}
          target={nearCenter} lungeAt={anim.lunge[slot]} hitAt={anim.hit[far.team]} fainted={hp[far.team] <= 0} />
      ))}
    </Canvas>
  );
}

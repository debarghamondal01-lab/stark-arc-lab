import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";

export const REACTORS = {
  mk1: {
    name: "MARK I - PALLADIUM CAGE",
    sub: "Palladium Cage Prototype",
    element: "Palladium-106",
    geometry: "Toroidal 10-Coil Ring",
    outputMax: 3.0,
    tempBase: 1420,
    fluxBase: 4.8,
    coreColor: "#8BE9FD",
    glowColor: "#00E5FF",
    coilColor: "#B87333",
    housingColor: "#546474",
    shape: "ring",
    coils: 10
  },
  mk3: {
    name: "MARK III - TOROIDAL COIL",
    sub: "Toroidal Malibu Core",
    element: "Palladium Isotope",
    geometry: "Precision Segmented Torus",
    outputMax: 8.0,
    tempBase: 1850,
    fluxBase: 7.4,
    coreColor: "#C8FAFF",
    glowColor: "#00E5FF",
    coilColor: "#26394C",
    housingColor: "#8A9CAE",
    shape: "torus_v2",
    coils: 10
  },
  mk6: {
    name: "MARK VI - TRIANGLE CORE",
    sub: "Inverted Triangle Aperture",
    element: "Synthesized Prismatic Element",
    geometry: "Inverted Triangular Aperture",
    outputMax: 16.0,
    tempBase: 2450,
    fluxBase: 11.2,
    coreColor: "#E0FDFF",
    glowColor: "#00F0FF",
    coilColor: "#1F3042",
    housingColor: "#66788A",
    shape: "triangle",
    coils: 6
  },
  mk50: {
    name: "MARK L - NANOTECH MATRIX",
    sub: "Nanotech Matrix Core",
    element: "Nano-Contained Plasma",
    geometry: "Faceted Micro-Hex Matrix",
    outputMax: 28.0,
    tempBase: 3100,
    fluxBase: 15.6,
    coreColor: "#ECFFFF",
    glowColor: "#00E5FF",
    coilColor: "#18222E",
    housingColor: "#9BA8B5",
    shape: "nano",
    coils: 12
  },
  mkx: {
    name: "MK-X CRYO-PULSE",
    sub: "Custom Twin-Gyro Build",
    element: "Cryo-Stabilized Deuterium",
    geometry: "Counter-Rotating Gyro Cage",
    outputMax: 22.5,
    tempBase: 980,
    fluxBase: 13.8,
    coreColor: "#B2FFF6",
    glowColor: "#2BF0D8",
    coilColor: "#223E4A",
    housingColor: "#6C8496",
    shape: "cryo",
    coils: 8
  },
  mkomega: {
    name: "MK-OMEGA SOLAR FORGE",
    sub: "Custom Gold-Titanium Forge",
    element: "Helium-3 Fusion Lattice",
    geometry: "Solar Containment Cage",
    outputMax: 34.0,
    tempBase: 4200,
    fluxBase: 18.9,
    coreColor: "#FFE9A8",
    glowColor: "#FFB000",
    coilColor: "#C8102E",
    housingColor: "#D4AF37",
    shape: "omega",
    coils: 12
  }
};

function makeTriShape(radius) {
  const s = new THREE.Shape();
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * ((Math.PI * 2) / 3);
    const x = Math.cos(a) * radius;
    const y = -Math.sin(a) * radius;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function ReactorAssembly({ spec, ignited, explode, power, wireframe, autoRotate, bootBoost }) {
  const rootRef = useRef();
  const coilSpinRef = useRef();
  const innerCoreSpinRef = useRef();
  const gyro1Ref = useRef();
  const gyro2Ref = useRef();
  const holo1Ref = useRef();
  const holo2Ref = useRef();
  const holo3Ref = useRef();
  const layerRefs = useRef([]);
  const coreLightRef = useRef();
  const glowMatRef = useRef();
  const ringGlowMatRef = useRef();
  const currentExplode = useRef(0);

  const triCoreGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(makeTriShape(0.82), {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 3
    });
    g.center();
    return g;
  }, []);

  const triBezelGeo = useMemo(() => {
    const outer = makeTriShape(1.92);
    outer.holes.push(makeTriShape(1.06));
    const g = new THREE.ExtrudeGeometry(outer, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 3
    });
    g.center();
    return g;
  }, []);

  const layerOffsets = [
    [-0.55, -2.35],
    [-0.22, -1.2],
    [0.0, 0.0],
    [0.16, 1.1],
    [0.36, 2.05],
    [0.54, 2.9]
  ];

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const targetE = explode / 100;
    currentExplode.current += (targetE - currentExplode.current) * 0.1;

    layerRefs.current.forEach((grp, idx) => {
      if (!grp) return;
      const [baseZ, expZ] = layerOffsets[idx];
      grp.position.z = baseZ + (expZ - baseZ) * currentExplode.current;
    });

    const pRatio = ignited ? power / 100 : 0.03;
    const pulse = ignited ? 1 + Math.sin(t * (4 + pRatio * 4)) * (0.12 + (power > 100 ? 0.18 : 0)) : 0.05;

    if (coreLightRef.current) coreLightRef.current.intensity = ignited ? 4.4 * pRatio * pulse : 0.2;
    if (glowMatRef.current) glowMatRef.current.emissiveIntensity = ignited ? 2.7 * pRatio * pulse : 0.08;
    if (ringGlowMatRef.current) ringGlowMatRef.current.emissiveIntensity = ignited ? 2.05 * pRatio * pulse : 0.06;

    const jitter = ignited && power > 100 ? (Math.random() - 0.5) * 0.035 : 0;
    if (rootRef.current) {
      rootRef.current.position.y = Math.sin(t * 1.6) * 0.11 + jitter;
      rootRef.current.position.x = jitter;
      if (autoRotate) rootRef.current.rotation.y += delta * (0.28 + pRatio * 0.25) * bootBoost;
    }

    const spinMult = ignited ? 0.4 + pRatio * 1.45 : 0.04;
    if (coilSpinRef.current) coilSpinRef.current.rotation.z += delta * 0.35 * spinMult;
    if (innerCoreSpinRef.current) innerCoreSpinRef.current.rotation.z -= delta * 0.9 * spinMult;
    if (gyro1Ref.current) gyro1Ref.current.rotation.z -= delta * 0.72 * spinMult;
    if (gyro2Ref.current) gyro2Ref.current.rotation.y += delta * 0.55 * spinMult;

    if (holo1Ref.current) holo1Ref.current.rotation.z += delta * 0.16 * bootBoost;
    if (holo2Ref.current) {
      holo2Ref.current.rotation.z -= delta * 0.12 * bootBoost;
      holo2Ref.current.rotation.x = Math.sin(t * 0.4) * 0.22;
    }
    if (holo3Ref.current) holo3Ref.current.rotation.z += delta * 0.08;
  });

  const isTri = spec.shape === "triangle" || spec.shape === "nano";
  const coilIndices = useMemo(() => Array.from({ length: spec.coils }, (_, i) => i), [spec.coils]);

  return (
    <>
      <pointLight ref={coreLightRef} color={spec.glowColor} position={[0, 0, 0.5]} distance={18} intensity={3.5} />

      {/* J.A.R.V.I.S. Holographic Calibration Rings */}
      <mesh ref={holo1Ref}>
        <torusGeometry args={[3.45, 0.015, 8, 96]} />
        <meshBasicMaterial color={spec.glowColor} transparent opacity={0.44} toneMapped={false} />
      </mesh>
      <mesh ref={holo2Ref}>
        <torusGeometry args={[3.88, 0.012, 8, 64]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0.26} wireframe />
      </mesh>
      <mesh ref={holo3Ref} position={[0, -2.55, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.8, 2.86, 72]} />
        <meshBasicMaterial color={spec.glowColor} transparent opacity={0.24} side={THREE.DoubleSide} />
      </mesh>

      <Sparkles count={120} scale={6.8} size={2.2} speed={ignited ? 0.75 : 0.1} color={spec.glowColor} />

      <group ref={rootRef}>
        {/* Layer 0: Rear Containment Housing */}
        <group ref={(el) => (layerRefs.current[0] = el)}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.75, 1.55, 0.35, 36]} />
            <meshStandardMaterial color="#16222E" metalness={0.88} roughness={0.3} wireframe={wireframe} />
          </mesh>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i / 6) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.cos(ang) * 1.48, Math.sin(ang) * 1.48, -0.05]} rotation={[0, 0, ang + Math.PI / 2]}>
                <boxGeometry args={[0.18, 0.55, 0.22]} />
                <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.18} clearcoat={0.9} wireframe={wireframe} />
              </mesh>
            );
          })}
        </group>

        {/* Layer 1: Thermal Backplate & Radial Field Conduits */}
        <group ref={(el) => (layerRefs.current[1] = el)}>
          <mesh>
            <torusGeometry args={[1.15, 0.16, 16, 48]} />
            <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.18} clearcoat={0.9} wireframe={wireframe} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.58, 0.68, 0.36, 24]} />
            <meshStandardMaterial color="#16222E" metalness={0.86} roughness={0.34} wireframe={wireframe} />
          </mesh>
          {[0, 1, 2, 3].map((i) => {
            const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <mesh key={i} position={[Math.cos(ang) * 0.92, Math.sin(ang) * 0.92, 0.06]} rotation={[0, 0, ang]}>
                <boxGeometry args={[0.45, 0.05, 0.06]} />
                <meshPhysicalMaterial color="#D4AF37" metalness={0.95} roughness={0.18} wireframe={wireframe} />
              </mesh>
            );
          })}
        </group>

        {/* Layer 2: Central Plasma Emitter Core + Counter-Spinning Flux Ring */}
        <group ref={(el) => (layerRefs.current[2] = el)}>
          {isTri ? (
            <>
              <mesh geometry={triCoreGeo}>
                <meshStandardMaterial ref={glowMatRef} color={spec.coreColor} emissive={spec.glowColor} emissiveIntensity={2.5} toneMapped={false} wireframe={wireframe} />
              </mesh>
              <group ref={innerCoreSpinRef} position={[0, 0, 0.16]}>
                <mesh rotation={[0, 0, Math.PI / 6]}>
                  <torusGeometry args={[0.45, 0.036, 10, 3]} />
                  <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.18} wireframe={wireframe} />
                </mesh>
              </group>
            </>
          ) : (
            <>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.56, 0.56, 0.24, 36]} />
                <meshStandardMaterial ref={glowMatRef} color={spec.coreColor} emissive={spec.glowColor} emissiveIntensity={2.5} toneMapped={false} wireframe={wireframe} />
              </mesh>
              <group ref={innerCoreSpinRef} position={[0, 0, 0.09]}>
                <mesh>
                  <torusGeometry args={[0.72, 0.048, 12, 36]} />
                  <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.18} wireframe={wireframe} />
                </mesh>
              </group>
            </>
          )}
        </group>

        {/* Layer 3: Electromagnetic Coil Assembly */}
        <group ref={(el) => (layerRefs.current[3] = el)}>
          <mesh>
            <torusGeometry args={[1.36, 0.16, 18, 64]} />
            <meshStandardMaterial ref={ringGlowMatRef} color={spec.coreColor} emissive={spec.glowColor} emissiveIntensity={1.95} toneMapped={false} wireframe={wireframe} />
          </mesh>
          <group ref={coilSpinRef}>
            {coilIndices.map((i) => {
              const ang = (i / spec.coils) * Math.PI * 2;
              const coilW = spec.shape === "ring" ? 0.28 : 0.22;
              return (
                <group key={i} position={[Math.cos(ang) * 1.36, Math.sin(ang) * 1.36, 0]} rotation={[0, 0, ang + Math.PI / 2]}>
                  <mesh>
                    <boxGeometry args={[coilW, 0.52, 0.44]} />
                    <meshPhysicalMaterial color={spec.coilColor} metalness={0.92} roughness={0.22} clearcoat={0.6} wireframe={wireframe} />
                  </mesh>
                  <mesh position={[0, 0, 0.02]}>
                    <boxGeometry args={[0.08, 0.58, 0.48]} />
                    <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.2} wireframe={wireframe} />
                  </mesh>
                </group>
              );
            })}
          </group>

          {spec.shape === "cryo" && (
            <>
              <mesh ref={gyro1Ref}>
                <torusGeometry args={[1.92, 0.05, 12, 6]} />
                <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.2} wireframe={wireframe} />
              </mesh>
              <mesh ref={gyro2Ref}>
                <torusGeometry args={[2.12, 0.035, 12, 48]} />
                <meshStandardMaterial color={spec.coreColor} emissive={spec.glowColor} emissiveIntensity={1.8} toneMapped={false} />
              </mesh>
            </>
          )}

          {spec.shape === "omega" && (
            <group ref={gyro1Ref}>
              {[0, 1, 2, 3, 4, 5].map((i) => {
                const ang = (i / 6) * Math.PI * 2;
                return (
                  <mesh key={i} position={[Math.cos(ang) * 1.88, Math.sin(ang) * 1.88, 0]} rotation={[0, 0, ang]}>
                    <boxGeometry args={[0.14, 0.46, 0.38]} />
                    <meshPhysicalMaterial color="#D4AF37" metalness={0.95} roughness={0.16} clearcoat={1.0} wireframe={wireframe} />
                  </mesh>
                );
              })}
            </group>
          )}
        </group>

        {/* Layer 4: Outer Bezel Frame */}
        <group ref={(el) => (layerRefs.current[4] = el)}>
          {isTri ? (
            <mesh geometry={triBezelGeo}>
              <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.18} clearcoat={0.9} wireframe={wireframe} />
            </mesh>
          ) : (
            <>
              <mesh>
                <torusGeometry args={[1.76, 0.17, 16, 48]} />
                <meshPhysicalMaterial color={spec.housingColor} metalness={0.92} roughness={0.18} clearcoat={0.9} wireframe={wireframe} />
              </mesh>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
                const ang = (i / 8) * Math.PI * 2;
                return (
                  <mesh key={i} position={[Math.cos(ang) * 1.76, Math.sin(ang) * 1.76, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.06, 0.06, 0.16, 8]} />
                    <meshStandardMaterial color="#16222E" metalness={0.85} roughness={0.32} wireframe={wireframe} />
                  </mesh>
                );
              })}
            </>
          )}
        </group>

        {/* Layer 5: Protective Sapphire Lens */}
        <group ref={(el) => (layerRefs.current[5] = el)}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[1.62, 1.62, 0.06, 48]} />
            <meshPhysicalMaterial color="#D8F8FF" transparent opacity={0.24} roughness={0.05} metalness={0.1} />
          </mesh>
          <mesh>
            <torusGeometry args={[1.62, 0.03, 10, 48]} />
            <meshStandardMaterial color={spec.coreColor} emissive={spec.glowColor} emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
        </group>

        {/* Hologram Alignment Rods (Visible when Exploded) */}
        {explode > 2 &&
          [0, 1, 2, 3].map((i) => {
            const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
            return (
              <mesh key={i} position={[Math.cos(ang) * 1.55, Math.sin(ang) * 1.55, 0.25]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.014, 0.014, 5.4, 8]} />
                <meshBasicMaterial color={spec.glowColor} transparent opacity={(explode / 100) * 0.55} />
              </mesh>
            );
          })}
      </group>
    </>
  );
}

export default function ReactorScene({ reactorKey, ignited, explode, power, wireframe, autoRotate, bootBoost, cameraPreset, resetTrigger }) {
  const controlsRef = useRef();
  const spec = REACTORS[reactorKey] || REACTORS.mk3;

  React.useEffect(() => {
    if (!controlsRef.current) return;
    if (cameraPreset === "side") {
      controlsRef.current.object.position.set(5.6, 0.35, 3.6);
    } else if (cameraPreset === "closeup") {
      controlsRef.current.object.position.set(0, 0.15, 4.1);
    } else {
      controlsRef.current.object.position.set(0, 0.4, 7.2);
    }
    controlsRef.current.target.set(0, 0, 0);
    controlsRef.current.update();
  }, [cameraPreset, resetTrigger]);

  return (
    <Canvas camera={{ position: [0, 0.4, 7.2], fov: 42 }} dpr={[1, 2]} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <ambientLight intensity={0.4} color="#88C8E0" />
      <directionalLight position={[5, 7, 6]} intensity={1.5} color="#FFFFFF" />
      <directionalLight position={[-6, -3, -5]} intensity={1.0} color={spec.glowColor} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} color="#E8FAFF" scale={[14, 14, 1]} position={[0, 8, 4]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#00E5FF" scale={[10, 10, 1]} position={[-8, 1, 2]} rotation={[0, Math.PI / 2, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#FFE6B0" scale={[10, 10, 1]} position={[8, 2, 3]} rotation={[0, -Math.PI / 2, 0]} />
      </Environment>

      <ReactorAssembly
        spec={spec}
        ignited={ignited}
        explode={explode}
        power={power}
        wireframe={wireframe}
        autoRotate={autoRotate}
        bootBoost={bootBoost}
      />

      <OrbitControls ref={controlsRef} enableDamping dampingFactor={0.06} minDistance={2.8} maxDistance={13.5} />

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1.1} intensity={0.72} />
      </EffectComposer>
    </Canvas>
  );
}
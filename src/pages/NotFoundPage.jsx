import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { usePageMeta } from "../components/Layout";
import { playReactorPower, playServoTick, playUiLock } from "../utils/sfx";

function LostBeacon3D({ pulseBoost, scanSweep, onBeaconClick }) {
  const { camera, gl } = useThree();
  const beaconGroupRef = useRef();
  const ringARef = useRef();
  const ringBRef = useRef();
  const ringCRef = useRef();
  const coreLightRef = useRef();
  const pointerNDC = useRef(new THREE.Vector2(0, 0));
  const raycaster = useRef(new THREE.Raycaster());

  useEffect(() => {
    const dom = gl.domElement;
    const onMove = (e) => {
      const rect = dom.getBoundingClientRect();
      pointerNDC.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.current.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    const onClick = (e) => {
      if (!beaconGroupRef.current) return;
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      raycaster.current.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hits = raycaster.current.intersectObjects(beaconGroupRef.current.children, true);
      if (hits.length > 0) {
        onBeaconClick();
      }
    };
    dom.addEventListener("pointermove", onMove);
    dom.addEventListener("click", onClick);
    return () => {
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("click", onClick);
    };
  }, [camera, gl, onBeaconClick]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const speedMult = pulseBoost ? 3.2 : 1.0;

    if (beaconGroupRef.current) {
      beaconGroupRef.current.position.y = Math.sin(t * 1.8) * 0.14;
      beaconGroupRef.current.rotation.y += (pointerNDC.current.x * 0.55 - beaconGroupRef.current.rotation.y) * 0.06;
      beaconGroupRef.current.rotation.x += (-pointerNDC.current.y * 0.35 - beaconGroupRef.current.rotation.x) * 0.06;
    }
    if (ringARef.current) {
      ringARef.current.rotation.z += delta * 0.45 * speedMult;
      ringARef.current.rotation.x = Math.sin(t * 0.9) * 0.45;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.y -= delta * 0.65 * speedMult;
      ringBRef.current.rotation.z = Math.cos(t * 0.7) * 0.35;
    }
    if (ringCRef.current) {
      ringCRef.current.rotation.z -= delta * 0.28 * speedMult;
    }
    if (coreLightRef.current) {
      coreLightRef.current.intensity = (pulseBoost ? 6.5 : 3.2) + Math.sin(t * 6.0) * 0.6;
    }
  });

  const activeHex = pulseBoost ? "#00E5FF" : "#FFB000";

  return (
    <>
      <ambientLight intensity={0.45} color="#8AC8E6" />
      <directionalLight position={[4, 6, 6]} intensity={1.8} color="#FFF6E8" />
      <pointLight ref={coreLightRef} color={activeHex} position={[0, 0, 1.2]} intensity={3.4} distance={14} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.6} color="#FFF8EB" scale={[12, 12, 1]} position={[0, 7, 3]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#00E5FF" scale={[8, 8, 1]} position={[-7, 1, 2]} rotation={[0, Math.PI / 2, 0]} />
      </Environment>

      <Sparkles count={95} scale={6.2} size={2.2} speed={pulseBoost ? 1.4 : 0.45} color={activeHex} />

      <group ref={beaconGroupRef}>
        <mesh>
          <octahedronGeometry args={[0.52, 1]} />
          <meshStandardMaterial
            color="#FFE29A"
            emissive={activeHex}
            emissiveIntensity={pulseBoost ? 2.8 : 1.9}
            wireframe={scanSweep}
            toneMapped={false}
          />
        </mesh>

        <mesh ref={ringARef}>
          <torusGeometry args={[1.25, 0.045, 16, 64]} />
          <meshPhysicalMaterial color="#D4AF37" metalness={0.92} roughness={0.2} clearcoat={0.9} wireframe={scanSweep} />
        </mesh>

        <mesh ref={ringBRef}>
          <torusGeometry args={[1.65, 0.03, 14, 64]} />
          <meshStandardMaterial color={activeHex} emissive={activeHex} emissiveIntensity={1.8} toneMapped={false} wireframe={scanSweep} />
        </mesh>

        <mesh ref={ringCRef}>
          <torusGeometry args={[2.08, 0.02, 12, 72]} />
          <meshBasicMaterial color="#00E5FF" transparent opacity={0.45} wireframe />
        </mesh>
      </group>

      <OrbitControls enableDamping dampingFactor={0.06} minDistance={2.6} maxDistance={9.5} />

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1.1} intensity={0.78} />
      </EffectComposer>
    </>
  );
}

export default function NotFoundPage() {
  usePageMeta(
    "404 Sector Offline | Stark Arc Lab",
    "Interactive 3D J.A.R.V.I.S. 404 sector recovery terminal for Stark Arc Lab with 3D beacon controls and direct navigation back to the Arc Reactor Bay and Hall of Armor.",
    "/404"
  );

  const [pulseBoost, setPulseBoost] = useState(false);
  const [scanSweep, setScanSweep] = useState(false);
  const [beaconClicks, setBeaconClicks] = useState(0);
  const [sectorCode, setSectorCode] = useState("SEC-404 // UNMAPPED");

  const handleBeaconPing = () => {
    const nextCount = beaconClicks + 1;
    setBeaconClicks(nextCount);
    setPulseBoost(true);
    playReactorPower(true);
    setSectorCode("PING #" + nextCount + " // SIGNAL LOCKED");
    setTimeout(() => setPulseBoost(false), 1600);
  };

  return (
    <main>
      <section className="stage-shell" aria-label="Interactive 3D 404 Sector Recovery">
        <aside className="hud-panel">
          <div className="panel-heading">
            <span>J.A.R.V.I.S. ALERT</span>
            <span className="status-tag">ERR 404</span>
          </div>

          <p className="footer-copy" style={{ lineHeight: 1.55 }}>
            The requested coordinate does not exist in Stark Arc Lab. Drag in 3D to inspect the recovery beacon, click the core to ping telemetry, or jump straight back to an active bay.
          </p>

          <ul className="spec-list">
            <li><span>SECTOR</span><strong>{sectorCode}</strong></li>
            <li><span>BEACON PINGS</span><strong>{beaconClicks}</strong></li>
            <li><span>TRANSPORT</span><strong>HTTPS ENCRYPTED</strong></li>
          </ul>

          <div className="btn-stack">
            <Link to="/" className="hud-btn hud-btn-primary">ARC REACTOR BAY</Link>
            <Link to="/suits" className="hud-btn">HALL OF ARMOR</Link>
            <Link to="/contact" className="hud-btn">DIRECT TRANSMISSION</Link>
            <Link to="/privacy" className="hud-btn">PRIVACY POLICY</Link>
            <Link to="/terms" className="hud-btn">TERMS &amp; CONDITIONS</Link>
          </div>
        </aside>

        <div className="stage-canvas-wrap corner-frame">
          <div className="canvas-hud-top">
            <div className="canvas-badge">SECTOR OFFLINE // 404 RECOVERY BEACON</div>
            <div className="canvas-badge gold">{sectorCode}</div>
          </div>

          <Canvas camera={{ position: [0, 0.25, 5.4], fov: 42 }} dpr={[1, 2]} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
            <LostBeacon3D pulseBoost={pulseBoost} scanSweep={scanSweep} onBeaconClick={handleBeaconPing} />
          </Canvas>

          <div className="canvas-hud-bottom">
            <div className="canvas-hint">CLICK 3D CORE TO PING | DRAG TO ORBIT | MOVE CURSOR TO STEER</div>
            <div className="canvas-hint">SECTOR COORDINATE NOT FOUND</div>
          </div>
        </div>

        <aside className="hud-panel">
          <div className="panel-heading">
            <span>BEACON CONTROLS</span>
            <span className="status-tag">INTERACTIVE</span>
          </div>

          <div className="btn-stack">
            <button
              type="button"
              className={"hud-btn hud-btn-amber" + (pulseBoost ? " active" : "")}
              onClick={handleBeaconPing}
            >
              PULSE RECOVERY BEACON
            </button>
            <button
              type="button"
              className={"hud-btn" + (scanSweep ? " active" : "")}
              onClick={() => {
                setScanSweep((s) => !s);
                playServoTick();
                playUiLock();
              }}
            >
              TOGGLE WIREFRAME SCAN
            </button>
          </div>

          <div className="panel-heading">
            <span>QUICK LINKS</span>
            <span className="status-tag">NAV</span>
          </div>
          <div className="btn-grid">
            <Link to="/" className="hud-btn">REACTORS</Link>
            <Link to="/suits" className="hud-btn">ARMORS</Link>
            <Link to="/contact" className="hud-btn">CONTACT</Link>
            <Link to="/terms" className="hud-btn">TERMS</Link>
          </div>
        </aside>
      </section>
    </main>
  );
}
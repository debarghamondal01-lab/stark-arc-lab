import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";
import { ColladaLoader } from "three/examples/jsm/loaders/ColladaLoader.js";
import { buildArticulatedArmor } from "../utils/armorSlicer";

export const SUIT_META = {
  mk7: {
    name: "MARK VII",
    sub: "Heavy Tactical Movie Armor (11 Articulated Parts)",
    classLabel: "Heavy Tactical Deployment",
    alloy: "Reinforced Crimson & Titanium-Gold",
    core: "High-Output Circular Arc Core",
    glow: "#00E5FF"
  },
  mk50: {
    name: "MARK L",
    sub: "Nanotech Bleeding Edge (11 Articulated Parts)",
    classLabel: "Nanotech Bleeding Edge",
    alloy: "Micro-Nano Composite Weave",
    core: "Triangular Nano Aperture",
    glow: "#00F5FF"
  },
  mk42: {
    name: "MARK XLII",
    sub: "Champagne Gold-Titanium (11 Articulated Parts)",
    classLabel: "Autonomous Prehensile Suit",
    alloy: "Champagne Gold & Crimson Alloy",
    core: "Modular Chest Emitter",
    glow: "#4CF5FF"
  },
  mks: {
    name: "MK-S NIGHTHAWK",
    sub: "Stealth Obsidian Recon (11 Articulated Parts)",
    classLabel: "Stealth Tactical Recon",
    alloy: "Matte Carbon-Obsidian Titanium",
    core: "Low-Signature Cryo Core",
    glow: "#00E5FF"
  }
};

function HologramTether({ start, end, color }) {
  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.78 });
    return new THREE.Line(geo, mat);
  }, [start, end, color]);

  useEffect(() => () => {
    lineObj.geometry.dispose();
    lineObj.material.dispose();
  }, [lineObj]);

  return <primitive object={lineObj} />;
}

// Helper to build Palm Repulsor FX Group attached DIRECTLY to a forearm's exact palm coordinate
function createPalmFxObject(vfxMats) {
  const grp = new THREE.Group();
  grp.visible = false;

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), vfxMats.whiteCore);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.22, 24), vfxMats.amberSheath);
  halo.rotation.x = Math.PI / 2;

  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  // Extends along -Y in forearm local space (which aims straight +Z when arm raises -90 deg!)
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, 9.5, 18), vfxMats.whiteCore);
  inner.position.y = -4.75;
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.30, 9.5, 18), vfxMats.amberSheath);
  outer.position.y = -4.75;
  beamGroup.add(inner, outer);

  grp.add(orb, halo, beamGroup);
  grp.userData = { orb, halo, beamGroup };
  return grp;
}

// Helper to build Chest Unibeam FX Group attached DIRECTLY to the chest's exact Arc Reactor coordinate
function createChestFxObject(vfxMats) {
  const grp = new THREE.Group();
  grp.visible = false;

  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 24), vfxMats.whiteCore);
  const reticle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 10, 6), vfxMats.cyanShock);
  reticle.position.z = 0.04;

  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  beamGroup.rotation.x = Math.PI / 2;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.28, 10.0, 24), vfxMats.whiteCore);
  core.position.y = 5.0;
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.62, 10.0, 24), vfxMats.cyanSheath);
  sheath.position.y = 5.0;
  beamGroup.add(core, sheath);

  const shock1 = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 12, 36), vfxMats.cyanShock);
  shock1.visible = false;
  const shock2 = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.028, 12, 36), vfxMats.cyanShock);
  shock2.visible = false;

  grp.add(orb, reticle, beamGroup, shock1, shock2);
  grp.userData = { orb, reticle, beamGroup, shock1, shock2 };
  return grp;
}

// Helper to build Thruster Cone attached DIRECTLY to Boot Sole or Palm
function createThrusterConeObject(vfxMats, scaleMult = 1.0) {
  const grp = new THREE.Group();
  grp.visible = false;
  const inner = new THREE.Mesh(new THREE.ConeGeometry(0.095 * scaleMult, 1.05 * scaleMult, 18), vfxMats.flameInner);
  inner.rotation.x = Math.PI;
  inner.position.y = -0.52 * scaleMult;
  const outer = new THREE.Mesh(new THREE.ConeGeometry(0.21 * scaleMult, 1.48 * scaleMult, 18), vfxMats.flameOuter);
  outer.rotation.x = Math.PI;
  outer.position.y = -0.74 * scaleMult;
  grp.add(inner, outer);
  return grp;
}

function SuitStage({
  suitKey,
  manifest,
  customFile,
  interactionMode,
  explodePercent,
  wireframe,
  hoverMode,
  repulsorRequest,
  unibeamTrigger,
  assemblyTrigger,
  onLoadStatus,
  onCursorLabel,
  onHotspotFire,
  onServoTick
}) {
  const { camera, gl } = useThree();
  const controlsRef = useRef();
  const stageRootRef = useRef();
  const scanRingRef = useRef();
  const floorHaloRef = useRef();
  const pedestalWashRef = useRef();
  const actionLightRef = useRef();
  const cursorLightRef = useRef();

  const [rigData, setRigData] = useState(null);
  const [tethers, setTethers] = useState([]);

  // Animation Timers & State
  const repulsorState = useRef({ timer: 0, mode: "right" }); // "right" | "left" | "both"
  const unibeamTimer = useRef(0);
  const assemblyTime = useRef(0);
  const assembling = useRef(false);
  const smoothExplode = useRef(0);
  const pointerPos = useRef({ x: 0, y: 0 });
  const dragState = useRef(null);
  const dragPlane = useMemo(() => new THREE.Plane(), []);
  const dragHit = useMemo(() => new THREE.Vector3(), []);
  const mountedFxRef = useRef(null);

  const cfg = SUIT_META[suitKey] || SUIT_META.mk7;

  // Persistent HDR VFX Materials (never reset on React re-renders)
  const vfxMats = useMemo(() => {
    const cyan = new THREE.Color(cfg.glow);
    return {
      whiteCore: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, toneMapped: false, depthWrite: false }),
      cyanSheath: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.68, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      amberSheath: new THREE.MeshBasicMaterial({ color: 0xFFB84D, transparent: true, opacity: 0.72, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      cyanShock: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      flameInner: new THREE.MeshBasicMaterial({ color: 0xFFF4D6, transparent: true, opacity: 0.94, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      flameOuter: new THREE.MeshBasicMaterial({ color: 0xFF9428, transparent: true, opacity: 0.62, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      scan: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
    };
  }, [cfg.glow]);

  useEffect(() => () => {
    Object.values(vfxMats).forEach((m) => m.dispose());
  }, [vfxMats]);

  // Load Movie 3D Model and Slice into 11 Articulated Realistic Armor Parts
  useEffect(() => {
    let cancelled = false;
    let currentBuilt = null;
    setRigData(null);
    setTethers([]);

    const entry = customFile ? customFile : manifest ? manifest[suitKey] : null;
    if (!entry || !entry.url) {
      onLoadStatus({ loading: false, progress: 100, error: "Armor data unavailable." });
      return;
    }

    onLoadStatus({ loading: true, progress: 10, error: null });

    const onProgress = (ev) => {
      if (cancelled) return;
      if (ev && ev.total > 0) {
        onLoadStatus({ loading: true, progress: Math.min(92, Math.round((ev.loaded / ev.total) * 100)), error: null });
      }
    };

    const onReady = (rawScene) => {
      if (cancelled) return;
      const built = buildArticulatedArmor(rawScene, entry);
      currentBuilt = built;

      // Mount Palm Repulsors, Chest Unibeam, and Boot/Palm Thrusters directly onto exact anatomical anchors!
      const palmFxR = createPalmFxObject(vfxMats);
      palmFxR.position.copy(built.anchors.palmR);
      built.parts.forearmR.add(palmFxR);

      const palmFxL = createPalmFxObject(vfxMats);
      palmFxL.position.copy(built.anchors.palmL);
      built.parts.forearmL.add(palmFxL);

      const chestFx = createChestFxObject(vfxMats);
      chestFx.position.copy(built.anchors.reactor);
      built.parts.chest.add(chestFx);

      const bootFlameR = createThrusterConeObject(vfxMats, 1.0);
      bootFlameR.position.copy(built.anchors.soleR);
      built.parts.bootR.add(bootFlameR);

      const bootFlameL = createThrusterConeObject(vfxMats, 1.0);
      bootFlameL.position.copy(built.anchors.soleL);
      built.parts.bootL.add(bootFlameL);

      const palmFlameR = createThrusterConeObject(vfxMats, 0.58);
      palmFlameR.position.copy(built.anchors.palmR);
      built.parts.forearmR.add(palmFlameR);

      const palmFlameL = createThrusterConeObject(vfxMats, 0.58);
      palmFlameL.position.copy(built.anchors.palmL);
      built.parts.forearmL.add(palmFlameL);

      // Subtle permanent glowing Arc Reactor plate for baked FBX (Mark L)
      if (built.isFbxMatte) {
        const triGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 3), vfxMats.whiteCore);
        triGlow.rotation.set(Math.PI / 2, 0, Math.PI);
        triGlow.position.copy(built.anchors.reactor);
        built.parts.chest.add(triGlow);
      }

      mountedFxRef.current = { palmFxR, palmFxL, chestFx, bootFlameR, bootFlameL, palmFlameR, palmFlameL };

      setRigData(built);
      assemblyTime.current = 0;
      assembling.current = true;
      onLoadStatus({ loading: false, progress: 100, error: null });
    };

    const onError = () => {
      if (cancelled) return;
      onLoadStatus({ loading: false, progress: 0, error: "Could not load 3D armor file." });
    };

    const fmt = (entry.format || "glb").toLowerCase();
    if (fmt === "glb" || fmt === "gltf") {
      new GLTFLoader().load(entry.url, (gltf) => onReady(gltf.scene), onProgress, onError);
    } else if (fmt === "fbx") {
      new FBXLoader().load(entry.url, onReady, onProgress, onError);
    } else if (fmt === "dae") {
      new ColladaLoader().load(entry.url, (dae) => onReady(dae.scene), onProgress, onError);
    } else if (fmt === "obj") {
      if (entry.mtlUrl) {
        new MTLLoader().load(entry.mtlUrl, (materials) => {
          materials.preload();
          const objL = new OBJLoader();
          objL.setMaterials(materials);
          objL.load(entry.url, onReady, onProgress, onError);
        }, undefined, () => new OBJLoader().load(entry.url, onReady, onProgress, onError));
      } else {
        new OBJLoader().load(entry.url, onReady, onProgress, onError);
      }
    }

    return () => {
      cancelled = true;
      if (currentBuilt) currentBuilt.dispose();
    };
  }, [suitKey, manifest, customFile, vfxMats]);

  // Apply wireframe toggle
  useEffect(() => {
    if (!rigData) return;
    rigData.allMeshes.forEach((m) => {
      if (m.material) m.material.wireframe = wireframe;
    });
  }, [rigData, wireframe]);

  // Repulsor trigger (Right -> Left -> Both)
  useEffect(() => {
    if (repulsorRequest.count > 0) {
      repulsorState.current = { timer: 1.45, mode: repulsorRequest.mode };
      unibeamTimer.current = 0;
    }
  }, [repulsorRequest]);

  // Chest Unibeam trigger
  useEffect(() => {
    if (unibeamTrigger > 0) {
      unibeamTimer.current = 1.65;
      repulsorState.current.timer = 0;
    }
  }, [unibeamTrigger]);

  // Flying Plate Suit-Up Assembly + Reset View trigger
  useEffect(() => {
    if (!rigData || assemblyTrigger === 0) return;
    Object.values(rigData.parts).forEach((grp) => {
      grp.userData.manualPos = null;
      grp.userData.manualRot = null;
    });
    setTethers([]);
    assemblyTime.current = 0;
    assembling.current = true;
    if (controlsRef.current) controlsRef.current.reset();
  }, [assemblyTrigger, rigData]);

  // Refresh Cyan Hologram Tethers for detached/pulled armor plates
  const refreshTethers = (built) => {
    if (!built) return;
    const lines = [];
    Object.values(built.parts).forEach((grp) => {
      if (grp.userData.manualPos && grp.parent) {
        const hW = grp.userData.homePos.clone();
        grp.parent.localToWorld(hW);
        const cW = new THREE.Vector3();
        grp.getWorldPosition(cW);
        if (hW.distanceTo(cW) > 0.08) lines.push({ start: hW, end: cW });
      }
    });
    setTethers(lines);
  };

  // Direct Cursor Dragging (Pose Joints OR Pull Armor Parts Apart)
  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (e) => {
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerPos.current = { x: nx, y: ny };

      if (!dragState.current || !rigData) return;
      const dx = e.clientX - dragState.current.lastX;
      const dy = e.clientY - dragState.current.lastY;
      dragState.current.moved += Math.abs(dx) + Math.abs(dy);
      dragState.current.lastX = e.clientX;
      dragState.current.lastY = e.clientY;

      const grp = dragState.current.group;
      const pid = grp.userData.partId;

      if (interactionMode === "pull") {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
        if (ray.ray.intersectPlane(dragPlane, dragHit)) {
          const targetWorld = dragHit.clone().add(dragState.current.worldOffset);
          if (grp.parent) {
            grp.parent.worldToLocal(targetWorld);
            grp.position.copy(targetWorld);
            grp.userData.manualPos = grp.position.clone();
            refreshTethers(rigData);
          }
        }
      } else {
        // Direct Joint Posing via Cursor Drag
        if (pid === "head" || pid === "chest" || pid === "abs") {
          grp.rotation.y = Math.max(-1.1, Math.min(1.1, grp.rotation.y + dx * 0.013));
          grp.rotation.x = Math.max(-0.55, Math.min(0.55, grp.rotation.x + dy * 0.013));
        } else {
          grp.rotation.x = Math.max(-2.4, Math.min(1.2, grp.rotation.x + dy * 0.015));
          grp.rotation.z = Math.max(-1.8, Math.min(1.8, grp.rotation.z + dx * 0.015));
        }
        grp.userData.manualRot = grp.rotation.clone();
      }
    };

    const handleUp = () => {
      if (!dragState.current) return;
      const wasQuickClick = dragState.current.moved < 7;
      const pid = dragState.current.group.userData.partId;
      dragState.current = null;
      if (controlsRef.current) controlsRef.current.enabled = true;
      dom.style.cursor = "grab";

      if (wasQuickClick) {
        if (pid === "chest") onHotspotFire("chest");
        else if (pid === "armR" || pid === "forearmR") onHotspotFire("rightArm");
        else if (pid === "armL" || pid === "forearmL") onHotspotFire("leftArm");
        else if (pid === "bootR" || pid === "bootL") onHotspotFire("boots");
      }
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [gl, camera, interactionMode, rigData, dragPlane, dragHit, onHotspotFire]);

  // Smooth Euler lerp helper
  const lerpRot = (obj, tx, ty, tz, speed) => {
    if (!obj) return;
    obj.rotation.x += (tx - obj.rotation.x) * speed;
    obj.rotation.y += (ty - obj.rotation.y) * speed;
    obj.rotation.z += (tz - obj.rotation.z) * speed;
  };

  // Main Animation Loop (Flying Plate Assembly + Video-Accurate Arm-Raising Repulsors + Unibeam + Flight + Dissection)
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const breathe = Math.sin(t * 2.1) * 0.018;

    if (floorHaloRef.current) floorHaloRef.current.rotation.z = t * 0.35;

    if (cursorLightRef.current) {
      cursorLightRef.current.position.x += (pointerPos.current.x * 4.2 - cursorLightRef.current.position.x) * 0.1;
      cursorLightRef.current.position.y += (pointerPos.current.y * 2.4 + 1.0 - cursorLightRef.current.position.y) * 0.1;
    }

    if (!rigData || !mountedFxRef.current) return;
    const { parts } = rigData;
    const fx = mountedFxRef.current;

    // === 1. SEQUENTIAL FLYING PLATE SUIT-UP ASSEMBLY ===
    if (assembling.current) {
      assemblyTime.current += delta;
      const totalDur = 2.05;
      const scanProg = Math.min(1, assemblyTime.current / totalDur);
      if (scanRingRef.current) {
        scanRingRef.current.visible = true;
        scanRingRef.current.position.y = -1.6 + scanProg * 3.7;
        vfxMats.scan.opacity = Math.sin(scanProg * Math.PI) * 0.95;
      }

      Object.values(parts).forEach((grp) => {
        const startT = grp.userData.order * 0.16;
        const rawP = Math.max(0, Math.min(1, (assemblyTime.current - startT) / 0.56));
        // Cubic out with subtle mechanical lock-in settle
        const ease = 1 - Math.pow(1 - rawP, 3);
        grp.visible = rawP > 0.01;

        const startPos = grp.userData.homePos.clone().add(grp.userData.flyOffset);
        grp.position.lerpVectors(startPos, grp.userData.homePos, ease);

        grp.rotation.set(
          grp.userData.flyRot.x * (1 - ease),
          grp.userData.flyRot.y * (1 - ease),
          grp.userData.flyRot.z * (1 - ease)
        );
      });

      if (assemblyTime.current >= totalDur + 0.15) {
        assembling.current = false;
        if (scanRingRef.current) scanRingRef.current.visible = false;
        Object.values(parts).forEach((grp) => {
          grp.visible = true;
          grp.position.copy(grp.userData.homePos);
          grp.rotation.set(0, 0, 0);
        });
      }
      return;
    }

    // === 2. HOLO DISSECTION (Works identically on Mark VII, Mark L Nanotech, Mark XLII & MK-S!) ===
    smoothExplode.current += (explodePercent / 100 - smoothExplode.current) * 0.12;
    Object.values(parts).forEach((grp) => {
      if (!grp.userData.manualPos) {
        const targetPos = grp.userData.homePos.clone().addScaledVector(grp.userData.dissectVec, smoothExplode.current);
        grp.position.lerp(targetPos, 0.18);
      }
    });

    // === 3. COMBAT & FLIGHT POSE ENGINE ===
    const repT = repulsorState.current.timer;
    const repMode = repulsorState.current.mode;
    const uniT = unibeamTimer.current;

    const repActive = repT > 0;
    const repBlast = repT > 0 && repT <= 0.78;
    const uniActive = uniT > 0;
    const uniBlast = uniT > 0 && uniT <= 1.05;

    // Stage Hover Height & Firing Shake
    const shake = uniBlast ? (Math.random() - 0.5) * 0.032 : repBlast ? (Math.random() - 0.5) * 0.018 : 0;
    if (stageRootRef.current) {
      const targetY = hoverMode ? 1.08 + Math.sin(t * 3.3) * 0.1 : breathe;
      stageRootRef.current.position.y += (targetY - stageRootRef.current.position.y) * 0.1;
      stageRootRef.current.position.x = shake;
    }

    // Desired Joint Rotations per State
    let chestGoal = [breathe * 0.4, 0, 0];
    let headGoal = [-pointerPos.current.y * 0.22, pointerPos.current.x * 0.42, 0];
    let armRGoal = [Math.sin(t * 1.4) * 0.03, 0, -0.05];
    let armLGoal = [Math.sin(t * 1.4 + 0.5) * 0.03, 0, 0.05];
    let foreRGoal = [-0.14, 0, 0];
    let foreLGoal = [-0.14, 0, 0];
    let legRGoal = [0, 0, 0];
    let legLGoal = [0, 0, 0];
    let bootRGoal = [0, 0, 0];
    let bootLGoal = [0, 0, 0];

    if (hoverMode) {
      // Iconic Iron Man Hover Flight Pose
      chestGoal = [-0.12, 0, 0];
      armRGoal = [0.16, 0, -0.28];
      armLGoal = [0.16, 0, 0.28];
      foreRGoal = [-0.08, 0, 0];
      foreLGoal = [-0.08, 0, 0];
      legRGoal = [-0.12, 0, -0.04];
      bootRGoal = [0.24, 0, 0];
      legLGoal = [0.06, 0, 0.04];
      bootLGoal = [0.14, 0, 0];
    }

    if (repActive) {
      // Video-Accurate Palm Repulsor Aiming Pose (raises Right, Left, or Both arms straight forward!)
      const kick = repBlast ? -0.14 : 0;
      if (repMode === "right") {
        chestGoal = [repBlast ? -0.08 : 0.04, 0.34, 0];
        headGoal = [-0.05, -0.32, 0];
        armRGoal = [-Math.PI * 0.48 + kick, -0.24, 0.12];
        foreRGoal = [0.02, 0, 0];
        armLGoal = [0.34, 0, 0.26];
        foreLGoal = [-0.42, 0, 0];
      } else if (repMode === "left") {
        chestGoal = [repBlast ? -0.08 : 0.04, -0.34, 0];
        headGoal = [-0.05, 0.32, 0];
        armLGoal = [-Math.PI * 0.48 + kick, 0.24, -0.12];
        foreLGoal = [0.02, 0, 0];
        armRGoal = [0.34, 0, -0.26];
        foreRGoal = [-0.42, 0, 0];
      } else {
        chestGoal = [repBlast ? -0.1 : 0.05, 0, 0];
        headGoal = [0, 0, 0];
        armRGoal = [-Math.PI * 0.48 + kick, 0.06, 0.12];
        armLGoal = [-Math.PI * 0.48 + kick, -0.06, -0.12];
        foreRGoal = [0.02, 0, 0];
        foreLGoal = [0.02, 0, 0];
      }
    } else if (uniActive) {
      // Iconic Chest Unibeam Power Stance (arms thrown wide & back, chest thrust forward!)
      chestGoal = [uniBlast ? -0.16 : 0.08, 0, 0];
      headGoal = [uniBlast ? 0.12 : -0.06, 0, 0];
      armRGoal = [0.38, 0, -0.58];
      armLGoal = [0.38, 0, 0.58];
      foreRGoal = [-0.35, 0, 0];
      foreLGoal = [-0.35, 0, 0];
    }

    // Apply rotations (respecting user manual cursor poses unless weapon action overrides)
    const overridePose = repActive || uniActive;
    if (!parts.chest.userData.manualRot || overridePose) lerpRot(parts.chest, ...chestGoal, 0.15);
    if (!parts.head.userData.manualRot || overridePose) lerpRot(parts.head, ...headGoal, 0.14);
    if (!parts.armR.userData.manualRot || overridePose) lerpRot(parts.armR, ...armRGoal, 0.18);
    if (!parts.armL.userData.manualRot || overridePose) lerpRot(parts.armL, ...armLGoal, 0.18);
    if (!parts.forearmR.userData.manualRot || overridePose) lerpRot(parts.forearmR, ...foreRGoal, 0.18);
    if (!parts.forearmL.userData.manualRot || overridePose) lerpRot(parts.forearmL, ...foreLGoal, 0.18);
    if (!parts.legR.userData.manualRot) lerpRot(parts.legR, ...legRGoal, 0.12);
    if (!parts.legL.userData.manualRot) lerpRot(parts.legL, ...legLGoal, 0.12);
    if (!parts.bootR.userData.manualRot) lerpRot(parts.bootR, ...bootRGoal, 0.12);
    if (!parts.bootL.userData.manualRot) lerpRot(parts.bootL, ...bootLGoal, 0.12);

    // === 4. PALM REPULSOR VFX UPDATE ===
    if (repActive) {
      repulsorState.current.timer = Math.max(0, repT - delta);
      const fireR = repMode === "right" || repMode === "both";
      const fireL = repMode === "left" || repMode === "both";

      const updatePalm = (pFx, activeSide) => {
        pFx.visible = activeSide;
        if (!activeSide) return;
        const { orb, halo, beamGroup } = pFx.userData;
        if (repT > 0.78) {
          const charge = 1 - (repT - 0.78) / 0.67;
          orb.scale.setScalar(0.25 + charge * 1.15);
          halo.scale.setScalar(0.3 + charge * 1.4);
          beamGroup.visible = false;
        } else {
          const fade = Math.min(1, repT / 0.42);
          orb.scale.setScalar(1.55 * fade);
          halo.scale.setScalar(2.1 * fade);
          beamGroup.visible = true;
          beamGroup.scale.set(fade * (1 + Math.sin(t * 48) * 0.08), 1, fade * (1 + Math.sin(t * 48) * 0.08));
        }
      };

      updatePalm(fx.palmFxR, fireR);
      updatePalm(fx.palmFxL, fireL);
      if (actionLightRef.current) actionLightRef.current.intensity = repBlast ? 9.5 : 4.2;
    } else {
      fx.palmFxR.visible = false;
      fx.palmFxL.visible = false;
    }

    // === 5. CHEST UNIBEAM VFX UPDATE ===
    if (uniActive) {
      unibeamTimer.current = Math.max(0, uniT - delta);
      fx.chestFx.visible = true;
      const { orb, reticle, beamGroup, shock1, shock2 } = fx.chestFx.userData;
      reticle.rotation.z = t * 6.5;

      if (uniT > 1.05) {
        const charge = 1 - (uniT - 1.05) / 0.6;
        orb.scale.setScalar(0.3 + charge * 1.4);
        beamGroup.visible = false;
        shock1.visible = false;
        shock2.visible = false;
        if (actionLightRef.current) actionLightRef.current.intensity = 3.5 + charge * 5.5;
      } else {
        const bProg = 1 - uniT / 1.05;
        const fade = Math.min(1, uniT / 0.35);
        orb.scale.setScalar(1.85 * fade);
        beamGroup.visible = true;
        beamGroup.scale.set(fade * (1 + Math.sin(t * 45) * 0.08), 1, fade * (1 + Math.sin(t * 45) * 0.08));
        shock1.visible = true;
        shock1.position.z = 0.25 + bProg * 4.8;
        shock1.scale.setScalar(1 + bProg * 3.8);
        shock2.visible = true;
        const b2 = Math.max(0, bProg - 0.16);
        shock2.position.z = 0.25 + b2 * 5.2;
        shock2.scale.setScalar(1 + b2 * 4.2);
        if (actionLightRef.current) actionLightRef.current.intensity = 11.5 * fade + 1.8;
      }
    } else {
      fx.chestFx.visible = false;
      if (!repActive && actionLightRef.current) actionLightRef.current.intensity = hoverMode ? 4.2 : 1.6;
    }

    // === 6. BOOT & PALM FLIGHT AFTERBURNERS ===
    const showFlames = hoverMode && !repActive;
    const flicker = 0.88 + Math.sin(t * 36) * 0.16;
    [fx.bootFlameR, fx.bootFlameL].forEach((f) => {
      f.visible = hoverMode;
      if (hoverMode) f.scale.set(1, flicker, 1);
    });
    [fx.palmFlameR, fx.palmFlameL].forEach((f) => {
      f.visible = showFlames;
      if (showFlames) f.scale.set(1, flicker, 1);
    });
    if (pedestalWashRef.current) {
      pedestalWashRef.current.visible = hoverMode;
      if (hoverMode) {
        const s = 0.86 + Math.sin(t * 14) * 0.14;
        pedestalWashRef.current.scale.set(s, s, 1);
      }
    }
  });

  const handlePointerDown = (e) => {
    if (!e.object || !e.object.userData.partId || !rigData) return;
    e.stopPropagation();
    const pid = e.object.userData.partId;
    const grp = rigData.parts[pid];
    if (!grp) return;

    if (controlsRef.current) controlsRef.current.enabled = false;
    gl.domElement.style.cursor = "grabbing";

    const worldPos = new THREE.Vector3();
    grp.getWorldPosition(worldPos);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), e.point);

    dragState.current = {
      group: grp,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: 0,
      worldOffset: worldPos.clone().sub(e.point)
    };
    onServoTick();
  };

  const handlePointerOver = (e) => {
    if (dragState.current || !e.object || !e.object.userData.partLabel) return;
    e.stopPropagation();
    gl.domElement.style.cursor = "grab";
    const verb = interactionMode === "pull" ? "DRAG PART // " : "POSE / CLICK // ";
    onCursorLabel(verb + e.object.userData.partLabel);
  };

  const handlePointerOut = () => {
    if (!dragState.current) {
      gl.domElement.style.cursor = "default";
      onCursorLabel(
        interactionMode === "pull"
          ? "DRAG PARTS: PULL ANY ARMOR SECTION OFF"
          : "POSE JOINTS: DRAG LIMBS OR CLICK CHEST / ARMS"
      );
    }
  };

  return (
    <>
      <hemisphereLight args={["#FFF8EE", "#14263A", 0.95]} />
      <directionalLight position={[4.5, 8, 6]} intensity={2.4} color="#FFF6E8" />
      <directionalLight position={[-5.5, 3, 4.5]} intensity={1.15} color="#D8EEFF" />
      <directionalLight position={[0, 4.5, -6.5]} intensity={1.85} color={cfg.glow} />
      <pointLight ref={cursorLightRef} position={[0, 1.2, 3.8]} intensity={1.4} distance={10} color="#E8FAFF" />
      <pointLight ref={actionLightRef} color={cfg.glow} position={[0, 0.85, 2.3]} intensity={1.6} distance={18} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.0} color="#FFFBF2" scale={[18, 6, 1]} position={[0, 10, 2]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#FFE9C2" scale={[5, 18, 1]} position={[-10, 3, 5]} rotation={[0, Math.PI / 2.2, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#7AEBFF" scale={[5, 18, 1]} position={[10, 2, 4]} rotation={[0, -Math.PI / 2.2, 0]} />
        <Lightformer form="rect" intensity={2.0} color="#00D8FF" scale={[16, 10, 1]} position={[0, 4, -10]} />
      </Environment>

      {/* Stark Hall of Armor Pedestal (top at y = -1.57) */}
      <group position={[0, -1.8, 0]}>
        <mesh>
          <cylinderGeometry args={[2.1, 2.4, 0.22, 48]} />
          <meshStandardMaterial color="#0F1924" metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[1.74, 1.88, 0.14, 48]} />
          <meshStandardMaterial color="#182738" metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.9, 0.032, 12, 64]} />
          <meshBasicMaterial color={cfg.glow} toneMapped={false} />
        </mesh>
        <mesh ref={floorHaloRef} position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.4, 2.48, 72]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={pedestalWashRef} visible={false} position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 1.48, 48]} />
          <primitive object={vfxMats.flameOuter} attach="material" />
        </mesh>
      </group>

      <ContactShadows position={[0, -1.56, 0]} opacity={0.62} scale={6} blur={2.2} far={3.5} />

      {/* Holographic Assembly Scan Ring */}
      <mesh ref={scanRingRef} visible={false} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.5, 0.028, 10, 64]} />
        <primitive object={vfxMats.scan} attach="material" />
      </mesh>

      {/* Articulated 11-Part Movie Armor */}
      <group ref={stageRootRef}>
        {rigData && (
          <group position={[0, -1.57, 0]}>
            <primitive
              object={rigData.rigRoot}
              onPointerDown={handlePointerDown}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
            />
          </group>
        )}
        {hoverMode && (
          <Sparkles count={45} position={[0, -1.9, 0]} scale={[1.6, 1.4, 1.6]} size={3} speed={2.5} color="#FFB040" />
        )}
      </group>

      {/* Cyan Hologram Tether Lines */}
      {tethers.map((t, i) => (
        <HologramTether key={i} start={t.start} end={t.end} color={cfg.glow} />
      ))}

      <OrbitControls ref={controlsRef} target={[0, 0.25, 0]} enableDamping dampingFactor={0.06} minDistance={2.2} maxDistance={11.5} />

      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={1.05} intensity={0.85} />
      </EffectComposer>
    </>
  );
}

export default function SuitScene(props) {
  return (
    <Canvas camera={{ position: [0.35, 0.9, 6.2], fov: 36 }} dpr={[1, 2]} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <SuitStage {...props} />
    </Canvas>
  );
}
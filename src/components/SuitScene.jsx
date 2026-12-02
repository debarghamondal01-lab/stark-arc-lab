import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";

export const SUIT_META = {
  mk7: {
    name: "MARK VII",
    sub: "Heavy Tactical Movie Armor (142k Tris)",
    classLabel: "Heavy Tactical Deployment",
    alloy: "Reinforced Crimson & Titanium-Gold",
    core: "High-Output Circular Arc Core",
    glow: "#00E5FF"
  },
  mk50: {
    name: "MARK L",
    sub: "Nanotech Bleeding Edge Movie Armor",
    classLabel: "Nanotech Bleeding Edge",
    alloy: "Micro-Nano Composite Weave",
    core: "Triangular Nano Aperture",
    glow: "#00F5FF"
  },
  mk42: {
    name: "MARK XLII",
    sub: "Autonomous Prehensile Gold Movie Armor",
    classLabel: "Autonomous Prehensile Suit",
    alloy: "Champagne Gold-Titanium Alloy",
    core: "Modular Chest Emitter",
    glow: "#4CF5FF"
  }
};

function enhanceSuitHierarchy(rootObj, fallbackTexUrl) {
  const box = new THREE.Box3().setFromObject(rootObj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 3.55 / maxDim;
  rootObj.scale.setScalar(scale);
  rootObj.position.set(-center.x * scale, -box.min.y * scale - 1.66, -center.z * scale);
  rootObj.updateMatrixWorld(true);

  let fallbackTexture = null;
  if (fallbackTexUrl) {
    const tl = new THREE.TextureLoader();
    fallbackTexture = tl.load(fallbackTexUrl);
    fallbackTexture.colorSpace = THREE.SRGBColorSpace;
  }

  const meshes = [];
  const bones = { head: null, spine: null, leftArm: null, rightArm: null };
  const boneHome = {};

  const rootCenter = new THREE.Vector3(0, 0.1, 0);

  rootObj.traverse((node) => {
    if (node.isBone || node.type === "Bone") {
      const n = node.name.toLowerCase();
      if (!bones.head && /head/.test(n)) bones.head = node;
      else if (!bones.spine && /(spine2|spine1|chest|upperchest|spine)/.test(n)) bones.spine = node;
      else if (!bones.leftArm && /(left.*arm|arm.*l|upperarm.*l|shoulder.*l)/.test(n) && !/fore/.test(n)) bones.leftArm = node;
      else if (!bones.rightArm && /(right.*arm|arm.*r|upperarm.*r|shoulder.*r)/.test(n) && !/fore/.test(n)) bones.rightArm = node;
    }

    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;

      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const upgraded = mats.map((m) => {
        if (!m) {
          return new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            map: fallbackTexture,
            metalness: 0.78,
            roughness: 0.24,
            clearcoat: 0.9,
            clearcoatRoughness: 0.14
          });
        }
        const cloned = m.clone();
        if (!cloned.map && fallbackTexture) {
          cloned.map = fallbackTexture;
          cloned.color = new THREE.Color(0xffffff);
        }
        if ("metalness" in cloned) {
          cloned.metalness = Math.max(cloned.metalness ?? 0.5, 0.68);
          cloned.roughness = Math.min(cloned.roughness ?? 0.5, 0.34);
        }
        if ("envMapIntensity" in cloned) cloned.envMapIntensity = 1.45;
        cloned.needsUpdate = true;
        return cloned;
      });
      node.material = Array.isArray(node.material) ? upgraded : upgraded[0];

      // Compute outward explode vector for holographic disassembly
      const mBox = new THREE.Box3().setFromObject(node);
      const mCenter = new THREE.Vector3();
      mBox.getCenter(mCenter);
      const dir = mCenter.clone().sub(rootCenter);
      if (dir.lengthSq() < 0.001) dir.set(0, 0.4, 0.4);
      dir.normalize();

      node.userData.homePos = node.position.clone();
      node.userData.homeRot = node.rotation.clone();
      node.userData.explodeDir = dir;
      node.userData.manualPos = null;
      node.userData.manualRot = null;
      node.userData.label = (node.name || "ARMOR MODULE").replace(/_/g, " ").toUpperCase();
      meshes.push(node);
    }
  });

  Object.keys(bones).forEach((k) => {
    if (bones[k]) boneHome[k] = bones[k].rotation.clone();
  });

  return { rootObj, meshes, bones, boneHome };
}

function SuitStage({
  suitKey,
  manifest,
  customFile,
  interactionMode,
  explodePercent,
  wireframe,
  hoverMode,
  repulsorTrigger,
  unibeamTrigger,
  assemblyTrigger,
  resetTrigger,
  onLoadStatus,
  onCursorLabel,
  onServoTick
}) {
  const { camera, gl } = useThree();
  const controlsRef = useRef();
  const stageRootRef = useRef();
  const scanRingRef = useRef();
  const floorHaloRef = useRef();
  const repulsorLRef = useRef();
  const repulsorRRef = useRef();
  const unibeamRef = useRef();
  const shockRingRef = useRef();
  const thrustLRef = useRef();
  const thrustRRef = useRef();
  const palmThrustLRef = useRef();
  const palmThrustRRef = useRef();
  const actionLightRef = useRef();

  const [loadedData, setLoadedData] = useState(null);
  const [tetherPoints, setTetherPoints] = useState([]);

  const repulsorTimer = useRef(0);
  const unibeamTimer = useRef(0);
  const assemblyTimer = useRef(10);
  const smoothExplode = useRef(0);
  const manualSuitTilt = useRef({ x: 0, y: 0 });
  const pointerPos = useRef({ x: 0, y: 0 });
  const dragState = useRef(null);
  const dragPlane = useMemo(() => new THREE.Plane(), []);
  const dragHit = useMemo(() => new THREE.Vector3(), []);

  const cfg = SUIT_META[suitKey] || SUIT_META.mk7;

  // Load Movie 3D Model (.glb, .fbx, or .obj)
  useEffect(() => {
    let cancelled = false;
    setLoadedData(null);
    setTetherPoints([]);
    manualSuitTilt.current = { x: 0, y: 0 };

    const entry = customFile ? customFile : manifest ? manifest[suitKey] : null;
    if (!entry || !entry.url) {
      onLoadStatus({ loading: false, progress: 100, error: "Model package not found in /models/" + suitKey });
      return;
    }

    onLoadStatus({ loading: true, progress: 8, error: null });

    const onProgress = (ev) => {
      if (cancelled) return;
      if (ev && ev.total > 0) {
        onLoadStatus({ loading: true, progress: Math.min(96, Math.round((ev.loaded / ev.total) * 100)), error: null });
      }
    };

    const onReady = (obj) => {
      if (cancelled) return;
      const prepared = enhanceSuitHierarchy(obj, entry.fallbackTexture);
      setLoadedData(prepared);
      assemblyTimer.current = 0;
      onLoadStatus({ loading: false, progress: 100, error: null, meshCount: prepared.meshes.length });
    };

    const onError = () => {
      if (cancelled) return;
      onLoadStatus({ loading: false, progress: 0, error: "Could not load 3D armor file." });
    };

    const fmt = (entry.format || "glb").toLowerCase();
    if (fmt === "glb" || fmt === "gltf") {
      new GLTFLoader().load(entry.url, (gltf) => onReady(gltf.scene), onProgress, onError);
    } else if (fmt === "fbx") {
      new FBXLoader().load(entry.url, (fbx) => onReady(fbx), onProgress, onError);
    } else if (fmt === "obj") {
      if (entry.mtlUrl) {
        const mtlLoader = new MTLLoader();
        mtlLoader.load(
          entry.mtlUrl,
          (materials) => {
            materials.preload();
            const objLoader = new OBJLoader();
            objLoader.setMaterials(materials);
            objLoader.load(entry.url, (obj) => onReady(obj), onProgress, onError);
          },
          undefined,
          () => {
            new OBJLoader().load(entry.url, (obj) => onReady(obj), onProgress, onError);
          }
        );
      } else {
        new OBJLoader().load(entry.url, (obj) => onReady(obj), onProgress, onError);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [suitKey, manifest, customFile]);

  // Apply wireframe mode
  useEffect(() => {
    if (!loadedData) return;
    loadedData.meshes.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => { if (mat) mat.wireframe = wireframe; });
    });
  }, [loadedData, wireframe]);

  useEffect(() => { if (repulsorTrigger > 0) repulsorTimer.current = 1.12; }, [repulsorTrigger]);
  useEffect(() => { if (unibeamTrigger > 0) unibeamTimer.current = 1.45; }, [unibeamTrigger]);
  useEffect(() => { if (assemblyTrigger > 0) assemblyTimer.current = 0; }, [assemblyTrigger]);

  // Reset all cursor-moved parts and rotations
  useEffect(() => {
    if (!loadedData || resetTrigger === 0) return;
    manualSuitTilt.current = { x: 0, y: 0 };
    loadedData.meshes.forEach((m) => {
      m.position.copy(m.userData.homePos);
      m.rotation.copy(m.userData.homeRot);
      m.userData.manualPos = null;
      m.userData.manualRot = null;
    });
    setTetherPoints([]);
    if (controlsRef.current) controlsRef.current.reset();
  }, [resetTrigger, loadedData]);

  // Pointer Move & Release Listeners for Direct 3D Cursor Manipulation
  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (e) => {
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerPos.current = { x: nx, y: ny };

      if (!dragState.current || !loadedData) return;
      const dx = e.clientX - dragState.current.lastX;
      const dy = e.clientY - dragState.current.lastY;
      dragState.current.lastX = e.clientX;
      dragState.current.lastY = e.clientY;

      const mesh = dragState.current.mesh;
      if (interactionMode === "pull") {
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
        if (ray.ray.intersectPlane(dragPlane, dragHit)) {
          const worldTarget = dragHit.clone().add(dragState.current.worldOffset);
          if (mesh.parent) {
            mesh.parent.worldToLocal(worldTarget);
            mesh.position.copy(worldTarget);
            mesh.userData.manualPos = mesh.position.clone();
          }
        }
        // Refresh hologram tethers
        const lines = [];
        loadedData.meshes.forEach((m) => {
          if (m.userData.manualPos && m.parent) {
            const a = m.userData.homePos.clone();
            m.parent.localToWorld(a);
            const b = new THREE.Vector3();
            m.getWorldPosition(b);
            if (a.distanceTo(b) > 0.08) lines.push([a, b]);
          }
        });
        setTetherPoints(lines);
      } else {
        // Pose / Rotate armor section or full suit dynamically with cursor
        if (loadedData.meshes.length > 2) {
          mesh.rotation.y += dx * 0.014;
          mesh.rotation.x += dy * 0.014;
          mesh.userData.manualRot = mesh.rotation.clone();
        } else {
          manualSuitTilt.current.y = Math.max(-1.4, Math.min(1.4, manualSuitTilt.current.y + dx * 0.012));
          manualSuitTilt.current.x = Math.max(-0.55, Math.min(0.55, manualSuitTilt.current.x + dy * 0.01));
        }
      }
    };

    const handleUp = () => {
      if (!dragState.current) return;
      dragState.current = null;
      if (controlsRef.current) controlsRef.current.enabled = true;
      dom.style.cursor = "grab";
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [gl, camera, interactionMode, loadedData, dragPlane, dragHit]);

  // Main Animation Loop (Breathing, Cursor Tracking, Holo Explode, Combat Beams, Hover)
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const breathe = Math.sin(t * 2.1) * 0.024;

    if (floorHaloRef.current) floorHaloRef.current.rotation.z = t * 0.35;

    // Holographic Scan Assembly Sweep
    if (assemblyTimer.current < 1.8) {
      assemblyTimer.current += delta;
      const p = Math.min(1, assemblyTimer.current / 1.65);
      if (scanRingRef.current) {
        scanRingRef.current.position.y = -1.65 + p * 3.6;
        scanRingRef.current.material.opacity = Math.sin(p * Math.PI) * 0.92;
      }
      if (loadedData) {
        const flashWire = p > 0.05 && p < 0.72;
        loadedData.meshes.forEach((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => { if (mat) mat.wireframe = wireframe || flashWire; });
        });
      }
    } else if (scanRingRef.current && scanRingRef.current.material.opacity > 0) {
      scanRingRef.current.material.opacity = 0;
      if (loadedData) {
        loadedData.meshes.forEach((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => { if (mat) mat.wireframe = wireframe; });
        });
      }
    }

    // Smooth Holographic Explode Disassembly across all sub-meshes
    const targetExp = explodePercent / 100;
    smoothExplode.current += (targetExp - smoothExplode.current) * 0.1;
    if (loadedData && loadedData.meshes.length > 1) {
      const scaleInv = 1 / (loadedData.rootObj.scale.x || 1);
      loadedData.meshes.forEach((m) => {
        if (!m.userData.manualPos) {
          const offset = m.userData.explodeDir.clone().multiplyScalar(smoothExplode.current * 1.15 * scaleInv);
          m.position.copy(m.userData.homePos).add(offset);
        }
      });
    }

    // Living Suit Motion (Cursor Look-At + Breathing + Hover + Recoil)
    const recoil = (repulsorTimer.current > 0 && repulsorTimer.current <= 0.56) ? -0.14 : (unibeamTimer.current > 0 && unibeamTimer.current <= 1.02 ? -0.2 : 0);
    if (stageRootRef.current) {
      const targetY = hoverMode ? 0.62 + Math.sin(t * 3.2) * 0.12 : breathe;
      stageRootRef.current.position.y += (targetY - stageRootRef.current.position.y) * 0.1;

      const targetRotY = manualSuitTilt.current.y + pointerPos.current.x * 0.14;
      const targetRotX = manualSuitTilt.current.x + (hoverMode ? -0.12 : recoil) - pointerPos.current.y * 0.06;
      stageRootRef.current.rotation.y += (targetRotY - stageRootRef.current.rotation.y) * 0.08;
      stageRootRef.current.rotation.x += (targetRotX - stageRootRef.current.rotation.x) * 0.1;
    }

    // Animate Rigged Bones if the Model has a Skeleton
    if (loadedData && loadedData.bones) {
      const { bones, boneHome } = loadedData;
      if (bones.head && boneHome.head) {
        bones.head.rotation.y = boneHome.head.y + pointerPos.current.x * 0.42;
        bones.head.rotation.x = boneHome.head.x - pointerPos.current.y * 0.2;
      }
      if (bones.spine && boneHome.spine) {
        bones.spine.rotation.x = boneHome.spine.x + breathe * 0.8;
      }
      if (bones.leftArm && boneHome.leftArm) {
        const lift = repulsorTimer.current > 0 ? -1.15 : (hoverMode ? -0.22 : Math.sin(t * 1.5) * 0.04);
        bones.leftArm.rotation.x += (boneHome.leftArm.x + lift - bones.leftArm.rotation.x) * 0.14;
      }
      if (bones.rightArm && boneHome.rightArm) {
        const lift = repulsorTimer.current > 0 ? -1.15 : (hoverMode ? -0.22 : Math.sin(t * 1.5) * 0.04);
        bones.rightArm.rotation.x += (boneHome.rightArm.x + lift - bones.rightArm.rotation.x) * 0.14;
      }
    }

    // Repulsor Beam Sync
    if (repulsorTimer.current > 0) {
      repulsorTimer.current = Math.max(0, repulsorTimer.current - delta);
      const fire = repulsorTimer.current <= 0.56;
      const alpha = fire ? Math.min(0.95, repulsorTimer.current * 2.4) : 0;
      if (repulsorLRef.current) repulsorLRef.current.material.opacity = alpha;
      if (repulsorRRef.current) repulsorRRef.current.material.opacity = alpha;
      if (actionLightRef.current) actionLightRef.current.intensity = fire ? 7.0 : 2.8;
    } else {
      if (repulsorLRef.current) repulsorLRef.current.material.opacity = 0;
      if (repulsorRRef.current) repulsorRRef.current.material.opacity = 0;
    }

    // Chest Unibeam Sync
    if (unibeamTimer.current > 0) {
      unibeamTimer.current = Math.max(0, unibeamTimer.current - delta);
      const fire = unibeamTimer.current <= 1.02;
      const alpha = fire ? Math.min(0.96, unibeamTimer.current * 1.8) : 0;
      if (unibeamRef.current) unibeamRef.current.material.opacity = alpha;
      if (shockRingRef.current) {
        shockRingRef.current.material.opacity = alpha;
        const sc = 1 + (1.02 - Math.min(1.02, unibeamTimer.current)) * 3.6;
        shockRingRef.current.scale.set(sc, sc, 1);
      }
      if (actionLightRef.current) actionLightRef.current.intensity = fire ? 8.5 : 3.2;
    } else {
      if (unibeamRef.current) unibeamRef.current.material.opacity = 0;
      if (shockRingRef.current) {
        shockRingRef.current.material.opacity = 0;
        shockRingRef.current.scale.set(1, 1, 1);
      }
      if (repulsorTimer.current <= 0 && actionLightRef.current) {
        actionLightRef.current.intensity = hoverMode ? 3.5 : 1.6;
      }
    }

    // Flight Thruster Flames
    const thrustAlpha = hoverMode ? 0.78 + Math.sin(t * 28) * 0.16 : 0;
    [thrustLRef, thrustRRef, palmThrustLRef, palmThrustRRef].forEach((r, idx) => {
      if (r.current) r.current.material.opacity = idx < 2 ? thrustAlpha : thrustAlpha * 0.7;
    });
  });

  const handlePointerDown = (e) => {
    if (!e.object || !e.object.isMesh) return;
    e.stopPropagation();
    if (controlsRef.current) controlsRef.current.enabled = false;
    gl.domElement.style.cursor = "grabbing";

    const mesh = e.object;
    const worldPos = new THREE.Vector3();
    mesh.getWorldPosition(worldPos);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), e.point);

    dragState.current = {
      mesh,
      lastX: e.clientX,
      lastY: e.clientY,
      worldOffset: worldPos.clone().sub(e.point)
    };
    onServoTick();
  };

  const handlePointerOver = (e) => {
    if (!e.object || !e.object.isMesh) return;
    e.stopPropagation();
    gl.domElement.style.cursor = "grab";
    const prefix = interactionMode === "pull" ? "DRAG OFF // " : "POSE // ";
    onCursorLabel(prefix + (e.object.userData.label || "ARMOR MODULE"));
  };

  const handlePointerOut = () => {
    if (!dragState.current) {
      gl.domElement.style.cursor = "default";
      onCursorLabel(interactionMode === "pull" ? "MODE: DRAG ANY ARMOR PART OFF" : "CURSOR: GRAB & MOVE SUIT IN 3D");
    }
  };

  return (
    <>
      <hemisphereLight args={["#FFF7EB", "#122234", 0.9]} />
      <directionalLight position={[4.5, 8, 6]} intensity={2.4} color="#FFF5E6" />
      <directionalLight position={[-5.5, 3, 4.5]} intensity={1.1} color="#D4ECFF" />
      <directionalLight position={[0, 4.5, -6.5]} intensity={1.8} color={cfg.glow} />
      <pointLight ref={actionLightRef} color={cfg.glow} position={[0, 0.9, 2.4]} intensity={1.6} distance={16} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.2} color="#FFFBF0" scale={[18, 6, 1]} position={[0, 10, 2]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={2.6} color="#FFE9C2" scale={[5, 18, 1]} position={[-10, 3, 5]} rotation={[0, Math.PI / 2.2, 0]} />
        <Lightformer form="rect" intensity={2.4} color="#7AEBFF" scale={[5, 18, 1]} position={[10, 2, 4]} rotation={[0, -Math.PI / 2.2, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#00D8FF" scale={[16, 10, 1]} position={[0, 4, -10]} />
      </Environment>

      {/* Stark Hall of Armor Pedestal */}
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
      </group>

      <ContactShadows position={[0, -1.56, 0]} opacity={0.65} scale={6} blur={2.2} far={3.5} />

      {/* Holographic Assembly Scan Ring */}
      <mesh ref={scanRingRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.025, 10, 64]} />
        <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
      </mesh>

      {/* Main Loaded Movie Suit + Combat Energy FX */}
      <group ref={stageRootRef}>
        {loadedData && (
          <primitive
            object={loadedData.rootObj}
            onPointerDown={handlePointerDown}
            onPointerOver={handlePointerOver}
            onPointerOut={handlePointerOut}
          />
        )}

        {/* Chest Unibeam + Shockwave Ring */}
        <mesh ref={unibeamRef} position={[0, 0.85, 5.1]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.4, 9.5, 24]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={shockRingRef} position={[0, 0.85, 0.48]}>
          <torusGeometry args={[0.3, 0.035, 12, 36]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>

        {/* Palm Repulsor Beams */}
        <mesh ref={repulsorLRef} position={[-0.68, 0.68, 5.0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.14, 9.0, 18]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={repulsorRRef} position={[0.68, 0.68, 5.0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.14, 9.0, 18]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>

        {/* Flight Boot & Palm Afterburners */}
        <mesh ref={thrustLRef} position={[-0.32, -2.25, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.18, 1.45, 18]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={thrustRRef} position={[0.32, -2.25, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.18, 1.45, 18]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={palmThrustLRef} position={[-0.86, -0.35, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.11, 0.95, 16]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>
        <mesh ref={palmThrustRRef} position={[0.86, -0.35, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.11, 0.95, 16]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0} toneMapped={false} />
        </mesh>
      </group>

      {/* Cyan Hologram Tether Lines for Pulled-Off Parts */}
      {tetherPoints.map(([a, b], idx) => (
        <line key={idx}>
          <bufferGeometry attach="geometry" setFromPoints={[a, b]} />
          <lineBasicMaterial color={cfg.glow} transparent opacity={0.7} />
        </line>
      ))}

      <OrbitControls ref={controlsRef} target={[0, 0.2, 0]} enableDamping dampingFactor={0.06} minDistance={2.2} maxDistance={11.5} />

      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={1.08} intensity={0.75} />
      </EffectComposer>
    </>
  );
}

export default function SuitScene(props) {
  return (
    <Canvas camera={{ position: [0.35, 0.95, 6.2], fov: 36 }} dpr={[1, 2]} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <SuitStage {...props} />
    </Canvas>
  );
}
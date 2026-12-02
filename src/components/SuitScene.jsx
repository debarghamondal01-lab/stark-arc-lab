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
    sub: "Champagne Gold-Titanium Movie Armor",
    classLabel: "Autonomous Prehensile Suit",
    alloy: "Champagne Gold & Crimson Alloy",
    core: "Modular Chest Emitter",
    glow: "#4CF5FF"
  },
  mks: {
    name: "MK-S NIGHTHAWK",
    sub: "Stealth Obsidian Recon Movie Armor",
    classLabel: "Stealth Tactical Recon",
    alloy: "Matte Carbon-Obsidian Titanium",
    core: "Low-Signature Cryo Core",
    glow: "#00E5FF"
  }
};

// Recolors a GLB diffuse texture on an offscreen canvas (Red <-> Champagne Gold or Stealth Carbon)
function createRecoloredTexture(sourceTex, mode) {
  if (!sourceTex || !sourceTex.image || (mode !== "gold42" && mode !== "stealth")) return sourceTex;
  try {
    const img = sourceTex.image;
    const w = img.width || img.naturalWidth;
    const h = img.height || img.naturalHeight;
    if (!w || !h) return sourceTex;

    const scale = Math.min(1, 1024 / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, cw, ch);

    const imgData = ctx.getImageData(0, 0, cw, ch);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      if (mode === "gold42") {
        // Detect crimson red armor -> shift to warm champagne gold
        if (r > 70 && r > g * 1.45 && r > b * 1.45) {
          d[i] = Math.min(255, Math.round(r * 1.15 + 38));
          d[i + 1] = Math.min(255, Math.round(r * 0.96 + 22));
          d[i + 2] = Math.min(255, Math.round(r * 0.52 + 8));
        }
        // Detect bright gold plates -> shift to hotrod crimson accent
        else if (r > 120 && g > 85 && b < g * 0.72 && r > b * 1.55) {
          d[i] = Math.min(255, Math.round(r * 0.85));
          d[i + 1] = Math.round(g * 0.16);
          d[i + 2] = Math.round(b * 0.18);
        }
      } else if (mode === "stealth") {
        // Keep bright cyan/white reactor & eye glow intact; convert armor plates to dark carbon-slate
        const isCyanGlow = b > 140 && g > 130 && r < 140;
        const isPureWhiteGlow = r > 225 && g > 225 && b > 225;
        if (!isCyanGlow && !isPureWhiteGlow) {
          const lum = r * 0.299 + g * 0.587 + b * 0.114;
          d[i] = Math.round(lum * 0.17 + 10);
          d[i + 1] = Math.round(lum * 0.22 + 14);
          d[i + 2] = Math.round(lum * 0.29 + 19);
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    const nextTex = new THREE.CanvasTexture(canvas);
    nextTex.flipY = sourceTex.flipY;
    nextTex.wrapS = sourceTex.wrapS;
    nextTex.wrapT = sourceTex.wrapT;
    nextTex.colorSpace = THREE.SRGBColorSpace;
    nextTex.needsUpdate = true;
    return nextTex;
  } catch {
    return sourceTex;
  }
}

function enhanceSuitHierarchy(rootObj, entry) {
  const box = new THREE.Box3().setFromObject(rootObj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 3.5 / maxDim;
  rootObj.scale.setScalar(scale);
  // Plant feet squarely on gantry upper platform (y = -1.57)
  rootObj.position.set(-center.x * scale, -box.min.y * scale - 1.57, -center.z * scale);
  rootObj.updateMatrixWorld(true);

  const tintMode = entry.tintMode || "none";
  const isFbxMatte = tintMode === "fbx_matte" || entry.format === "fbx";

  let fallbackTexture = null;
  if (entry.fallbackTexture) {
    const tl = new THREE.TextureLoader();
    fallbackTexture = tl.load(entry.fallbackTexture);
    fallbackTexture.colorSpace = THREE.SRGBColorSpace;
  }

  const meshes = [];
  rootObj.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;

      const mats = Array.isArray(node.material) ? node.material : [node.material];
      const upgraded = mats.map((m) => {
        if (isFbxMatte) {
          const mapTex = (m && m.map) ? m.map : fallbackTexture;
          if (mapTex) mapTex.colorSpace = THREE.SRGBColorSpace;
          return new THREE.MeshStandardMaterial({
            color: new THREE.Color(0xffffff),
            map: mapTex,
            metalness: 0.24,
            roughness: 0.48,
            envMapIntensity: 0.65
          });
        }

        if (!m) {
          return new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            map: fallbackTexture,
            metalness: 0.72,
            roughness: 0.26,
            clearcoat: 0.85,
            clearcoatRoughness: 0.14
          });
        }

        const cloned = m.clone();
        if (!cloned.map && fallbackTexture) {
          cloned.map = fallbackTexture;
          cloned.color = new THREE.Color(0xffffff);
        }
        if (cloned.map && (tintMode === "gold42" || tintMode === "stealth")) {
          cloned.map = createRecoloredTexture(cloned.map, tintMode);
          cloned.color = new THREE.Color(0xffffff);
        }
        if (tintMode === "stealth") {
          if ("metalness" in cloned) cloned.metalness = 0.65;
          if ("roughness" in cloned) cloned.roughness = 0.42;
        } else {
          if ("metalness" in cloned) cloned.metalness = Math.max(cloned.metalness ?? 0.5, 0.72);
          if ("roughness" in cloned) cloned.roughness = Math.min(cloned.roughness ?? 0.45, 0.3);
        }
        if ("envMapIntensity" in cloned) cloned.envMapIntensity = 1.35;
        cloned.needsUpdate = true;
        return cloned;
      });

      node.material = Array.isArray(node.material) ? upgraded : upgraded[0];
      meshes.push(node);
    }
  });

  // Assign clean HORIZONTAL/DEPTH world dissection vectors (fixes upward ceiling launch!)
  const layerPattern = [
    new THREE.Vector3(-1.55, 0, 0.25),
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(1.55, 0, 0.25),
    new THREE.Vector3(0, 0, -1.15),
    new THREE.Vector3(-0.9, 0.25, -0.7),
    new THREE.Vector3(0.9, 0.25, -0.7)
  ];

  meshes.forEach((m, idx) => {
    const homeWorld = new THREE.Vector3();
    m.getWorldPosition(homeWorld);
    m.userData.homeLocal = m.position.clone();
    m.userData.homeWorld = homeWorld;
    m.userData.dissectWorldVec = layerPattern[idx % layerPattern.length].clone();
    m.userData.manualWorldOffset = null;
    m.userData.layerLabel = "ARMOR LAYER 0" + (idx + 1);
  });

  return { rootObj, meshes, isFbxMatte };
}

function HologramTether({ start, end, color }) {
  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 });
    return new THREE.Line(geo, mat);
  }, [start, end, color]);

  useEffect(() => {
    return () => {
      lineObj.geometry.dispose();
      lineObj.material.dispose();
    };
  }, [lineObj]);

  return <primitive object={lineObj} />;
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
  onHotspotFire,
  onServoTick
}) {
  const { camera, gl } = useThree();
  const controlsRef = useRef();
  const stageRootRef = useRef();
  const scanRingRef = useRef();
  const visorScanRef = useRef();
  const floorHaloRef = useRef();
  const pedestalWashRef = useRef();
  const actionLightRef = useRef();
  const cursorLightRef = useRef();

  // Persistent VFX Groups (driven imperatively so React re-renders NEVER reset opacity to 0!)
  const repulsorFxRef = useRef();
  const palmOrbLRef = useRef();
  const palmOrbRRef = useRef();
  const palmBeamLRef = useRef();
  const palmBeamRRef = useRef();

  const unibeamFxRef = useRef();
  const chestOrbRef = useRef();
  const chestReticleRef = useRef();
  const unibeamCoreRef = useRef();
  const shockRing1Ref = useRef();
  const shockRing2Ref = useRef();

  const thrustersFxRef = useRef();

  const [loadedData, setLoadedData] = useState(null);
  const [tethers, setTethers] = useState([]);

  const repulsorTimer = useRef(0);
  const unibeamTimer = useRef(0);
  const assemblyTimer = useRef(10);
  const visorScanTimer = useRef(0);
  const smoothExplode = useRef(0);
  const pointerPos = useRef({ x: 0, y: 0 });
  const dragState = useRef(null);
  const dragPlane = useMemo(() => new THREE.Plane(), []);
  const dragHit = useMemo(() => new THREE.Vector3(), []);

  const cfg = SUIT_META[suitKey] || SUIT_META.mk7;

  // Persistent glowing VFX materials (created once per suit glow color, never overwritten by JSX)
  const vfxMats = useMemo(() => {
    const cyan = new THREE.Color(cfg.glow);
    return {
      whiteCore: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false }),
      cyanSheath: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.65, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      shock: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.9, toneMapped: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      flameInner: new THREE.MeshBasicMaterial({ color: 0xEEFFFF, transparent: true, opacity: 0.92, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      flameOuter: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0.58, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }),
      scan: new THREE.MeshBasicMaterial({ color: cyan, transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
    };
  }, [cfg.glow]);

  useEffect(() => {
    return () => {
      Object.values(vfxMats).forEach((m) => m.dispose());
    };
  }, [vfxMats]);

  // Load 3D Movie Model
  useEffect(() => {
    let cancelled = false;
    setLoadedData(null);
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
        onLoadStatus({ loading: true, progress: Math.min(96, Math.round((ev.loaded / ev.total) * 100)), error: null });
      }
    };

    const onReady = (obj) => {
      if (cancelled) return;
      const prepared = enhanceSuitHierarchy(obj, entry);
      setLoadedData(prepared);
      assemblyTimer.current = 0;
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
      new FBXLoader().load(entry.url, (fbx) => onReady(fbx), onProgress, onError);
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

    return () => { cancelled = true; };
  }, [suitKey, manifest, customFile]);

  // Apply wireframe mode
  useEffect(() => {
    if (!loadedData) return;
    loadedData.meshes.forEach((m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => { if (mat) mat.wireframe = wireframe; });
    });
  }, [loadedData, wireframe]);

  useEffect(() => { if (repulsorTrigger > 0) repulsorTimer.current = 1.25; }, [repulsorTrigger]);
  useEffect(() => { if (unibeamTrigger > 0) unibeamTimer.current = 1.55; }, [unibeamTrigger]);
  useEffect(() => { if (assemblyTrigger > 0) assemblyTimer.current = 0; }, [assemblyTrigger]);

  // Reset all dragged layers & camera
  useEffect(() => {
    if (!loadedData || resetTrigger === 0) return;
    loadedData.meshes.forEach((m) => {
      m.position.copy(m.userData.homeLocal);
      m.userData.manualWorldOffset = null;
    });
    setTethers([]);
    if (controlsRef.current) controlsRef.current.reset();
  }, [resetTrigger, loadedData]);

  // Helper: Apply a world-space offset to a mesh accurately regardless of internal GLB rotation
  const applyWorldOffsetToMesh = (mesh, worldDelta) => {
    if (!mesh.parent) return;
    const homeWorld = mesh.userData.homeLocal.clone();
    mesh.parent.localToWorld(homeWorld);
    const targetWorld = homeWorld.add(worldDelta);
    mesh.parent.worldToLocal(targetWorld);
    mesh.position.copy(targetWorld);
  };

  // Pointer Move & Release for Cursor Spotlight + Clamped Layer Dragging
  useEffect(() => {
    const dom = gl.domElement;

    const handleMove = (e) => {
      const rect = dom.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      pointerPos.current = { x: nx, y: ny };

      if (!dragState.current || !loadedData) return;
      const mesh = dragState.current.mesh;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(nx, ny), camera);

      if (ray.ray.intersectPlane(dragPlane, dragHit)) {
        const delta = dragHit.clone().sub(dragState.current.startPoint);
        // Clamp offset cleanly inside viewport (horizontal & depth focus)
        delta.x = Math.max(-2.1, Math.min(2.1, delta.x));
        delta.y = Math.max(-0.6, Math.min(0.6, delta.y));
        delta.z = Math.max(-1.6, Math.min(1.6, delta.z));

        const totalOffset = dragState.current.initialOffset.clone().add(delta);
        mesh.userData.manualWorldOffset = totalOffset;
        applyWorldOffsetToMesh(mesh, totalOffset);

        const nextLines = [];
        loadedData.meshes.forEach((m) => {
          if (m.userData.manualWorldOffset && m.userData.manualWorldOffset.length() > 0.12 && m.parent) {
            const hW = m.userData.homeLocal.clone();
            m.parent.localToWorld(hW);
            const cW = new THREE.Vector3();
            m.getWorldPosition(cW);
            nextLines.push({ start: hW, end: cW });
          }
        });
        setTethers(nextLines);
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
  }, [gl, camera, loadedData, dragPlane, dragHit]);

  // Main Animation Loop
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const breathe = Math.sin(t * 2.1) * 0.022;

    if (floorHaloRef.current) floorHaloRef.current.rotation.z = t * 0.35;

    // Live Stark Workshop Rim Spotlight following cursor
    if (cursorLightRef.current) {
      cursorLightRef.current.position.x += (pointerPos.current.x * 4.2 - cursorLightRef.current.position.x) * 0.1;
      cursorLightRef.current.position.y += (pointerPos.current.y * 2.4 + 1.0 - cursorLightRef.current.position.y) * 0.1;
    }

    // Holographic Assembly Scan Sweep
    if (assemblyTimer.current < 1.75) {
      assemblyTimer.current += delta;
      const p = Math.min(1, assemblyTimer.current / 1.6);
      if (scanRingRef.current) {
        scanRingRef.current.visible = true;
        scanRingRef.current.position.y = -1.6 + p * 3.65;
        vfxMats.scan.opacity = Math.sin(p * Math.PI) * 0.95;
      }
      if (loadedData) {
        const flashWire = p > 0.05 && p < 0.68;
        loadedData.meshes.forEach((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => { if (mat) mat.wireframe = wireframe || flashWire; });
        });
      }
    } else if (scanRingRef.current && scanRingRef.current.visible) {
      scanRingRef.current.visible = false;
      if (loadedData) {
        loadedData.meshes.forEach((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => { if (mat) mat.wireframe = wireframe; });
        });
      }
    }

    // Helmet Visor Scan Ring (when user clicks Helmet)
    if (visorScanTimer.current > 0) {
      visorScanTimer.current = Math.max(0, visorScanTimer.current - delta);
      if (visorScanRef.current) {
        visorScanRef.current.visible = true;
        visorScanRef.current.rotation.z = t * 5.0;
        const s = 1 + (1.0 - visorScanTimer.current) * 0.45;
        visorScanRef.current.scale.set(s, s, 1);
      }
    } else if (visorScanRef.current) {
      visorScanRef.current.visible = false;
    }

    // True World-Space Horizontal Dissection (HOLO EXPLODE PARTS)
    const targetExp = explodePercent / 100;
    smoothExplode.current += (targetExp - smoothExplode.current) * 0.12;
    if (loadedData && loadedData.meshes.length > 1) {
      loadedData.meshes.forEach((m) => {
        if (!m.userData.manualWorldOffset) {
          const worldDelta = m.userData.dissectWorldVec.clone().multiplyScalar(smoothExplode.current);
          applyWorldOffsetToMesh(m, worldDelta);
        }
      });
    }

    // Suit Hover Flight Lift (+1.15 units ABOVE pedestal!) + Subtle Parallax + Recoil
    const repFire = repulsorTimer.current > 0 && repulsorTimer.current <= 0.64;
    const uniFire = unibeamTimer.current > 0 && unibeamTimer.current <= 1.05;
    const recoilX = uniFire ? -0.16 : repFire ? -0.1 : 0;
    const shake = uniFire ? (Math.random() - 0.5) * 0.035 : repFire ? (Math.random() - 0.5) * 0.02 : 0;

    if (stageRootRef.current) {
      const targetY = hoverMode ? 1.15 + Math.sin(t * 3.4) * 0.1 : breathe;
      stageRootRef.current.position.y += (targetY - stageRootRef.current.position.y) * 0.1;
      stageRootRef.current.position.x = shake;

      const targetRotY = pointerPos.current.x * 0.12;
      const targetRotX = (hoverMode ? -0.14 : recoilX) - pointerPos.current.y * 0.04;
      stageRootRef.current.rotation.y += (targetRotY - stageRootRef.current.rotation.y) * 0.08;
      stageRootRef.current.rotation.x += (targetRotX - stageRootRef.current.rotation.x) * 0.12;
    }

    // 1. PALM REPULSORS (0.61s bright charge orbs -> 0.64s blazing dual plasma beams!)
    if (repulsorTimer.current > 0) {
      repulsorTimer.current = Math.max(0, repulsorTimer.current - delta);
      const rT = repulsorTimer.current;
      if (repulsorFxRef.current) repulsorFxRef.current.visible = true;

      if (rT > 0.64) {
        // Charge-up phase: glowing orbs swell on both palms
        const chargeProg = 1 - (rT - 0.64) / 0.61;
        const orbScale = 0.25 + chargeProg * 1.15;
        if (palmOrbLRef.current) palmOrbLRef.current.scale.setScalar(orbScale);
        if (palmOrbRRef.current) palmOrbRRef.current.scale.setScalar(orbScale);
        if (palmBeamLRef.current) palmBeamLRef.current.visible = false;
        if (palmBeamRRef.current) palmBeamRRef.current.visible = false;
        if (actionLightRef.current) actionLightRef.current.intensity = 2.5 + chargeProg * 4.5;
      } else {
        // Plasma blast phase: full blazing beams!
        const blastFade = Math.min(1, rT / 0.45);
        if (palmOrbLRef.current) palmOrbLRef.current.scale.setScalar(1.5 * blastFade);
        if (palmOrbRRef.current) palmOrbRRef.current.scale.setScalar(1.5 * blastFade);
        if (palmBeamLRef.current) {
          palmBeamLRef.current.visible = true;
          palmBeamLRef.current.scale.set(blastFade, 1, blastFade);
        }
        if (palmBeamRRef.current) {
          palmBeamRRef.current.visible = true;
          palmBeamRRef.current.scale.set(blastFade, 1, blastFade);
        }
        if (actionLightRef.current) actionLightRef.current.intensity = 9.0 * blastFade + 1.5;
      }
    } else if (repulsorFxRef.current) {
      repulsorFxRef.current.visible = false;
    }

    // 2. CHEST UNIBEAM (0.5s reactor charge + spinning HUD reticle -> 1.05s massive cannon + shockwaves!)
    if (unibeamTimer.current > 0) {
      unibeamTimer.current = Math.max(0, unibeamTimer.current - delta);
      const uT = unibeamTimer.current;
      if (unibeamFxRef.current) unibeamFxRef.current.visible = true;

      if (chestReticleRef.current) chestReticleRef.current.rotation.z = t * 6.0;

      if (uT > 1.05) {
        const cProg = 1 - (uT - 1.05) / 0.5;
        if (chestOrbRef.current) chestOrbRef.current.scale.setScalar(0.35 + cProg * 1.45);
        if (unibeamCoreRef.current) unibeamCoreRef.current.visible = false;
        if (shockRing1Ref.current) shockRing1Ref.current.visible = false;
        if (shockRing2Ref.current) shockRing2Ref.current.visible = false;
        if (actionLightRef.current) actionLightRef.current.intensity = 3.0 + cProg * 6.0;
      } else {
        const bProg = 1 - uT / 1.05;
        const fade = Math.min(1, uT / 0.35);
        if (chestOrbRef.current) chestOrbRef.current.scale.setScalar(1.9 * fade);
        if (unibeamCoreRef.current) {
          unibeamCoreRef.current.visible = true;
          unibeamCoreRef.current.scale.set(fade * (1 + Math.sin(t * 45) * 0.08), 1, fade * (1 + Math.sin(t * 45) * 0.08));
        }
        if (shockRing1Ref.current) {
          shockRing1Ref.current.visible = true;
          shockRing1Ref.current.position.z = 0.55 + bProg * 4.5;
          shockRing1Ref.current.scale.setScalar(1 + bProg * 3.8);
        }
        if (shockRing2Ref.current) {
          shockRing2Ref.current.visible = true;
          const b2 = Math.max(0, bProg - 0.18);
          shockRing2Ref.current.position.z = 0.55 + b2 * 5.2;
          shockRing2Ref.current.scale.setScalar(1 + b2 * 4.2);
        }
        if (actionLightRef.current) actionLightRef.current.intensity = 11.0 * fade + 1.8;
      }
    } else if (unibeamFxRef.current) {
      unibeamFxRef.current.visible = false;
      if (repulsorTimer.current <= 0 && actionLightRef.current) {
        actionLightRef.current.intensity = hoverMode ? 4.2 : 1.6;
      }
    }

    // 3. FLIGHT AFTERBURNER THRUSTERS (Visible right under boots & palms + pulsing pedestal ground wash!)
    if (thrustersFxRef.current) {
      thrustersFxRef.current.visible = hoverMode;
      if (hoverMode) {
        const flicker = 0.88 + Math.sin(t * 36) * 0.16;
        thrustersFxRef.current.scale.set(1, flicker, 1);
      }
    }
    if (pedestalWashRef.current) {
      pedestalWashRef.current.visible = hoverMode;
      if (hoverMode) {
        const wScale = 0.85 + Math.sin(t * 14) * 0.15;
        pedestalWashRef.current.scale.set(wScale, wScale, 1);
      }
    }
  });

  // Identify interactive hotspot zone from 3D world click point
  const getHotspotFromPoint = (pt) => {
    const suitY = stageRootRef.current ? stageRootRef.current.position.y : 0;
    const relY = pt.y - suitY;
    if (relY > 1.28) return { id: "helmet", label: "HOTSPOT // CLICK HELMET FOR VISOR SCAN" };
    if (relY >= 0.42 && relY <= 1.28 && Math.abs(pt.x) < 0.34) return { id: "chest", label: "HOTSPOT // CLICK CHEST TO FIRE UNIBEAM" };
    if (relY >= -0.35 && relY <= 1.15 && Math.abs(pt.x) >= 0.34) return { id: "arms", label: "HOTSPOT // CLICK ARM TO FIRE REPULSORS" };
    return { id: "boots", label: "HOTSPOT // CLICK BOOTS TO TOGGLE FLIGHT" };
  };

  const handlePointerDown = (e) => {
    if (!e.object || !e.object.isMesh) return;

    if (interactionMode === "pull") {
      e.stopPropagation();
      if (controlsRef.current) controlsRef.current.enabled = false;
      gl.domElement.style.cursor = "grabbing";
      const mesh = e.object;
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), e.point);
      dragState.current = {
        mesh,
        startPoint: e.point.clone(),
        initialOffset: mesh.userData.manualWorldOffset ? mesh.userData.manualWorldOffset.clone() : new THREE.Vector3()
      };
      onServoTick();
    }
  };

  const handleClick = (e) => {
    if (interactionMode !== "interact" || !e.object || !e.object.isMesh) return;
    if (e.delta > 6) return; // Ignore orbit drags
    e.stopPropagation();
    const spot = getHotspotFromPoint(e.point);
    if (spot.id === "helmet") {
      visorScanTimer.current = 1.0;
      onServoTick();
    } else {
      onHotspotFire(spot.id);
    }
  };

  const handlePointerMoveOnSuit = (e) => {
    if (dragState.current || !e.object || !e.object.isMesh) return;
    e.stopPropagation();
    if (interactionMode === "pull") {
      gl.domElement.style.cursor = "grab";
      onCursorLabel("DRAG LAYER // " + (e.object.userData.layerLabel || "ARMOR MODULE"));
    } else {
      gl.domElement.style.cursor = "pointer";
      const spot = getHotspotFromPoint(e.point);
      onCursorLabel(spot.label);
    }
  };

  const handlePointerOut = () => {
    if (!dragState.current) {
      gl.domElement.style.cursor = "default";
      onCursorLabel(
        interactionMode === "pull"
          ? "DRAG LAYERS: SLIDE ARMOR SHELLS APART"
          : "CLICK CHEST / ARMS / BOOTS OR DRAG TO ORBIT"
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
        {/* Glowing Thruster Ground-Wash Ring during Hover Flight */}
        <mesh ref={pedestalWashRef} visible={false} position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.35, 1.48, 48]} />
          <primitive object={vfxMats.shock} attach="material" />
        </mesh>
      </group>

      <ContactShadows position={[0, -1.56, 0]} opacity={0.62} scale={6} blur={2.2} far={3.5} />

      {/* Holographic Assembly Scan Ring */}
      <mesh ref={scanRingRef} visible={false} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.48, 0.028, 10, 64]} />
        <primitive object={vfxMats.scan} attach="material" />
      </mesh>

      {/* Main Loaded Movie Suit + Cinematic Combat & Flight FX */}
      <group ref={stageRootRef}>
        {loadedData && (
          <primitive
            object={loadedData.rootObj}
            onPointerDown={handlePointerDown}
            onClick={handleClick}
            onPointerMove={handlePointerMoveOnSuit}
            onPointerOut={handlePointerOut}
          />
        )}

        {/* Subtle Glowing Reactor + Eyes Overlay for Baked FBX Suit (Mark L) */}
        {loadedData && loadedData.isFbxMatte && (
          <group>
            <mesh position={[0, 0.88, 0.34]} rotation={[Math.PI / 2, 0, Math.PI]}>
              <cylinderGeometry args={[0.12, 0.12, 0.03, 3]} />
              <primitive object={vfxMats.whiteCore} attach="material" />
            </mesh>
            <mesh position={[-0.085, 1.56, 0.27]}>
              <boxGeometry args={[0.085, 0.024, 0.02]} />
              <primitive object={vfxMats.whiteCore} attach="material" />
            </mesh>
            <mesh position={[0.085, 1.56, 0.27]}>
              <boxGeometry args={[0.085, 0.024, 0.02]} />
              <primitive object={vfxMats.whiteCore} attach="material" />
            </mesh>
          </group>
        )}

        {/* Helmet Visor Scan Reticle */}
        <mesh ref={visorScanRef} visible={false} position={[0, 1.55, 0.32]}>
          <torusGeometry args={[0.32, 0.016, 10, 32]} />
          <primitive object={vfxMats.shock} attach="material" />
        </mesh>

        {/* 1. PALM REPULSORS FX */}
        <group ref={repulsorFxRef} visible={false}>
          <group position={[-0.76, 0.06, 0.28]}>
            <mesh ref={palmOrbLRef}>
              <sphereGeometry args={[0.16, 20, 20]} />
              <primitive object={vfxMats.whiteCore} attach="material" />
            </mesh>
            <group ref={palmBeamLRef} rotation={[Math.PI / 2 - 0.16, -0.18, 0]} position={[0, 0, 0]}>
              <mesh position={[0, 4.2, 0]}>
                <cylinderGeometry args={[0.055, 0.11, 8.4, 18]} />
                <primitive object={vfxMats.whiteCore} attach="material" />
              </mesh>
              <mesh position={[0, 4.2, 0]}>
                <cylinderGeometry args={[0.13, 0.28, 8.4, 18]} />
                <primitive object={vfxMats.cyanSheath} attach="material" />
              </mesh>
            </group>
          </group>

          <group position={[0.76, 0.06, 0.28]}>
            <mesh ref={palmOrbRRef}>
              <sphereGeometry args={[0.16, 20, 20]} />
              <primitive object={vfxMats.whiteCore} attach="material" />
            </mesh>
            <group ref={palmBeamRRef} rotation={[Math.PI / 2 - 0.16, 0.18, 0]} position={[0, 0, 0]}>
              <mesh position={[0, 4.2, 0]}>
                <cylinderGeometry args={[0.055, 0.11, 8.4, 18]} />
                <primitive object={vfxMats.whiteCore} attach="material" />
              </mesh>
              <mesh position={[0, 4.2, 0]}>
                <cylinderGeometry args={[0.13, 0.28, 8.4, 18]} />
                <primitive object={vfxMats.cyanSheath} attach="material" />
              </mesh>
            </group>
          </group>
        </group>

        {/* 2. CHEST UNIBEAM CANNON FX */}
        <group ref={unibeamFxRef} visible={false} position={[0, 0.88, 0.36]}>
          <mesh ref={chestOrbRef}>
            <sphereGeometry args={[0.2, 24, 24]} />
            <primitive object={vfxMats.whiteCore} attach="material" />
          </mesh>
          <mesh ref={chestReticleRef} position={[0, 0, 0.06]}>
            <torusGeometry args={[0.36, 0.018, 10, 6]} />
            <primitive object={vfxMats.shock} attach="material" />
          </mesh>
          <group ref={unibeamCoreRef} rotation={[Math.PI / 2, 0, 0]}>
            <mesh position={[0, 4.8, 0]}>
              <cylinderGeometry args={[0.13, 0.26, 9.6, 24]} />
              <primitive object={vfxMats.whiteCore} attach="material" />
            </mesh>
            <mesh position={[0, 4.8, 0]}>
              <cylinderGeometry args={[0.28, 0.62, 9.6, 24]} />
              <primitive object={vfxMats.cyanSheath} attach="material" />
            </mesh>
          </group>
          <mesh ref={shockRing1Ref} position={[0, 0, 0.5]}>
            <torusGeometry args={[0.34, 0.035, 12, 36]} />
            <primitive object={vfxMats.shock} attach="material" />
          </mesh>
          <mesh ref={shockRing2Ref} position={[0, 0, 0.5]}>
            <torusGeometry args={[0.28, 0.028, 12, 36]} />
            <primitive object={vfxMats.shock} attach="material" />
          </mesh>
        </group>

        {/* 3. FLIGHT AFTERBURNER THRUSTERS (Boots + Palm Stabilizers) */}
        <group ref={thrustersFxRef} visible={false}>
          {[-0.36, 0.36].map((xPos, idx) => (
            <group key={idx} position={[xPos, -1.58, 0.04]}>
              <mesh position={[0, -0.58, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.11, 1.15, 18]} />
                <primitive object={vfxMats.flameInner} attach="material" />
              </mesh>
              <mesh position={[0, -0.78, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.24, 1.55, 18]} />
                <primitive object={vfxMats.flameOuter} attach="material" />
              </mesh>
            </group>
          ))}
          {[-0.78, 0.78].map((xPos, idx) => (
            <group key={idx} position={[xPos, -0.02, 0.14]}>
              <mesh position={[0, -0.38, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.06, 0.75, 16]} />
                <primitive object={vfxMats.flameInner} attach="material" />
              </mesh>
              <mesh position={[0, -0.5, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.14, 1.0, 16]} />
                <primitive object={vfxMats.flameOuter} attach="material" />
              </mesh>
            </group>
          ))}
          <Sparkles count={45} position={[0, -2.0, 0]} scale={[1.6, 1.4, 1.6]} size={3} speed={2.5} color={cfg.glow} />
        </group>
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
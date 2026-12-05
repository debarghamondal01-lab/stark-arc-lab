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
  mk5c: {
    name: "MK-V CENTURION",
    sub: "Custom Titanium-Gold Striker Armor",
    classLabel: "Custom High-Output Striker",
    alloy: "Forged Gold-Titanium & Crimson Trim",
    core: "Overcharged Arc Pulse Core",
    glow: "#00E5FF"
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

const VOLUMETRIC_VERT = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const JET_FRAG = `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.55);
    float nozzle = smoothstep(0.0, 0.92, vUv.y);
    float topSoft = smoothstep(1.0, 0.93, vUv.y);
    float mach = 0.72 + 0.28 * sin(vUv.y * 34.0 + uTime * 44.0);
    float streak = 0.8 + 0.2 * sin(vUv.x * 25.13 + uTime * 18.0 + vUv.y * 8.0);
    float alpha = fresnel * pow(nozzle, 1.35) * topSoft * mach * streak * uIntensity;
    vec3 col = mix(uOuterColor, uCoreColor, pow(fresnel * nozzle, 1.4));
    gl_FragColor = vec4(col * (1.2 + fresnel * 1.4), clamp(alpha, 0.0, 0.95));
  }
`;

const BEAM_FRAG = `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float fresnel = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.75);
    float nearFade = smoothstep(1.0, 0.97, vUv.y);
    float farFade = smoothstep(0.0, 0.32, vUv.y);
    float pulse = 0.82 + 0.18 * sin(vUv.y * 55.0 + uTime * 52.0);
    float helical = 0.88 + 0.12 * sin(vUv.x * 18.84 - vUv.y * 28.0 + uTime * 28.0);
    float alpha = fresnel * nearFade * farFade * pulse * helical * uIntensity;
    vec3 col = mix(uOuterColor, uCoreColor, pow(fresnel, 1.8));
    gl_FragColor = vec4(col * (1.35 + fresnel * 1.6), clamp(alpha, 0.0, 0.96));
  }
`;

const SPARK_FRAG = `
  uniform float uIntensity;
  uniform vec3 uCoreColor;
  uniform vec3 uOuterColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float f = max(0.0, dot(normalize(vNormal), normalize(vViewDir)));
    float core = pow(f, 3.2);
    float halo = pow(f, 1.6);
    vec3 col = mix(uOuterColor, uCoreColor, core);
    gl_FragColor = vec4(col * (1.4 + core * 2.2), clamp(halo * uIntensity, 0.0, 0.95));
  }
`;

function createVolumetricMaterial(frag, coreHex, outerHex) {
  return new THREE.ShaderMaterial({
    vertexShader: VOLUMETRIC_VERT,
    fragmentShader: frag,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uOuterColor: { value: new THREE.Color(outerHex) }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

function HologramTether({ start, end, color }) {
  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.72 });
    return new THREE.Line(geo, mat);
  }, [start, end, color]);

  useEffect(() => () => {
    lineObj.geometry.dispose();
    lineObj.material.dispose();
  }, [lineObj]);

  return <primitive object={lineObj} />;
}

function createPalmFxObject(shaders) {
  const grp = new THREE.Group();
  grp.visible = false;
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 24), shaders.repSpark);
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 8.8, 24, 1, true), shaders.repBeam);
  beamCore.position.y = -4.4;
  const beamSheath = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.14, 8.8, 24, 1, true), shaders.repBeam);
  beamSheath.position.y = -4.4;
  beamGroup.add(beamCore, beamSheath);
  grp.add(spark, beamGroup);
  grp.userData = { spark, beamGroup };
  return grp;
}

function createChestFxObject(shaders, cyanShockMat) {
  const grp = new THREE.Group();
  grp.visible = false;
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 24), shaders.uniSpark);
  const reticle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.012, 10, 6), cyanShockMat);
  reticle.position.z = 0.03;
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  beamGroup.rotation.x = -Math.PI / 2;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.13, 9.6, 28, 1, true), shaders.uniBeam);
  core.position.y = -4.8;
  const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 9.6, 28, 1, true), shaders.uniBeam);
  sheath.position.y = -4.8;
  beamGroup.add(core, sheath);
  const shock1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 12, 36), cyanShockMat);
  shock1.visible = false;
  const shock2 = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.018, 12, 36), cyanShockMat);
  shock2.visible = false;
  grp.add(spark, reticle, beamGroup, shock1, shock2);
  grp.userData = { spark, reticle, beamGroup, shock1, shock2 };
  return grp;
}

function createJetPlumeObject(jetShader, len, topR, botR) {
  const grp = new THREE.Group();
  grp.visible = false;
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(topR, botR, len, 24, 1, true), jetShader);
  outer.position.y = -len * 0.5;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(topR * 0.52, botR * 0.35, len * 0.72, 20, 1, true), jetShader);
  inner.position.y = -len * 0.36;
  grp.add(outer, inner);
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
  targetDroneOn,
  cameraPreset,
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
  const targetDroneRef = useRef();
  const scanRingRef = useRef();
  const floorHaloRef = useRef();
  const pedestalWashRef = useRef();
  const actionLightRef = useRef();
  const cursorLightRef = useRef();

  const [rigData, setRigData] = useState(null);
  const [tethers, setTethers] = useState([]);

  const repulsorState = useRef({ timer: 0, mode: "right" });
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

  const vfx = useMemo(() => {
    const shaders = {
      jet: createVolumetricMaterial(JET_FRAG, "#FFFFFF", "#FF9A2E"),
      repBeam: createVolumetricMaterial(BEAM_FRAG, "#FFFFFF", "#7CEEFF"),
      repSpark: createVolumetricMaterial(SPARK_FRAG, "#FFFFFF", "#7CEEFF"),
      uniBeam: createVolumetricMaterial(BEAM_FRAG, "#FFFFFF", cfg.glow),
      uniSpark: createVolumetricMaterial(SPARK_FRAG, "#FFFFFF", cfg.glow)
    };
    const cyanShock = new THREE.MeshBasicMaterial({
      color: cfg.glow,
      transparent: true,
      opacity: 0.78,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const wash = new THREE.MeshBasicMaterial({
      color: "#FF9A2E",
      transparent: true,
      opacity: 0.35,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const scan = new THREE.MeshBasicMaterial({
      color: cfg.glow,
      transparent: true,
      opacity: 0,
      toneMapped: false,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const droneRing = new THREE.MeshBasicMaterial({
      color: "#FFB000",
      transparent: true,
      opacity: 0.85,
      toneMapped: false,
      side: THREE.DoubleSide
    });
    const whiteGlow = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    return { shaders, cyanShock, wash, scan, droneRing, whiteGlow };
  }, [cfg.glow]);

  useEffect(() => () => {
    Object.values(vfx.shaders).forEach((m) => m.dispose());
    vfx.cyanShock.dispose();
    vfx.wash.dispose();
    vfx.scan.dispose();
    vfx.droneRing.dispose();
    vfx.whiteGlow.dispose();
  }, [vfx]);

  // Camera Preset Selector
  useEffect(() => {
    if (!controlsRef.current) return;
    if (cameraPreset === "side") {
      controlsRef.current.object.position.set(5.4, 0.85, 3.6);
    } else if (cameraPreset === "closeup") {
      controlsRef.current.object.position.set(0.15, 0.75, 3.9);
    } else {
      controlsRef.current.object.position.set(0.35, 0.92, 6.6);
    }
    controlsRef.current.target.set(0, 0.28, 0);
    controlsRef.current.update();
  }, [cameraPreset, assemblyTrigger]);

  // Load Movie 3D Model & Slice into 11 Articulated Sections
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
      const maxAniso = gl.capabilities.getMaxAnisotropy();
      const built = buildArticulatedArmor(rawScene, entry, maxAniso);
      currentBuilt = built;

      const palmFxR = createPalmFxObject(vfx.shaders);
      palmFxR.position.copy(built.anchors.palmR);
      built.parts.forearmR.add(palmFxR);

      const palmFxL = createPalmFxObject(vfx.shaders);
      palmFxL.position.copy(built.anchors.palmL);
      built.parts.forearmL.add(palmFxL);

      const chestFx = createChestFxObject(vfx.shaders, vfx.cyanShock);
      chestFx.position.copy(built.anchors.reactor);
      built.parts.chest.add(chestFx);

      const bootFlameR = createJetPlumeObject(vfx.shaders.jet, 1.05, 0.13, 0.02);
      bootFlameR.position.copy(built.anchors.soleR);
      built.parts.bootR.add(bootFlameR);

      const bootFlameL = createJetPlumeObject(vfx.shaders.jet, 1.05, 0.13, 0.02);
      bootFlameL.position.copy(built.anchors.soleL);
      built.parts.bootL.add(bootFlameL);

      const palmFlameR = createJetPlumeObject(vfx.shaders.jet, 0.62, 0.075, 0.012);
      palmFlameR.position.copy(built.anchors.palmR);
      built.parts.forearmR.add(palmFlameR);

      const palmFlameL = createJetPlumeObject(vfx.shaders.jet, 0.62, 0.075, 0.012);
      palmFlameL.position.copy(built.anchors.palmL);
      built.parts.forearmL.add(palmFlameL);

      if (built.isFbxMatte) {
        const triGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 3), vfx.whiteGlow);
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
  }, [suitKey, manifest, customFile, vfx, gl]);

  useEffect(() => {
    if (!rigData) return;
    rigData.allMeshes.forEach((m) => { if (m.material) m.material.wireframe = wireframe; });
  }, [rigData, wireframe]);

  useEffect(() => {
    if (repulsorRequest.count > 0) {
      repulsorState.current = { timer: 1.45, mode: repulsorRequest.mode };
      unibeamTimer.current = 0;
    }
  }, [repulsorRequest]);

  useEffect(() => {
    if (unibeamTrigger > 0) {
      unibeamTimer.current = 1.65;
      repulsorState.current.timer = 0;
    }
  }, [unibeamTrigger]);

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
        if (pid === "head" || pid === "chest" || pid === "abs") {
          grp.rotation.y = Math.max(-1.0, Math.min(1.0, grp.rotation.y + dx * 0.012));
          grp.rotation.x = Math.max(-0.45, Math.min(0.45, grp.rotation.x + dy * 0.012));
        } else {
          grp.rotation.x = Math.max(-2.2, Math.min(1.0, grp.rotation.x + dy * 0.014));
          grp.rotation.z = Math.max(-1.6, Math.min(1.6, grp.rotation.z + dx * 0.014));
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

  const lerpRot = (obj, tx, ty, tz, speed) => {
    if (!obj) return;
    obj.rotation.x += (tx - obj.rotation.x) * speed;
    obj.rotation.y += (ty - obj.rotation.y) * speed;
    obj.rotation.z += (tz - obj.rotation.z) * speed;
  };

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    const breathe = Math.sin(t * 2.0) * 0.015;

    vfx.shaders.jet.uniforms.uTime.value = t;
    vfx.shaders.repBeam.uniforms.uTime.value = t;
    vfx.shaders.uniBeam.uniforms.uTime.value = t;

    if (floorHaloRef.current) floorHaloRef.current.rotation.z = t * 0.35;

    if (targetDroneRef.current && targetDroneOn) {
      targetDroneRef.current.rotation.z = t * 1.4;
      targetDroneRef.current.position.y = 0.45 + Math.sin(t * 2.2) * 0.14;
    }

    if (cursorLightRef.current) {
      cursorLightRef.current.position.x += (pointerPos.current.x * 4.0 - cursorLightRef.current.position.x) * 0.1;
      cursorLightRef.current.position.y += (pointerPos.current.y * 2.2 + 1.0 - cursorLightRef.current.position.y) * 0.1;
    }

    if (!rigData || !mountedFxRef.current) return;
    const { parts } = rigData;
    const fx = mountedFxRef.current;

    if (assembling.current) {
      assemblyTime.current += delta;
      const totalDur = 2.0;
      const scanProg = Math.min(1, assemblyTime.current / totalDur);
      if (scanRingRef.current) {
        scanRingRef.current.visible = true;
        scanRingRef.current.position.y = -1.58 + scanProg * 3.65;
        vfx.scan.opacity = Math.sin(scanProg * Math.PI) * 0.9;
      }

      Object.values(parts).forEach((grp) => {
        const startT = grp.userData.order * 0.15;
        const rawP = Math.max(0, Math.min(1, (assemblyTime.current - startT) / 0.56));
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

    smoothExplode.current += (explodePercent / 100 - smoothExplode.current) * 0.12;
    Object.values(parts).forEach((grp) => {
      if (!grp.userData.manualPos) {
        const targetPos = grp.userData.homePos.clone().addScaledVector(grp.userData.dissectVec, smoothExplode.current);
        grp.position.lerp(targetPos, 0.18);
      }
    });

    const repT = repulsorState.current.timer;
    const repMode = repulsorState.current.mode;
    const uniT = unibeamTimer.current;

    const repActive = repT > 0;
    const repBlast = repT > 0 && repT <= 0.78;
    const uniActive = uniT > 0;
    const uniBlast = uniT > 0 && uniT <= 1.05;

    const shake = uniBlast ? (Math.random() - 0.5) * 0.025 : repBlast ? (Math.random() - 0.5) * 0.012 : 0;
    if (stageRootRef.current) {
      const targetY = hoverMode ? 0.42 + Math.sin(t * 3.2) * 0.07 : breathe;
      stageRootRef.current.position.y += (targetY - stageRootRef.current.position.y) * 0.1;
      stageRootRef.current.position.x = shake;
    }

    let chestGoal = [breathe * 0.35, 0, 0];
    let headGoal = [-pointerPos.current.y * 0.2, pointerPos.current.x * 0.38, 0];
    let armRGoal = [Math.sin(t * 1.3) * 0.025, 0, -0.04];
    let armLGoal = [Math.sin(t * 1.3 + 0.5) * 0.025, 0, 0.04];
    let foreRGoal = [-0.12, 0, 0];
    let foreLGoal = [-0.12, 0, 0];
    let legRGoal = [0, 0, 0];
    let legLGoal = [0, 0, 0];
    let bootRGoal = [0, 0, 0];
    let bootLGoal = [0, 0, 0];

    if (hoverMode) {
      chestGoal = [-0.08, 0, 0];
      armRGoal = [0.14, 0, -0.22];
      armLGoal = [0.14, 0, 0.22];
      foreRGoal = [-0.05, 0, 0];
      foreLGoal = [-0.05, 0, 0];
      legRGoal = [-0.08, 0, -0.03];
      bootRGoal = [0.18, 0, 0];
      legLGoal = [0.05, 0, 0.03];
      bootLGoal = [0.12, 0, 0];
    }

    if (repActive) {
      const kick = repBlast ? -0.1 : 0;
      if (repMode === "right") {
        chestGoal = [repBlast ? -0.06 : 0.03, 0.30, 0];
        headGoal = [-0.03, -0.28, 0];
        armRGoal = [-1.52 + kick, -0.26, -0.14];
        foreRGoal = [0.0, 0, 0];
        armLGoal = [0.24, 0, 0.22];
        foreLGoal = [-0.42, 0, 0];
      } else if (repMode === "left") {
        chestGoal = [repBlast ? -0.06 : 0.03, -0.30, 0];
        headGoal = [-0.03, 0.28, 0];
        armLGoal = [-1.52 + kick, 0.26, 0.14];
        foreLGoal = [0.0, 0, 0];
        armRGoal = [0.24, 0, -0.22];
        foreRGoal = [-0.42, 0, 0];
      } else {
        chestGoal = [repBlast ? -0.08 : 0.04, 0, 0];
        headGoal = [0, 0, 0];
        armRGoal = [-1.50 + kick, -0.10, -0.18];
        armLGoal = [-1.50 + kick, 0.10, 0.18];
        foreRGoal = [0.0, 0, 0];
        foreLGoal = [0.0, 0, 0];
      }
    } else if (uniActive) {
      chestGoal = [uniBlast ? -0.12 : 0.06, 0, 0];
      headGoal = [uniBlast ? 0.08 : -0.04, 0, 0];
      armRGoal = [0.34, 0, -0.54];
      armLGoal = [0.34, 0, 0.54];
      foreRGoal = [-0.3, 0, 0];
      foreLGoal = [-0.3, 0, 0];
    }

    const overridePose = repActive || uniActive;
    if (!parts.chest.userData.manualRot || overridePose) lerpRot(parts.chest, ...chestGoal, 0.16);
    if (!parts.head.userData.manualRot || overridePose) lerpRot(parts.head, ...headGoal, 0.15);
    if (!parts.armR.userData.manualRot || overridePose) lerpRot(parts.armR, ...armRGoal, 0.19);
    if (!parts.armL.userData.manualRot || overridePose) lerpRot(parts.armL, ...armLGoal, 0.19);
    if (!parts.forearmR.userData.manualRot || overridePose) lerpRot(parts.forearmR, ...foreRGoal, 0.19);
    if (!parts.forearmL.userData.manualRot || overridePose) lerpRot(parts.forearmL, ...foreLGoal, 0.19);
    if (!parts.legR.userData.manualRot) lerpRot(parts.legR, ...legRGoal, 0.12);
    if (!parts.legL.userData.manualRot) lerpRot(parts.legL, ...legLGoal, 0.12);
    if (!parts.bootR.userData.manualRot) lerpRot(parts.bootR, ...bootRGoal, 0.12);
    if (!parts.bootL.userData.manualRot) lerpRot(parts.bootL, ...bootLGoal, 0.12);

    if (repActive) {
      repulsorState.current.timer = Math.max(0, repT - delta);
      const fireR = repMode === "right" || repMode === "both";
      const fireL = repMode === "left" || repMode === "both";

      const updatePalm = (pFx, activeSide) => {
        pFx.visible = activeSide;
        if (!activeSide) return;
        const { spark, beamGroup } = pFx.userData;
        if (repT > 0.78) {
          const charge = 1 - (repT - 0.78) / 0.67;
          spark.scale.setScalar(0.35 + charge * 0.95);
          vfx.shaders.repSpark.uniforms.uIntensity.value = 0.5 + charge * 0.9;
          beamGroup.visible = false;
        } else {
          const fade = Math.min(1, repT / 0.35);
          spark.scale.setScalar(1.25 * fade);
          vfx.shaders.repSpark.uniforms.uIntensity.value = 1.3 * fade;
          vfx.shaders.repBeam.uniforms.uIntensity.value = 1.2 * fade;
          beamGroup.visible = true;
          const pulse = 1 + Math.sin(t * 50) * 0.06;
          beamGroup.scale.set(fade * pulse, 1, fade * pulse);
        }
      };

      updatePalm(fx.palmFxR, fireR);
      updatePalm(fx.palmFxL, fireL);
      if (actionLightRef.current) actionLightRef.current.intensity = repBlast ? 5.5 : 2.8;
    } else {
      fx.palmFxR.visible = false;
      fx.palmFxL.visible = false;
    }

    if (uniActive) {
      unibeamTimer.current = Math.max(0, uniT - delta);
      fx.chestFx.visible = true;
      const { spark, reticle, beamGroup, shock1, shock2 } = fx.chestFx.userData;
      reticle.rotation.z = t * 6.5;

      if (uniT > 1.05) {
        const charge = 1 - (uniT - 1.05) / 0.6;
        spark.scale.setScalar(0.4 + charge * 1.15);
        vfx.shaders.uniSpark.uniforms.uIntensity.value = 0.5 + charge * 1.0;
        beamGroup.visible = false;
        shock1.visible = false;
        shock2.visible = false;
        if (actionLightRef.current) actionLightRef.current.intensity = 2.6 + charge * 3.5;
      } else {
        const bProg = 1 - uniT / 1.05;
        const fade = Math.min(1, uniT / 0.32);
        spark.scale.setScalar(1.45 * fade);
        vfx.shaders.uniSpark.uniforms.uIntensity.value = 1.3 * fade;
        vfx.shaders.uniBeam.uniforms.uIntensity.value = 1.25 * fade;
        beamGroup.visible = true;
        const pulse = 1 + Math.sin(t * 48) * 0.06;
        beamGroup.scale.set(fade * pulse, 1, fade * pulse);

        shock1.visible = true;
        shock1.position.z = 0.25 + bProg * 4.5;
        shock1.scale.setScalar(1 + bProg * 2.6);
        shock2.visible = true;
        const b2 = Math.max(0, bProg - 0.16);
        shock2.position.z = 0.25 + b2 * 4.8;
        shock2.scale.setScalar(1 + b2 * 2.9);
        if (actionLightRef.current) actionLightRef.current.intensity = 6.5 * fade + 1.4;
      }
    } else {
      fx.chestFx.visible = false;
      if (!repActive && actionLightRef.current) actionLightRef.current.intensity = hoverMode ? 3.2 : 1.4;
    }

    const showPalmJets = hoverMode && !repActive;
    vfx.shaders.jet.uniforms.uIntensity.value = hoverMode ? 1.15 : 0.0;
    const flicker = 0.92 + Math.sin(t * 38) * 0.12;
    [fx.bootFlameR, fx.bootFlameL].forEach((f) => {
      f.visible = hoverMode;
      if (hoverMode) f.scale.set(1, flicker, 1);
    });
    [fx.palmFlameR, fx.palmFlameL].forEach((f) => {
      f.visible = showPalmJets;
      if (showPalmJets) f.scale.set(1, flicker, 1);
    });
    if (pedestalWashRef.current) {
      pedestalWashRef.current.visible = hoverMode;
      if (hoverMode) {
        const s = 0.88 + Math.sin(t * 14) * 0.12;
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

  const handlePointerUp = () => {
    if (!dragState.current) return;
    const wasQuickClick = dragState.current.moved < 7;
    const pid = dragState.current.group.userData.partId;
    dragState.current = null;
    if (controlsRef.current) controlsRef.current.enabled = true;
    gl.domElement.style.cursor = "grab";

    if (wasQuickClick) {
      if (pid === "chest") onHotspotFire("chest");
      else if (pid === "armR" || pid === "forearmR") onHotspotFire("rightArm");
      else if (pid === "armL" || pid === "forearmL") onHotspotFire("leftArm");
      else if (pid === "bootR" || pid === "bootL") onHotspotFire("boots");
    }
  };

  useEffect(() => {
    window.addEventListener("pointerup", handlePointerUp);
    return () => window.removeEventListener("pointerup", handlePointerUp);
  });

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
      <hemisphereLight args={["#FFF8EE", "#14263A", 0.92]} />
      <directionalLight position={[4.5, 8, 6]} intensity={2.2} color="#FFF6E8" />
      <directionalLight position={[-5.5, 3, 4.5]} intensity={1.1} color="#D8EEFF" />
      <directionalLight position={[0, 4.5, -6.5]} intensity={1.65} color={cfg.glow} />
      <pointLight ref={cursorLightRef} position={[0, 1.2, 3.8]} intensity={1.2} distance={10} color="#E8FAFF" />
      <pointLight ref={actionLightRef} color={cfg.glow} position={[0, 0.85, 2.3]} intensity={1.4} distance={16} />

      <Environment resolution={512} frames={1}>
        <Lightformer form="rect" intensity={2.8} color="#FFFBF2" scale={[18, 6, 1]} position={[0, 10, 2]} rotation={[Math.PI / 2, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#FFE9C2" scale={[5, 18, 1]} position={[-10, 3, 5]} rotation={[0, Math.PI / 2.2, 0]} />
        <Lightformer form="rect" intensity={2.0} color="#7AEBFF" scale={[5, 18, 1]} position={[10, 2, 4]} rotation={[0, -Math.PI / 2.2, 0]} />
        <Lightformer form="rect" intensity={1.8} color="#00D8FF" scale={[16, 10, 1]} position={[0, 4, -10]} />
      </Environment>

      {/* Stark Hall of Armor Pedestal */}
      <group position={[0, -1.8, 0]}>
        <mesh>
          <cylinderGeometry args={[2.1, 2.4, 0.22, 64]} />
          <meshStandardMaterial color="#0F1924" metalness={0.88} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.16, 0]}>
          <cylinderGeometry args={[1.74, 1.88, 0.14, 64]} />
          <meshStandardMaterial color="#182738" metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.9, 0.03, 16, 72]} />
          <meshBasicMaterial color={cfg.glow} toneMapped={false} />
        </mesh>
        <mesh ref={floorHaloRef} position={[0, -0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.4, 2.48, 72]} />
          <meshBasicMaterial color={cfg.glow} transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={pedestalWashRef} visible={false} position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 1.38, 48]} />
          <primitive object={vfx.wash} attach="material" />
        </mesh>
      </group>

      {/* Holographic Target Ring Drone */}
      {targetDroneOn && (
        <group ref={targetDroneRef} position={[0, 0.45, 2.75]}>
          <mesh>
            <torusGeometry args={[0.42, 0.016, 12, 48]} />
            <primitive object={vfx.droneRing} attach="material" />
          </mesh>
          <mesh>
            <torusGeometry args={[0.18, 0.01, 10, 6]} />
            <primitive object={vfx.cyanShock} attach="material" />
          </mesh>
        </group>
      )}

      <ContactShadows position={[0, -1.56, 0]} opacity={0.62} scale={6} blur={2.0} far={3.5} />

      <mesh ref={scanRingRef} visible={false} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.5, 0.024, 12, 72]} />
        <primitive object={vfx.scan} attach="material" />
      </mesh>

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
          <Sparkles count={35} position={[0, -1.45, 0]} scale={[1.4, 1.0, 1.4]} size={2.2} speed={2.6} color="#FFB040" />
        )}
      </group>

      {tethers.map((t, i) => (
        <HologramTether key={i} start={t.start} end={t.end} color={cfg.glow} />
      ))}

      <OrbitControls ref={controlsRef} target={[0, 0.28, 0]} enableDamping dampingFactor={0.06} minDistance={2.4} maxDistance={11.5} />

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur luminanceThreshold={1.25} intensity={0.48} radius={0.55} />
      </EffectComposer>
    </>
  );
}

export default function SuitScene(props) {
  return (
    <Canvas
      camera={{ position: [0.35, 0.92, 6.6], fov: 36 }}
      dpr={[1, 2]}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.12
      }}
    >
      <SuitStage {...props} />
    </Canvas>
  );
}
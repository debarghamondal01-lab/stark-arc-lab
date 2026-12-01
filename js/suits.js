(function () {
  const canvas = document.getElementById("suitCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  const SUITS = {
    mk3: {
      name: "MARK III",
      classLabel: "Classic Combat Armor",
      alloy: "Hotrod Red & Gold-Titanium",
      core: "Circular Recessed Arc Core",
      primary: 0xA80E16,
      secondary: 0xE5BA48,
      trim: 0x222A33,
      accent: 0x8994A0,
      glow: 0x00E5FF,
      triCore: false,
      style: "mk3",
      modelUrl: "/models/mk3.glb"
    },
    mk7: {
      name: "MARK VII",
      classLabel: "Heavy Tactical Deployment",
      alloy: "Reinforced Crimson & Silver-Gold",
      core: "High-Output Circular Core",
      primary: 0x8F0C14,
      secondary: 0xD8AA3C,
      trim: 0x202730,
      accent: 0xB4C0CC,
      glow: 0x4CF5FF,
      triCore: false,
      style: "mk7",
      modelUrl: "/models/mk7.glb"
    },
    mk42: {
      name: "MARK XLII",
      classLabel: "Autonomous Prehensile Suit",
      alloy: "Champagne Gold-Titanium Alloy",
      core: "Modular Chest Emitter",
      primary: 0xE6C674,
      secondary: 0x9E141E,
      trim: 0x2C343E,
      accent: 0xC8A554,
      glow: 0x00E5FF,
      triCore: false,
      style: "mk42",
      modelUrl: "/models/mk42.glb"
    },
    mk50: {
      name: "MARK L",
      classLabel: "Nanotech Bleeding Edge",
      alloy: "Micro-Nano Composite Weave",
      core: "Triangular Nano Aperture",
      primary: 0xC41222,
      secondary: 0xEAC358,
      trim: 0x1A222B,
      accent: 0x8C9AA8,
      glow: 0x00F6FF,
      triCore: true,
      style: "mk50",
      modelUrl: "/models/mk50.glb"
    },
    mks: {
      name: "MK-S NIGHTHAWK",
      classLabel: "Custom Stealth Recon Armor",
      alloy: "Carbon-Obsidian Composite",
      core: "Low-Signature Cryo Core",
      primary: 0x1A232E,
      secondary: 0x3D4E60,
      trim: 0x0D131A,
      accent: 0x5C7288,
      glow: 0x00E5FF,
      triCore: true,
      style: "mks",
      modelUrl: "/models/mks.glb"
    }
  };

  let currentSuit = "mk3";
  let customGlbActive = false;
  let faceplateOpen = false;
  let hoverMode = false;
  let wireframeMode = false;
  let repulsorTimer = 0;
  let unibeamTimer = 0;
  let assemblyTime = 10;
  let assembling = false;
  let mouseX = 0;
  let mouseY = 0;

  // Rigged Bones for Loaded Movie .GLB Models
  let glbBones = { head: null, spine: null, leftArm: null, rightArm: null, leftForeArm: null, rightForeArm: null, leftLeg: null, rightLeg: null };
  let glbBaseRot = {};
  let glbFxGroup = null;

  function syncAudioButton() {
    const btn = document.getElementById("btnSuitAudio");
    if (!btn || !window.StarkSFX) return;
    const on = window.StarkSFX.isEnabled();
    btn.textContent = on ? "AUDIO: ON" : "AUDIO: OFF";
    btn.classList.toggle("active", on);
  }

  // Scene & Renderer
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0.25, 1.1, 6.2);

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  renderer.outputEncoding = THREE.sRGBEncoding;

  // High-Contrast Metallic Studio Reflection Map
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x09111B);
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({ color: 0xFFF8EE, side: THREE.DoubleSide }));
  p1.position.set(0, 10, 3);
  p1.rotation.x = Math.PI / 2;
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), new THREE.MeshBasicMaterial({ color: 0xFFEBC8, side: THREE.DoubleSide }));
  p2.position.set(-10, 3, 4);
  p2.rotation.y = Math.PI / 2.3;
  const p3 = new THREE.Mesh(new THREE.PlaneGeometry(10, 16), new THREE.MeshBasicMaterial({ color: 0x8AEBFF, side: THREE.DoubleSide }));
  p3.position.set(10, 2, 3);
  p3.rotation.y = -Math.PI / 2.3;
  const p4 = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ color: 0x00D8FF, side: THREE.DoubleSide }));
  p4.position.set(0, 4, -10);
  envScene.add(p1, p2, p3, p4);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(0, 0.35, 0);
  controls.minDistance = 2.4;
  controls.maxDistance = 11.5;

  // Lights
  scene.add(new THREE.HemisphereLight(0xFFF6EA, 0x16263A, 0.85));
  const keyLight = new THREE.DirectionalLight(0xFFF5E6, 2.3);
  keyLight.position.set(4, 7, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xD8ECFF, 1.05);
  fillLight.position.set(-5, 3, 4);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0x00E5FF, 1.45);
  rimLight.position.set(0, 4, -6);
  scene.add(rimLight);
  const actionLight = new THREE.PointLight(0x00E5FF, 1.8, 16);
  actionLight.position.set(0, 1.0, 2.2);
  scene.add(actionLight);

  // Stark Gantry
  const gantry = new THREE.Group();
  gantry.position.y = -1.78;
  const baseLower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 2.35, 0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0x111B27, metalness: 0.85, roughness: 0.3 })
  );
  const baseUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(1.72, 1.86, 0.14, 48),
    new THREE.MeshStandardMaterial({ color: 0x192838, metalness: 0.88, roughness: 0.25 })
  );
  baseUpper.position.y = 0.16;
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.88, 0.032, 12, 64),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF })
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.14;
  const floorHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.38, 2.45, 72),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.y = -0.1;
  gantry.add(baseLower, baseUpper, baseRing, floorHalo);
  scene.add(gantry);

  // Holographic Scan Ring (sweeps vertically during assembly)
  const holoScanRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.022, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.0 })
  );
  holoScanRing.rotation.x = Math.PI / 2;
  scene.add(holoScanRing);

  const suitRoot = new THREE.Group();
  const customGlbRoot = new THREE.Group();
  scene.add(suitRoot);
  scene.add(customGlbRoot);

  let headGroup = null;
  let torsoGroup = null;
  let faceplatePivot = null;
  let leftArmPivot = null;
  let rightArmPivot = null;
  let leftForearmPivot = null;
  let rightForearmPivot = null;
  let leftLegGroup = null;
  let rightLegGroup = null;
  let wingFlapL = null;
  let wingFlapR = null;
  let leftRepulsorBeam = null;
  let rightRepulsorBeam = null;
  let unibeamMesh = null;
  let shockRing = null;
  let bootThrustL = null;
  let bootThrustR = null;
  let palmThrustL = null;
  let palmThrustR = null;
  let seqParts = [];

  function registerSeqPart(obj, offsetVec, orderIndex) {
    obj.userData.homePos = obj.position.clone();
    obj.userData.offsetVec = offsetVec;
    obj.userData.orderIndex = orderIndex;
    seqParts.push(obj);
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) grp.remove(grp.children[0]);
  }

  function latheProfile(points, segments) {
    const vecs = points.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    return new THREE.LatheGeometry(vecs, segments || 28);
  }

  function makeFaceplateGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.18, 0.23);
    s.lineTo(0.18, 0.23);
    s.lineTo(0.22, 0.09);
    s.lineTo(0.19, -0.09);
    s.lineTo(0.12, -0.24);
    s.lineTo(0.055, -0.29);
    s.lineTo(-0.055, -0.29);
    s.lineTo(-0.12, -0.24);
    s.lineTo(-0.19, -0.09);
    s.lineTo(-0.22, 0.09);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.028, bevelSize: 0.022, bevelSegments: 4 });
    g.center();
    return g;
  }

  function makeChestContourGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.54, 0.40);
    s.quadraticCurveTo(0, 0.56, 0.54, 0.40);
    s.quadraticCurveTo(0.66, 0.14, 0.46, -0.24);
    s.quadraticCurveTo(0, -0.38, -0.46, -0.24);
    s.quadraticCurveTo(-0.66, 0.14, -0.54, 0.40);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.08, bevelSegments: 5 });
    g.center();
    return g;
  }

  function buildProceduralSuit(key) {
    currentSuit = key;
    customGlbActive = false;
    clearGroup(customGlbRoot);
    clearGroup(suitRoot);
    seqParts = [];

    const cfg = SUITS[key];
    const primaryMat = new THREE.MeshPhysicalMaterial({ color: cfg.primary, metalness: 0.88, roughness: 0.18, clearcoat: 1.0, clearcoatRoughness: 0.1 });
    const secondaryMat = new THREE.MeshPhysicalMaterial({ color: cfg.secondary, metalness: 0.94, roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.12 });
    const trimMat = new THREE.MeshStandardMaterial({ color: cfg.trim, metalness: 0.8, roughness: 0.38 });
    const accentMat = new THREE.MeshPhysicalMaterial({ color: cfg.accent, metalness: 0.92, roughness: 0.22, clearcoat: 0.7 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xEBFEFF, emissive: cfg.glow, emissiveIntensity: 3.0, roughness: 0.1 });

    // 1. TORSO & ABS
    torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.78, 0);

    const chest = new THREE.Mesh(makeChestContourGeo(), primaryMat);
    torsoGroup.add(chest);

    // Sculpted Gold Collar & Pectoral V-Trim
    [-1, 1].forEach(function (side) {
      const collar = new THREE.Mesh(latheProfile([[0.01, -0.14], [0.09, -0.1], [0.11, 0.04], [0.06, 0.14], [0.01, 0.15]], 16), secondaryMat);
      collar.position.set(side * 0.29, 0.41, 0.05);
      collar.rotation.z = side * 0.88;
      torsoGroup.add(collar);
    });

    // Tapered Anatomical Waist & Layered Ribbed Abs
    const waistGeo = latheProfile([[0.27, -0.68], [0.32, -0.52], [0.36, -0.34], [0.43, -0.18]], 28);
    const waist = new THREE.Mesh(waistGeo, trimMat);
    waist.scale.set(1.06, 1.0, 0.72);
    torsoGroup.add(waist);

    for (let i = 0; i < 3; i++) {
      const r = 0.39 - i * 0.028;
      const ab = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, 0.12, 24, 1, false, -0.9, 1.8), i === 1 ? accentMat : primaryMat);
      ab.position.set(0, -0.28 - i * 0.15, 0.04);
      ab.scale.set(1.0, 1.0, 0.7);
      torsoGroup.add(ab);
    }

    // Contoured Pelvis
    const pelvisGeo = latheProfile([[0.12, -0.28], [0.36, -0.06], [0.42, 0.14], [0.33, 0.20]], 24);
    const pelvis = new THREE.Mesh(pelvisGeo, primaryMat);
    pelvis.position.set(0, -0.84, 0);
    pelvis.scale.set(1.04, 1.0, 0.68);
    const hipGold = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 12, 32), secondaryMat);
    hipGold.rotation.x = Math.PI / 2;
    hipGold.scale.set(1.16, 0.76, 1.0);
    hipGold.position.set(0, -0.71, 0);
    torsoGroup.add(pelvis, hipGold);

    // Chest Arc Reactor
    const chestHousing = new THREE.Group();
    chestHousing.position.set(0, 0.14, 0.33);
    if (cfg.triCore) {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.035, 12, 3), accentMat);
      bezel.rotation.z = Math.PI / 6;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 3), glowMat);
      core.rotation.x = Math.PI / 2;
      core.rotation.z = Math.PI;
      chestHousing.add(bezel, core);
    } else {
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.036, 14, 36), accentMat);
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 32), glowMat);
      core.rotation.x = Math.PI / 2;
      chestHousing.add(bezel, core);
    }
    torsoGroup.add(chestHousing);

    // Back Flight Flaps
    wingFlapL = new THREE.Group();
    wingFlapR = new THREE.Group();
    wingFlapL.position.set(-0.24, 0.26, -0.28);
    wingFlapR.position.set(0.24, 0.26, -0.28);
    const fL = new THREE.Mesh(new THREE.BoxGeometry(0.22, cfg.style === "mk50" ? 0.82 : 0.48, 0.04), primaryMat);
    fL.position.set(-0.1, -0.1, -0.04);
    const fR = new THREE.Mesh(new THREE.BoxGeometry(0.22, cfg.style === "mk50" ? 0.82 : 0.48, 0.04), primaryMat);
    fR.position.set(0.1, -0.1, -0.04);
    wingFlapL.add(fL);
    wingFlapR.add(fR);
    torsoGroup.add(wingFlapL, wingFlapR);

    // Unibeam & Shock Ring
    unibeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.36, 9.5, 24),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    unibeamMesh.rotation.x = Math.PI / 2;
    unibeamMesh.position.set(0, 0.14, 5.1);

    shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 12, 36),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    shockRing.position.set(0, 0.14, 0.48);

    torsoGroup.add(unibeamMesh, shockRing);
    suitRoot.add(torsoGroup);
    registerSeqPart(torsoGroup, new THREE.Vector3(0, 2.1, -1.0), 2);

    // 2. SCULPTED ANATOMICAL HELMET & FACEPLATE
    headGroup = new THREE.Group();
    headGroup.position.set(0, 1.56, 0.02);

    const neck = new THREE.Mesh(latheProfile([[0.17, -0.34], [0.13, -0.22], [0.14, -0.12]], 20), trimMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.275, 32, 24), primaryMat);
    dome.scale.set(0.9, 1.15, 1.08);
    const jaw = new THREE.Mesh(latheProfile([[0.09, -0.26], [0.17, -0.15], [0.22, -0.03]], 20), primaryMat);
    jaw.position.set(0, -0.04, 0.05);
    jaw.scale.set(0.95, 1.0, 1.15);
    const innerVisor = new THREE.Mesh(new THREE.SphereGeometry(0.22, 22, 16, -0.9, 1.8, 0.9, 0.9), glowMat);
    innerVisor.position.set(0, 0.02, 0.04);
    headGroup.add(neck, dome, jaw, innerVisor);

    faceplatePivot = new THREE.Group();
    faceplatePivot.position.set(0, 0.21, 0.23);
    const faceShield = new THREE.Mesh(makeFaceplateGeo(), secondaryMat);
    faceShield.position.set(0, -0.21, 0.02);
    const browCrest = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.07), primaryMat);
    browCrest.position.set(0, -0.015, 0.03);
    faceplatePivot.add(faceShield, browCrest);

    [-1, 1].forEach(function (side) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.03), glowMat);
      eye.position.set(side * 0.09, -0.16, 0.062);
      eye.rotation.z = -side * 0.14;
      eye.rotation.y = side * 0.22;
      faceplatePivot.add(eye);
    });
    headGroup.add(faceplatePivot);
    suitRoot.add(headGroup);
    registerSeqPart(headGroup, new THREE.Vector3(0, 2.4, 0.5), 3);

    // 3. CONTOURED LATHE ARMS & GAUNTLETS
    function createArm(side, orderIdx) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.68, 1.12, 0);

      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.25, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.68), primaryMat);
      pauldron.position.set(side * 0.05, 0.03, 0);
      pauldron.rotation.z = -side * 0.45;
      pauldron.scale.set(1.0, 1.16, 1.05);

      const bicepGeo = latheProfile([[0.115, -0.62], [0.145, -0.44], [0.165, -0.24], [0.14, -0.08]], 24);
      const bicep = new THREE.Mesh(bicepGeo, secondaryMat);
      bicep.position.set(side * 0.09, 0, 0);
      bicep.rotation.z = side * 0.05;

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 18), trimMat);
      elbow.position.set(side * 0.11, -0.64, 0.01);

      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(side * 0.11, -0.64, 0.01);
      forearmPivot.rotation.x = -0.22;

      const gauntletGeo = latheProfile([[0.085, -0.62], [0.115, -0.46], [0.15, -0.18], [0.135, 0.0]], 24);
      const gauntlet = new THREE.Mesh(gauntletGeo, primaryMat);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.18, 0.095), primaryMat);
      hand.position.set(0, -0.71, 0.02);
      const palmGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.035, 18), glowMat);
      palmGlow.position.set(0, -0.81, 0.025);

      const rBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.14, 9.0, 18),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      rBeam.position.set(0, -5.3, 0.025);

      const pThrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.105, 0.95, 16),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      pThrust.rotation.x = Math.PI;
      pThrust.position.set(0, -1.3, 0.025);

      forearmPivot.add(gauntlet, hand, palmGlow, rBeam, pThrust);
      pivot.add(pauldron, bicep, elbow, forearmPivot);
      suitRoot.add(pivot);
      registerSeqPart(pivot, new THREE.Vector3(side * 2.4, 0.4, 0.3), orderIdx);
      return { pivot: pivot, forearm: forearmPivot, beam: rBeam, thrust: pThrust };
    }

    const leftArm = createArm(-1, 4);
    const rightArm = createArm(1, 5);
    leftArmPivot = leftArm.pivot;
    rightArmPivot = rightArm.pivot;
    leftForearmPivot = leftArm.forearm;
    rightForearmPivot = rightArm.forearm;
    leftRepulsorBeam = leftArm.beam;
    rightRepulsorBeam = rightArm.beam;
    palmThrustL = leftArm.thrust;
    palmThrustR = rightArm.thrust;

    // 4. CONTOURED LATHE LEGS & BOOTS
    function createLeg(side, orderIdx) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.28, -0.22, 0);
      leg.rotation.z = side * 0.05;

      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), trimMat);
      const thighGeo = latheProfile([[0.135, -0.72], [0.17, -0.50], [0.215, -0.22], [0.19, -0.02]], 26);
      const thigh = new THREE.Mesh(thighGeo, cfg.style === "mk7" ? accentMat : secondaryMat);
      thigh.scale.set(1.0, 1.0, 1.12);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 16), primaryMat);
      knee.position.set(0, -0.74, 0.05);

      const shinGeo = latheProfile([[0.105, -1.42], [0.125, -1.24], [0.175, -0.96], [0.145, -0.76]], 26);
      const shin = new THREE.Mesh(shinGeo, primaryMat);
      shin.scale.set(0.96, 1.0, 1.14);

      const bootMain = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.50), primaryMat);
      bootMain.position.set(0, -1.49, 0.09);
      const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), secondaryMat);
      bootToe.scale.set(1.0, 0.65, 1.45);
      bootToe.position.set(0, -1.51, 0.30);

      const thrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.45, 18),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      thrust.rotation.x = Math.PI;
      thrust.position.set(0, -2.3, 0.08);

      leg.add(hip, thigh, knee, shin, bootMain, bootToe, thrust);
      suitRoot.add(leg);
      registerSeqPart(leg, new THREE.Vector3(side * 1.5, -1.6, 0.4), orderIdx);
      return { leg: leg, thrust: thrust };
    }

    const lLeg = createLeg(-1, 0);
    const rLeg = createLeg(1, 1);
    leftLegGroup = lLeg.leg;
    rightLegGroup = rLeg.leg;
    bootThrustL = lLeg.thrust;
    bootThrustR = rLeg.thrust;

    actionLight.color.setHex(cfg.glow);
    baseRing.material.color.setHex(cfg.glow);
    applyWireframe();
    updateSuitUI(cfg);
  }

  // Auto-Rig & Animate ANY Movie .GLB Model (from /models/ or File Picker)
  function mountGlbModel(gltf, labelName, cfg) {
    clearGroup(suitRoot);
    clearGroup(customGlbRoot);
    customGlbActive = true;
    faceplatePivot = null;
    headGroup = null;
    torsoGroup = null;
    leftArmPivot = null;
    rightArmPivot = null;
    glbBones = { head: null, spine: null, leftArm: null, rightArm: null, leftForeArm: null, rightForeArm: null, leftLeg: null, rightLeg: null };
    glbBaseRot = {};
    seqParts = [];

    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 3.55 / maxDim;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -box.min.y * scale - 1.56, -center.z * scale);

    // Scan Skeleton Bones so Movie .GLB Models Move & Aim Dynamically (Never Stiff)
    model.traverse(function (node) {
      if (node.isBone || node.type === "Bone") {
        const n = node.name.toLowerCase();
        if (!glbBones.head && /head/.test(n)) glbBones.head = node;
        else if (!glbBones.spine && /(spine2|spine1|chest|upperchest|spine)/.test(n)) glbBones.spine = node;
        else if (!glbBones.leftArm && /(left.*arm|arm.*l|upperarm.*l|l_upperarm|shoulder.*l)/.test(n) && !/fore/.test(n)) glbBones.leftArm = node;
        else if (!glbBones.rightArm && /(right.*arm|arm.*r|upperarm.*r|r_upperarm|shoulder.*r)/.test(n) && !/fore/.test(n)) glbBones.rightArm = node;
        else if (!glbBones.leftForeArm && /(left.*forearm|forearm.*l|lowerarm.*l)/.test(n)) glbBones.leftForeArm = node;
        else if (!glbBones.rightForeArm && /(right.*forearm|forearm.*r|lowerarm.*r)/.test(n)) glbBones.rightForeArm = node;
      }
    });
    Object.keys(glbBones).forEach(function (k) {
      if (glbBones[k]) glbBaseRot[k] = glbBones[k].rotation.clone();
    });

    // Attach Interactive Cyan Energy Beams & Thrusters directly to the .GLB Model
    const glowHex = cfg ? cfg.glow : 0x00E5FF;
    glbFxGroup = new THREE.Group();

    unibeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.38, 9.5, 24),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    unibeamMesh.rotation.x = Math.PI / 2;
    unibeamMesh.position.set(0, 0.92, 5.0);

    shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.3, 0.035, 12, 36),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    shockRing.position.set(0, 0.92, 0.45);

    leftRepulsorBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.14, 9.0, 18),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    leftRepulsorBeam.rotation.x = Math.PI / 2;
    leftRepulsorBeam.position.set(-0.62, 0.85, 5.1);

    rightRepulsorBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.14, 9.0, 18),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    rightRepulsorBeam.rotation.x = Math.PI / 2;
    rightRepulsorBeam.position.set(0.62, 0.85, 5.1);

    bootThrustL = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.4, 18),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    bootThrustL.rotation.x = Math.PI;
    bootThrustL.position.set(-0.28, -2.25, 0);

    bootThrustR = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.4, 18),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    bootThrustR.rotation.x = Math.PI;
    bootThrustR.position.set(0.28, -2.25, 0);

    palmThrustL = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.95, 16),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    palmThrustL.rotation.x = Math.PI;
    palmThrustL.position.set(-0.78, -0.45, 0);

    palmThrustR = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.95, 16),
      new THREE.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.0 })
    );
    palmThrustR.rotation.x = Math.PI;
    palmThrustR.position.set(0.78, -0.45, 0);

    glbFxGroup.add(unibeamMesh, shockRing, leftRepulsorBeam, rightRepulsorBeam, bootThrustL, bootThrustR, palmThrustL, palmThrustR);
    customGlbRoot.add(model, glbFxGroup);

    const badge = document.getElementById("activeSuitBadge");
    if (badge) badge.textContent = "MOVIE 3D SUIT // " + labelName.toUpperCase();
    applyWireframe();
  }

  function selectSuit(key) {
    currentSuit = key;
    const cfg = SUITS[key];
    // Try loading movie .glb from /models/{key}.glb first; fall back cleanly to procedural suit
    if (typeof THREE.GLTFLoader !== "undefined" && cfg.modelUrl) {
      fetch(cfg.modelUrl, { method: "HEAD" })
        .then(function (r) {
          if (r.ok) {
            new THREE.GLTFLoader().load(cfg.modelUrl, function (gltf) {
              mountGlbModel(gltf, cfg.name, cfg);
              updateSuitUI(cfg);
              triggerAssembly();
            }, undefined, function () {
              buildProceduralSuit(key);
              triggerAssembly();
            });
          } else {
            buildProceduralSuit(key);
            triggerAssembly();
          }
        })
        .catch(function () {
          buildProceduralSuit(key);
          triggerAssembly();
        });
    } else {
      buildProceduralSuit(key);
      triggerAssembly();
    }
    if (window.starkTrack) window.starkTrack("suit_selected", { suit: key });
  }

  function loadCustomGlbFile(file) {
    if (!file || typeof THREE.GLTFLoader === "undefined") return;
    const url = URL.createObjectURL(file);
    new THREE.GLTFLoader().load(
      url,
      function (gltf) {
        URL.revokeObjectURL(url);
        mountGlbModel(gltf, file.name.replace(/\.(glb|gltf)$/i, ""), SUITS[currentSuit]);
        triggerAssembly();
      },
      undefined,
      function () {
        URL.revokeObjectURL(url);
        alert("Unable to load 3D file. Please choose a valid .glb or .gltf model.");
      }
    );
  }

  function applyWireframe() {
    suitRoot.traverse(function (node) {
      if (node.isMesh && node.material && !node.material.transparent) node.material.wireframe = wireframeMode;
    });
    customGlbRoot.traverse(function (node) {
      if (node.isMesh && node.material && !node.material.transparent) node.material.wireframe = wireframeMode;
    });
  }

  function updateSuitUI(cfg) {
    const active = cfg || SUITS[currentSuit];
    const badge = document.getElementById("activeSuitBadge");
    if (badge && !customGlbActive) badge.textContent = "GANTRY BAY // " + active.name;
    const sClass = document.getElementById("suitClass");
    const sAlloy = document.getElementById("suitAlloy");
    const sCore = document.getElementById("suitCore");
    const sStatus = document.getElementById("suitStatus");
    if (sClass) sClass.textContent = customGlbActive ? "Movie GLB Rigged Suit" : active.classLabel;
    if (sAlloy) sAlloy.textContent = active.alloy;
    if (sCore) sCore.textContent = active.core;
    if (sStatus) sStatus.textContent = hoverMode ? "FLIGHT HOVER" : (faceplateOpen ? "VISOR OPEN" : "COMBAT READY");

    document.querySelectorAll(".suit-select-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-suit") === currentSuit);
    });
  }

  // Interactive Actions
  function toggleFaceplate() {
    faceplateOpen = !faceplateOpen;
    const btn = document.getElementById("btnFaceplate");
    if (btn) btn.classList.toggle("active", faceplateOpen);
    if (window.StarkSFX) { window.StarkSFX.playFaceplate(faceplateOpen); syncAudioButton(); }
    updateSuitUI();
  }

  function fireRepulsors() {
    repulsorTimer = 1.12;
    if (window.StarkSFX) { window.StarkSFX.playRepulsor(); syncAudioButton(); }
    if (window.starkTrack) window.starkTrack("suit_action", { action: "repulsors", suit: currentSuit });
  }

  function fireUnibeam() {
    unibeamTimer = 1.45;
    if (window.StarkSFX) { window.StarkSFX.playUnibeam(); syncAudioButton(); }
    if (window.starkTrack) window.starkTrack("suit_action", { action: "unibeam", suit: currentSuit });
  }

  function toggleThrusters() {
    hoverMode = !hoverMode;
    const btn = document.getElementById("btnThrusters");
    if (btn) btn.classList.toggle("active", hoverMode);
    if (window.StarkSFX) { window.StarkSFX.setThrusters(hoverMode); syncAudioButton(); }
    updateSuitUI();
  }

  function triggerAssembly() {
    assemblyTime = 0;
    assembling = true;
    if (window.StarkSFX) { window.StarkSFX.playAssembly(); syncAudioButton(); }
  }

  // Mouse Tracking (Head & Upper Torso Look Toward Cursor)
  canvas.addEventListener("mousemove", function (e) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouseY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  });

  // Bind UI Buttons
  document.querySelectorAll(".suit-select-btn").forEach(function (btn) {
    btn.addEventListener("click", function () { selectSuit(btn.getAttribute("data-suit")); });
  });

  const btnFaceplate = document.getElementById("btnFaceplate");
  const btnRepulsors = document.getElementById("btnRepulsors");
  const btnUnibeam = document.getElementById("btnUnibeam");
  const btnThrusters = document.getElementById("btnThrusters");
  const btnAssembly = document.getElementById("btnAssembly");
  const btnWire = document.getElementById("btnSuitWire");
  const btnAudio = document.getElementById("btnSuitAudio");
  const glbInput = document.getElementById("glbFileInput");
  const btnLoadGlb = document.getElementById("btnLoadGlb");

  if (btnFaceplate) btnFaceplate.addEventListener("click", toggleFaceplate);
  if (btnRepulsors) btnRepulsors.addEventListener("click", fireRepulsors);
  if (btnUnibeam) btnUnibeam.addEventListener("click", fireUnibeam);
  if (btnThrusters) btnThrusters.addEventListener("click", toggleThrusters);
  if (btnAssembly) btnAssembly.addEventListener("click", triggerAssembly);
  if (btnWire) {
    btnWire.addEventListener("click", function () {
      wireframeMode = !wireframeMode;
      btnWire.classList.toggle("active", wireframeMode);
      applyWireframe();
      if (window.StarkSFX) window.StarkSFX.playUiLock();
    });
  }
  if (btnAudio) {
    btnAudio.addEventListener("click", function () {
      if (!window.StarkSFX) return;
      const next = !window.StarkSFX.isEnabled();
      window.StarkSFX.setEnabled(next);
      syncAudioButton();
      if (next) window.StarkSFX.playFaceplate(false);
    });
  }
  if (btnLoadGlb && glbInput) {
    btnLoadGlb.addEventListener("click", function () { glbInput.click(); });
    glbInput.addEventListener("change", function () {
      if (glbInput.files && glbInput.files[0]) loadCustomGlbFile(glbInput.files[0]);
    });
  }

  window.addEventListener("keydown", function (e) {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (k === "f") toggleFaceplate();
    else if (k === "r") fireRepulsors();
    else if (k === "u") fireUnibeam();
    else if (k === "t") toggleThrusters();
    else if (k === "a") triggerAssembly();
    else if (k === "1") selectSuit("mk3");
    else if (k === "2") selectSuit("mk7");
    else if (k === "3") selectSuit("mk42");
    else if (k === "4") selectSuit("mk50");
    else if (k === "5") selectSuit("mks");
  });

  selectSuit("mk3");

  function handleResize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w > 0 && h > 0) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
  }
  window.addEventListener("resize", handleResize);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    const t = clock.getElapsedTime();

    // Sequential Piece-by-Piece Holographic Assembly (Matches Video Style)
    if (assembling) {
      assemblyTime += dt;
      const scanDuration = 1.75;
      const prog = Math.min(1, assemblyTime / scanDuration);
      holoScanRing.position.y = -1.6 + prog * 3.5;
      holoScanRing.material.opacity = Math.sin(prog * Math.PI) * 0.9;

      seqParts.forEach(function (part) {
        const startT = part.userData.orderIndex * 0.16;
        const p = Math.max(0, Math.min(1, (assemblyTime - startT) / 0.42));
        const ease = 1 - Math.pow(1 - p, 3);
        part.visible = p > 0.01;
        part.position.lerpVectors(
          part.userData.homePos.clone().add(part.userData.offsetVec),
          part.userData.homePos,
          ease
        );
        // Flash cyan hologram wireframe just as the piece locks in
        const flashWire = p > 0.05 && p < 0.78;
        part.traverse(function (n) {
          if (n.isMesh && n.material && !n.material.transparent) {
            n.material.wireframe = wireframeMode || flashWire;
          }
        });
      });

      if (assemblyTime >= scanDuration + 0.15) {
        assembling = false;
        holoScanRing.material.opacity = 0;
        applyWireframe();
      }
    }

    // Living Motion (Breathing + Cursor Head-Tracking + Recoil — Never Stiff)
    const breathe = Math.sin(t * 2.3) * 0.025;
    const recoilZ = (repulsorTimer > 0 && repulsorTimer <= 0.56) ? -0.18 : (unibeamTimer > 0 && unibeamTimer <= 1.02 ? -0.24 : 0);

    if (!customGlbActive) {
      if (headGroup) {
        headGroup.rotation.y += (mouseX * 0.48 - headGroup.rotation.y) * 0.09;
        headGroup.rotation.x += (-mouseY * 0.25 - headGroup.rotation.x) * 0.09;
      }
      if (torsoGroup) {
        torsoGroup.rotation.y += (mouseX * 0.12 - torsoGroup.rotation.y) * 0.06;
        torsoGroup.rotation.x += ((hoverMode ? -0.14 : recoilZ) - torsoGroup.rotation.x) * 0.12;
        if (!assembling) torsoGroup.position.y = 0.78 + breathe;
      }
      if (faceplatePivot) {
        faceplatePivot.rotation.x += ((faceplateOpen ? -1.18 : 0) - faceplatePivot.rotation.x) * 0.16;
      }
      if (wingFlapL && wingFlapR) {
        const fT = hoverMode || unibeamTimer > 0 ? 0.68 : 0.05;
        wingFlapL.rotation.y += (fT - wingFlapL.rotation.y) * 0.14;
        wingFlapR.rotation.y += (-fT - wingFlapR.rotation.y) * 0.14;
      }
      const armX = repulsorTimer > 0 ? -1.42 : (hoverMode ? -0.22 : Math.sin(t * 1.4) * 0.05);
      const armZ = hoverMode ? 0.30 : (unibeamTimer > 0 ? 0.46 : 0.12 + breathe * 0.8);
      if (leftArmPivot && rightArmPivot) {
        leftArmPivot.rotation.x += (armX - leftArmPivot.rotation.x) * 0.16;
        rightArmPivot.rotation.x += (armX - rightArmPivot.rotation.x) * 0.16;
        leftArmPivot.rotation.z += (-armZ - leftArmPivot.rotation.z) * 0.12;
        rightArmPivot.rotation.z += (armZ - rightArmPivot.rotation.z) * 0.12;
      }
    } else {
      // Dynamic Rig Animation for Loaded Movie .GLB Suits
      customGlbRoot.rotation.y += (mouseX * 0.16 - customGlbRoot.rotation.y) * 0.06;
      customGlbRoot.rotation.x += ((hoverMode ? -0.14 : recoilZ * 0.5) - customGlbRoot.rotation.x) * 0.1;
      if (glbBones.head && glbBaseRot.head) {
        glbBones.head.rotation.y = glbBaseRot.head.y + mouseX * 0.45;
        glbBones.head.rotation.x = glbBaseRot.head.x - mouseY * 0.22;
      }
      if (glbBones.spine && glbBaseRot.spine) {
        glbBones.spine.rotation.x = glbBaseRot.spine.x + breathe * 0.6;
      }
      if (glbBones.leftArm && glbBaseRot.leftArm) {
        const lift = repulsorTimer > 0 ? -1.2 : (hoverMode ? -0.25 : Math.sin(t * 1.6) * 0.04);
        glbBones.leftArm.rotation.x += (glbBaseRot.leftArm.x + lift - glbBones.leftArm.rotation.x) * 0.15;
      }
      if (glbBones.rightArm && glbBaseRot.rightArm) {
        const lift = repulsorTimer > 0 ? -1.2 : (hoverMode ? -0.25 : Math.sin(t * 1.6) * 0.04);
        glbBones.rightArm.rotation.x += (glbBaseRot.rightArm.x + lift - glbBones.rightArm.rotation.x) * 0.15;
      }
    }

    // Repulsor Beam Sync
    if (repulsorTimer > 0) {
      repulsorTimer = Math.max(0, repulsorTimer - dt);
      const blastActive = repulsorTimer <= 0.56;
      const beamAlpha = blastActive ? Math.min(0.96, repulsorTimer * 2.4) : 0.0;
      if (leftRepulsorBeam && rightRepulsorBeam) {
        leftRepulsorBeam.material.opacity = beamAlpha;
        rightRepulsorBeam.material.opacity = beamAlpha;
      }
      actionLight.intensity = blastActive ? 6.4 : 2.8;
    } else if (leftRepulsorBeam && rightRepulsorBeam) {
      leftRepulsorBeam.material.opacity = 0;
      rightRepulsorBeam.material.opacity = 0;
    }

    // Unibeam Sync
    if (unibeamTimer > 0) {
      unibeamTimer = Math.max(0, unibeamTimer - dt);
      const uFire = unibeamTimer <= 1.02;
      const uAlpha = uFire ? Math.min(0.96, unibeamTimer * 1.8) : 0.0;
      if (unibeamMesh && shockRing) {
        unibeamMesh.material.opacity = uAlpha;
        shockRing.material.opacity = uAlpha;
        const ringScale = 1 + (1.02 - Math.min(1.02, unibeamTimer)) * 3.4;
        shockRing.scale.set(ringScale, ringScale, 1);
      }
      actionLight.intensity = uFire ? 7.8 : 3.2;
    } else if (unibeamMesh && shockRing) {
      unibeamMesh.material.opacity = 0;
      shockRing.material.opacity = 0;
      shockRing.scale.set(1, 1, 1);
      if (repulsorTimer <= 0) actionLight.intensity = hoverMode ? 3.2 : 1.8;
    }

    // Hover Motion & Cyan Flight Thrusters
    const targetY = hoverMode ? 0.65 + Math.sin(t * 3.2) * 0.12 : breathe * 0.6;
    suitRoot.position.y += (targetY - suitRoot.position.y) * 0.1;
    customGlbRoot.position.y += (targetY - customGlbRoot.position.y) * 0.1;

    const thrustAlpha = hoverMode ? 0.74 + Math.sin(t * 28) * 0.18 : 0;
    if (bootThrustL && bootThrustR && palmThrustL && palmThrustR) {
      bootThrustL.material.opacity = thrustAlpha;
      bootThrustR.material.opacity = thrustAlpha;
      palmThrustL.material.opacity = thrustAlpha * 0.72;
      palmThrustR.material.opacity = thrustAlpha * 0.72;
    }

    floorHalo.rotation.z = t * 0.35;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
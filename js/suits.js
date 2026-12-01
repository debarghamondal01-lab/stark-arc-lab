(function () {
  const canvas = document.getElementById("suitCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  const SUITS = {
    mk3: {
      name: "MARK III",
      classLabel: "Classic Combat Armor",
      alloy: "Hotrod Red & Gold-Titanium",
      core: "Circular Recessed Arc Core",
      primary: 0x9E0B14,
      secondary: 0xDFB13E,
      trim: 0x1E252D,
      accent: 0x8F9BA8,
      glow: 0x00E5FF,
      triCore: false,
      style: "mk3"
    },
    mk7: {
      name: "MARK VII",
      classLabel: "Heavy Tactical Deployment",
      alloy: "Reinforced Crimson & Silver-Gold",
      core: "High-Output Circular Core",
      primary: 0x880912,
      secondary: 0xD2A235,
      trim: 0x1C222A,
      accent: 0xB8C4D0,
      glow: 0x4CF5FF,
      triCore: false,
      style: "mk7"
    },
    mk42: {
      name: "MARK XLII",
      classLabel: "Autonomous Prehensile Suit",
      alloy: "Champagne Gold-Titanium Alloy",
      core: "Modular Chest Emitter",
      primary: 0xE2C16D,
      secondary: 0x9A121C,
      trim: 0x262E37,
      accent: 0xC6A24C,
      glow: 0x00E5FF,
      triCore: false,
      style: "mk42"
    },
    mk50: {
      name: "MARK L",
      classLabel: "Nanotech Bleeding Edge",
      alloy: "Micro-Nano Composite Weave",
      core: "Triangular Nano Aperture",
      primary: 0xBE1020,
      secondary: 0xE7C054,
      trim: 0x171E26,
      accent: 0x93A2B2,
      glow: 0x00F6FF,
      triCore: true,
      style: "mk50"
    },
    mks: {
      name: "MK-S NIGHTHAWK",
      classLabel: "Custom Stealth Recon Armor",
      alloy: "Carbon-Obsidian Composite",
      core: "Low-Signature Cryo Core",
      primary: 0x1B232D,
      secondary: 0x3D4E60,
      trim: 0x0B1016,
      accent: 0x627A92,
      glow: 0x00E5FF,
      triCore: true,
      style: "mks"
    }
  };

  let currentSuit = "mk3";
  let customGlbActive = false;
  let interactionMode = "pose"; // "pose" or "pull"
  let faceplateOpen = false;
  let hoverMode = false;
  let wireframeMode = false;
  let repulsorTimer = 0;
  let unibeamTimer = 0;
  let assemblyTime = 10;
  let assembling = false;
  let hasPlayedWelcomeVoice = false;

  // Manual Cursor Pose State
  const manualRot = {};
  let hoveredPart = null;
  let activeDrag = null;
  const pointerNDC = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const dragPlane = new THREE.Plane();
  const dragIntersect = new THREE.Vector3();

  function syncAudioButton() {
    const btn = document.getElementById("btnSuitAudio");
    if (!btn || !window.StarkSFX) return;
    const on = window.StarkSFX.isEnabled();
    btn.textContent = on ? "AUDIO: ON" : "AUDIO: OFF";
    btn.classList.toggle("active", on);
  }

  function updateCursorBadge(text) {
    const el = document.getElementById("cursorPartBadge");
    if (el) el.textContent = text;
  }

  // Procedural Micro-Brushed Metallic Bump Texture (removes plastic look)
  function createMetalBumpMap() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#808080";
    g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const v = 118 + Math.floor(Math.random() * 20);
      g.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
      g.fillRect(0, y, 256, 1);
    }
    g.strokeStyle = "rgba(35,35,35,0.45)";
    g.lineWidth = 2;
    g.strokeRect(12, 12, 232, 232);
    g.beginPath();
    g.moveTo(0, 128);
    g.lineTo(256, 128);
    g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }
  const metalBump = createMetalBumpMap();

  // Scene & Renderer
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0.35, 1.05, 6.1);

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.outputEncoding = THREE.sRGBEncoding;

  // High-Contrast Automotive Studio Reflection Environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x070E18);
  const stripTop = new THREE.Mesh(new THREE.PlaneGeometry(18, 6), new THREE.MeshBasicMaterial({ color: 0xFFFBF2, side: THREE.DoubleSide }));
  stripTop.position.set(0, 10, 2);
  stripTop.rotation.x = Math.PI / 2;
  const stripL = new THREE.Mesh(new THREE.PlaneGeometry(5, 18), new THREE.MeshBasicMaterial({ color: 0xFFE9C2, side: THREE.DoubleSide }));
  stripL.position.set(-10, 3, 5);
  stripL.rotation.y = Math.PI / 2.2;
  const stripR = new THREE.Mesh(new THREE.PlaneGeometry(5, 18), new THREE.MeshBasicMaterial({ color: 0x7AEBFF, side: THREE.DoubleSide }));
  stripR.position.set(10, 2, 4);
  stripR.rotation.y = -Math.PI / 2.2;
  const stripBack = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), new THREE.MeshBasicMaterial({ color: 0x00D8FF, side: THREE.DoubleSide }));
  stripBack.position.set(0, 4, -10);
  envScene.add(stripTop, stripL, stripR, stripBack);
  scene.environment = pmrem.fromScene(envScene, 0.035).texture;
  pmrem.dispose();

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(0, 0.25, 0);
  controls.minDistance = 2.2;
  controls.maxDistance = 11.5;

  // Studio Three-Point Lighting
  scene.add(new THREE.HemisphereLight(0xFFF6EA, 0x122234, 0.78));
  const keyLight = new THREE.DirectionalLight(0xFFF4E4, 2.5);
  keyLight.position.set(4.5, 7.5, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xCFE8FF, 1.0);
  fillLight.position.set(-5.5, 3, 4.5);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0x00E5FF, 1.65);
  rimLight.position.set(0, 4.5, -6.5);
  scene.add(rimLight);
  const actionLight = new THREE.PointLight(0x00E5FF, 1.8, 16);
  actionLight.position.set(0, 0.95, 2.2);
  scene.add(actionLight);

  // Stark Hall of Armor Pedestal
  const gantry = new THREE.Group();
  gantry.position.y = -1.82;
  const baseLower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.08, 2.38, 0.22, 48),
    new THREE.MeshStandardMaterial({ color: 0x0F1924, metalness: 0.88, roughness: 0.28 })
  );
  const baseUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(1.72, 1.88, 0.14, 48),
    new THREE.MeshStandardMaterial({ color: 0x182738, metalness: 0.9, roughness: 0.22 })
  );
  baseUpper.position.y = 0.16;
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.9, 0.032, 12, 64),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF })
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.14;
  const floorHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 2.47, 72),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
  );
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.y = -0.1;
  gantry.add(baseLower, baseUpper, baseRing, floorHalo);
  scene.add(gantry);

  // Holographic Assembly Scan Ring
  const holoScanRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.024, 10, 64),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.0 })
  );
  holoScanRing.rotation.x = Math.PI / 2;
  scene.add(holoScanRing);

  const suitRoot = new THREE.Group();
  const customGlbRoot = new THREE.Group();
  const tetherGroup = new THREE.Group();
  scene.add(suitRoot, customGlbRoot, tetherGroup);

  let partsMap = {};
  let interactiveGroups = [];
  let seqParts = [];
  let leftRepulsorBeam, rightRepulsorBeam, unibeamMesh, shockRing;
  let bootThrustL, bootThrustR, palmThrustL, palmThrustR;

  function clearGroup(grp) {
    while (grp.children.length > 0) grp.remove(grp.children[0]);
  }

  function latheProfile(points, segments) {
    return new THREE.LatheGeometry(points.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), segments || 32);
  }

  function tagInteractive(group, partId, partLabel, homePos, offsetVec, orderIdx, limits) {
    group.userData.partId = partId;
    group.userData.partLabel = partLabel;
    group.userData.homePos = homePos.clone();
    group.userData.homeRot = group.rotation.clone();
    group.userData.offsetVec = offsetVec;
    group.userData.orderIndex = orderIdx;
    group.userData.limits = limits || { minX: -1.4, maxX: 1.4, minY: -1.2, maxY: 1.2, minZ: -1.1, maxZ: 1.1 };
    group.userData.pulled = false;

    group.traverse(function (node) {
      if (node.isMesh && !node.userData.ignorePick) {
        node.userData.ownerGroup = group;
      }
    });

    partsMap[partId] = group;
    interactiveGroups.push(group);
    if (orderIdx >= 0) seqParts.push(group);
  }

  function makeArmorBevelGeo(pts, depth, bevel) {
    const s = new THREE.Shape();
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: 4
    });
    g.center();
    return g;
  }

  function buildProceduralSuit(key) {
    currentSuit = key;
    customGlbActive = false;
    clearGroup(customGlbRoot);
    clearGroup(suitRoot);
    clearGroup(tetherGroup);
    partsMap = {};
    interactiveGroups = [];
    seqParts = [];
    Object.keys(manualRot).forEach(function (k) { delete manualRot[k]; });

    const cfg = SUITS[key];
    const primaryMat = new THREE.MeshPhysicalMaterial({
      color: cfg.primary,
      metalness: 0.9,
      roughness: 0.19,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      bumpMap: metalBump,
      bumpScale: 0.008
    });
    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: cfg.secondary,
      metalness: 0.95,
      roughness: 0.16,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
      bumpMap: metalBump,
      bumpScale: 0.006
    });
    const innerFrameMat = new THREE.MeshStandardMaterial({
      color: cfg.trim,
      metalness: 0.82,
      roughness: 0.42,
      bumpMap: metalBump,
      bumpScale: 0.012
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: cfg.accent,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.75
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xF0FEFF,
      emissive: cfg.glow,
      emissiveIntensity: 3.2,
      roughness: 0.08
    });

    // === 1. TORSO & LAYERED CHEST EXOSKELETON ===
    const torso = new THREE.Group();
    torso.position.set(0, 0.72, 0);

    // Dark Mechanical Inner Torso Spine & Ribcage
    const innerChest = new THREE.Mesh(latheProfile([[0.28, -0.78], [0.33, -0.52], [0.43, -0.15], [0.49, 0.25], [0.34, 0.46]], 28), innerFrameMat);
    innerChest.scale.set(1.08, 1.0, 0.7);
    torso.add(innerChest);

    // Swept Upper Trapezius Cowl
    const trapCowl = new THREE.Mesh(makeArmorBevelGeo([[-0.42, 0.0], [-0.26, 0.16], [0.26, 0.16], [0.42, 0.0], [0.28, -0.06], [-0.28, -0.06]], 0.34, 0.04), primaryMat);
    trapCowl.position.set(0, 0.43, -0.04);
    torso.add(trapCowl);

    // Left & Right Sculpted Angled Pectoral Armor Shells (V-Taper)
    [-1, 1].forEach(function (side) {
      const pecGeo = makeArmorBevelGeo([
        [0.04, 0.24], [0.48, 0.29], [0.58, 0.04], [0.42, -0.22], [0.06, -0.18]
      ], 0.14, 0.045);
      const pec = new THREE.Mesh(pecGeo, primaryMat);
      pec.scale.x = side;
      pec.position.set(side * 0.05, 0.16, 0.25);
      pec.rotation.y = -side * 0.22;
      pec.rotation.x = -0.08;
      torso.add(pec);

      // Gold Clavicle & Upper Chest Accent Trim
      const clav = new THREE.Mesh(makeArmorBevelGeo([[0.05, 0.05], [0.36, 0.12], [0.4, 0.01], [0.1, -0.04]], 0.1, 0.025), secondaryMat);
      clav.scale.x = side;
      clav.position.set(side * 0.06, 0.36, 0.22);
      clav.rotation.y = -side * 0.2;
      torso.add(clav);

      // Armored Side Lat Plates
      const lat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.34), primaryMat);
      lat.position.set(side * 0.44, -0.04, -0.04);
      lat.rotation.z = side * 0.18;
      torso.add(lat);

      // Ribbed Hydraulic Side Obliques
      for (let r = 0; r < 3; r++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.26), secondaryMat);
        rib.position.set(side * 0.35, -0.34 - r * 0.12, 0.0);
        rib.rotation.z = side * 0.16;
        torso.add(rib);
      }

      // Dorsal Back Armor Shell
      const backPlate = new THREE.Mesh(makeArmorBevelGeo([[0.02, 0.28], [0.44, 0.24], [0.36, -0.22], [0.02, -0.26]], 0.14, 0.04), primaryMat);
      backPlate.scale.x = side;
      backPlate.position.set(side * 0.04, 0.14, -0.24);
      backPlate.rotation.y = side * 0.18;
      torso.add(backPlate);
    });

    // Overlapping Segmented 6-Pack Abdominal Armor Plates
    for (let i = 0; i < 4; i++) {
      const w = 0.28 - i * 0.024;
      const abPlate = new THREE.Mesh(makeArmorBevelGeo([[-w, 0.055], [w, 0.055], [w * 0.88, -0.055], [-w * 0.88, -0.055]], 0.08, 0.022), i % 2 === 0 ? primaryMat : accentMat);
      abPlate.position.set(0, -0.18 - i * 0.13, 0.24 - i * 0.012);
      abPlate.rotation.x = 0.08;
      torso.add(abPlate);
    }

    // Sculpted Pelvis Codpiece & Flared Hip Armor Skirts
    const codpiece = new THREE.Mesh(makeArmorBevelGeo([[-0.34, 0.14], [0.34, 0.14], [0.16, -0.26], [-0.16, -0.26]], 0.38, 0.05), primaryMat);
    codpiece.position.set(0, -0.84, 0.02);
    torso.add(codpiece);

    [-1, 1].forEach(function (side) {
      const hipSkirt = new THREE.Mesh(makeArmorBevelGeo([[0, 0.14], [0.22, 0.1], [0.18, -0.16], [0, -0.1]], 0.36, 0.03), secondaryMat);
      hipSkirt.scale.x = side;
      hipSkirt.position.set(side * 0.28, -0.78, 0.0);
      hipSkirt.rotation.z = side * 0.18;
      torso.add(hipSkirt);
    });

    // Recessed Chest Arc Reactor (Clickable to fire Unibeam!)
    const reactorGroup = new THREE.Group();
    reactorGroup.position.set(0, 0.14, 0.34);
    const reactorWell = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.08, cfg.triCore ? 3 : 32), innerFrameMat);
    reactorWell.rotation.x = Math.PI / 2;
    if (cfg.triCore) reactorWell.rotation.z = Math.PI;
    const reactorRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.032, 12, cfg.triCore ? 3 : 36), accentMat);
    if (cfg.triCore) reactorRim.rotation.z = Math.PI / 6;
    const reactorCore = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.09, cfg.triCore ? 3 : 28), glowMat);
    reactorCore.rotation.x = Math.PI / 2;
    if (cfg.triCore) reactorCore.rotation.z = Math.PI;
    reactorGroup.add(reactorWell, reactorRim, reactorCore);
    torso.add(reactorGroup);

    // Articulated Dorsal Flight Flaps
    const flapsGroup = new THREE.Group();
    flapsGroup.position.set(0, 0.24, -0.32);
    const flapL = new THREE.Group();
    const flapR = new THREE.Group();
    flapL.position.set(-0.22, 0, 0);
    flapR.position.set(0.22, 0, 0);
    const fH = cfg.style === "mk50" ? 0.92 : (cfg.style === "mks" ? 0.78 : 0.48);
    const fShapeL = makeArmorBevelGeo([[0, 0.2], [-0.28, 0.1], [-0.36, -fH + 0.2], [0, -fH + 0.35]], 0.04, 0.015);
    const fShapeR = makeArmorBevelGeo([[0, 0.2], [0.28, 0.1], [0.36, -fH + 0.2], [0, -fH + 0.35]], 0.04, 0.015);
    flapL.add(new THREE.Mesh(fShapeL, cfg.style === "mk7" ? accentMat : primaryMat));
    flapR.add(new THREE.Mesh(fShapeR, cfg.style === "mk7" ? accentMat : primaryMat));
    flapsGroup.add(flapL, flapR);
    torso.add(flapsGroup);

    // Mark VII Heavy Dorsal Thrusters
    if (cfg.style === "mk7") {
      [-1, 1].forEach(function (side) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.52, 18), accentMat);
        pod.position.set(side * 0.26, 0.12, -0.36);
        const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.1, 16), glowMat);
        noz.position.set(side * 0.26, -0.15, -0.36);
        torso.add(pod, noz);
      });
    }

    // Unibeam & Shock Ring
    unibeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.38, 9.5, 24),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    unibeamMesh.rotation.x = Math.PI / 2;
    unibeamMesh.position.set(0, 0.14, 5.1);
    unibeamMesh.userData.ignorePick = true;

    shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 12, 36),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    shockRing.position.set(0, 0.14, 0.48);
    shockRing.userData.ignorePick = true;

    torso.add(unibeamMesh, shockRing);
    suitRoot.add(torso);

    tagInteractive(torso, "torso", "CHEST & TORSO CHASSIS", torso.position, new THREE.Vector3(0, 1.8, -1.0), 2, { minX: -0.45, maxX: 0.45, minY: -0.75, maxY: 0.75, minZ: -0.3, maxZ: 0.3 });
    tagInteractive(reactorGroup, "reactor", "CHEST ARC REACTOR (CLICK TO FIRE)", reactorGroup.position, new THREE.Vector3(0, 0, 1.2), -1);
    tagInteractive(flapsGroup, "flaps", "DORSAL FLIGHT STABILIZERS", flapsGroup.position, new THREE.Vector3(0, 0.4, -1.2), -1);
    flapsGroup.userData.flapL = flapL;
    flapsGroup.userData.flapR = flapR;

    // === 2. SCULPTED IRON MAN HELMET & MOTORIZED FACEPLATE ===
    const head = new THREE.Group();
    head.position.set(0, 1.54, 0.02);

    // Ribbed Mechanical Neck Collar
    for (let n = 0; n < 3; n++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14 + n * 0.015, 0.032, 12, 24), n === 1 ? secondaryMat : innerFrameMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, -0.22 - n * 0.06, -0.02);
      head.add(ring);
    }

    // Sleek Aerodynamic Cranium Dome + Sculpted Cheek Flanks
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.265, 32, 24), primaryMat);
    dome.scale.set(0.88, 1.15, 1.1);
    head.add(dome);

    [-1, 1].forEach(function (side) {
      // Sculpted Crimson Cheek/Jaw Flanks framing the Gold Faceplate
      const flank = new THREE.Mesh(makeArmorBevelGeo([[0, 0.16], [0.13, 0.08], [0.11, -0.18], [0.02, -0.26], [-0.04, -0.12]], 0.18, 0.03), primaryMat);
      flank.scale.x = side;
      flank.position.set(side * 0.17, -0.05, 0.06);
      flank.rotation.y = side * 0.42;
      head.add(flank);

      // Circular Ear Sensor Pods
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 20), secondaryMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.235, -0.02, 0.0);
      head.add(ear);
    });

    // Recessed Dark Eye Cavity (inside helmet)
    const innerMask = new THREE.Mesh(new THREE.SphereGeometry(0.225, 22, 16, -0.9, 1.8, 0.85, 0.95), innerFrameMat);
    innerMask.position.set(0, 0.01, 0.05);
    const hudVisorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.04), glowMat);
    hudVisorGlow.position.set(0, 0.02, 0.24);
    head.add(innerMask, hudVisorGlow);

    // Hinged Sculpted Gold Faceplate (with Fierce Brow Overhang & Recessed Eye Slits)
    const faceplatePivot = new THREE.Group();
    faceplatePivot.position.set(0, 0.21, 0.22);

    const faceMain = new THREE.Mesh(makeArmorBevelGeo([
      [-0.145, 0.21], [0.145, 0.21], [0.185, 0.06], [0.155, -0.11], [0.105, -0.23], [0.045, -0.27], [-0.045, -0.27], [-0.105, -0.23], [-0.155, -0.11], [-0.185, 0.06]
    ], 0.05, 0.025), secondaryMat);
    faceMain.position.set(0, -0.21, 0.03);
    faceplatePivot.add(faceMain);

    // Angular Brow Overhang & Forehead Crimson Crest (gives authentic Iron Man scowl)
    const foreheadCrest = new THREE.Mesh(makeArmorBevelGeo([[-0.08, 0.06], [0.08, 0.06], [0.05, -0.08], [-0.05, -0.08]], 0.07, 0.018), primaryMat);
    foreheadCrest.position.set(0, -0.04, 0.055);
    faceplatePivot.add(foreheadCrest);

    [-1, 1].forEach(function (side) {
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.032, 0.05), secondaryMat);
      brow.position.set(side * 0.078, -0.135, 0.072);
      brow.rotation.z = -side * 0.16;
      brow.rotation.y = side * 0.24;
      faceplatePivot.add(brow);

      // Sharp Recessed Glowing Slit Eyes tucked directly under Brow
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.022, 0.028), glowMat);
      eye.position.set(side * 0.076, -0.162, 0.066);
      eye.rotation.z = -side * 0.15;
      eye.rotation.y = side * 0.24;
      faceplatePivot.add(eye);
    });

    // Chin Guard Crimson Cap & Mouth Vent
    const chinCap = new THREE.Mesh(makeArmorBevelGeo([[-0.075, 0.03], [0.075, 0.03], [0.05, -0.05], [-0.05, -0.05]], 0.07, 0.018), primaryMat);
    chinCap.position.set(0, -0.44, 0.045);
    const mouthVent = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, 0.04), innerFrameMat);
    mouthVent.position.set(0, -0.37, 0.062);
    faceplatePivot.add(chinCap, mouthVent);

    head.add(faceplatePivot);
    suitRoot.add(head);

    tagInteractive(head, "head", "HELMET ASSEMBLY", head.position, new THREE.Vector3(0, 2.3, 0.5), 3, { minX: -0.55, maxX: 0.55, minY: -1.0, maxY: 1.0, minZ: -0.35, maxZ: 0.35 });
    tagInteractive(faceplatePivot, "faceplate", "MOTORIZED FACEPLATE (CLICK TO OPEN)", faceplatePivot.position, new THREE.Vector3(0, 0.2, 1.0), -1);

    // === 3. MULTI-PANEL ARTICULATED ARMS, PAULDRONS & REPULSOR GAUNTLETS ===
    function createArm(side, orderIdx) {
      const idPrefix = side < 0 ? "armL" : "armR";
      const labelSide = side < 0 ? "LEFT" : "RIGHT";

      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.64, 1.06, 0.0);

      // Mechanical Shoulder Ball Joint
      const sBall = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 18), innerFrameMat);
      shoulderPivot.add(sBall);

      // Curved Layered Shoulder Pauldron Armor
      const pauldronOuter = new THREE.Mesh(new THREE.SphereGeometry(0.265, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), primaryMat);
      pauldronOuter.position.set(side * 0.06, 0.05, 0);
      pauldronOuter.rotation.z = -side * 0.52;
      pauldronOuter.scale.set(1.04, 1.18, 1.08);
      shoulderPivot.add(pauldronOuter);

      const pauldronTrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 10, 24, Math.PI * 1.1), secondaryMat);
      pauldronTrim.position.set(side * 0.1, 0.02, 0);
      pauldronTrim.rotation.y = side * Math.PI / 2;
      shoulderPivot.add(pauldronTrim);

      if (cfg.style === "mk7" || cfg.style === "mks") {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), secondaryMat);
        pod.position.set(side * 0.13, 0.18, 0);
        pod.rotation.z = -side * 0.28;
        shoulderPivot.add(pod);
      }

      // Contoured Muscular Bicep Shell over Dark Inner Actuator
      const innerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.62, 16), innerFrameMat);
      innerArm.position.set(side * 0.08, -0.34, 0);
      const bicepShell = new THREE.Mesh(latheProfile([[0.115, -0.58], [0.155, -0.4], [0.165, -0.2], [0.13, -0.06]], 24), secondaryMat);
      bicepShell.position.set(side * 0.08, 0, 0);
      const bicepPlate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.18), primaryMat);
      bicepPlate.position.set(side * 0.17, -0.34, 0.01);
      shoulderPivot.add(innerArm, bicepShell, bicepPlate);

      // Mechanical Elbow Servo
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.125, 18, 16), innerFrameMat);
      elbow.position.set(side * 0.09, -0.65, 0.01);
      shoulderPivot.add(elbow);

      // Articulated Forearm Gauntlet Pivot (Independently Draggable!)
      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(side * 0.09, -0.65, 0.01);
      forearmPivot.rotation.x = -0.24;

      const gauntletBody = new THREE.Mesh(latheProfile([[0.082, -0.62], [0.115, -0.44], [0.152, -0.16], [0.132, 0.0]], 26), primaryMat);
      const gauntletShield = new THREE.Mesh(makeArmorBevelGeo([[-0.065, 0.24], [0.065, 0.24], [0.048, -0.24], [-0.048, -0.24]], 0.06, 0.018), secondaryMat);
      gauntletShield.position.set(side * 0.11, -0.32, 0.0);
      gauntletShield.rotation.y = side * Math.PI / 2;

      // Armored Hand + Articulated Finger Block + Palm Repulsor Ring
      const handPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.09), primaryMat);
      handPlate.position.set(0, -0.71, 0.02);
      for (let f = -1; f <= 1; f++) {
        const finger = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.12, 0.032), secondaryMat);
        finger.position.set(f * 0.034, -0.82, 0.035);
        finger.rotation.x = 0.28;
        forearmPivot.add(finger);
      }
      const palmEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.035, 18), glowMat);
      palmEmitter.position.set(0, -0.78, 0.06);
      palmEmitter.rotation.x = Math.PI / 2;

      const rBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.14, 9.0, 18),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      rBeam.position.set(0, -5.25, 0.02);
      rBeam.userData.ignorePick = true;

      const pThrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.105, 0.95, 16),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      pThrust.rotation.x = Math.PI;
      pThrust.position.set(0, -1.32, 0.02);
      pThrust.userData.ignorePick = true;

      forearmPivot.add(gauntletBody, gauntletShield, handPlate, palmEmitter, rBeam, pThrust);
      shoulderPivot.add(forearmPivot);
      suitRoot.add(shoulderPivot);

      tagInteractive(shoulderPivot, idPrefix, labelSide + " SHOULDER & UPPER ARM", shoulderPivot.position, new THREE.Vector3(side * 2.4, 0.4, 0.3), orderIdx, { minX: -2.6, maxX: 0.85, minY: -0.9, maxY: 0.9, minZ: side < 0 ? -2.2 : -0.35, maxZ: side < 0 ? 0.35 : 2.2 });
      tagInteractive(forearmPivot, side < 0 ? "forearmL" : "forearmR", labelSide + " GAUNTLET (CLICK TO FIRE)", forearmPivot.position, new THREE.Vector3(side * 1.4, -0.6, 0.8), -1, { minX: -2.2, maxX: 0.15, minY: -0.8, maxY: 0.8, minZ: -0.5, maxZ: 0.5 });
      return { beam: rBeam, thrust: pThrust };
    }

    const leftArm = createArm(-1, 4);
    const rightArm = createArm(1, 5);
    leftRepulsorBeam = leftArm.beam;
    rightRepulsorBeam = rightArm.beam;
    palmThrustL = leftArm.thrust;
    palmThrustR = rightArm.thrust;

    // === 4. MULTI-PANEL ARTICULATED LEGS, KNEE SHIELDS & THRUSTER BOOTS ===
    function createLeg(side, orderIdx) {
      const idPrefix = side < 0 ? "legL" : "legR";
      const labelSide = side < 0 ? "LEFT" : "RIGHT";

      const leg = new THREE.Group();
      leg.position.set(side * 0.28, -0.24, 0);
      leg.rotation.z = side * 0.045;

      const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 16), innerFrameMat);
      const thighCore = new THREE.Mesh(latheProfile([[0.13, -0.74], [0.175, -0.48], [0.215, -0.18], [0.18, -0.02]], 26), cfg.style === "mk7" ? accentMat : secondaryMat);
      thighCore.scale.set(0.98, 1.0, 1.14);

      // Sculpted Front & Outer Thigh Armor Plates
      const frontThigh = new THREE.Mesh(makeArmorBevelGeo([[-0.11, 0.26], [0.11, 0.26], [0.085, -0.26], [-0.085, -0.26]], 0.08, 0.025), primaryMat);
      frontThigh.position.set(0, -0.38, 0.16);
      const sideThigh = new THREE.Mesh(makeArmorBevelGeo([[-0.1, 0.24], [0.1, 0.24], [0.08, -0.22], [-0.08, -0.22]], 0.06, 0.02), primaryMat);
      sideThigh.position.set(side * 0.18, -0.36, 0.0);
      sideThigh.rotation.y = side * Math.PI / 2;
      leg.add(hipJoint, thighCore, frontThigh, sideThigh);

      // Articulated Knee & Shin Pivot
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.76, 0.01);

      const kneeServo = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), innerFrameMat);
      const kneeGuard = new THREE.Mesh(makeArmorBevelGeo([[-0.095, 0.12], [0.095, 0.12], [0.11, -0.02], [0.07, -0.14], [-0.07, -0.14], [-0.11, -0.02]], 0.07, 0.022), secondaryMat);
      kneeGuard.position.set(0, 0.0, 0.14);

      const shinBody = new THREE.Mesh(latheProfile([[0.105, -0.72], [0.13, -0.52], [0.178, -0.24], [0.145, -0.02]], 26), primaryMat);
      shinBody.scale.set(0.95, 1.0, 1.16);
      const shinCrest = new THREE.Mesh(makeArmorBevelGeo([[-0.055, 0.26], [0.055, 0.26], [0.04, -0.26], [-0.04, -0.26]], 0.06, 0.018), secondaryMat);
      shinCrest.position.set(0, -0.38, 0.15);

      // Multi-Segment Armored Flight Boot
      const bootBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.48), primaryMat);
      bootBody.position.set(0, -0.76, 0.08);
      const bootToeCap = new THREE.Mesh(makeArmorBevelGeo([[-0.105, 0.07], [0.105, 0.07], [0.08, -0.07], [-0.08, -0.07]], 0.22, 0.025), secondaryMat);
      bootToeCap.position.set(0, -0.77, 0.30);
      const soleGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16), glowMat);
      soleGlow.position.set(0, -0.85, 0.08);

      const thrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.48, 18),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      thrust.rotation.x = Math.PI;
      thrust.position.set(0, -1.62, 0.08);
      thrust.userData.ignorePick = true;

      kneePivot.add(kneeServo, kneeGuard, shinBody, shinCrest, bootBody, bootToeCap, soleGlow, thrust);
      leg.add(kneePivot);
      suitRoot.add(leg);

      tagInteractive(leg, idPrefix, labelSide + " LEG & THIGH", leg.position, new THREE.Vector3(side * 1.5, -1.5, 0.4), orderIdx, { minX: -1.45, maxX: 0.85, minY: -0.6, maxY: 0.6, minZ: side < 0 ? -0.95 : -0.2, maxZ: side < 0 ? 0.2 : 0.95 });
      tagInteractive(kneePivot, side < 0 ? "shinL" : "shinR", labelSide + " KNEE & FLIGHT BOOT", kneePivot.position, new THREE.Vector3(side * 0.8, -1.2, 0.6), -1, { minX: -0.1, maxX: 1.85, minY: -0.4, maxY: 0.4, minZ: -0.25, maxZ: 0.25 });
      return thrust;
    }

    bootThrustL = createLeg(-1, 0);
    bootThrustR = createLeg(1, 1);

    actionLight.color.setHex(cfg.glow);
    baseRing.material.color.setHex(cfg.glow);
    applyWireframe();
    updateSuitUI(cfg);
  }

  // Highlight Helper on Hover
  function setGroupHighlight(grp, active) {
    if (!grp) return;
    grp.traverse(function (node) {
      if (node.isMesh && node.material && node.material.emissive && node.material.emissiveIntensity < 2.0) {
        if (active) {
          node.userData.prevEmissive = node.material.emissive.getHex();
          node.material.emissive.setHex(0x00485C);
        } else if (node.userData.prevEmissive !== undefined) {
          node.material.emissive.setHex(node.userData.prevEmissive);
        }
      }
    });
  }

  // Cyan Hologram Tethers for Pulled-Apart Armor Modules
  function refreshTethers() {
    clearGroup(tetherGroup);
    if (customGlbActive) return;
    const lineMat = new THREE.LineBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.65 });
    interactiveGroups.forEach(function (grp) {
      if (grp.userData.pulled && grp.parent) {
        const homeWorld = grp.userData.homePos.clone();
        grp.parent.localToWorld(homeWorld);
        const curWorld = new THREE.Vector3();
        grp.getWorldPosition(curWorld);
        if (homeWorld.distanceTo(curWorld) > 0.08) {
          const geo = new THREE.BufferGeometry().setFromPoints([homeWorld, curWorld]);
          tetherGroup.add(new THREE.Line(geo, lineMat));
        }
      }
    });
  }

  // Direct Cursor Raycasting (Pose Joints OR Drag Parts Off Chassis!)
  function updatePointerNDC(e) {
    const rect = canvas.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  }

  function pickSuitPart() {
    if (customGlbActive) return null;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(suitRoot.children, true);
    for (let i = 0; i < hits.length; i++) {
      const obj = hits[i].object;
      if (!obj.userData.ignorePick && obj.userData.ownerGroup) {
        return { group: obj.userData.ownerGroup, point: hits[i].point };
      }
    }
    return null;
  }

  canvas.addEventListener("pointermove", function (e) {
    updatePointerNDC(e);

    if (activeDrag) {
      const dx = e.clientX - activeDrag.lastX;
      const dy = e.clientY - activeDrag.lastY;
      activeDrag.moved += Math.abs(dx) + Math.abs(dy);
      activeDrag.lastX = e.clientX;
      activeDrag.lastY = e.clientY;

      const grp = activeDrag.group;
      const pid = grp.userData.partId;

      if (interactionMode === "pull") {
        raycaster.setFromCamera(pointerNDC, camera);
        if (raycaster.ray.intersectPlane(dragPlane, dragIntersect)) {
          const targetWorld = dragIntersect.clone().add(activeDrag.worldOffset);
          if (grp.parent) {
            grp.parent.worldToLocal(targetWorld);
            grp.position.copy(targetWorld);
            grp.userData.pulled = true;
            refreshTethers();
          }
        }
      } else {
        // Direct Joint Posing via Cursor Drag
        const lim = grp.userData.limits;
        if (pid === "head" || pid === "torso") {
          grp.rotation.y = Math.max(lim.minY, Math.min(lim.maxY, grp.rotation.y + dx * 0.012));
          grp.rotation.x = Math.max(lim.minX, Math.min(lim.maxX, grp.rotation.x + dy * 0.012));
        } else if (pid === "flaps") {
          const cur = grp.userData.flapL.rotation.y;
          const next = Math.max(0.05, Math.min(1.15, cur + dx * 0.012));
          grp.userData.flapL.rotation.y = next;
          grp.userData.flapR.rotation.y = -next;
        } else {
          grp.rotation.x = Math.max(lim.minX, Math.min(lim.maxX, grp.rotation.x + dy * 0.014));
          grp.rotation.z = Math.max(lim.minZ, Math.min(lim.maxZ, grp.rotation.z + dx * 0.014));
        }
        manualRot[pid] = grp.rotation.clone();
      }
      return;
    }

    const hit = pickSuitPart();
    const nextGroup = hit ? hit.group : null;
    if (nextGroup !== hoveredPart) {
      setGroupHighlight(hoveredPart, false);
      hoveredPart = nextGroup;
      setGroupHighlight(hoveredPart, true);
      if (hoveredPart) {
        canvas.style.cursor = "grab";
        const verb = interactionMode === "pull" ? "DRAG OFF: " : "POSE: ";
        updateCursorBadge(verb + hoveredPart.userData.partLabel);
      } else {
        canvas.style.cursor = "default";
        updateCursorBadge(interactionMode === "pull" ? "MODE: DRAG ANY ARMOR PART OFF" : "CURSOR: GRAB ANY PART TO MOVE");
      }
    }
  });

  canvas.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    updatePointerNDC(e);
    const hit = pickSuitPart();
    if (!hit) return;

    controls.enabled = false;
    canvas.style.cursor = "grabbing";
    const grp = hit.group;

    const worldPos = new THREE.Vector3();
    grp.getWorldPosition(worldPos);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), hit.point);

    activeDrag = {
      group: grp,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: 0,
      worldOffset: worldPos.clone().sub(hit.point)
    };

    if (window.StarkSFX) {
      if (!window.StarkSFX.isEnabled()) {
        window.StarkSFX.unlock();
        syncAudioButton();
      }
      window.StarkSFX.playServoTick();
    }
  });

  window.addEventListener("pointerup", function () {
    if (!activeDrag) return;
    const grp = activeDrag.group;
    const pid = grp.userData.partId;
    const wasQuickClick = activeDrag.moved < 7;

    if (wasQuickClick) {
      if (pid === "faceplate") toggleFaceplate();
      else if (pid === "reactor") fireUnibeam();
      else if (pid === "forearmL" || pid === "forearmR") fireRepulsors();
    }

    activeDrag = null;
    controls.enabled = true;
    canvas.style.cursor = hoveredPart ? "grab" : "default";
  });

  // Reset All Poses & Snap Pulled Parts Back
  function resetAllParts() {
    Object.keys(manualRot).forEach(function (k) { delete manualRot[k]; });
    interactiveGroups.forEach(function (grp) {
      grp.position.copy(grp.userData.homePos);
      grp.rotation.copy(grp.userData.homeRot);
      grp.userData.pulled = false;
    });
    clearGroup(tetherGroup);
    if (window.StarkSFX) {
      window.StarkSFX.playAssembly();
      syncAudioButton();
    }
    updateCursorBadge("ALL ARMOR MODULES LOCKED TO CHASSIS");
  }

  // Optional 1-Click Movie .GLB Loader
  function loadCustomGlbFile(file) {
    if (!file || typeof THREE.GLTFLoader === "undefined") return;
    const url = URL.createObjectURL(file);
    new THREE.GLTFLoader().load(
      url,
      function (gltf) {
        URL.revokeObjectURL(url);
        clearGroup(suitRoot);
        clearGroup(customGlbRoot);
        clearGroup(tetherGroup);
        customGlbActive = true;
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const scale = 3.55 / (Math.max(size.x, size.y, size.z) || 1);
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -box.min.y * scale - 1.56, -center.z * scale);
        customGlbRoot.add(model);
        const badge = document.getElementById("activeSuitBadge");
        if (badge) badge.textContent = "MOVIE 3D MODEL // " + file.name.toUpperCase();
        if (window.StarkSFX) { window.StarkSFX.playAssembly(); syncAudioButton(); }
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
    if (sClass) sClass.textContent = active.classLabel;
    if (sAlloy) sAlloy.textContent = active.alloy;
    if (sCore) sCore.textContent = active.core;
    if (sStatus) sStatus.textContent = hoverMode ? "FLIGHT HOVER" : (faceplateOpen ? "VISOR OPEN" : "COMBAT READY");

    document.querySelectorAll(".suit-select-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-suit") === currentSuit);
    });
  }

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
    if (window.StarkSFX) {
      window.StarkSFX.playUnibeam();
      window.StarkSFX.playVoiceClip("jarvis-unibeam", "Diverting auxiliary power to chest reactor. Firing unibeam.");
      syncAudioButton();
    }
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
    resetAllParts();
    assemblyTime = 0;
    assembling = true;
    if (window.StarkSFX) {
      window.StarkSFX.playAssembly();
      if (!hasPlayedWelcomeVoice) {
        hasPlayedWelcomeVoice = true;
        window.StarkSFX.playVoiceClip("jarvis-suits", "Welcome to the Hall of Armor, sir.");
      }
      syncAudioButton();
    }
  }

  // Bind UI Controls
  document.querySelectorAll(".suit-select-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      buildProceduralSuit(btn.getAttribute("data-suit"));
      triggerAssembly();
    });
  });

  const btnModePose = document.getElementById("btnModePose");
  const btnModePull = document.getElementById("btnModePull");
  const btnResetPose = document.getElementById("btnResetPose");
  if (btnModePose && btnModePull) {
    btnModePose.addEventListener("click", function () {
      interactionMode = "pose";
      btnModePose.classList.add("active");
      btnModePull.classList.remove("active");
      updateCursorBadge("MODE: DRAG ANY JOINT TO POSE");
    });
    btnModePull.addEventListener("click", function () {
      interactionMode = "pull";
      btnModePull.classList.add("active");
      btnModePose.classList.remove("active");
      updateCursorBadge("MODE: DRAG ANY ARMOR PART OFF");
    });
  }
  if (btnResetPose) btnResetPose.addEventListener("click", resetAllParts);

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
      if (next) window.StarkSFX.playVoiceClip("jarvis-suits", "Welcome to the Hall of Armor, sir.");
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
    else if (k === "1") { buildProceduralSuit("mk3"); triggerAssembly(); }
    else if (k === "2") { buildProceduralSuit("mk7"); triggerAssembly(); }
    else if (k === "3") { buildProceduralSuit("mk42"); triggerAssembly(); }
    else if (k === "4") { buildProceduralSuit("mk50"); triggerAssembly(); }
    else if (k === "5") { buildProceduralSuit("mks"); triggerAssembly(); }
  });

  buildProceduralSuit("mk3");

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

    // Piece-by-Piece Cyan Holographic Assembly
    if (assembling) {
      assemblyTime += dt;
      const scanDur = 1.65;
      const prog = Math.min(1, assemblyTime / scanDur);
      holoScanRing.position.y = -1.6 + prog * 3.5;
      holoScanRing.material.opacity = Math.sin(prog * Math.PI) * 0.9;

      seqParts.forEach(function (part) {
        const startT = part.userData.orderIndex * 0.15;
        const p = Math.max(0, Math.min(1, (assemblyTime - startT) / 0.4));
        const ease = 1 - Math.pow(1 - p, 3);
        part.visible = p > 0.01;
        part.position.lerpVectors(
          part.userData.homePos.clone().add(part.userData.offsetVec),
          part.userData.homePos,
          ease
        );
        const flashWire = p > 0.05 && p < 0.76;
        part.traverse(function (n) {
          if (n.isMesh && n.material && !n.material.transparent) n.material.wireframe = wireframeMode || flashWire;
        });
      });

      if (assemblyTime >= scanDur + 0.15) {
        assembling = false;
        holoScanRing.material.opacity = 0;
        applyWireframe();
      }
    }

    const breathe = Math.sin(t * 2.2) * 0.02;

    if (!customGlbActive) {
      // Faceplate Motor Animation
      if (partsMap.faceplate && (!activeDrag || activeDrag.group !== partsMap.faceplate)) {
        const targetFP = faceplateOpen ? -1.18 : 0;
        partsMap.faceplate.rotation.x += (targetFP - partsMap.faceplate.rotation.x) * 0.16;
      }

      // Dorsal Flaps Animation (unless manually posed)
      if (partsMap.flaps && !manualRot.flaps) {
        const fT = hoverMode || unibeamTimer > 0 ? 0.75 : 0.08;
        partsMap.flaps.userData.flapL.rotation.y += (fT - partsMap.flaps.userData.flapL.rotation.y) * 0.14;
        partsMap.flaps.userData.flapR.rotation.y += (-fT - partsMap.flaps.userData.flapR.rotation.y) * 0.14;
      }

      // Arms Auto-Pose ONLY if user has not manually dragged them
      if (partsMap.armL && partsMap.armR) {
        const armTargetX = repulsorTimer > 0 ? -1.42 : (hoverMode ? -0.24 : Math.sin(t * 1.4) * 0.04);
        const armTargetZ = hoverMode ? 0.3 : (unibeamTimer > 0 ? 0.44 : 0.11 + breathe * 0.5);
        if (!manualRot.armL || repulsorTimer > 0) {
          partsMap.armL.rotation.x += (armTargetX - partsMap.armL.rotation.x) * 0.14;
          partsMap.armL.rotation.z += (-armTargetZ - partsMap.armL.rotation.z) * 0.12;
        }
        if (!manualRot.armR || repulsorTimer > 0) {
          partsMap.armR.rotation.x += (armTargetX - partsMap.armR.rotation.x) * 0.14;
          partsMap.armR.rotation.z += (armTargetZ - partsMap.armR.rotation.z) * 0.12;
        }
      }
    }

    // Repulsor Beams
    if (repulsorTimer > 0) {
      repulsorTimer = Math.max(0, repulsorTimer - dt);
      const active = repulsorTimer <= 0.56;
      const alpha = active ? Math.min(0.96, repulsorTimer * 2.4) : 0.0;
      if (leftRepulsorBeam && rightRepulsorBeam) {
        leftRepulsorBeam.material.opacity = alpha;
        rightRepulsorBeam.material.opacity = alpha;
      }
      actionLight.intensity = active ? 6.5 : 2.8;
    } else if (leftRepulsorBeam && rightRepulsorBeam) {
      leftRepulsorBeam.material.opacity = 0;
      rightRepulsorBeam.material.opacity = 0;
    }

    // Chest Unibeam
    if (unibeamTimer > 0) {
      unibeamTimer = Math.max(0, unibeamTimer - dt);
      const fire = unibeamTimer <= 1.02;
      const alpha = fire ? Math.min(0.96, unibeamTimer * 1.8) : 0.0;
      if (unibeamMesh && shockRing) {
        unibeamMesh.material.opacity = alpha;
        shockRing.material.opacity = alpha;
        const sc = 1 + (1.02 - Math.min(1.02, unibeamTimer)) * 3.4;
        shockRing.scale.set(sc, sc, 1);
      }
      actionLight.intensity = fire ? 7.8 : 3.2;
    } else if (unibeamMesh && shockRing) {
      unibeamMesh.material.opacity = 0;
      shockRing.material.opacity = 0;
      shockRing.scale.set(1, 1, 1);
      if (repulsorTimer <= 0) actionLight.intensity = hoverMode ? 3.2 : 1.8;
    }

    // Hover Motion & Flight Thrusters
    const targetY = hoverMode ? 0.65 + Math.sin(t * 3.2) * 0.12 : breathe * 0.5;
    suitRoot.position.y += (targetY - suitRoot.position.y) * 0.1;
    customGlbRoot.position.y += (targetY - customGlbRoot.position.y) * 0.1;

    const tAlpha = hoverMode ? 0.74 + Math.sin(t * 28) * 0.18 : 0;
    if (bootThrustL && bootThrustR && palmThrustL && palmThrustR) {
      bootThrustL.material.opacity = tAlpha;
      bootThrustR.material.opacity = tAlpha;
      palmThrustL.material.opacity = tAlpha * 0.72;
      palmThrustR.material.opacity = tAlpha * 0.72;
    }

    floorHalo.rotation.z = t * 0.35;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
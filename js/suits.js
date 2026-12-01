(function () {
  const canvas = document.getElementById("suitCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  const SUITS = {
    mk3: {
      name: "MARK III",
      classLabel: "Classic Combat Armor",
      alloy: "Hotrod Red & Gold-Titanium",
      core: "Circular Recessed Arc Core",
      primary: 0xAA1018,
      secondary: 0xE2B84A,
      trim: 0x252D36,
      accent: 0x7A8490,
      glow: 0x00E5FF,
      triCore: false,
      style: "mk3"
    },
    mk7: {
      name: "MARK VII",
      classLabel: "Heavy Tactical Deployment",
      alloy: "Reinforced Crimson & Silver-Gold",
      core: "High-Output Circular Core",
      primary: 0x8F0D16,
      secondary: 0xD8AA3C,
      trim: 0x232A33,
      accent: 0xA8B5C4,
      glow: 0x4CF5FF,
      triCore: false,
      style: "mk7"
    },
    mk42: {
      name: "MARK XLII",
      classLabel: "Autonomous Prehensile Suit",
      alloy: "Champagne Gold-Titanium Alloy",
      core: "Modular Chest Emitter",
      primary: 0xE6C674,
      secondary: 0x9E141E,
      trim: 0x2F3640,
      accent: 0xC8A554,
      glow: 0x00E5FF,
      triCore: false,
      style: "mk42"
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
      style: "mk50"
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
      style: "mks"
    }
  };

  let currentSuit = "mk3";
  let customGlbActive = false;
  let faceplateOpen = false;
  let hoverMode = false;
  let wireframeMode = false;
  let repulsorTimer = 0;
  let unibeamTimer = 0;
  let assemblyProgress = 1;
  let assembling = false;

  function syncAudioButton() {
    const btn = document.getElementById("btnSuitAudio");
    if (!btn || !window.StarkSFX) return;
    const on = window.StarkSFX.isEnabled();
    btn.textContent = on ? "AUDIO: ON" : "AUDIO: OFF";
    btn.classList.toggle("active", on);
  }

  // Scene & Renderer
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0.35, 1.35, 6.2);

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.outputEncoding = THREE.sRGBEncoding;

  // Procedural Studio Environment Map (Makes Crimson Red & Gold-Titanium Gleam Realistically)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0B131E);

  const topPanel = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: 0xFFF6E8, side: THREE.DoubleSide }));
  topPanel.position.set(0, 9, 2);
  topPanel.rotation.x = Math.PI / 2;

  const leftStrip = new THREE.Mesh(new THREE.PlaneGeometry(8, 14), new THREE.MeshBasicMaterial({ color: 0xFFF0D4, side: THREE.DoubleSide }));
  leftStrip.position.set(-9, 3, 4);
  leftStrip.rotation.y = Math.PI / 2.4;

  const rightStrip = new THREE.Mesh(new THREE.PlaneGeometry(8, 14), new THREE.MeshBasicMaterial({ color: 0xA8EEFF, side: THREE.DoubleSide }));
  rightStrip.position.set(9, 2, 3);
  rightStrip.rotation.y = -Math.PI / 2.4;

  const backRim = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({ color: 0x00D4FF, side: THREE.DoubleSide }));
  backRim.position.set(0, 4, -9);

  envScene.add(topPanel, leftStrip, rightStrip, backRim);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.target.set(0, 0.55, 0);
  controls.minDistance = 2.6;
  controls.maxDistance = 11.5;

  // Studio Three-Point Lighting (Warm Key + Neutral Fill + Cyan Rim so Gold stays True Gold)
  scene.add(new THREE.HemisphereLight(0xFFF6EA, 0x162436, 0.75));
  const keyLight = new THREE.DirectionalLight(0xFFF5E6, 2.2);
  keyLight.position.set(4, 7, 6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xDCEEFF, 1.0);
  fillLight.position.set(-5, 3, 4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x00E5FF, 1.35);
  rimLight.position.set(0, 4, -6);
  scene.add(rimLight);

  const actionLight = new THREE.PointLight(0x00E5FF, 1.8, 16);
  actionLight.position.set(0, 1.15, 2.2);
  scene.add(actionLight);

  // Stark Hall of Armor Gantry Pedestal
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

  // Rear Gantry Arc Frame
  const rearArc = new THREE.Mesh(
    new THREE.TorusGeometry(2.35, 0.045, 10, 48, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x1E2F42, metalness: 0.85, roughness: 0.35 })
  );
  rearArc.position.set(0, 1.4, -1.35);
  gantry.add(baseLower, baseUpper, baseRing, floorHalo, rearArc);
  scene.add(gantry);

  // Suit Roots
  const suitRoot = new THREE.Group();
  const customGlbRoot = new THREE.Group();
  scene.add(suitRoot);
  scene.add(customGlbRoot);

  let faceplatePivot = null;
  let leftArmPivot = null;
  let rightArmPivot = null;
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
  let assemblyParts = [];

  function registerPart(mesh, explodeVec) {
    mesh.userData.homePos = mesh.position.clone();
    mesh.userData.explodeVec = explodeVec;
    assemblyParts.push(mesh);
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) {
      const c = grp.children[0];
      grp.remove(c);
    }
  }

  // Sculpted Shape Helpers
  function makeFaceplateGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.20, 0.25);
    s.lineTo(0.20, 0.25);
    s.lineTo(0.24, 0.11);
    s.lineTo(0.21, -0.09);
    s.lineTo(0.14, -0.25);
    s.lineTo(0.06, -0.30);
    s.lineTo(-0.06, -0.30);
    s.lineTo(-0.14, -0.25);
    s.lineTo(-0.21, -0.09);
    s.lineTo(-0.24, 0.11);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.024, bevelSegments: 3 });
    g.center();
    return g;
  }

  function makeChestPecGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.56, 0.42);
    s.lineTo(-0.24, 0.50);
    s.lineTo(0.24, 0.50);
    s.lineTo(0.56, 0.42);
    s.lineTo(0.62, 0.12);
    s.lineTo(0.46, -0.26);
    s.lineTo(0.18, -0.36);
    s.lineTo(-0.18, -0.36);
    s.lineTo(-0.46, -0.26);
    s.lineTo(-0.62, 0.12);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.07, bevelSegments: 4 });
    g.center();
    return g;
  }

  function makePelvisGeo() {
    const s = new THREE.Shape();
    s.moveTo(-0.44, 0.18);
    s.lineTo(0.44, 0.18);
    s.lineTo(0.39, -0.08);
    s.lineTo(0.14, -0.32);
    s.lineTo(-0.14, -0.32);
    s.lineTo(-0.39, -0.08);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3 });
    g.center();
    return g;
  }

  function buildSuit(key) {
    currentSuit = key;
    customGlbActive = false;
    clearGroup(customGlbRoot);
    clearGroup(suitRoot);
    assemblyParts = [];

    const cfg = SUITS[key];
    const primaryMat = new THREE.MeshPhysicalMaterial({
      color: cfg.primary,
      metalness: 0.86,
      roughness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12
    });
    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: cfg.secondary,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: cfg.trim,
      metalness: 0.78,
      roughness: 0.42
    });
    const accentMat = new THREE.MeshPhysicalMaterial({
      color: cfg.accent,
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.6
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xEBFEFF,
      emissive: cfg.glow,
      emissiveIntensity: 2.8,
      roughness: 0.1
    });

    // === 1. SCULPTED TORSO & CHEST ===
    const torso = new THREE.Group();
    torso.position.set(0, 0.88, 0);

    const chestCore = new THREE.Mesh(makeChestPecGeo(), primaryMat);
    torso.add(chestCore);

    // Sculpted Left & Right Angled Pectoral Armor Plates
    [-1, 1].forEach(function (side) {
      const pec = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.12), primaryMat);
      pec.position.set(side * 0.28, 0.12, 0.26);
      pec.rotation.y = -side * 0.24;
      pec.rotation.z = -side * 0.1;
      torso.add(pec);

      // Clavicle Gold Collar Plates
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.32), secondaryMat);
      collar.position.set(side * 0.30, 0.44, 0.04);
      collar.rotation.z = -side * 0.32;
      torso.add(collar);

      // Ribbed Side Obliques
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.56, 12), trimMat);
      rib.position.set(side * 0.36, -0.45, -0.02);
      rib.rotation.z = side * 0.15;
      torso.add(rib);
    });

    // Tapered Segmented Abdominal Armor Plates (3 curved tiers)
    for (let i = 0; i < 3; i++) {
      const w = 0.44 - i * 0.03;
      const abPlate = new THREE.Mesh(new THREE.CylinderGeometry(w, w * 0.94, 0.14, 24, 1, false, -0.8, 1.6), i === 1 ? accentMat : primaryMat);
      abPlate.position.set(0, -0.34 - i * 0.16, 0.02);
      abPlate.scale.set(1.0, 1.0, 0.62);
      torso.add(abPlate);
    }
    const innerSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.62, 18), trimMat);
    innerSpine.position.set(0, -0.52, -0.04);
    innerSpine.scale.set(1.0, 1.0, 0.72);
    torso.add(innerSpine);

    // Sculpted V-Pelvis Belt
    const pelvis = new THREE.Mesh(makePelvisGeo(), primaryMat);
    pelvis.position.set(0, -0.96, 0.0);
    const beltGold = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 28), secondaryMat);
    beltGold.rotation.x = Math.PI / 2;
    beltGold.scale.set(1.18, 0.72, 1.0);
    beltGold.position.set(0, -0.81, 0.0);
    torso.add(pelvis, beltGold);

    // Recessed Chest Arc Reactor + Metallic Bezel
    const chestHousing = new THREE.Group();
    chestHousing.position.set(0, 0.14, 0.32);
    if (cfg.triCore) {
      const triBezel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.036, 10, 3), accentMat);
      triBezel.rotation.z = Math.PI / 6;
      const triGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.07, 3), glowMat);
      triGlow.rotation.x = Math.PI / 2;
      triGlow.rotation.z = Math.PI;
      chestHousing.add(triBezel, triGlow);
    } else {
      const ringBezel = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.035, 12, 32), accentMat);
      const coreGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 28), glowMat);
      coreGlow.rotation.x = Math.PI / 2;
      chestHousing.add(ringBezel, coreGlow);
    }
    torso.add(chestHousing);

    // Articulated Dorsal Flight Flaps (Open during Flight Hover)
    wingFlapL = new THREE.Group();
    wingFlapR = new THREE.Group();
    wingFlapL.position.set(-0.24, 0.28, -0.28);
    wingFlapR.position.set(0.24, 0.28, -0.28);

    const flapH = cfg.style === "mk50" ? 0.85 : (cfg.style === "mks" ? 0.75 : 0.46);
    const flapW = cfg.style === "mk50" ? 0.26 : 0.2;
    const fMeshL = new THREE.Mesh(new THREE.BoxGeometry(flapW, flapH, 0.05), cfg.style === "mk7" ? accentMat : primaryMat);
    fMeshL.position.set(-flapW * 0.5, -0.1, -0.04);
    const fMeshR = new THREE.Mesh(new THREE.BoxGeometry(flapW, flapH, 0.05), cfg.style === "mk7" ? accentMat : primaryMat);
    fMeshR.position.set(flapW * 0.5, -0.1, -0.04);
    wingFlapL.add(fMeshL);
    wingFlapR.add(fMeshR);
    torso.add(wingFlapL, wingFlapR);

    // Mark VII Heavy Back Thruster Pods & Shoulder Missile Pods
    if (cfg.style === "mk7") {
      [-1, 1].forEach(function (side) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.48, 16), accentMat);
        pod.position.set(side * 0.26, 0.14, -0.34);
        const podNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.12, 16), glowMat);
        podNozzle.position.set(side * 0.26, -0.12, -0.34);
        torso.add(pod, podNozzle);
      });
    }

    // Unibeam Cylinder & Shock Ring
    unibeamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.34, 9.5, 24),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    unibeamMesh.rotation.x = Math.PI / 2;
    unibeamMesh.position.set(0, 0.14, 5.1);

    shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 12, 36),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    shockRing.position.set(0, 0.14, 0.48);

    torso.add(unibeamMesh, shockRing);
    suitRoot.add(torso);
    registerPart(torso, new THREE.Vector3(0, 0.25, -1.6));

    // === 2. SCULPTED HELMET, NECK & HINGED FACEPLATE ===
    const head = new THREE.Group();
    head.position.set(0, 1.66, 0.02);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.26, 20), trimMat);
    neck.position.set(0, -0.26, -0.02);
    head.add(neck);

    // Contoured Anatomical Helmet Dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 28, 24), primaryMat);
    dome.scale.set(0.92, 1.14, 1.05);
    head.add(dome);

    // Jawline Guard & Temple Ear Caps
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.14, 0.22, 16), primaryMat);
    jaw.position.set(0, -0.17, 0.05);
    jaw.scale.set(1.0, 1.0, 1.15);
    head.add(jaw);

    [-1, 1].forEach(function (side) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 16), secondaryMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.255, -0.02, 0.01);
      head.add(ear);
    });

    // Inner HUD Visor Glow (visible when faceplate opens)
    const innerVisor = new THREE.Mesh(new THREE.SphereGeometry(0.23, 20, 16, -0.9, 1.8, 0.9, 0.9), glowMat);
    innerVisor.position.set(0, 0.02, 0.04);
    head.add(innerVisor);

    // Sculpted Iconic Iron Man Faceplate (Hinged at Brow)
    faceplatePivot = new THREE.Group();
    faceplatePivot.position.set(0, 0.22, 0.24);

    const faceShield = new THREE.Mesh(makeFaceplateGeo(), secondaryMat);
    faceShield.position.set(0, -0.22, 0.02);
    faceplatePivot.add(faceShield);

    // Forehead Crimson Crest Trim
    const browCrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.08), primaryMat);
    browCrest.position.set(0, -0.02, 0.03);
    faceplatePivot.add(browCrest);

    // Sharp Angled Glowing Slit Eyes
    [-1, 1].forEach(function (side) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.028, 0.035), glowMat);
      eye.position.set(side * 0.095, -0.17, 0.065);
      eye.rotation.z = -side * 0.14;
      eye.rotation.y = side * 0.22;
      faceplatePivot.add(eye);
    });

    // Chin Mouth Slit
    const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.04), trimMat);
    mouthLine.position.set(0, -0.37, 0.055);
    faceplatePivot.add(mouthLine);

    head.add(faceplatePivot);
    suitRoot.add(head);
    registerPart(head, new THREE.Vector3(0, 2.2, 0.35));

    // === 3. SCULPTED ARMS, PAULDRONS & REPULSOR GAUNTLETS ===
    function createArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.72, 1.18, 0.0);

      // Curved Domed Shoulder Pauldron
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.26, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.72), primaryMat);
      pauldron.position.set(side * 0.05, 0.04, 0);
      pauldron.rotation.z = -side * 0.42;
      pauldron.scale.set(1.0, 1.18, 1.05);
      pivot.add(pauldron);

      if (cfg.style === "mk7" || cfg.style === "mks") {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), secondaryMat);
        cap.position.set(side * 0.12, 0.16, 0);
        cap.rotation.z = -side * 0.28;
        pivot.add(cap);
      }

      // Tapered Muscular Bicep
      const bicep = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.135, 0.56, 20), secondaryMat);
      bicep.position.set(side * 0.08, -0.36, 0);
      bicep.rotation.z = side * 0.06;
      pivot.add(bicep);

      // Mechanical Elbow Joint
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 16), trimMat);
      elbow.position.set(side * 0.1, -0.68, 0.02);
      pivot.add(elbow);

      // Sculpted Forearm Gauntlet (slight heroic forward bend)
      const forearmGrp = new THREE.Group();
      forearmGrp.position.set(side * 0.1, -0.68, 0.02);
      forearmGrp.rotation.x = -0.18;

      const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.105, 0.62, 20), primaryMat);
      gauntlet.position.set(0, -0.34, 0);
      const gauntletCrest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.14), secondaryMat);
      gauntletCrest.position.set(side * 0.1, -0.32, -0.04);

      // Armored Hand & Palm Repulsor Ring
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.19, 0.11), primaryMat);
      hand.position.set(0, -0.74, 0.02);
      const palmEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 18), glowMat);
      palmEmitter.position.set(0, -0.84, 0.03);

      const rBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.14, 9.0, 18),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      rBeam.position.set(0, -5.3, 0.03);

      const pThrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.95, 16),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      pThrust.rotation.x = Math.PI;
      pThrust.position.set(0, -1.32, 0.03);

      forearmGrp.add(gauntlet, gauntletCrest, hand, palmEmitter, rBeam, pThrust);
      pivot.add(forearmGrp);
      suitRoot.add(pivot);
      registerPart(pivot, new THREE.Vector3(side * 2.35, 0.65, 0.3));
      return { pivot: pivot, beam: rBeam, thrust: pThrust };
    }

    const leftArm = createArm(-1);
    const rightArm = createArm(1);
    leftArmPivot = leftArm.pivot;
    rightArmPivot = rightArm.pivot;
    leftRepulsorBeam = leftArm.beam;
    rightRepulsorBeam = rightArm.beam;
    palmThrustL = leftArm.thrust;
    palmThrustR = rightArm.thrust;

    // === 4. SCULPTED LEGS, KNEE GUARDS & ARMORED FLIGHT BOOTS ===
    function createLeg(side) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.30, -0.22, 0);
      // Heroic power stance slight outward splay
      leg.rotation.z = side * 0.055;

      const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 16), trimMat);
      leg.add(hipJoint);

      const thighMat = cfg.style === "mk7" ? accentMat : secondaryMat;
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.72, 22), thighMat);
      thigh.position.set(0, -0.36, 0);
      thigh.scale.set(1.0, 1.0, 1.12);
      const outerThighPlate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.54, 0.24), primaryMat);
      outerThighPlate.position.set(side * 0.18, -0.34, 0.02);
      leg.add(thigh, outerThighPlate);

      // Sculpted Angular Knee Guard
      const knee = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.22, 16), primaryMat);
      knee.position.set(0, -0.76, 0.06);
      const kneeCap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.14, 6), secondaryMat);
      kneeCap.rotation.x = Math.PI / 2;
      kneeCap.position.set(0, -0.76, 0.2);
      leg.add(knee, kneeCap);

      // Swept Shin Greave
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.125, 0.72, 22), primaryMat);
      shin.position.set(0, -1.14, -0.02);
      shin.scale.set(0.95, 1.0, 1.15);
      const shinRidge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.12), secondaryMat);
      shinRidge.position.set(0, -1.14, 0.14);
      leg.add(shin, shinRidge);

      // Articulated Armored Boot
      const bootMain = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.54), primaryMat);
      bootMain.position.set(0, -1.49, 0.1);
      const bootToe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12), secondaryMat);
      bootToe.rotation.x = Math.PI / 2;
      bootToe.position.set(0, -1.51, 0.34);
      const soleGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16), glowMat);
      soleGlow.position.set(0, -1.59, 0.08);
      leg.add(bootMain, bootToe, soleGlow);

      const thrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.19, 1.45, 18),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      thrust.rotation.x = Math.PI;
      thrust.position.set(0, -2.32, 0.08);
      leg.add(thrust);

      suitRoot.add(leg);
      registerPart(leg, new THREE.Vector3(side * 1.45, -1.4, -0.45));
      return thrust;
    }

    bootThrustL = createLeg(-1);
    bootThrustR = createLeg(1);

    actionLight.color.setHex(cfg.glow);
    baseRing.material.color.setHex(cfg.glow);
    applyWireframe();
    updateSuitUI(cfg);
    if (window.starkTrack) window.starkTrack("suit_selected", { suit: key });
  }

  // Optional 1-Click Movie .GLB / .GLTF Custom Model Loader
  function loadCustomGlbFile(file) {
    if (!file || typeof THREE.GLTFLoader === "undefined") return;
    const url = URL.createObjectURL(file);
    const loader = new THREE.GLTFLoader();
    loader.load(
      url,
      function (gltf) {
        URL.revokeObjectURL(url);
        clearGroup(suitRoot);
        clearGroup(customGlbRoot);
        customGlbActive = true;
        faceplatePivot = null;
        leftArmPivot = null;
        rightArmPivot = null;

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

        customGlbRoot.add(model);
        const badge = document.getElementById("activeSuitBadge");
        if (badge) badge.textContent = "CUSTOM 3D MODEL // " + file.name.toUpperCase();
        const sClass = document.getElementById("suitClass");
        if (sClass) sClass.textContent = "Imported Movie GLB";
        if (window.StarkSFX) {
          window.StarkSFX.playAssembly();
          syncAudioButton();
        }
      },
      undefined,
      function () {
        URL.revokeObjectURL(url);
        alert("Unable to load 3D file. Please choose a valid .glb or .gltf Iron Man model.");
      }
    );
  }

  function applyWireframe() {
    suitRoot.traverse(function (node) {
      if (node.isMesh && node.material && !node.material.transparent) {
        node.material.wireframe = wireframeMode;
      }
    });
    customGlbRoot.traverse(function (node) {
      if (node.isMesh && node.material) {
        node.material.wireframe = wireframeMode;
      }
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
    if (sClass && !customGlbActive) sClass.textContent = active.classLabel;
    if (sAlloy) sAlloy.textContent = active.alloy;
    if (sCore) sCore.textContent = active.core;
    if (sStatus) sStatus.textContent = hoverMode ? "FLIGHT HOVER" : (faceplateOpen ? "VISOR OPEN" : "COMBAT READY");

    document.querySelectorAll(".suit-select-btn").forEach(function (b) {
      b.classList.toggle("active", !customGlbActive && b.getAttribute("data-suit") === currentSuit);
    });
  }

  // Interactive Suit Actions + Cinema SFX
  function toggleFaceplate() {
    faceplateOpen = !faceplateOpen;
    const btn = document.getElementById("btnFaceplate");
    if (btn) btn.classList.toggle("active", faceplateOpen);
    if (window.StarkSFX) {
      window.StarkSFX.playFaceplate(faceplateOpen);
      syncAudioButton();
    }
    updateSuitUI();
  }

  function fireRepulsors() {
    repulsorTimer = 1.12;
    if (window.StarkSFX) {
      window.StarkSFX.playRepulsor();
      syncAudioButton();
    }
    if (window.starkTrack) window.starkTrack("suit_action", { action: "repulsors", suit: currentSuit });
  }

  function fireUnibeam() {
    unibeamTimer = 1.45;
    if (window.StarkSFX) {
      window.StarkSFX.playUnibeam();
      syncAudioButton();
    }
    if (window.starkTrack) window.starkTrack("suit_action", { action: "unibeam", suit: currentSuit });
  }

  function toggleThrusters() {
    hoverMode = !hoverMode;
    const btn = document.getElementById("btnThrusters");
    if (btn) btn.classList.toggle("active", hoverMode);
    if (window.StarkSFX) {
      window.StarkSFX.setThrusters(hoverMode);
      syncAudioButton();
    }
    updateSuitUI();
  }

  function triggerAssembly() {
    assemblyProgress = 0;
    assembling = true;
    if (window.StarkSFX) {
      window.StarkSFX.playAssembly();
      syncAudioButton();
    }
  }

  // Bind UI Controls
  document.querySelectorAll(".suit-select-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      buildSuit(btn.getAttribute("data-suit"));
      triggerAssembly();
    });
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
    btnLoadGlb.addEventListener("click", function () {
      glbInput.click();
    });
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
    else if (k === "1") { buildSuit("mk3"); triggerAssembly(); }
    else if (k === "2") { buildSuit("mk7"); triggerAssembly(); }
    else if (k === "3") { buildSuit("mk42"); triggerAssembly(); }
    else if (k === "4") { buildSuit("mk50"); triggerAssembly(); }
    else if (k === "5") { buildSuit("mks"); triggerAssembly(); }
  });

  buildSuit("mk3");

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

    if (faceplatePivot) {
      const targetRot = faceplateOpen ? -1.18 : 0;
      faceplatePivot.rotation.x += (targetRot - faceplatePivot.rotation.x) * 0.16;
    }

    if (wingFlapL && wingFlapR) {
      const flapTarget = hoverMode || unibeamTimer > 0 ? 0.65 : 0.06;
      wingFlapL.rotation.y += (flapTarget - wingFlapL.rotation.y) * 0.14;
      wingFlapR.rotation.y += (-flapTarget - wingFlapR.rotation.y) * 0.14;
    }

    if (assembling) {
      assemblyProgress = Math.min(1, assemblyProgress + dt * 1.15);
      if (assemblyProgress >= 1) assembling = false;
    }
    const spread = Math.pow(1 - assemblyProgress, 2);
    assemblyParts.forEach(function (part) {
      part.position.lerpVectors(
        part.userData.homePos,
        part.userData.homePos.clone().add(part.userData.explodeVec),
        spread
      );
    });

    // Natural Heroic Arms + Repulsor Aiming Pose
    const armTargetX = repulsorTimer > 0 ? -1.42 : (hoverMode ? -0.18 : Math.sin(t * 1.3) * 0.03);
    const armTargetZ = hoverMode ? 0.28 : (unibeamTimer > 0 ? 0.42 : 0.11);
    if (leftArmPivot && rightArmPivot) {
      leftArmPivot.rotation.x += (armTargetX - leftArmPivot.rotation.x) * 0.16;
      rightArmPivot.rotation.x += (armTargetX - rightArmPivot.rotation.x) * 0.16;
      leftArmPivot.rotation.z += (-armTargetZ - leftArmPivot.rotation.z) * 0.12;
      rightArmPivot.rotation.z += (armTargetZ - rightArmPivot.rotation.z) * 0.12;
    }

    // Repulsor Beam Sync (0.58s charge -> blast!)
    if (repulsorTimer > 0) {
      repulsorTimer = Math.max(0, repulsorTimer - dt);
      const blastActive = repulsorTimer <= 0.56;
      const beamAlpha = blastActive ? Math.min(0.96, repulsorTimer * 2.4) : 0.0;
      if (leftRepulsorBeam && rightRepulsorBeam) {
        leftRepulsorBeam.material.opacity = beamAlpha;
        rightRepulsorBeam.material.opacity = beamAlpha;
      }
      actionLight.intensity = blastActive ? 6.2 : 2.8;
    } else if (leftRepulsorBeam && rightRepulsorBeam) {
      leftRepulsorBeam.material.opacity = 0;
      rightRepulsorBeam.material.opacity = 0;
    }

    // Chest Unibeam Sync (0.43s charge -> roar!)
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
      actionLight.intensity = uFire ? 7.5 : 3.2;
    } else if (unibeamMesh && shockRing) {
      unibeamMesh.material.opacity = 0;
      shockRing.material.opacity = 0;
      shockRing.scale.set(1, 1, 1);
      if (repulsorTimer <= 0) actionLight.intensity = hoverMode ? 3.0 : 1.8;
    }

    // Hover Motion (applies to both built-in suit and imported .GLB)
    const targetY = hoverMode ? 0.62 + Math.sin(t * 3.2) * 0.12 : 0;
    suitRoot.position.y += (targetY - suitRoot.position.y) * 0.1;
    customGlbRoot.position.y += (targetY - customGlbRoot.position.y) * 0.1;

    const thrustAlpha = hoverMode ? 0.72 + Math.sin(t * 28) * 0.18 : 0;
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
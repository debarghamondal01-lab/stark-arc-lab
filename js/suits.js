(function () {
  const canvas = document.getElementById("suitCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  const SUITS = {
    mk3: {
      name: "MARK III",
      classLabel: "Classic Combat Armor",
      alloy: "Gold-Titanium Alloy",
      core: "Circular Arc Torus",
      primary: 0xB81D24,
      secondary: 0xD4AF37,
      trim: 0x26323F,
      glow: 0x00E5FF,
      triCore: false
    },
    mk7: {
      name: "MARK VII",
      classLabel: "Heavy Tactical Deployment",
      alloy: "Reinforced Titanium-Steel",
      core: "High-Output Circular Core",
      primary: 0x9C141D,
      secondary: 0xC9A234,
      trim: 0x7A8A9A,
      glow: 0x4DF3FF,
      triCore: false
    },
    mk42: {
      name: "MARK XLII",
      classLabel: "Autonomous Prehensile Suit",
      alloy: "Champagne Gold-Titanium",
      core: "Modular Chest Emitter",
      primary: 0xD8B86A,
      secondary: 0x9E1B24,
      trim: 0x3A4552,
      glow: 0x00E5FF,
      triCore: false
    },
    mk50: {
      name: "MARK L",
      classLabel: "Nanotech Bleeding Edge",
      alloy: "Micro-Nano Composite",
      core: "Triangular Nano Housing",
      primary: 0xC8102E,
      secondary: 0xE0BC53,
      trim: 0x202A36,
      glow: 0x00F5FF,
      triCore: true
    },
    mks: {
      name: "MK-S NIGHTHAWK",
      classLabel: "Custom Stealth Recon Armor",
      alloy: "Carbon-Obsidian Composite",
      core: "Low-Signature Cryo Core",
      primary: 0x161F2A,
      secondary: 0x3A4B5C,
      trim: 0x0B1017,
      glow: 0x00E5FF,
      triCore: true
    }
  };

  let currentSuit = "mk3";
  let faceplateOpen = false;
  let hoverMode = false;
  let wireframeMode = false;
  let repulsorTimer = 0;
  let unibeamTimer = 0;
  let assemblyProgress = 1;
  let assembling = false;
  let audioEnabled = false;
  let audioCtx = null;

  function playTone(f1, f2, dur, type) {
    if (!audioEnabled) return;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type || "sawtooth";
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  // Scene
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 1.5, 6.8);

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.target.set(0, 0.65, 0);
  controls.minDistance = 3.4;
  controls.maxDistance = 12;

  // Lighting
  scene.add(new THREE.AmbientLight(0x88B8D0, 0.55));
  const dir1 = new THREE.DirectionalLight(0xFFFFFF, 1.4);
  dir1.position.set(4, 7, 6);
  scene.add(dir1);
  const dir2 = new THREE.DirectionalLight(0x00E5FF, 0.85);
  dir2.position.set(-5, 3, -5);
  scene.add(dir2);

  const actionLight = new THREE.PointLight(0x00E5FF, 1.4, 16);
  actionLight.position.set(0, 1.2, 2.2);
  scene.add(actionLight);

  // Stark Gantry Platform
  const gantry = new THREE.Group();
  gantry.position.y = -1.78;
  const baseCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.2, 0.24, 36),
    new THREE.MeshStandardMaterial({ color: 0x0D1824, metalness: 0.8, roughness: 0.35 })
  );
  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.88, 0.04, 12, 48),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF })
  );
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.13;
  const floorHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.25, 2.32, 64),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  floorHalo.rotation.x = -Math.PI / 2;
  floorHalo.position.y = -0.11;
  gantry.add(baseCyl, baseRing, floorHalo);
  scene.add(gantry);

  // Suit Hierarchy
  const suitRoot = new THREE.Group();
  scene.add(suitRoot);

  let primaryMat, secondaryMat, trimMat, glowMat;
  let faceplatePivot, leftArmPivot, rightArmPivot, chestCoreMesh;
  let leftRepulsorBeam, rightRepulsorBeam, unibeamMesh, shockRing;
  let bootThrustL, bootThrustR, palmThrustL, palmThrustR;
  let assemblyParts = [];

  function registerPart(mesh, explodeVec) {
    mesh.userData.homePos = mesh.position.clone();
    mesh.userData.explodeVec = explodeVec;
    assemblyParts.push(mesh);
  }

  function buildSuit(key) {
    currentSuit = key;
    const cfg = SUITS[key];
    while (suitRoot.children.length > 0) suitRoot.remove(suitRoot.children[0]);
    assemblyParts = [];

    primaryMat = new THREE.MeshStandardMaterial({ color: cfg.primary, metalness: 0.84, roughness: 0.24 });
    secondaryMat = new THREE.MeshStandardMaterial({ color: cfg.secondary, metalness: 0.88, roughness: 0.2 });
    trimMat = new THREE.MeshStandardMaterial({ color: cfg.trim, metalness: 0.78, roughness: 0.4 });
    glowMat = new THREE.MeshStandardMaterial({ color: 0xE8FDFF, emissive: cfg.glow, emissiveIntensity: 2.2 });

    // Torso
    const torso = new THREE.Group();
    torso.position.set(0, 0.85, 0);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.92, 0.64), primaryMat);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.44, 0.14), secondaryMat);
    chestPlate.position.set(0, 0.15, 0.32);
    const abSection = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.48, 0.52), trimMat);
    abSection.position.set(0, -0.62, 0);
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.56), primaryMat);
    pelvis.position.set(0, -0.98, 0);

    // Chest Arc Reactor
    if (cfg.triCore) {
      chestCoreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 3), glowMat);
      chestCoreMesh.rotation.x = Math.PI / 2;
      chestCoreMesh.rotation.z = Math.PI;
    } else {
      chestCoreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 24), glowMat);
      chestCoreMesh.rotation.x = Math.PI / 2;
    }
    chestCoreMesh.position.set(0, 0.15, 0.36);

    // Unibeam Cylinder & Shock Ring
    const beamMat = new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 });
    unibeamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.36, 9, 24), beamMat);
    unibeamMesh.rotation.x = Math.PI / 2;
    unibeamMesh.position.set(0, 0.15, 4.9);

    shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.03, 12, 32),
      new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
    );
    shockRing.position.set(0, 0.15, 0.55);

    torso.add(chest, chestPlate, abSection, pelvis, chestCoreMesh, unibeamMesh, shockRing);
    suitRoot.add(torso);
    registerPart(torso, new THREE.Vector3(0, 0.3, -1.6));

    // Head + Hinged Faceplate
    const head = new THREE.Group();
    head.position.set(0, 1.62, 0);
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.58), primaryMat);
    const visorInside = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.06), glowMat);
    visorInside.position.set(0, 0.04, 0.27);
    head.add(cranium, visorInside);

    faceplatePivot = new THREE.Group();
    faceplatePivot.position.set(0, 0.29, 0.3);
    const faceShield = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.08), secondaryMat);
    faceShield.position.set(0, -0.27, 0.02);
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.05), glowMat);
    eyeL.position.set(-0.12, -0.22, 0.06);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.05), glowMat);
    eyeR.position.set(0.12, -0.22, 0.06);
    faceplatePivot.add(faceShield, eyeL, eyeR);
    head.add(faceplatePivot);
    suitRoot.add(head);
    registerPart(head, new THREE.Vector3(0, 2.2, 0.4));

    // Arms Factory
    function createArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.78, 1.18, 0);

      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.48), primaryMat);
      shoulder.position.set(side * 0.06, 0, 0);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.62, 0.3), secondaryMat);
      upperArm.position.set(side * 0.06, -0.45, 0);
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.66, 0.32), primaryMat);
      forearm.position.set(side * 0.06, -1.08, 0.04);
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.22), trimMat);
      palm.position.set(side * 0.06, -1.46, 0.05);
      const palmEmitter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16), glowMat);
      palmEmitter.position.set(side * 0.06, -1.54, 0.06);

      const rBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.12, 8.5, 16),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      rBeam.position.set(side * 0.06, -5.8, 0.06);

      const pThrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.11, 0.9, 14),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      pThrust.rotation.x = Math.PI;
      pThrust.position.set(side * 0.06, -1.95, 0.06);

      pivot.add(shoulder, upperArm, forearm, palm, palmEmitter, rBeam, pThrust);
      suitRoot.add(pivot);
      registerPart(pivot, new THREE.Vector3(side * 2.4, 0.7, 0.3));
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

    // Legs Factory
    function createLeg(side) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.31, -0.32, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.4), secondaryMat);
      thigh.position.set(0, -0.25, 0);
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.44), trimMat);
      knee.position.set(0, -0.66, 0.04);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.76, 0.38), primaryMat);
      shin.position.set(0, -1.08, 0);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.58), primaryMat);
      boot.position.set(0, -1.46, 0.1);
      const thrust = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.35, 16),
        new THREE.MeshBasicMaterial({ color: cfg.glow, transparent: true, opacity: 0.0 })
      );
      thrust.rotation.x = Math.PI;
      thrust.position.set(0, -2.2, 0.05);

      leg.add(thigh, knee, shin, boot, thrust);
      suitRoot.add(leg);
      registerPart(leg, new THREE.Vector3(side * 1.4, -1.5, -0.5));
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

  function applyWireframe() {
    suitRoot.traverse(function (node) {
      if (node.isMesh && node.material && node.material.type === "MeshStandardMaterial") {
        node.material.wireframe = wireframeMode;
      }
    });
  }

  function updateSuitUI(cfg) {
    const active = cfg || SUITS[currentSuit];
    const badge = document.getElementById("activeSuitBadge");
    if (badge) badge.textContent = "GANTRY BAY // " + active.name;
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

  // Suit Actions
  function toggleFaceplate() {
    faceplateOpen = !faceplateOpen;
    const btn = document.getElementById("btnFaceplate");
    if (btn) btn.classList.toggle("active", faceplateOpen);
    playTone(faceplateOpen ? 260 : 520, faceplateOpen ? 580 : 210, 0.18, "triangle");
    updateSuitUI();
  }

  function fireRepulsors() {
    repulsorTimer = 1.05;
    playTone(220, 1180, 0.35, "sawtooth");
    if (window.starkTrack) window.starkTrack("suit_action", { action: "repulsors", suit: currentSuit });
  }

  function fireUnibeam() {
    unibeamTimer = 1.35;
    playTone(110, 740, 0.55, "sawtooth");
    if (window.starkTrack) window.starkTrack("suit_action", { action: "unibeam", suit: currentSuit });
  }

  function toggleThrusters() {
    hoverMode = !hoverMode;
    const btn = document.getElementById("btnThrusters");
    if (btn) btn.classList.toggle("active", hoverMode);
    playTone(hoverMode ? 120 : 320, hoverMode ? 360 : 90, 0.3, "triangle");
    updateSuitUI();
  }

  function triggerAssembly() {
    assemblyProgress = 0;
    assembling = true;
    playTone(180, 620, 0.45, "sine");
  }

  // Bind UI Buttons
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
    });
  }
  if (btnAudio) {
    btnAudio.addEventListener("click", function () {
      audioEnabled = !audioEnabled;
      btnAudio.textContent = audioEnabled ? "AUDIO: ON" : "AUDIO: OFF";
      btnAudio.classList.toggle("active", audioEnabled);
      if (audioEnabled) playTone(320, 680, 0.18, "sine");
    });
  }

  // Keyboard Game Controls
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

  // Animation Loop
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    const t = clock.getElapsedTime();

    // Faceplate Hinge
    if (faceplatePivot) {
      const targetRot = faceplateOpen ? -1.15 : 0;
      faceplatePivot.rotation.x += (targetRot - faceplatePivot.rotation.x) * 0.14;
    }

    // Suit-Up Assembly Animation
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

    // Arms Pose (Repulsor Raise vs Hover Balance vs Idle)
    const armTargetX = repulsorTimer > 0 ? -1.52 : (hoverMode ? -0.22 : Math.sin(t * 1.4) * 0.04);
    const armTargetZ = hoverMode ? 0.24 : (unibeamTimer > 0 ? 0.34 : 0.06);
    if (leftArmPivot && rightArmPivot) {
      leftArmPivot.rotation.x += (armTargetX - leftArmPivot.rotation.x) * 0.16;
      rightArmPivot.rotation.x += (armTargetX - rightArmPivot.rotation.x) * 0.16;
      leftArmPivot.rotation.z += (-armTargetZ - leftArmPivot.rotation.z) * 0.12;
      rightArmPivot.rotation.z += (armTargetZ - rightArmPivot.rotation.z) * 0.12;
    }

    // Repulsor Beams
    if (repulsorTimer > 0) {
      repulsorTimer = Math.max(0, repulsorTimer - dt);
      const beamAlpha = repulsorTimer < 0.78 ? Math.min(0.95, repulsorTimer * 2.1) : 0.15;
      leftRepulsorBeam.material.opacity = beamAlpha;
      rightRepulsorBeam.material.opacity = beamAlpha;
      actionLight.intensity = 4.5;
    } else {
      leftRepulsorBeam.material.opacity = 0;
      rightRepulsorBeam.material.opacity = 0;
    }

    // Chest Unibeam
    if (unibeamTimer > 0) {
      unibeamTimer = Math.max(0, unibeamTimer - dt);
      const uAlpha = unibeamTimer < 1.05 ? Math.min(0.95, unibeamTimer * 1.8) : 0.2;
      unibeamMesh.material.opacity = uAlpha;
      shockRing.material.opacity = uAlpha;
      const ringScale = 1 + (1.35 - unibeamTimer) * 2.2;
      shockRing.scale.set(ringScale, ringScale, 1);
      actionLight.intensity = 6.0;
    } else {
      unibeamMesh.material.opacity = 0;
      shockRing.material.opacity = 0;
      shockRing.scale.set(1, 1, 1);
      if (repulsorTimer <= 0) actionLight.intensity = hoverMode ? 2.4 : 1.4;
    }

    // Flight Hover & Thrusters
    const targetY = hoverMode ? 0.65 + Math.sin(t * 3.2) * 0.12 : 0;
    suitRoot.position.y += (targetY - suitRoot.position.y) * 0.1;
    const thrustAlpha = hoverMode ? 0.72 + Math.sin(t * 28) * 0.18 : 0;
    if (bootThrustL && bootThrustR && palmThrustL && palmThrustR) {
      bootThrustL.material.opacity = thrustAlpha;
      bootThrustR.material.opacity = thrustAlpha;
      palmThrustL.material.opacity = thrustAlpha * 0.75;
      palmThrustR.material.opacity = thrustAlpha * 0.75;
    }

    floorHalo.rotation.z = t * 0.35;
    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
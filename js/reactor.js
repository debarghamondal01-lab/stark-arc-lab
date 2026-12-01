(function () {
  const canvas = document.getElementById("reactorCanvas");
  if (!canvas || typeof THREE === "undefined") return;

  const REACTORS = {
    mk1: {
      name: "MARK I - PALLADIUM CAGE",
      element: "Palladium-106",
      geometry: "Toroidal 10-Coil Ring",
      outputMax: 3.0,
      tempBase: 1420,
      fluxBase: 4.8,
      coreColor: 0x8BE9FD,
      glowColor: 0x00E5FF,
      coilColor: 0xB87333,
      housingColor: 0x4A5866,
      shape: "ring",
      coils: 10
    },
    mk3: {
      name: "MARK III - TOROIDAL COIL",
      element: "Palladium Isotope",
      geometry: "Precision Segmented Torus",
      outputMax: 8.0,
      tempBase: 1850,
      fluxBase: 7.4,
      coreColor: 0xB8F8FF,
      glowColor: 0x00E5FF,
      coilColor: 0x263849,
      housingColor: 0x7A8C9E,
      shape: "torus_v2",
      coils: 10
    },
    mk6: {
      name: "MARK VI - TRIANGLE CORE",
      element: "Synthesized Prismatic Element",
      geometry: "Inverted Triangular Aperture",
      outputMax: 16.0,
      tempBase: 2450,
      fluxBase: 11.2,
      coreColor: 0xD8FCFF,
      glowColor: 0x00F0FF,
      coilColor: 0x1E2F40,
      housingColor: 0x5D6E7E,
      shape: "triangle",
      coils: 6
    },
    mk50: {
      name: "MARK L - NANOTECH MATRIX",
      element: "Nano-Contained Plasma",
      geometry: "Faceted Micro-Hex Matrix",
      outputMax: 28.0,
      tempBase: 3100,
      fluxBase: 15.6,
      coreColor: 0xE6FFFF,
      glowColor: 0x00E5FF,
      coilColor: 0x1A2430,
      housingColor: 0x8E9BA8,
      shape: "nano",
      coils: 12
    },
    mkx: {
      name: "MK-X CRYO-PULSE",
      element: "Cryo-Stabilized Deuterium",
      geometry: "Counter-Rotating Gyro Cage",
      outputMax: 22.5,
      tempBase: 980,
      fluxBase: 13.8,
      coreColor: 0xA8FFF5,
      glowColor: 0x2BF0D8,
      coilColor: 0x223E4A,
      housingColor: 0x627A8A,
      shape: "cryo",
      coils: 8
    },
    mkomega: {
      name: "MK-OMEGA SOLAR FORGE",
      element: "Helium-3 Fusion Lattice",
      geometry: "Solar Containment Cage",
      outputMax: 34.0,
      tempBase: 4200,
      fluxBase: 18.9,
      coreColor: 0xFFE6A3,
      glowColor: 0xFFB000,
      coilColor: 0xC8102E,
      housingColor: 0xD4AF37,
      shape: "omega",
      coils: 12
    }
  };

  let currentKey = "mk3";
  let isIgnited = true;
  let explodeFactor = 0;
  let targetExplode = 0;
  let powerPercent = 80;
  let wireframeMode = false;
  let autoRotate = true;
  let bootDone = false;
  let bootSpinBoost = 1;

  function syncAudioButton() {
    const btn = document.getElementById("btnAudio");
    if (!btn || !window.StarkSFX) return;
    const on = window.StarkSFX.isEnabled();
    btn.textContent = on ? "AUDIO: ON" : "AUDIO: OFF";
    btn.classList.toggle("active", on);
  }

  // Three.js Scene
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, canvas.clientWidth / canvas.clientHeight, 0.1, 100);
  camera.position.set(0, 0.4, 7.2);

  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;

  // Procedural Metallic Studio Environment
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x060D16);
  const lightBox1 = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ color: 0xE6F9FF, side: THREE.DoubleSide }));
  lightBox1.position.set(0, 8, 4);
  lightBox1.rotation.x = Math.PI / 2;
  const lightBox2 = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0x00E5FF, side: THREE.DoubleSide }));
  lightBox2.position.set(-8, 1, 2);
  lightBox2.rotation.y = Math.PI / 2;
  const lightBox3 = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: 0xFFE6B0, side: THREE.DoubleSide }));
  lightBox3.position.set(8, 2, 3);
  lightBox3.rotation.y = -Math.PI / 2;
  envScene.add(lightBox1, lightBox2, lightBox3);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 3.2;
  controls.maxDistance = 13.5;

  scene.add(new THREE.AmbientLight(0x88C8E0, 0.4));
  const keyLight = new THREE.DirectionalLight(0xFFFFFF, 1.4);
  keyLight.position.set(5, 7, 6);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x00E5FF, 0.9);
  rimLight.position.set(-6, -3, -5);
  scene.add(rimLight);
  const coreLight = new THREE.PointLight(0x00E5FF, 3.2, 18);
  coreLight.position.set(0, 0, 0.5);
  scene.add(coreLight);

  // J.A.R.V.I.S. Holographic Calibration Rings
  const hudRingGroup = new THREE.Group();
  scene.add(hudRingGroup);
  const outerHolo1 = new THREE.Mesh(
    new THREE.TorusGeometry(3.45, 0.015, 8, 96),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.35 })
  );
  const outerHolo2 = new THREE.Mesh(
    new THREE.TorusGeometry(3.85, 0.012, 8, 64),
    new THREE.MeshBasicMaterial({ color: 0xD4AF37, transparent: true, opacity: 0.24, wireframe: true })
  );
  const outerHolo3 = new THREE.Mesh(
    new THREE.RingGeometry(4.1, 4.14, 64),
    new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.2, side: THREE.DoubleSide })
  );
  hudRingGroup.add(outerHolo1, outerHolo2, outerHolo3);

  // Plasma Particles
  const pCount = 260;
  const pGeo = new THREE.BufferGeometry();
  const pPositions = new Float32Array(pCount * 3);
  const pRadii = new Float32Array(pCount);
  const pAngles = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pRadii[i] = 1.6 + Math.random() * 2.4;
    pAngles[i] = Math.random() * Math.PI * 2;
    pPositions[i * 3] = Math.cos(pAngles[i]) * pRadii[i];
    pPositions[i * 3 + 1] = Math.sin(pAngles[i]) * pRadii[i];
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({ color: 0x00E5FF, size: 0.045, transparent: true, opacity: 0.75 });
  scene.add(new THREE.Points(pGeo, pMat));

  const reactorRoot = new THREE.Group();
  scene.add(reactorRoot);

  let layers = [];
  let emissiveMaterials = [];
  let spinGroups = [];
  let alignmentRods = null;

  function clearGroup(group) {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
      child.traverse(function (node) {
        if (node.geometry) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach(function (m) { m.dispose(); });
          else node.material.dispose();
        }
      });
    }
  }

  function makeTriShape(radius) {
    const s = new THREE.Shape();
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * (Math.PI * 2 / 3);
      const x = Math.cos(a) * radius;
      const y = -Math.sin(a) * radius;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
    return s;
  }

  function buildReactor(key) {
    currentKey = key;
    const spec = REACTORS[key];
    clearGroup(reactorRoot);
    layers = [];
    emissiveMaterials = [];
    spinGroups = [];

    const metalHousingMat = new THREE.MeshPhysicalMaterial({ color: spec.housingColor, metalness: 0.9, roughness: 0.2, clearcoat: 0.8 });
    const darkAlloyMat = new THREE.MeshStandardMaterial({ color: 0x16222E, metalness: 0.85, roughness: 0.32 });
    const coilMat = new THREE.MeshPhysicalMaterial({ color: spec.coilColor, metalness: 0.92, roughness: 0.22, clearcoat: 0.5 });
    const glowMat = new THREE.MeshStandardMaterial({ color: spec.coreColor, emissive: spec.glowColor, emissiveIntensity: 2.0, roughness: 0.15 });
    const ringGlowMat = new THREE.MeshStandardMaterial({ color: spec.coreColor, emissive: spec.glowColor, emissiveIntensity: 1.5, roughness: 0.2 });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xD8F8FF, transparent: true, opacity: 0.26, roughness: 0.06, metalness: 0.1 });

    emissiveMaterials.push(glowMat, ringGlowMat);

    const rearLayer = new THREE.Group();
    rearLayer.userData = { baseZ: -0.55, explodeZ: -2.2 };
    const rearPlate = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 0.35, 36), darkAlloyMat);
    rearPlate.rotation.x = Math.PI / 2;
    rearLayer.add(rearPlate);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 0.22), metalHousingMat);
      fin.position.set(Math.cos(ang) * 1.48, Math.sin(ang) * 1.48, -0.05);
      fin.rotation.z = ang + Math.PI / 2;
      rearLayer.add(fin);
    }

    const backLayer = new THREE.Group();
    backLayer.userData = { baseZ: -0.22, explodeZ: -1.15 };
    backLayer.add(new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.16, 16, 48), metalHousingMat));
    const conduitHub = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.36, 24), darkAlloyMat);
    conduitHub.rotation.x = Math.PI / 2;
    backLayer.add(conduitHub);

    const coreLayer = new THREE.Group();
    coreLayer.userData = { baseZ: 0.0, explodeZ: 0.0 };
    if (spec.shape === "triangle" || spec.shape === "nano") {
      const triGeo = new THREE.ExtrudeGeometry(makeTriShape(0.82), { depth: 0.28, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
      triGeo.center();
      coreLayer.add(new THREE.Mesh(triGeo, glowMat));
      const innerTri = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 10, 3), metalHousingMat);
      innerTri.position.z = 0.16;
      innerTri.rotation.z = Math.PI / 6;
      coreLayer.add(innerTri);
    } else {
      const coreCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.24, 32), glowMat);
      coreCyl.rotation.x = Math.PI / 2;
      coreLayer.add(coreCyl);
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.055, 12, 36), metalHousingMat);
      coreRing.position.z = 0.08;
      coreLayer.add(coreRing);
    }

    const coilLayer = new THREE.Group();
    coilLayer.userData = { baseZ: 0.16, explodeZ: 1.05 };
    coilLayer.add(new THREE.Mesh(new THREE.TorusGeometry(1.36, 0.16, 16, 60), ringGlowMat));
    const coilSpin = new THREE.Group();
    for (let i = 0; i < spec.coils; i++) {
      const ang = (i / spec.coils) * Math.PI * 2;
      const coilW = spec.shape === "ring" ? 0.28 : 0.22;
      const coilMesh = new THREE.Mesh(new THREE.BoxGeometry(coilW, 0.52, 0.44), coilMat);
      coilMesh.position.set(Math.cos(ang) * 1.36, Math.sin(ang) * 1.36, 0);
      coilMesh.rotation.z = ang + Math.PI / 2;
      coilSpin.add(coilMesh);
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.48), metalHousingMat);
      clamp.position.set(Math.cos(ang) * 1.36, Math.sin(ang) * 1.36, 0.02);
      clamp.rotation.z = ang + Math.PI / 2;
      coilSpin.add(clamp);
    }
    coilLayer.add(coilSpin);
    spinGroups.push({ group: coilSpin, speed: 0.35 });

    if (spec.shape === "cryo") {
      const gyro1 = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.05, 12, 6), metalHousingMat);
      const gyro2 = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.035, 12, 48), ringGlowMat);
      coilLayer.add(gyro1, gyro2);
      spinGroups.push({ group: gyro1, speed: -0.75, axis: "z" });
      spinGroups.push({ group: gyro2, speed: 0.5, axis: "y" });
    } else if (spec.shape === "omega") {
      const solarCage = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const arc = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.38), metalHousingMat);
        arc.position.set(Math.cos(ang) * 1.88, Math.sin(ang) * 1.88, 0);
        arc.rotation.z = ang;
        solarCage.add(arc);
      }
      coilLayer.add(solarCage);
      spinGroups.push({ group: solarCage, speed: -0.45 });
    }

    const bezelLayer = new THREE.Group();
    bezelLayer.userData = { baseZ: 0.36, explodeZ: 1.95 };
    if (spec.shape === "triangle" || spec.shape === "nano") {
      const outerTri = makeTriShape(1.92);
      outerTri.holes.push(makeTriShape(1.06));
      const frameGeo = new THREE.ExtrudeGeometry(outerTri, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
      frameGeo.center();
      bezelLayer.add(new THREE.Mesh(frameGeo, metalHousingMat));
    } else {
      bezelLayer.add(new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.17, 16, 48), metalHousingMat));
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 8), darkAlloyMat);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(Math.cos(ang) * 1.76, Math.sin(ang) * 1.76, 0.12);
        bezelLayer.add(bolt);
      }
    }

    const lensLayer = new THREE.Group();
    lensLayer.userData = { baseZ: 0.54, explodeZ: 2.75 };
    const lensMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.06, 48), glassMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensLayer.add(lensMesh, new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.03, 10, 48), ringGlowMat));

    alignmentRods = new THREE.Group();
    const rodMat = new THREE.MeshBasicMaterial({ color: spec.glowColor, transparent: true, opacity: 0.0 });
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 5.2, 8), rodMat);
      rod.rotation.x = Math.PI / 2;
      rod.position.set(Math.cos(ang) * 1.55, Math.sin(ang) * 1.55, 0.25);
      alignmentRods.add(rod);
    }

    layers = [rearLayer, backLayer, coreLayer, coilLayer, bezelLayer, lensLayer];
    layers.forEach(function (l) {
      l.position.z = l.userData.baseZ;
      reactorRoot.add(l);
    });
    reactorRoot.add(alignmentRods);

    coreLight.color.setHex(spec.glowColor);
    rimLight.color.setHex(spec.glowColor);
    pMat.color.setHex(spec.glowColor);
    outerHolo1.material.color.setHex(spec.glowColor);

    applyWireframe();
    updateUI(spec);
    if (window.starkTrack) window.starkTrack("reactor_selected", { reactor: key });
  }

  function applyWireframe() {
    reactorRoot.traverse(function (node) {
      if (node.isMesh && node.material && !node.material.transparent) {
        node.material.wireframe = wireframeMode;
      }
    });
  }

  function updateUI(spec) {
    const activeSpec = spec || REACTORS[currentKey];
    const badge = document.getElementById("activeReactorBadge");
    if (badge) badge.textContent = "ACTIVE CORE // " + activeSpec.name;

    const elEl = document.getElementById("specElement");
    const elGeo = document.getElementById("specGeometry");
    const elCoils = document.getElementById("specCoils");
    const elMax = document.getElementById("specMaxOutput");
    if (elEl) elEl.textContent = activeSpec.element;
    if (elGeo) elGeo.textContent = activeSpec.geometry;
    if (elCoils) elCoils.textContent = activeSpec.coils + " EM Units";
    if (elMax) elMax.textContent = activeSpec.outputMax.toFixed(1) + " GJ/s";

    const factor = isIgnited ? powerPercent / 100 : 0;
    const outVal = document.getElementById("telOutput");
    const tempVal = document.getElementById("telTemp");
    const fluxVal = document.getElementById("telFlux");
    const stateVal = document.getElementById("telState");

    if (outVal) outVal.textContent = (activeSpec.outputMax * factor).toFixed(2) + " GJ/s";
    if (tempVal) tempVal.textContent = Math.round(295 + activeSpec.tempBase * factor) + " K";
    if (fluxVal) fluxVal.textContent = (activeSpec.fluxBase * factor).toFixed(1) + " T";
    if (stateVal) {
      if (!isIgnited) {
        stateVal.textContent = "STANDBY";
        stateVal.classList.remove("warn");
      } else if (powerPercent > 100) {
        stateVal.textContent = "OVERDRIVE";
        stateVal.classList.add("warn");
      } else {
        stateVal.textContent = "ONLINE";
        stateVal.classList.remove("warn");
      }
    }

    document.querySelectorAll(".reactor-select-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-reactor") === currentKey);
    });
    if (window.StarkSFX) window.StarkSFX.setReactorHum(isIgnited, powerPercent);
  }

  // Controls
  document.querySelectorAll(".reactor-select-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (window.StarkSFX && !window.StarkSFX.isEnabled()) {
        window.StarkSFX.unlock();
        syncAudioButton();
      }
      buildReactor(btn.getAttribute("data-reactor"));
      if (window.StarkSFX) window.StarkSFX.playUiLock();
    });
  });

  const btnIgnite = document.getElementById("btnIgnite");
  if (btnIgnite) {
    btnIgnite.addEventListener("click", function () {
      isIgnited = !isIgnited;
      btnIgnite.textContent = isIgnited ? "SHUTDOWN CORE" : "IGNITE CORE";
      btnIgnite.classList.toggle("active", isIgnited);
      if (window.StarkSFX) {
        window.StarkSFX.playReactorPower(isIgnited);
        syncAudioButton();
      }
      updateUI();
      if (window.starkTrack) window.starkTrack("reactor_power_toggle", { ignited: isIgnited });
    });
  }

  const sliderExplode = document.getElementById("sliderExplode");
  const explodeReadout = document.getElementById("explodeReadout");
  if (sliderExplode) {
    sliderExplode.addEventListener("input", function () {
      targetExplode = Number(sliderExplode.value) / 100;
      if (explodeReadout) explodeReadout.textContent = sliderExplode.value + "%";
    });
  }

  const sliderPower = document.getElementById("sliderPower");
  const powerReadout = document.getElementById("powerReadout");
  if (sliderPower) {
    sliderPower.addEventListener("input", function () {
      powerPercent = Number(sliderPower.value);
      if (powerReadout) powerReadout.textContent = powerPercent + "%";
      updateUI();
    });
  }

  const btnWireframe = document.getElementById("btnWireframe");
  if (btnWireframe) {
    btnWireframe.addEventListener("click", function () {
      wireframeMode = !wireframeMode;
      btnWireframe.classList.toggle("active", wireframeMode);
      applyWireframe();
      if (window.StarkSFX) window.StarkSFX.playUiLock();
    });
  }

  const btnRotate = document.getElementById("btnAutoRotate");
  if (btnRotate) {
    btnRotate.addEventListener("click", function () {
      autoRotate = !autoRotate;
      btnRotate.classList.toggle("active", autoRotate);
    });
  }

  const btnResetCam = document.getElementById("btnResetCam");
  if (btnResetCam) {
    btnResetCam.addEventListener("click", function () {
      camera.position.set(0, 0.4, 7.2);
      controls.target.set(0, 0, 0);
      controls.update();
    });
  }

  const btnAudio = document.getElementById("btnAudio");
  if (btnAudio) {
    btnAudio.addEventListener("click", function () {
      if (!window.StarkSFX) return;
      const next = !window.StarkSFX.isEnabled();
      window.StarkSFX.setEnabled(next);
      syncAudioButton();
      if (next) {
        window.StarkSFX.playReactorPower(true);
        window.StarkSFX.setReactorHum(isIgnited, powerPercent);
      }
    });
  }

  // J.A.R.V.I.S. Interactive Audio-Synced Boot Sequence
  const bootOverlay = document.getElementById("jarvisBoot");
  const bootStartPanel = document.getElementById("bootStartPanel");
  const btnEngageJarvis = document.getElementById("btnEngageJarvis");
  const bootLog = document.getElementById("bootLog");
  const bootFill = document.getElementById("bootFill");
  const bootChooser = document.getElementById("bootChooser");
  const btnSkipBoot = document.getElementById("btnSkipBoot");

  const bootLines = [
    "[SYS] INITIALIZING J.A.R.V.I.S. HOLOGRAPHIC WORKSPACE...",
    "[AUDIO] STARK ACOUSTIC SYNTHESIS ONLINE...",
    "[MAG] TOROIDAL CONTAINMENT MATRIX CALIBRATED...",
    "[HUD] 6 ARC REACTOR SCHEMATICS LOCKED. SELECT CORE TO DEPLOY."
  ];

  function finishBoot(chosenKey) {
    bootDone = true;
    bootSpinBoost = 1;
    if (chosenKey) buildReactor(chosenKey);
    if (bootOverlay) bootOverlay.classList.add("hidden");
    if (window.StarkSFX && window.StarkSFX.isEnabled()) {
      window.StarkSFX.playReactorPower(true);
      window.StarkSFX.setReactorHum(isIgnited, powerPercent);
      syncAudioButton();
    }
  }

  function startBootSequence() {
    if (bootStartPanel) bootStartPanel.style.display = "none";
    bootSpinBoost = 6.5;
    if (window.StarkSFX) {
      window.StarkSFX.playBootSequence(); window.StarkSFX.speakJarvis("Allow me to introduce myself. I am Jarvis. Calibrating holographic interface. Systems are now fully operational.");
      syncAudioButton();
    }
    let step = 0;
    const timer = setInterval(function () {
      if (bootDone) {
        clearInterval(timer);
        return;
      }
      if (step < bootLines.length) {
        const line = document.createElement("div");
        line.textContent = bootLines[step];
        if (step === bootLines.length - 1) line.className = "ok";
        bootLog.appendChild(line);
        bootFill.style.width = ((step + 1) / bootLines.length) * 100 + "%";
        step++;
      } else {
        clearInterval(timer);
        bootSpinBoost = 1.4;
        if (bootChooser) bootChooser.classList.add("ready");
      }
    }, 390);
  }

  if (btnEngageJarvis) {
    btnEngageJarvis.addEventListener("click", startBootSequence);
  }

  if (btnSkipBoot) {
    btnSkipBoot.addEventListener("click", function () {
      finishBoot("mk3");
    });
  }

  document.querySelectorAll(".chooser-tile").forEach(function (tile) {
    tile.addEventListener("click", function () {
      finishBoot(tile.getAttribute("data-choose"));
    });
  });

  buildReactor("mk3");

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

    explodeFactor += (targetExplode - explodeFactor) * 0.1;
    layers.forEach(function (l) {
      l.position.z = l.userData.baseZ + (l.userData.explodeZ - l.userData.baseZ) * explodeFactor;
    });
    if (alignmentRods) {
      alignmentRods.children.forEach(function (rod) {
        rod.material.opacity = explodeFactor * 0.55;
      });
    }

    const pRatio = isIgnited ? powerPercent / 100 : 0.03;
    const pulse = isIgnited ? 1 + Math.sin(t * (4 + pRatio * 4)) * (0.1 + (powerPercent > 100 ? 0.15 : 0)) : 0.05;
    coreLight.intensity = isIgnited ? 3.2 * pRatio * pulse : 0.15;
    emissiveMaterials.forEach(function (mat) {
      mat.emissiveIntensity = isIgnited ? 1.85 * pRatio * pulse : 0.06;
    });

    const jitter = isIgnited && powerPercent > 100 ? (Math.random() - 0.5) * 0.035 : 0;
    reactorRoot.position.y = Math.sin(t * 1.6) * 0.12 + jitter;
    reactorRoot.position.x = jitter;
    if (autoRotate) reactorRoot.rotation.y += dt * (0.28 + pRatio * 0.25) * bootSpinBoost;

    spinGroups.forEach(function (item) {
      const spinMult = isIgnited ? (0.4 + pRatio * 1.4) : 0.04;
      if (item.axis === "y") item.group.rotation.y += dt * item.speed * spinMult;
      else item.group.rotation.z += dt * item.speed * spinMult;
    });

    outerHolo1.rotation.z += dt * 0.16 * bootSpinBoost;
    outerHolo2.rotation.z -= dt * 0.12 * bootSpinBoost;
    outerHolo2.rotation.x = Math.sin(t * 0.4) * 0.22;
    outerHolo3.rotation.z += dt * 0.09 * bootSpinBoost;

    const pos = pGeo.attributes.position.array;
    const pSpeed = isIgnited ? (0.5 + pRatio * 1.4) : 0.08;
    for (let i = 0; i < pCount; i++) {
      pAngles[i] += dt * pSpeed * (0.5 + (i % 5) * 0.12);
      pos[i * 3] = Math.cos(pAngles[i]) * pRadii[i];
      pos[i * 3 + 1] = Math.sin(pAngles[i]) * pRadii[i];
    }
    pGeo.attributes.position.needsUpdate = true;
    pMat.opacity = isIgnited ? Math.min(0.95, 0.35 + pRatio * 0.5) : 0.12;

    controls.update();
    renderer.render(scene, camera);
  }
  animate();
})();
import * as THREE from "three";

const PART_DEFS = {
  chest:    { label: "CHEST & ARC REACTOR",  order: 3, parent: null,       flyOffset: [0, 1.5, -1.6],   flyRot: [0.35, 0, 0],     dissect: [0, 0.12, 0.45] },
  abs:      { label: "ABDOMEN & PELVIS",     order: 2, parent: null,       flyOffset: [0, -0.6, -1.8],  flyRot: [-0.3, 0, 0],     dissect: [0, -0.05, -0.35] },
  head:     { label: "HELMET ASSEMBLY",      order: 6, parent: "chest",    flyOffset: [0, 2.4, 0.6],    flyRot: [-0.45, 0.5, 0],  dissect: [0, 0.95, 0.15] },
  armR:     { label: "RIGHT SHOULDER & ARM", order: 4, parent: "chest",    flyOffset: [-2.4, 1.1, 0.5], flyRot: [0.4, -0.6, 0.6], dissect: [-0.75, 0.2, 0.08] },
  armL:     { label: "LEFT SHOULDER & ARM",  order: 4, parent: "chest",    flyOffset: [2.4, 1.1, 0.5],  flyRot: [0.4, 0.6, -0.6], dissect: [0.75, 0.2, 0.08] },
  forearmR: { label: "RIGHT GAUNTLET",       order: 5, parent: "armR",     flyOffset: [-2.1, -0.5, 1.4],flyRot: [-0.6, -0.5, 0.4],dissect: [-0.55, -0.25, 0.3] },
  forearmL: { label: "LEFT GAUNTLET",        order: 5, parent: "armL",     flyOffset: [2.1, -0.5, 1.4], flyRot: [-0.6, 0.5, -0.4],dissect: [0.55, -0.25, 0.3] },
  legR:     { label: "RIGHT THIGH ARMOR",    order: 1, parent: "abs",      flyOffset: [-1.4, -1.4, 0.5],flyRot: [0.3, -0.3, 0.3], dissect: [-0.38, -0.32, 0.12] },
  legL:     { label: "LEFT THIGH ARMOR",     order: 1, parent: "abs",      flyOffset: [1.4, -1.4, 0.5], flyRot: [0.3, 0.3, -0.3], dissect: [0.38, -0.32, 0.12] },
  bootR:    { label: "RIGHT SHIN & BOOT",    order: 0, parent: "legR",     flyOffset: [-1.2, -2.0, 0.8],flyRot: [-0.5, 0, 0.25],  dissect: [-0.28, -0.52, 0.2] },
  bootL:    { label: "LEFT SHIN & BOOT",     order: 0, parent: "legL",     flyOffset: [1.2, -2.0, 0.8], flyRot: [-0.5, 0, -0.25], dissect: [0.28, -0.52, 0.2] }
};

export function createRecoloredTexture(sourceTex, mode) {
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
        if (r > 70 && r > g * 1.45 && r > b * 1.45) {
          d[i] = Math.min(255, Math.round(r * 1.15 + 38));
          d[i + 1] = Math.min(255, Math.round(r * 0.96 + 22));
          d[i + 2] = Math.min(255, Math.round(r * 0.52 + 8));
        } else if (r > 120 && g > 85 && b < g * 0.72 && r > b * 1.55) {
          d[i] = Math.min(255, Math.round(r * 0.85));
          d[i + 1] = Math.round(g * 0.16);
          d[i + 2] = Math.round(b * 0.18);
        }
      } else if (mode === "stealth") {
        const isCyanGlow = b > 140 && g > 130 && r < 140;
        const isPureWhite = r > 225 && g > 225 && b > 225;
        if (!isCyanGlow && !isPureWhite) {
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

function upgradeMaterial(m, fallbackTexture, tintMode, isFbxMatte) {
  if (isFbxMatte) {
    const mapTex = (m && m.map) ? m.map : fallbackTexture;
    if (mapTex) mapTex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffffff),
      map: mapTex,
      metalness: 0.34,
      roughness: 0.36,
      clearcoat: 0.75,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.95,
      side: THREE.DoubleSide
    });
  }
  if (!m) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: fallbackTexture,
      metalness: 0.74,
      roughness: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide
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
    if ("roughness" in cloned) cloned.roughness = Math.min(cloned.roughness ?? 0.45, 0.28);
  }
  if ("envMapIntensity" in cloned) cloned.envMapIntensity = 1.35;
  cloned.side = THREE.DoubleSide;
  cloned.needsUpdate = true;
  return cloned;
}

export function buildArticulatedArmor(rawObj, entry) {
  const SUIT_H = 3.5;
  rawObj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawObj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = SUIT_H / (size.y || Math.max(size.x, size.y, size.z) || 1);
  const normMat = new THREE.Matrix4()
    .makeTranslation(-center.x * scale, -box.min.y * scale, -center.z * scale)
    .multiply(new THREE.Matrix4().makeScale(scale, scale, scale));

  const tintMode = entry.tintMode || "none";
  const isFbxMatte = tintMode === "fbx_matte" || entry.format === "fbx";

  let fallbackTexture = null;
  if (entry.fallbackTexture) {
    fallbackTexture = new THREE.TextureLoader().load(entry.fallbackTexture);
    fallbackTexture.colorSpace = THREE.SRGBColorSpace;
  }

  // Pass 1: Collect normalized non-indexed geometries + measure armpit gap automatically
  const sourceChunks = [];
  const gapBins = new Int32Array(20); // |x| from 0.20 to 0.60 in 0.02 steps

  rawObj.traverse((node) => {
    if (!node.isMesh || !node.geometry) return;
    const rawGeo = node.geometry.index ? node.geometry.toNonIndexed() : node.geometry.clone();
    const totalMat = normMat.clone().multiply(node.matrixWorld);
    rawGeo.applyMatrix4(totalMat);
    if (!rawGeo.getAttribute("normal")) rawGeo.computeVertexNormals();

    const pos = rawGeo.getAttribute("position");
    const step = Math.max(1, Math.floor(pos.count / 9000));
    for (let i = 0; i < pos.count; i += step) {
      const y = pos.getY(i);
      if (y > 1.72 && y < 2.38) {
        const ax = Math.abs(pos.getX(i));
        if (ax >= 0.2 && ax < 0.6) {
          const bin = Math.min(19, Math.floor((ax - 0.2) / 0.02));
          gapBins[bin]++;
        }
      }
    }

    const origMats = Array.isArray(node.material) ? node.material : [node.material];
    const upgradedMats = origMats.map((m) => upgradeMaterial(m, fallbackTexture, tintMode, isFbxMatte));
    const groups = rawGeo.groups && rawGeo.groups.length > 0
      ? rawGeo.groups
      : [{ start: 0, count: pos.count, materialIndex: 0 }];

    sourceChunks.push({ geo: rawGeo, mats: upgradedMats, groups });
  });

  // Find minimum-density bin between |x| = 0.28 and 0.48 (exact ribcage-to-arm gap)
  let bestBin = 8; // default 0.36
  let minCount = Infinity;
  for (let b = 4; b <= 13; b++) {
    if (gapBins[b] < minCount) {
      minCount = gapBins[b];
      bestBin = b;
    }
  }
  const armSplitX = 0.2 + (bestBin + 0.5) * 0.02;

  // Pass 2: Classify every triangle into the 11 anatomical armor buckets + compute exact bounds
  const buckets = {};
  const partStats = {};
  Object.keys(PART_DEFS).forEach((k) => {
    buckets[k] = new Map(); // material -> { pos:[], norm:[], uv:[] }
    partStats[k] = {
      minX: Infinity, maxX: -Infinity,
      minY: Infinity, maxY: -Infinity,
      minZ: Infinity, maxZ: -Infinity,
      sumX: 0, sumY: 0, sumZ: 0, count: 0,
      lowPts: [], topPts: [], frontPts: []
    };
  });

  const classifyTriangle = (cx, cy) => {
    const h = cy / SUIT_H;
    const ax = Math.abs(cx);
    if (h > 0.845 && ax < 0.36) return "head";
    const shoulderCurve = armSplitX + Math.max(0, (h - 0.68) * 0.34);
    if (h > 0.39 && h <= 0.87 && ax > shoulderCurve) {
      const side = cx < 0 ? "R" : "L"; // Character's Right is -X, Left is +X
      return h < 0.605 ? "forearm" + side : "arm" + side;
    }
    if (h > 0.555) return "chest";
    if (h > 0.44) return "abs";
    const side = cx < 0 ? "R" : "L";
    return h < 0.235 ? "boot" + side : "leg" + side;
  };

  sourceChunks.forEach(({ geo, mats, groups }) => {
    const pos = geo.getAttribute("position");
    const norm = geo.getAttribute("normal");
    const uv = geo.getAttribute("uv");

    groups.forEach((grp) => {
      const mat = mats[grp.materialIndex || 0] || mats[0];
      const start = grp.start;
      const end = Math.min(pos.count, grp.start + grp.count);

      for (let i = start; i + 2 < end; i += 3) {
        const x0 = pos.getX(i), y0 = pos.getY(i), z0 = pos.getZ(i);
        const x1 = pos.getX(i + 1), y1 = pos.getY(i + 1), z1 = pos.getZ(i + 1);
        const x2 = pos.getX(i + 2), y2 = pos.getY(i + 2), z2 = pos.getZ(i + 2);

        const cx = (x0 + x1 + x2) / 3;
        const cy = (y0 + y1 + y2) / 3;
        const cz = (z0 + z1 + z2) / 3;

        const pid = classifyTriangle(cx, cy);
        const st = partStats[pid];
        if (cx < st.minX) st.minX = cx;
        if (cx > st.maxX) st.maxX = cx;
        if (cy < st.minY) st.minY = cy;
        if (cy > st.maxY) st.maxY = cy;
        if (cz < st.minZ) st.minZ = cz;
        if (cz > st.maxZ) st.maxZ = cz;
        st.sumX += cx; st.sumY += cy; st.sumZ += cz; st.count++;

        // Collect anchor samples for palms, chest reactor, and boot soles
        if (pid === "forearmR" || pid === "forearmL" || pid === "bootR" || pid === "bootL") {
          if (st.count % 3 === 0) st.lowPts.push(cx, cy, cz);
        } else if (pid === "chest" && Math.abs(cx) < 0.16 && cy > 2.34 && cy < 2.74 && cz > 0) {
          st.frontPts.push(cx, cy, cz);
        }

        let buf = buckets[pid].get(mat);
        if (!buf) {
          buf = { pos: [], norm: [], uv: [] };
          buckets[pid].set(mat, buf);
        }

        buf.pos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
        buf.norm.push(
          norm.getX(i), norm.getY(i), norm.getZ(i),
          norm.getX(i + 1), norm.getY(i + 1), norm.getZ(i + 1),
          norm.getX(i + 2), norm.getY(i + 2), norm.getZ(i + 2)
        );
        if (uv) {
          buf.uv.push(
            uv.getX(i), uv.getY(i),
            uv.getX(i + 1), uv.getY(i + 1),
            uv.getX(i + 2), uv.getY(i + 2)
          );
        }
      }
    });
    geo.dispose();
  });

  // Helper to compute centroid of lowest N% points (palms & boot soles)
  const getLowestCentroid = (pts, fallback) => {
    if (!pts || pts.length < 3) return fallback.clone();
    let minY = Infinity;
    for (let i = 1; i < pts.length; i += 3) if (pts[i] < minY) minY = pts[i];
    const cutoff = minY + 0.12;
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (let i = 0; i < pts.length; i += 3) {
      if (pts[i + 1] <= cutoff) {
        sx += pts[i]; sy += pts[i + 1]; sz += pts[i + 2]; c++;
      }
    }
    return c > 0 ? new THREE.Vector3(sx / c, minY + 0.04, sz / c) : fallback.clone();
  };

  // Helper to compute exact front chest Arc Reactor coordinate
  const getChestReactorPoint = () => {
    const pts = partStats.chest.frontPts;
    if (!pts || pts.length < 3) return new THREE.Vector3(0, 2.54, 0.34);
    let maxZ = -Infinity;
    for (let i = 2; i < pts.length; i += 3) if (pts[i] > maxZ) maxZ = pts[i];
    const cutoff = maxZ - 0.04;
    let sy = 0, c = 0;
    for (let i = 0; i < pts.length; i += 3) {
      if (pts[i + 2] >= cutoff) { sy += pts[i + 1]; c++; }
    }
    return new THREE.Vector3(0, c > 0 ? sy / c : 2.54, maxZ + 0.03);
  };

  const avgZ = (pid) => {
    const st = partStats[pid];
    return st.count > 0 ? st.sumZ / st.count : 0;
  };
  const avgX = (pid, fb) => {
    const st = partStats[pid];
    return st.count > 0 ? st.sumX / st.count : fb;
  };

  // Exact Anatomical Joint Pivots in normalized [0..3.5] suit coordinates
  const pivots = {
    chest:    new THREE.Vector3(0, 2.38, avgZ("chest")),
    abs:      new THREE.Vector3(0, 1.72, avgZ("abs")),
    head:     new THREE.Vector3(0, 2.94, avgZ("head")),
    armR:     new THREE.Vector3(-(armSplitX + 0.07), 2.74, avgZ("armR")),
    armL:     new THREE.Vector3(+(armSplitX + 0.07), 2.74, avgZ("armL")),
    forearmR: new THREE.Vector3(avgX("forearmR", -0.58), 2.11, avgZ("forearmR")),
    forearmL: new THREE.Vector3(avgX("forearmL", 0.58), 2.11, avgZ("forearmL")),
    legR:     new THREE.Vector3(avgX("legR", -0.22), 1.54, avgZ("legR")),
    legL:     new THREE.Vector3(avgX("legL", 0.22), 1.54, avgZ("legL")),
    bootR:    new THREE.Vector3(avgX("bootR", -0.24), 0.82, avgZ("bootR")),
    bootL:    new THREE.Vector3(avgX("bootL", 0.24), 0.82, avgZ("bootL"))
  };

  // Create Hierarchical Articulated Rig Root (feet planted at y = 0 inside rigRoot)
  const rigRoot = new THREE.Group();
  const parts = {};
  const allMeshes = [];
  const allGeos = [];
  const allMats = new Set();

  // Mechanical Titanium Joint Actuator Material (fills inside joints cleanly when limbs move)
  const jointMetalMat = new THREE.MeshStandardMaterial({ color: 0x1A232D, metalness: 0.88, roughness: 0.34 });
  const jointRingMat = new THREE.MeshBasicMaterial({ color: 0x00E5FF, transparent: true, opacity: 0.55 });
  allMats.add(jointMetalMat);
  allMats.add(jointRingMat);

  const jointRadii = {
    head: 0.13,
    armR: 0.15,
    armL: 0.15,
    forearmR: 0.105,
    forearmL: 0.105,
    legR: 0.15,
    legL: 0.15,
    bootR: 0.11,
    bootL: 0.11
  };

  // First instantiate all 11 groups and build their local-space BufferGeometries
  Object.keys(PART_DEFS).forEach((pid) => {
    const def = PART_DEFS[pid];
    const piv = pivots[pid];
    const grp = new THREE.Group();
    grp.name = pid;

    buckets[pid].forEach((buf, mat) => {
      if (buf.pos.length === 0) return;
      const g = new THREE.BufferGeometry();
      const shifted = new Float32Array(buf.pos.length);
      for (let i = 0; i < buf.pos.length; i += 3) {
        shifted[i] = buf.pos[i] - piv.x;
        shifted[i + 1] = buf.pos[i + 1] - piv.y;
        shifted[i + 2] = buf.pos[i + 2] - piv.z;
      }
      g.setAttribute("position", new THREE.BufferAttribute(shifted, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(buf.norm), 3));
      if (buf.uv.length > 0) {
        g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(buf.uv), 2));
      }
      allGeos.push(g);
      allMats.add(mat);

      const mesh = new THREE.Mesh(g, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.partId = pid;
      mesh.userData.partLabel = def.label;
      grp.add(mesh);
      allMeshes.push(mesh);
    });

    // Insert dark titanium mechanical joint actuator inside moving sockets
    if (jointRadii[pid]) {
      const r = jointRadii[pid];
      const sphereGeo = new THREE.SphereGeometry(r, 16, 14);
      const ringGeo = new THREE.TorusGeometry(r * 0.92, 0.012, 8, 24);
      allGeos.push(sphereGeo, ringGeo);
      const cap = new THREE.Mesh(sphereGeo, jointMetalMat);
      const servoRing = new THREE.Mesh(ringGeo, jointRingMat);
      servoRing.rotation.x = Math.PI / 2;
      cap.userData.partId = pid;
      cap.userData.partLabel = def.label;
      grp.add(cap, servoRing);
    }

    parts[pid] = grp;
  });

  // Wire Parent-Child Skeleton Hierarchy & Store Home Transforms
  Object.keys(PART_DEFS).forEach((pid) => {
    const def = PART_DEFS[pid];
    const grp = parts[pid];
    const piv = pivots[pid];

    if (def.parent && parts[def.parent]) {
      const parentPiv = pivots[def.parent];
      grp.position.copy(piv.clone().sub(parentPiv));
      parts[def.parent].add(grp);
    } else {
      grp.position.copy(piv);
      rigRoot.add(grp);
    }

    grp.userData = {
      partId: pid,
      label: def.label,
      order: def.order,
      homePos: grp.position.clone(),
      homeRot: new THREE.Euler(0, 0, 0),
      flyOffset: new THREE.Vector3(...def.flyOffset),
      flyRot: new THREE.Euler(...def.flyRot),
      dissectVec: new THREE.Vector3(...def.dissect),
      manualPos: null,
      manualRot: null
    };
  });

  // Compute exact local emitter anchor coordinates for Beams & Thrusters
  const palmRWorld = getLowestCentroid(partStats.forearmR.lowPts, new THREE.Vector3(-0.68, 1.48, 0.06));
  const palmLWorld = getLowestCentroid(partStats.forearmL.lowPts, new THREE.Vector3(0.68, 1.48, 0.06));
  const reactorWorld = getChestReactorPoint();
  const soleRWorld = getLowestCentroid(partStats.bootR.lowPts, new THREE.Vector3(-0.26, 0.02, 0.02));
  const soleLWorld = getLowestCentroid(partStats.bootL.lowPts, new THREE.Vector3(0.26, 0.02, 0.02));

  const anchors = {
    palmR: palmRWorld.clone().sub(pivots.forearmR),
    palmL: palmLWorld.clone().sub(pivots.forearmL),
    reactor: reactorWorld.clone().sub(pivots.chest),
    soleR: soleRWorld.clone().sub(pivots.bootR),
    soleL: soleLWorld.clone().sub(pivots.bootL)
  };

  return {
    rigRoot,
    parts,
    allMeshes,
    anchors,
    isFbxMatte,
    dispose: () => {
      allGeos.forEach((g) => g.dispose());
      allMats.forEach((m) => m.dispose());
    }
  };
}
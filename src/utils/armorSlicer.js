import * as THREE from "three";

const PART_DEFS = {
  chest:    { label: "CHEST & ARC REACTOR",  order: 3, parent: null,    flyOffset: [0, 1.35, -1.5],  flyRot: [0.3, 0, 0],      dissect: [0, 0.1, 0.4] },
  abs:      { label: "ABDOMEN & PELVIS",     order: 2, parent: null,    flyOffset: [0, -0.5, -1.6],  flyRot: [-0.25, 0, 0],    dissect: [0, -0.05, -0.3] },
  head:     { label: "HELMET ASSEMBLY",      order: 6, parent: "chest", flyOffset: [0, 2.2, 0.55],   flyRot: [-0.4, 0.45, 0],  dissect: [0, 0.85, 0.12] },
  armR:     { label: "RIGHT SHOULDER & ARM", order: 4, parent: "chest", flyOffset: [-2.2, 1.0, 0.45],flyRot: [0.35, -0.5, 0.5],dissect: [-0.68, 0.18, 0.08] },
  armL:     { label: "LEFT SHOULDER & ARM",  order: 4, parent: "chest", flyOffset: [2.2, 1.0, 0.45], flyRot: [0.35, 0.5, -0.5],dissect: [0.68, 0.18, 0.08] },
  forearmR: { label: "RIGHT GAUNTLET",       order: 5, parent: "armR",  flyOffset: [-1.9, -0.4, 1.2],flyRot: [-0.5, -0.4, 0.3],dissect: [-0.5, -0.22, 0.25] },
  forearmL: { label: "LEFT GAUNTLET",        order: 5, parent: "armL",  flyOffset: [1.9, -0.4, 1.2], flyRot: [-0.5, 0.4, -0.3],dissect: [0.5, -0.22, 0.25] },
  legR:     { label: "RIGHT THIGH ARMOR",    order: 1, parent: "abs",   flyOffset: [-1.3, -1.2, 0.4],flyRot: [0.25, -0.25, 0.2],dissect: [-0.35, -0.28, 0.1] },
  legL:     { label: "LEFT THIGH ARMOR",     order: 1, parent: "abs",   flyOffset: [1.3, -1.2, 0.4], flyRot: [0.25, 0.25, -0.2],dissect: [0.35, -0.28, 0.1] },
  bootR:    { label: "RIGHT SHIN & BOOT",    order: 0, parent: "legR",  flyOffset: [-1.1, -1.8, 0.7],flyRot: [-0.4, 0, 0.2],   dissect: [-0.26, -0.48, 0.18] },
  bootL:    { label: "LEFT SHIN & BOOT",     order: 0, parent: "legL",  flyOffset: [1.1, -1.8, 0.7], flyRot: [-0.4, 0, -0.2],  dissect: [0.26, -0.48, 0.18] }
};

function sharpenTexture(tex, maxAnisotropy) {
  if (!tex) return;
  tex.anisotropy = Math.min(16, maxAnisotropy || 8);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
}

export function createRecoloredTexture(sourceTex, mode, maxAnisotropy) {
  if (!sourceTex || !sourceTex.image || (mode !== "gold42" && mode !== "stealth")) return sourceTex;
  try {
    const img = sourceTex.image;
    const w = img.width || img.naturalWidth;
    const h = img.height || img.naturalHeight;
    if (!w || !h) return sourceTex;

    // Preserve up to 2048px native resolution for razor-sharp panel lines
    const scale = Math.min(1, 2048 / Math.max(w, h));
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
    sharpenTexture(nextTex, maxAnisotropy);
    return nextTex;
  } catch {
    return sourceTex;
  }
}

function upgradeMaterial(m, fallbackTexture, tintMode, isFbxMatte, maxAnisotropy) {
  if (isFbxMatte) {
    const mapTex = (m && m.map) ? m.map : fallbackTexture;
    if (mapTex) {
      mapTex.colorSpace = THREE.SRGBColorSpace;
      sharpenTexture(mapTex, maxAnisotropy);
    }
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0xffffff),
      map: mapTex,
      metalness: 0.38,
      roughness: 0.32,
      clearcoat: 0.8,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.0,
      side: THREE.DoubleSide
    });
  }
  if (!m) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: fallbackTexture,
      metalness: 0.78,
      roughness: 0.24,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      side: THREE.DoubleSide
    });
  }
  const cloned = m.clone();
  if (!cloned.map && fallbackTexture) {
    cloned.map = fallbackTexture;
    cloned.color = new THREE.Color(0xffffff);
  }
  if (cloned.map) {
    if (tintMode === "gold42" || tintMode === "stealth") {
      cloned.map = createRecoloredTexture(cloned.map, tintMode, maxAnisotropy);
      cloned.color = new THREE.Color(0xffffff);
    } else {
      sharpenTexture(cloned.map, maxAnisotropy);
    }
  }
  if (cloned.normalMap) sharpenTexture(cloned.normalMap, maxAnisotropy);
  if (cloned.roughnessMap) sharpenTexture(cloned.roughnessMap, maxAnisotropy);
  if (cloned.metalnessMap) sharpenTexture(cloned.metalnessMap, maxAnisotropy);

  if (tintMode === "stealth") {
    if ("metalness" in cloned) cloned.metalness = 0.68;
    if ("roughness" in cloned) cloned.roughness = 0.38;
  } else {
    if ("metalness" in cloned) cloned.metalness = Math.max(cloned.metalness ?? 0.5, 0.78);
    if ("roughness" in cloned) cloned.roughness = Math.min(cloned.roughness ?? 0.42, 0.26);
  }
  if ("envMapIntensity" in cloned) cloned.envMapIntensity = 1.25;
  cloned.side = THREE.DoubleSide;
  cloned.needsUpdate = true;
  return cloned;
}

export function buildArticulatedArmor(rawObj, entry, maxAnisotropy = 16) {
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
    sharpenTexture(fallbackTexture, maxAnisotropy);
  }

  // Pass 1: Collect normalized geometries & auto-detect armpit gap
  const sourceChunks = [];
  const gapBins = new Int32Array(20);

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
    const upgradedMats = origMats.map((m) => upgradeMaterial(m, fallbackTexture, tintMode, isFbxMatte, maxAnisotropy));
    const groups = rawGeo.groups && rawGeo.groups.length > 0
      ? rawGeo.groups
      : [{ start: 0, count: pos.count, materialIndex: 0 }];

    sourceChunks.push({ geo: rawGeo, mats: upgradedMats, groups });
  });

  let bestBin = 8;
  let minCount = Infinity;
  for (let b = 4; b <= 13; b++) {
    if (gapBins[b] < minCount) {
      minCount = gapBins[b];
      bestBin = b;
    }
  }
  const armSplitX = 0.2 + (bestBin + 0.5) * 0.02;

  // Pass 2: Clean anatomical partitioning along natural armor seams
  const buckets = {};
  const partStats = {};
  Object.keys(PART_DEFS).forEach((k) => {
    buckets[k] = new Map();
    partStats[k] = {
      sumX: 0, sumY: 0, sumZ: 0, count: 0,
      lowPts: [], frontPts: []
    };
  });

  const classifyTriangle = (cx, cy) => {
    const h = cy / SUIT_H;
    const ax = Math.abs(cx);
    if (h > 0.852 && ax < 0.34) return "head";
    const shoulderCurve = armSplitX + Math.max(0, (h - 0.70) * 0.28);
    if (h > 0.38 && h <= 0.875 && ax > shoulderCurve) {
      const side = cx < 0 ? "R" : "L";
      return h < 0.615 ? "forearm" + side : "arm" + side;
    }
    if (h > 0.562) return "chest";
    if (h > 0.455) return "abs";
    const side = cx < 0 ? "R" : "L";
    return h < 0.252 ? "boot" + side : "leg" + side;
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
        st.sumX += cx; st.sumY += cy; st.sumZ += cz; st.count++;

        if (pid === "forearmR" || pid === "forearmL" || pid === "bootR" || pid === "bootL") {
          if (st.count % 2 === 0) st.lowPts.push(cx, cy, cz);
        } else if (pid === "chest" && Math.abs(cx) < 0.14 && cy > 2.36 && cy < 2.72 && cz > 0) {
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

  // Compute palm center (slightly above fingertip minY so thruster/repulsor starts FLUSH at palm!)
  const getHandPalmAnchor = (pts, fallback) => {
    if (!pts || pts.length < 3) return fallback.clone();
    let minY = Infinity;
    for (let i = 1; i < pts.length; i += 3) if (pts[i] < minY) minY = pts[i];
    const lo = minY + 0.08;
    const hi = minY + 0.24;
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (let i = 0; i < pts.length; i += 3) {
      if (pts[i + 1] >= lo && pts[i + 1] <= hi) {
        sx += pts[i]; sy += pts[i + 1]; sz += pts[i + 2]; c++;
      }
    }
    return c > 0 ? new THREE.Vector3(sx / c, minY + 0.14, sz / c) : fallback.clone();
  };

  // Compute boot sole center (flush with bottom of boot nozzle!)
  const getBootSoleAnchor = (pts, fallback) => {
    if (!pts || pts.length < 3) return fallback.clone();
    let minY = Infinity;
    for (let i = 1; i < pts.length; i += 3) if (pts[i] < minY) minY = pts[i];
    const hi = minY + 0.08;
    let sx = 0, sz = 0, c = 0;
    for (let i = 0; i < pts.length; i += 3) {
      if (pts[i + 1] <= hi) { sx += pts[i]; sz += pts[i + 2]; c++; }
    }
    return c > 0 ? new THREE.Vector3(sx / c, minY + 0.02, sz / c) : fallback.clone();
  };

  // Compute exact front chest Arc Reactor coordinate
  const getChestReactorPoint = () => {
    const pts = partStats.chest.frontPts;
    if (!pts || pts.length < 3) return new THREE.Vector3(0, 2.54, 0.34);
    let maxZ = -Infinity;
    for (let i = 2; i < pts.length; i += 3) if (pts[i] > maxZ) maxZ = pts[i];
    const cutoff = maxZ - 0.035;
    let sy = 0, c = 0;
    for (let i = 0; i < pts.length; i += 3) {
      if (pts[i + 2] >= cutoff) { sy += pts[i + 1]; c++; }
    }
    return new THREE.Vector3(0, c > 0 ? sy / c : 2.54, maxZ + 0.015);
  };

  const avgZ = (pid) => (partStats[pid].count > 0 ? partStats[pid].sumZ / partStats[pid].count : 0);
  const avgX = (pid, fb) => (partStats[pid].count > 0 ? partStats[pid].sumX / partStats[pid].count : fb);

  const pivots = {
    chest:    new THREE.Vector3(0, 2.38, avgZ("chest")),
    abs:      new THREE.Vector3(0, 1.74, avgZ("abs")),
    head:     new THREE.Vector3(0, 2.96, avgZ("head")),
    armR:     new THREE.Vector3(-(armSplitX + 0.06), 2.75, avgZ("armR")),
    armL:     new THREE.Vector3(+(armSplitX + 0.06), 2.75, avgZ("armL")),
    forearmR: new THREE.Vector3(avgX("forearmR", -0.58), 2.15, avgZ("forearmR")),
    forearmL: new THREE.Vector3(avgX("forearmL", 0.58), 2.15, avgZ("forearmL")),
    legR:     new THREE.Vector3(avgX("legR", -0.22), 1.58, avgZ("legR")),
    legL:     new THREE.Vector3(avgX("legL", 0.22), 1.58, avgZ("legL")),
    bootR:    new THREE.Vector3(avgX("bootR", -0.24), 0.88, avgZ("bootR")),
    bootL:    new THREE.Vector3(avgX("bootL", 0.24), 0.88, avgZ("bootL"))
  };

  const rigRoot = new THREE.Group();
  const parts = {};
  const allMeshes = [];
  const allGeos = [];
  const allMats = new Set();

  // Build all 11 armor groups cleanly — ZERO protruding spheres or cyan bands!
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

    parts[pid] = grp;
  });

  // Wire Skeleton Hierarchy & Store Home Transforms
  Object.keys(PART_DEFS).forEach((pid) => {
    const def = PART_DEFS[pid];
    const grp = parts[pid];
    const piv = pivots[pid];

    if (def.parent && parts[def.parent]) {
      grp.position.copy(piv.clone().sub(pivots[def.parent]));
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

  const palmRWorld = getHandPalmAnchor(partStats.forearmR.lowPts, new THREE.Vector3(-0.68, 1.56, 0.04));
  const palmLWorld = getHandPalmAnchor(partStats.forearmL.lowPts, new THREE.Vector3(0.68, 1.56, 0.04));
  const reactorWorld = getChestReactorPoint();
  const soleRWorld = getBootSoleAnchor(partStats.bootR.lowPts, new THREE.Vector3(-0.26, 0.02, 0.02));
  const soleLWorld = getBootSoleAnchor(partStats.bootL.lowPts, new THREE.Vector3(0.26, 0.02, 0.02));

  return {
    rigRoot,
    parts,
    allMeshes,
    anchors: {
      palmR: palmRWorld.clone().sub(pivots.forearmR),
      palmL: palmLWorld.clone().sub(pivots.forearmL),
      reactor: reactorWorld.clone().sub(pivots.chest),
      soleR: soleRWorld.clone().sub(pivots.bootR),
      soleL: soleLWorld.clone().sub(pivots.bootL)
    },
    isFbxMatte,
    dispose: () => {
      allGeos.forEach((g) => g.dispose());
      allMats.forEach((m) => m.dispose());
    }
  };
}
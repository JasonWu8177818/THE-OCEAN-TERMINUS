import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';
import {
  ISLAND_CENTER,
  WATERFALL_ANGLES,
  applyUnderwaterCaustics,
  getDistanceToTrack,
  getWaterfallNotchMask,
  sampleIslandGroundY,
} from './seabedAndTrack.js';

function seededRand(s) {
  const x = Math.sin(s * 91.3458 + 7.13) * 47453.5453;
  return x - Math.floor(x);
}

/**
 * 沿 3D 曲線漸細的自然彎曲樹幹/樹枝幾何體 (支援底部苔蘚漸層頂點色與 barkMap UV)
 */
function createTaperedBranchGeo(points, rStart, rEnd, tubularSegs = 16, radialSegs = 8, mossBaseY = null) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const cBark = new THREE.Color('#ffffff');
  const cMoss = new THREE.Color('#7ca362');
  const tmp = new THREE.Color();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.78));

    let mossBlend = 0.0;
    if (mossBaseY !== null) {
      mossBlend = 1.0 - THREE.MathUtils.smoothstep(pt.y - mossBaseY, -0.1, 1.45);
    }
    tmp.copy(cBark).lerp(cMoss, mossBlend * 0.75);

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();

      positions.push(pt.x + radius * normal.x, pt.y + radius * normal.y, pt.z + radius * normal.z);
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegs, u * 3.0);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = (radialSegs + 1) * i + j;
      const b = (radialSegs + 1) * (i + 1) + j;
      const c = (radialSegs + 1) * (i + 1) + (j + 1);
      const d = (radialSegs + 1) * i + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  return geo;
}

/**
 * 球面化法線的立體交叉葉/花簇單元幾何
 */
function createSpherizedClusterGeo(flattenY = 1.0, planeCount = 4) {
  const planes = [];
  for (let pIdx = 0; pIdx < planeCount; pIdx++) {
    // 1x1 單片幾何搭配球面化法線內插，AlphaTest 面數直接減少 75% 且視覺一致
    const p = new THREE.PlaneGeometry(1.0, 1.0, 1, 1);
    if (pIdx < 3) {
      p.rotateY((pIdx / 3) * Math.PI);
      p.rotateZ(pIdx === 1 ? 0.22 : pIdx === 2 ? -0.22 : 0);
    } else {
      p.rotateX(Math.PI / 2.35);
      p.rotateZ(0.35);
    }
    planes.push(p);
  }
  const merged = mergeGeometries(planes, false);
  merged.scale(1.0, flattenY, 1.0);
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.35, pos.getZ(i)).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  return merged;
}

// =========================================================================
// 依 ref_sea_rocks.jpg 打造 3 種正式雕塑級方塊柱狀玄武岩礁岩
// (1) 階梯柱狀玄武岩尖塔、(2) 多層階梯海蝕台階岩礁、(3) 天然海蝕石拱門
// =========================================================================
function makeBasaltBlock(w, h, d, tx, ty, tz, ry, seed, matColorFn) {
  const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const colors = new Float32Array(p.count * 3);
  const tmp = new THREE.Color();

  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const yn = (y + h * 0.5) / h;
    // 輕微自然切面斜角與頂部海蝕圓潤倒角
    const bevel = yn > 0.88 ? 0.90 : (yn < 0.12 ? 1.04 : 1.0);
    const jitterX = (seededRand(seed + i * 3.1) - 0.5) * 0.06 * w;
    const jitterZ = (seededRand(seed + i * 5.7) - 0.5) * 0.06 * d;
    x = x * bevel + jitterX;
    z = z * bevel + jitterZ;
    p.setXYZ(i, x, y, z);

    const wy = ty + y;
    // 依世界 Y 高度自動對齊 rockWaterlineMap 的潮間帶海苔藤壺區 (UV.y: 0=水下底, 0.35=潮間帶, 0.6~1.0=乾岩頂)
    const vMapped = THREE.MathUtils.clamp((wy + 0.85) / 2.25, 0.04, 0.98);
    if (yn > 0.95) {
      uv.setXY(i, (x + tx) * 0.35 + 0.5, 0.82 + (z * 0.12));
    } else {
      uv.setXY(i, uv.getX(i) * (w * 0.6 + 0.5), vMapped);
    }

    matColorFn(wy, yn, tmp);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  g.rotateY(ry);
  g.translate(tx, ty, tz);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

const _cWaterBase = new THREE.Color('#6a8a8e');
const _cMossBand = new THREE.Color('#8ec270');
const _cDryStone = new THREE.Color('#eee6d8');
function rockColorFn(wy, yn, out) {
  if (wy < -0.10) out.copy(_cWaterBase);
  else if (wy < 0.24) out.copy(_cMossBand);
  else out.copy(_cDryStone).multiplyScalar(0.88 + yn * 0.16);
}

/** (1) 階梯柱狀玄武岩尖塔 */
function createBasaltSpireClusterGeo(seed = 1) {
  const parts = [];
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seededRand(seed + i * 7) * 0.35;
    const isCore = i < 4;
    const dist = isCore ? seededRand(seed + i * 11) * 0.42 : 0.48 + seededRand(seed + i * 13) * 0.68;
    const w = (isCore ? 0.58 : 0.44) + seededRand(seed + i * 17) * 0.36;
    const d = (isCore ? 0.54 : 0.42) + seededRand(seed + i * 19) * 0.34;
    const h = isCore ? (1.85 + seededRand(seed + i * 23) * 0.95) : (0.75 + seededRand(seed + i * 29) * 1.15);
    parts.push(
      makeBasaltBlock(w, h, d, Math.cos(a) * dist, h * 0.5 - 0.58, Math.sin(a) * dist, a * 0.5, seed + i * 31, rockColorFn)
    );
  }
  return mergeGeometries(parts, false);
}

/** (2) 多層階梯海蝕台階岩礁 */
function createTerracedReefLedgeGeo(seed = 5) {
  const parts = [];
  const layers = [
    { n: 7, r: 1.05, h: 0.62, y: -0.32, w: 0.85 },
    { n: 6, r: 0.68, h: 0.72, y: 0.08, w: 0.78 },
    { n: 4, r: 0.36, h: 0.56, y: 0.48, w: 0.72 },
  ];
  layers.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const a = (i / L.n) * Math.PI * 2 + seededRand(seed + li * 37 + i * 9) * 0.4;
      const dist = L.r * (0.45 + seededRand(seed + li * 17 + i * 11) * 0.62);
      const w = L.w + seededRand(seed + i * 13 + li) * 0.42;
      const d = L.w * 0.86 + seededRand(seed + i * 19 + li) * 0.38;
      parts.push(
        makeBasaltBlock(w, L.h, d, Math.cos(a) * dist, L.y, Math.sin(a) * dist, a * 0.35 + seededRand(seed + i) * 0.5, seed + li * 50 + i * 7, rockColorFn)
      );
    }
  });
  return mergeGeometries(parts, false);
}

/** (3) 天然海蝕石拱門 */
function createSeaArchGeo(seed = 9) {
  const parts = [];
  // 左右兩側階梯橋腳
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const h = 1.6 + k * 0.62;
      const sx = side * (1.85 - k * 0.16);
      parts.push(
        makeBasaltBlock(1.05 + (3 - k) * 0.16, h, 1.32 - k * 0.08, sx, h * 0.5 - 0.55, (seededRand(seed + k * 7 + side) - 0.5) * 0.25, side * 0.12, seed + k * 13 + side * 20, rockColorFn)
      );
    }
  }
  // 拱頂交錯塊狀石樑
  const span = [
    [-1.15, 2.35, 1.15, 0.85, 1.02],
    [-0.38, 2.68, 1.08, 0.78, 1.08],
    [0.42, 2.62, 1.12, 0.82, 1.02],
    [1.18, 2.28, 1.12, 0.86, 1.0],
  ];
  span.forEach(([x, y, w, h, d], idx) => {
    parts.push(makeBasaltBlock(w, h, d, x, y, (idx % 2 - 0.5) * 0.14, idx * 0.09, seed + 120 + idx * 17, rockColorFn));
  });
  return mergeGeometries(parts, false);
}

/** 交叉灌木葉叢 */
function createLeafyBushGeo() {
  const planes = [];
  for (let i = 0; i < 6; i++) {
    const p = new THREE.PlaneGeometry(1.15, 0.92, 2, 2);
    const pos = p.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k), py = pos.getY(k);
      pos.setZ(k, -py * py * 0.25 + (0.25 - px * px * 0.3) * 0.22);
    }
    p.translate(0, 0.40, 0);
    p.rotateX(i % 2 === 0 ? -0.35 : 0.28);
    p.rotateY((i / 6) * Math.PI * 2);
    planes.push(p);
  }
  const merged = mergeGeometries(planes, false);
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.4, pos.getZ(i)).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  return merged;
}

/** 三面交叉彎曲草/芒草/野花卡片 */
function createCrossedClumpGeo(w = 0.72, h = 0.68, curve = 0.14) {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(w, h, 1, 2);
    const pos = p.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const py = pos.getY(k);
      pos.setZ(k, (py + h * 0.5) * curve);
    }
    p.translate(0, h * 0.5, 0);
    p.rotateY((i / 3) * Math.PI);
    planes.push(p);
  }
  return mergeGeometries(planes, false);
}

/**
 * 建構正式帶紋理、有立面的櫻花樹、方塊柱狀礁岩＋石拱門、多層次植被、精雕燈塔岩島與遠景浮空衛星島群
 */
export function buildFloraAndDistantVista({ textures, sharedUniforms, causticsStrengthUniform }) {
  const group = new THREE.Group();
  group.name = 'FloraAndDistantVista';
  const dummy = new THREE.Object3D();

  // =========================================================================
  // 共用正式自然紋理材質庫
  // =========================================================================
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.barkMap,
    bumpMap: textures.barkBumpMap,
    bumpScale: 0.09,
    color: '#d4a892',
    vertexColors: true,
    roughness: 0.85,
    metalness: 0.02,
  });
  enhanceAnimeMaterial(barkMat, sharedUniforms, { shadowTintStrength: 0.36 });

  const blossomMat = new THREE.MeshStandardMaterial({
    map: textures.blossomClusterMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.60,
  });
  enhanceAnimeMaterial(blossomMat, sharedUniforms, {
    shadowTintStrength: 0.18,
    rimMultiplier: 0.95,
    windSway: true,
    swayAmp: 0.075,
    swayFreq: 1.55,
    foliageSSS: true,
    sssColor: '#ffc0d8',
  });

  const pineNeedleMat = new THREE.MeshStandardMaterial({
    map: textures.pineNeedleMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  enhanceAnimeMaterial(pineNeedleMat, sharedUniforms, {
    shadowTintStrength: 0.30,
    rimMultiplier: 0.95,
    windSway: true,
    swayAmp: 0.05,
    swayFreq: 1.35,
    foliageSSS: true,
    sssColor: '#7fd67a',
  });

  const broadleafMat = new THREE.MeshStandardMaterial({
    map: textures.broadleafMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.66,
  });
  enhanceAnimeMaterial(broadleafMat, sharedUniforms, {
    shadowTintStrength: 0.28,
    rimMultiplier: 0.95,
    windSway: true,
    swayAmp: 0.06,
    swayFreq: 1.45,
    foliageSSS: true,
    sssColor: '#aceb7e',
  });

  const grassClumpMat = new THREE.MeshStandardMaterial({
    map: textures.coastalGrassMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.72,
  });
  enhanceAnimeMaterial(grassClumpMat, sharedUniforms, {
    shadowTintStrength: 0.26,
    windSway: true,
    swayAmp: 0.065,
    swayFreq: 2.1,
    foliageSSS: true,
    sssColor: '#bff28a',
  });

  const pampasMat = new THREE.MeshStandardMaterial({
    map: textures.pampasGrassMap,
    alphaTest: 0.30,
    side: THREE.DoubleSide,
    roughness: 0.68,
  });
  enhanceAnimeMaterial(pampasMat, sharedUniforms, {
    shadowTintStrength: 0.22,
    windSway: true,
    swayAmp: 0.11,
    swayFreq: 1.75,
    foliageSSS: true,
    sssColor: '#fff8e2',
  });

  const hydrangeaMat = new THREE.MeshStandardMaterial({
    map: textures.hydrangeaMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  enhanceAnimeMaterial(hydrangeaMat, sharedUniforms, {
    shadowTintStrength: 0.24,
    windSway: true,
    swayAmp: 0.045,
    swayFreq: 1.4,
    foliageSSS: true,
    sssColor: '#b5d8ff',
  });

  const wildflowerMat = new THREE.MeshStandardMaterial({
    map: textures.wildflowerClusterMap,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.62,
  });
  enhanceAnimeMaterial(wildflowerMat, sharedUniforms, {
    shadowTintStrength: 0.24,
    windSway: true,
    swayAmp: 0.065,
    swayFreq: 1.9,
    foliageSSS: true,
    sssColor: '#fff4bd',
  });

  const basaltRockMat = new THREE.MeshStandardMaterial({
    map: textures.rockWaterlineMap || textures.basaltRockMap,
    bumpMap: textures.basaltRockBumpMap,
    bumpScale: 0.16,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.04,
  });
  if (causticsStrengthUniform) {
    applyUnderwaterCaustics(basaltRockMat, sharedUniforms, causticsStrengthUniform, {
      shadowTintStrength: 0.38,
    });
  } else {
    enhanceAnimeMaterial(basaltRockMat, sharedUniforms, { shadowTintStrength: 0.38 });
  }

  const grassCapMat = new THREE.MeshStandardMaterial({
    map: textures.cliffGrassMap,
    bumpMap: textures.cliffGrassBumpMap,
    bumpScale: 0.06,
    color: '#9ad474',
    roughness: 0.82,
  });
  enhanceAnimeMaterial(grassCapMat, sharedUniforms, {
    shadowTintStrength: 0.26,
    foliageSSS: true,
    sssColor: '#c0f58e',
  });

  // =========================================================================
  // 1. 正式雕塑級方塊柱狀玄武岩礁岩系統 + 2 座天然海蝕石拱門
  // =========================================================================
  const spireGeo = createBasaltSpireClusterGeo(11);
  const ledgeGeo = createTerracedReefLedgeGeo(23);
  const archGeo = createSeaArchGeo(41);

  const rockPlacements = [
    // 前景軌道右側淺灘礁石群（依 ref_sea_rocks.jpg 升級為方塊柱狀與多層海蝕台階！）
    { x: 4.4, y: 0.05, z: 10.6, sx: 1.25, sy: 0.82, sz: 1.05, ry: 0.45, geo: ledgeGeo },
    { x: 6.1, y: 0.0, z: 9.2, sx: 0.88, sy: 0.72, sz: 0.78, ry: 1.85, geo: spireGeo },
    { x: 6.6, y: 0.14, z: 5.8, sx: 1.48, sy: 0.96, sz: 1.22, ry: 2.35, geo: ledgeGeo },
    { x: 4.8, y: -0.04, z: 4.0, sx: 0.65, sy: 0.54, sz: 0.58, ry: 0.92, geo: ledgeGeo },
    { x: -2.6, y: -0.04, z: 13.8, sx: 0.78, sy: 0.58, sz: 0.68, ry: 1.1, geo: spireGeo },
    { x: 4.4, y: -0.02, z: -8.0, sx: 0.96, sy: 0.68, sz: 0.82, ry: 0.3, geo: ledgeGeo },
    // 內海礁石中洲 (42, 16)
    { x: 42.0, y: 0.42, z: 16.0, sx: 3.8, sy: 1.35, sz: 3.2, ry: 0.2, geo: ledgeGeo },
    { x: 46.8, y: 0.20, z: 17.5, sx: 2.0, sy: 1.18, sz: 1.7, ry: 1.6, geo: spireGeo },
    { x: 37.6, y: 0.15, z: 14.2, sx: 1.85, sy: 1.02, sz: 1.65, ry: 2.8, geo: spireGeo },
    { x: 40.5, y: 0.02, z: 20.6, sx: 1.5, sy: 0.82, sz: 1.35, ry: 0.9, geo: ledgeGeo },
    // 2 座標誌性天然海蝕石拱門（避開環島軌道）
    { x: 25.0, y: 0.12, z: -26.5, sx: 1.75, sy: 1.55, sz: 1.55, ry: 0.65, geo: archGeo },
    { x: 76.5, y: 0.18, z: 20.5, sx: 1.85, sy: 1.65, sz: 1.65, ry: -0.82, geo: archGeo },
  ];

  // 3 處飛瀑溢流口兩側的階梯柱狀玄武岩尖塔
  WATERFALL_ANGLES.forEach((wa, wIdx) => {
    for (const side of [-1, 1]) {
      const a = wa + side * 0.115;
      const r = 64.5;
      rockPlacements.push({
        x: ISLAND_CENTER.x + Math.cos(a) * r,
        y: 0.62,
        z: ISLAND_CENTER.z + Math.sin(a) * r,
        sx: 2.8 + seededRand(wIdx * 11 + side) * 1.2,
        sy: 1.85 + seededRand(wIdx * 17 + side) * 0.9,
        sz: 2.4 + seededRand(wIdx * 23 + side) * 1.1,
        ry: a + side * 0.4,
        geo: side > 0 ? spireGeo : ledgeGeo,
      });
    }
  });

  for (const r of rockPlacements) {
    if (getDistanceToTrack(r.x, r.z) < 2.8) continue;
    const m = new THREE.Mesh(r.geo, basaltRockMat);
    m.position.set(r.x, r.y, r.z);
    m.rotation.y = r.ry;
    m.scale.set(r.sx, r.sy, r.sz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // =========================================================================
  // 2. 正式立面多樹種樹木系統（精雕櫻花樹 + 日式海濱黑松 + 海岸常綠闊葉樹）
  // =========================================================================
  const branchGeos = [];
  const sakuraBalls = [];
  const pinePads = [];
  const broadleafBalls = [];

  function addButtressRoots(basePos, trunkR, seed, rootCount = 4, mossBaseY = null) {
    for (let k = 0; k < rootCount; k++) {
      const ang = (k / rootCount) * Math.PI * 2 + seededRand(seed + k * 7) * 0.45;
      const rStart = basePos.clone().add(new THREE.Vector3(0, trunkR * (1.8 + seededRand(seed + k) * 0.8), 0));
      const rMid = basePos.clone().add(new THREE.Vector3(Math.cos(ang) * trunkR * 1.75, trunkR * 0.45, Math.sin(ang) * trunkR * 1.75));
      const rEnd = basePos.clone().add(new THREE.Vector3(Math.cos(ang) * trunkR * (3.1 + seededRand(seed + k * 3) * 0.9), -0.34, Math.sin(ang) * trunkR * (3.1 + seededRand(seed + k * 3) * 0.9)));
      branchGeos.push(createTaperedBranchGeo([rStart, rMid, rEnd], trunkR * 0.46, trunkR * 0.14, 7, 6, mossBaseY));
    }
  }

  // (a) 櫻花樹林 (7 株：7 條粗壯苔蘚抓地根盤 + 蒼勁多級三級細枝 + 3 段粉白層次花團)
  const sakuraSpecs = [
    { base: new THREE.Vector3(-9.6, 1.2, 15.5), lean: new THREE.Vector3(2.6, 5.2, -1.6), trunkR: 0.44, scale: 1.18, seed: 11 },
    { base: new THREE.Vector3(-8.8, 1.45, -1.8), lean: new THREE.Vector3(3.2, 5.8, 0.6), trunkR: 0.48, scale: 1.25, seed: 29 },
    { base: new THREE.Vector3(-8.6, 1.35, -11.2), lean: new THREE.Vector3(3.1, 5.1, 1.2), trunkR: 0.40, scale: 1.08, seed: 47 },
    { base: new THREE.Vector3(-9.2, 1.1, -19.5), lean: new THREE.Vector3(2.6, 4.6, 1.5), trunkR: 0.36, scale: 0.95, seed: 73 },
    { base: new THREE.Vector3(-14.2, sampleIslandGroundY(-14.2, -3.2) - 0.15, -3.2), lean: new THREE.Vector3(1.8, 4.9, -1.4), trunkR: 0.38, scale: 1.05, seed: 101 },
    { base: new THREE.Vector3(-14.6, sampleIslandGroundY(-14.6, -12.2) - 0.15, -12.2), lean: new THREE.Vector3(2.1, 5.2, 1.5), trunkR: 0.40, scale: 1.12, seed: 131 },
    { base: new THREE.Vector3(-16.2, sampleIslandGroundY(-16.2, 9.8) - 0.15, 9.8), lean: new THREE.Vector3(2.4, 4.8, -1.2), trunkR: 0.36, scale: 1.0, seed: 157 },
  ];

  for (const spec of sakuraSpecs) {
    const p0 = spec.base.clone();
    const p1 = p0.clone().add(new THREE.Vector3(spec.lean.x * 0.28, spec.lean.y * 0.38, spec.lean.z * 0.25));
    const p2 = p0.clone().add(new THREE.Vector3(spec.lean.x * 0.68, spec.lean.y * 0.74, spec.lean.z * 0.62));
    const p3 = p0.clone().add(spec.lean);
    branchGeos.push(createTaperedBranchGeo([p0, p1, p2, p3], spec.trunkR, spec.trunkR * 0.26, 16, 8, p0.y));
    addButtressRoots(p0, spec.trunkR, spec.seed, 7, p0.y);

    for (let b = 0; b < 6; b++) {
      const s = spec.seed * 17 + b * 31;
      const origin = p0.clone().lerp(p3, 0.42 + (b / 6) * 0.48);
      const ang = (b / 6) * Math.PI * 2 + seededRand(s) * 0.6;
      const spread = (1.8 + seededRand(s + 1) * 1.4) * spec.scale;
      const lift = (1.1 + seededRand(s + 2) * 1.2) * spec.scale;
      const bx = Math.cos(ang) * spread + 0.52 * spec.scale;
      const bz = Math.sin(ang) * spread * 1.12;
      const mid = origin.clone().add(new THREE.Vector3(bx * 0.52, lift * 0.65, bz * 0.52));
      const tip = origin.clone().add(new THREE.Vector3(bx, lift, bz));
      branchGeos.push(createTaperedBranchGeo([origin, mid, tip], spec.trunkR * 0.30, spec.trunkR * 0.06, 10, 6));
      sakuraBalls.push({ pos: mid.clone().add(new THREE.Vector3(0, 0.35, 0)), r: 1.22 * spec.scale });
      sakuraBalls.push({ pos: tip.clone(), r: 1.50 * spec.scale });

      for (let sub = -1; sub <= 1; sub += 2) {
        const subTip = tip.clone().add(new THREE.Vector3(
          (0.6 + seededRand(s + sub * 7) * 0.5) * sub * 0.6 + 0.25,
          0.35 + seededRand(s + sub * 9) * 0.4,
          sub * (0.7 + seededRand(s + sub * 11) * 0.5)
        ));
        branchGeos.push(createTaperedBranchGeo([tip, subTip], spec.trunkR * 0.08, 0.02, 5, 5));
        sakuraBalls.push({ pos: subTip, r: 1.22 * spec.scale });

        // 三級蒼勁細枝（於花團縫隙間自然若隱若現）
        const twigTip = subTip.clone().add(new THREE.Vector3(0.32 * sub, 0.28, (seededRand(s + sub * 13) - 0.5) * 0.65));
        branchGeos.push(createTaperedBranchGeo([subTip, twigTip], 0.032, 0.012, 4, 4));
      }
    }
    sakuraBalls.push({ pos: p3.clone().add(new THREE.Vector3(0, 0.4, 0)), r: 1.68 * spec.scale });
  }

  // (b) 日式海濱黑松林 (14 株)
  function addJapaneseBlackPine(x, y, z, scale, seed, leanDirX = 0.8, leanDirZ = 0.2) {
    const p0 = new THREE.Vector3(x, y - 0.15, z);
    const h = 5.4 * scale;
    const p1 = p0.clone().add(new THREE.Vector3(leanDirX * 0.9 * scale, h * 0.32, leanDirZ * 0.7 * scale));
    const p2 = p0.clone().add(new THREE.Vector3(-leanDirX * 0.55 * scale, h * 0.68, leanDirZ * 1.1 * scale));
    const p3 = p0.clone().add(new THREE.Vector3(leanDirX * 0.45 * scale, h, -leanDirZ * 0.3 * scale));
    const trunkR = 0.30 * scale;

    branchGeos.push(createTaperedBranchGeo([p0, p1, p2, p3], trunkR, trunkR * 0.22, 14, 7, p0.y));
    addButtressRoots(p0, trunkR, seed, 5, p0.y);

    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const u = 0.42 + (t / (tiers - 1)) * 0.52;
      const origin = p0.clone().lerp(p3, u);
      const ang = t * 2.15 + seededRand(seed + t * 13) * 0.8;
      const len = THREE.MathUtils.lerp(2.7, 1.35, t / (tiers - 1)) * scale;
      const bx = Math.cos(ang) * len;
      const bz = Math.sin(ang) * len;
      const mid = origin.clone().add(new THREE.Vector3(bx * 0.55, 0.18 * scale, bz * 0.55));
      const tip = origin.clone().add(new THREE.Vector3(bx, -0.08 * scale + (t === tiers - 1 ? 0.45 * scale : 0), bz));

      branchGeos.push(createTaperedBranchGeo([origin, mid, tip], trunkR * 0.32, 0.045 * scale, 8, 5));
      pinePads.push({ pos: tip.clone().add(new THREE.Vector3(0, 0.15 * scale, 0)), r: THREE.MathUtils.lerp(1.45, 0.95, t / (tiers - 1)) * scale });
      pinePads.push({ pos: mid.clone().add(new THREE.Vector3(0, 0.28 * scale, 0)), r: THREE.MathUtils.lerp(1.05, 0.72, t / (tiers - 1)) * scale });
    }
    pinePads.push({ pos: p3.clone().add(new THREE.Vector3(0, 0.25 * scale, 0)), r: 1.28 * scale });
  }

  addJapaneseBlackPine(41.8, 1.35, 15.6, 1.12, 201, 0.9, -0.5);
  addJapaneseBlackPine(43.8, 1.10, 17.0, 0.82, 209, -0.6, 0.7);
  addJapaneseBlackPine(61.6, 2.75, -24.0, 1.05, 221, -0.8, 0.5);
  addJapaneseBlackPine(70.5, 2.55, -31.8, 0.88, 229, 0.7, -0.6);

  const rimPineAngles = [-1.45, -1.12, -0.18, 0.12, 0.42, 1.18, 1.56, 1.88, 2.68, -2.18];
  rimPineAngles.forEach((a, idx) => {
    if (getWaterfallNotchMask(a) > 0.15) return;
    const r = 65.8 + (idx % 2) * 1.4;
    const px = ISLAND_CENTER.x + Math.cos(a) * r;
    const pz = ISLAND_CENTER.z + Math.sin(a) * r;
    const py = sampleIslandGroundY(px, pz);
    if (py > 0.6) {
      addJapaneseBlackPine(px, py, pz, 0.95 + seededRand(300 + idx) * 0.42, 310 + idx * 11, -Math.cos(a) * 0.7, -Math.sin(a) * 0.7);
    }
  });

  // (c) 海岸常綠闊葉樹 (10 株)
  function addBroadleafTree(x, y, z, scale, seed) {
    const p0 = new THREE.Vector3(x, y - 0.15, z);
    const h = 4.6 * scale;
    const p1 = p0.clone().add(new THREE.Vector3((seededRand(seed) - 0.5) * 0.5, h * 0.45, (seededRand(seed + 1) - 0.5) * 0.5));
    const p2 = p0.clone().add(new THREE.Vector3((seededRand(seed + 2) - 0.5) * 0.8, h, (seededRand(seed + 3) - 0.5) * 0.8));
    const trunkR = 0.28 * scale;
    branchGeos.push(createTaperedBranchGeo([p0, p1, p2], trunkR, trunkR * 0.24, 10, 7, p0.y));

    for (let b = 0; b < 5; b++) {
      const ang = (b / 5) * Math.PI * 2 + seededRand(seed + b * 17) * 0.6;
      const origin = p0.clone().lerp(p2, 0.48 + (b / 5) * 0.42);
      const len = (1.6 + seededRand(seed + b * 23) * 0.9) * scale;
      const tip = origin.clone().add(new THREE.Vector3(Math.cos(ang) * len, (0.9 + seededRand(seed + b * 29) * 0.7) * scale, Math.sin(ang) * len));
      branchGeos.push(createTaperedBranchGeo([origin, tip], trunkR * 0.30, 0.04 * scale, 6, 5));
      broadleafBalls.push({ pos: tip, r: 1.45 * scale });
    }
    broadleafBalls.push({ pos: p2.clone().add(new THREE.Vector3(0, 0.45 * scale, 0)), r: 1.65 * scale });
  }

  const broadleafCoords = [
    [-19.2, -16.0, 1.15], [-19.6, -6.2, 1.25], [-19.0, 4.5, 1.10],
    [-16.8, 14.5, 0.95], [-14.2, -21.0, 1.05],
    [ISLAND_CENTER.x + Math.cos(-0.92) * 66.2, ISLAND_CENTER.z + Math.sin(-0.92) * 66.2, 1.12],
    [ISLAND_CENTER.x + Math.cos(0.28) * 66.4, ISLAND_CENTER.z + Math.sin(0.28) * 66.4, 1.08],
    [ISLAND_CENTER.x + Math.cos(1.38) * 66.0, ISLAND_CENTER.z + Math.sin(1.38) * 66.0, 1.18],
    [ISLAND_CENTER.x + Math.cos(2.52) * 65.8, ISLAND_CENTER.z + Math.sin(2.52) * 65.8, 1.05],
    [ISLAND_CENTER.x + Math.cos(-1.75) * 66.2, ISLAND_CENTER.z + Math.sin(-1.75) * 66.2, 1.12],
  ];
  broadleafCoords.forEach(([bx, bz, sc], idx) => {
    const by = sampleIslandGroundY(bx, bz);
    if (by > 0.5) addBroadleafTree(bx, by, bz, sc, 450 + idx * 19);
  });

  const mergedTrunks = mergeGeometries(branchGeos, false);
  const trunksMesh = new THREE.Mesh(mergedTrunks, barkMat);
  trunksMesh.castShadow = true;
  trunksMesh.receiveShadow = true;
  group.add(trunksMesh);

  function populateCanopy(balls, clusterGeo, material, perBall, flatY, palette) {
    const total = balls.length * perBall;
    const inst = new THREE.InstancedMesh(clusterGeo, material, total);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const cLow = new THREE.Color(palette[0]);
    const cMid = new THREE.Color(palette[1]);
    const cHigh = new THREE.Color(palette[2]);
    const tmp = new THREE.Color();

    let idx = 0;
    balls.forEach((ball, bIdx) => {
      for (let k = 0; k < perBall; k++) {
        const s = bIdx * 131 + k * 17;
        const theta = seededRand(s + 1) * Math.PI * 2;
        const phi = Math.acos(2 * seededRand(s + 2) - 1);
        const rad = ball.r * (0.35 + 0.65 * Math.pow(seededRand(s + 3), 0.45));
        const ox = rad * Math.sin(phi) * Math.cos(theta);
        const oy = rad * Math.cos(phi) * flatY;
        const oz = rad * Math.sin(phi) * Math.sin(theta);

        dummy.position.set(ball.pos.x + ox, ball.pos.y + oy, ball.pos.z + oz);
        dummy.rotation.set(
          (seededRand(s + 4) - 0.5) * (flatY < 0.55 ? 0.45 : Math.PI),
          seededRand(s + 5) * Math.PI * 2,
          (seededRand(s + 6) - 0.5) * (flatY < 0.55 ? 0.45 : Math.PI)
        );
        const sc = (0.62 + seededRand(s + 7) * 0.50) * (ball.r * 0.66);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);

        const hNorm = THREE.MathUtils.clamp((oy / (ball.r * flatY)) * 0.5 + 0.5, 0, 1);
        tmp.copy(cLow).lerp(cMid, THREE.MathUtils.clamp(hNorm * 1.35, 0, 1));
        if (hNorm > 0.55) tmp.lerp(cHigh, (hNorm - 0.55) * 1.8);
        inst.setColorAt(idx, tmp);
        idx++;
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.instanceColor.needsUpdate = true;
    group.add(inst);
  }

  populateCanopy(sakuraBalls, createSpherizedClusterGeo(0.95, 4), blossomMat, 30, 0.74, ['#f2a8c6', '#ffdbe9', '#fff8fb']);
  populateCanopy(pinePads, createSpherizedClusterGeo(0.50, 4), pineNeedleMat, 30, 0.36, ['#4e9c58', '#78cc6e', '#b4eb90']);
  populateCanopy(broadleafBalls, createSpherizedClusterGeo(0.88, 4), broadleafMat, 26, 0.68, ['#4d9c54', '#72c264', '#b4e884']);

  // =========================================================================
  // 3. 正式立面植被：灌木叢 + 粉藍繡球花 + 銀白芒草 + 波斯菊／雛菊野花 + 海濱細草
  // =========================================================================
  const bushGeo = createLeafyBushGeo();
  const bushSpots = [];
  for (let i = 0; i < 64; i++) {
    const bz = THREE.MathUtils.lerp(15.5, -24.0, i / 63) + (seededRand(i * 5) - 0.5) * 1.4;
    const bx = -7.3 - seededRand(i * 11) * 10.5;
    if (Math.abs(bz + 7.5) < 1.6 && bx > -17.5) continue;
    const by = sampleIslandGroundY(bx, bz);
    if (by > 0.7) bushSpots.push({ x: bx, y: by - 0.08, z: bz, s: 0.55 + seededRand(i * 13) * 0.65 });
  }
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2 + (seededRand(i * 7) - 0.5) * 0.08;
    if (getWaterfallNotchMask(a) > 0.12) continue;
    const r = 63.8 + seededRand(i * 17) * 4.8;
    const bx = ISLAND_CENTER.x + Math.cos(a) * r;
    const bz = ISLAND_CENTER.z + Math.sin(a) * r;
    const by = sampleIslandGroundY(bx, bz);
    if (by > 0.65) bushSpots.push({ x: bx, y: by - 0.08, z: bz, s: 0.72 + seededRand(i * 19) * 0.85 });
  }
  const bushInst = new THREE.InstancedMesh(bushGeo, broadleafMat, bushSpots.length);
  bushInst.castShadow = false;
  bushInst.receiveShadow = true;
  bushSpots.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.rotation.set(0, seededRand(i * 29) * Math.PI * 2, 0);
    dummy.scale.set(b.s * 1.15, b.s * 0.92, b.s * 1.15);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    bushInst.setColorAt(i, new THREE.Color(['#92cf82', '#a8de92', '#d2f0a8', '#82bd78'][i % 4]));
  });
  bushInst.instanceMatrix.needsUpdate = true;
  bushInst.instanceColor.needsUpdate = true;
  group.add(bushInst);

  // 粉藍繡球花叢 (Ajisai, ~55 叢：車站圍牆、石燈籠、鳥居參道、燈塔島)
  const hydGeo = createCrossedClumpGeo(1.08, 0.92, 0.12);
  const hydSpots = [
    [-8.6, 8.8], [-8.8, 10.6], [-8.8, -4.4], [-9.2, -10.6],
    [-11.4, -5.8], [-11.4, -9.2], [-14.4, -5.6], [-14.4, -9.4],
    [-8.9, -14.2], [-9.2, -16.8], [-10.8, 4.2], [-12.6, 8.8],
    [63.2, -26.2], [68.4, -26.0], [64.0, -30.4],
  ];
  for (let i = 0; i < 40; i++) {
    const bz = THREE.MathUtils.lerp(13.8, -21.0, seededRand(700 + i * 7));
    const bx = -7.6 - seededRand(720 + i * 11) * 9.5;
    if (Math.abs(bz + 7.5) < 1.6 && bx > -17.5) continue;
    hydSpots.push([bx, bz]);
  }
  const hydInst = new THREE.InstancedMesh(hydGeo, hydrangeaMat, hydSpots.length);
  hydInst.castShadow = false;
  hydInst.receiveShadow = true;
  hydSpots.forEach(([hx, hz], i) => {
    const hy = hx > 50 ? 2.48 : Math.max(0.75, sampleIslandGroundY(hx, hz) - 0.05);
    dummy.position.set(hx, hy, hz);
    dummy.rotation.set(0, seededRand(i * 41) * Math.PI * 2, 0);
    dummy.scale.setScalar(0.85 + seededRand(i * 43) * 0.45);
    dummy.updateMatrix();
    hydInst.setMatrixAt(i, dummy.matrix);
  });
  hydInst.instanceMatrix.needsUpdate = true;
  group.add(hydInst);

  // 銀白海濱芒草叢 (pampasGrassMap, ~140 叢)
  const pampasGeo = createCrossedClumpGeo(1.05, 1.48, 0.22);
  const pampasSpots = [];
  for (let i = 0; i < 95; i++) {
    const a = seededRand(810 + i * 13) * Math.PI * 2;
    if (getWaterfallNotchMask(a) > 0.08 && getWaterfallNotchMask(a) < 0.7) continue;
    const r = 63.6 + seededRand(830 + i * 17) * 5.2;
    const px = ISLAND_CENTER.x + Math.cos(a) * r;
    const pz = ISLAND_CENTER.z + Math.sin(a) * r;
    const py = sampleIslandGroundY(px, pz);
    if (py > 0.65) pampasSpots.push({ x: px, y: py - 0.06, z: pz, s: 0.78 + seededRand(i * 19) * 0.55 });
  }
  for (let i = 0; i < 45; i++) {
    const pz = THREE.MathUtils.lerp(15.0, -22.5, seededRand(850 + i * 7));
    const px = -12.0 - seededRand(870 + i * 11) * 7.8;
    const py = sampleIslandGroundY(px, pz);
    if (py > 0.9) pampasSpots.push({ x: px, y: py - 0.06, z: pz, s: 0.75 + seededRand(i * 23) * 0.45 });
  }
  const pampasInst = new THREE.InstancedMesh(pampasGeo, pampasMat, pampasSpots.length);
  pampasInst.receiveShadow = true;
  pampasSpots.forEach((p, i) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0, seededRand(i * 29) * Math.PI * 2, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    pampasInst.setMatrixAt(i, dummy.matrix);
  });
  pampasInst.instanceMatrix.needsUpdate = true;
  group.add(pampasInst);

  // 白波斯菊／金黃雛菊野花叢 (wildflowerClusterMap, ~220 叢) + 海濱細草 (~240 叢)
  const wfGeo = createCrossedClumpGeo(0.84, 0.78, 0.16);
  const wfSpots = [];
  for (let i = 0; i < 120; i++) {
    const gz = THREE.MathUtils.lerp(16.0, -24.5, seededRand(910 + i * 19));
    const gx = -7.0 - seededRand(930 + i * 23) * 12.2;
    if (Math.abs(gz + 7.5) < 1.3 && gx > -17.5) continue;
    const gy = sampleIslandGroundY(gx, gz);
    if (gy > 0.6) wfSpots.push({ x: gx, y: gy - 0.04, z: gz, s: 0.78 + seededRand(i * 31) * 0.62 });
  }
  for (let i = 0; i < 100; i++) {
    const a = seededRand(950 + i * 37) * Math.PI * 2;
    if (getWaterfallNotchMask(a) > 0.12) continue;
    const r = 63.2 + seededRand(970 + i * 41) * 5.6;
    const gx = ISLAND_CENTER.x + Math.cos(a) * r;
    const gz = ISLAND_CENTER.z + Math.sin(a) * r;
    const gy = sampleIslandGroundY(gx, gz);
    if (gy > 0.65) wfSpots.push({ x: gx, y: gy - 0.04, z: gz, s: 0.88 + seededRand(i * 43) * 0.72 });
  }
  const wfInst = new THREE.InstancedMesh(wfGeo, wildflowerMat, wfSpots.length);
  wfInst.receiveShadow = true;
  wfSpots.forEach((w, i) => {
    dummy.position.set(w.x, w.y, w.z);
    dummy.rotation.set(0, seededRand(i * 53) * Math.PI * 2, 0);
    dummy.scale.setScalar(w.s);
    dummy.updateMatrix();
    wfInst.setMatrixAt(i, dummy.matrix);
  });
  wfInst.instanceMatrix.needsUpdate = true;
  group.add(wfInst);

  const grassGeo = createCrossedClumpGeo(0.72, 0.64, 0.14);
  const grassSpots = [];
  for (let i = 0; i < 240; i++) {
    const isWest = i < 120;
    const gx = isWest ? -7.0 - seededRand(i * 23) * 12.2 : ISLAND_CENTER.x + Math.cos(seededRand(i * 37) * Math.PI * 2) * (63.2 + seededRand(i * 41) * 5.8);
    const gz = isWest ? THREE.MathUtils.lerp(16.0, -24.5, seededRand(i * 19)) : ISLAND_CENTER.z + Math.sin(seededRand(i * 37) * Math.PI * 2) * (63.2 + seededRand(i * 41) * 5.8);
    if (isWest && Math.abs(gz + 7.5) < 1.3 && gx > -17.5) continue;
    const gy = sampleIslandGroundY(gx, gz);
    if (gy > 0.6) grassSpots.push({ x: gx, y: gy - 0.04, z: gz, s: 0.75 + seededRand(i * 31) * 0.72 });
  }
  const grassInst = new THREE.InstancedMesh(grassGeo, grassClumpMat, grassSpots.length);
  grassInst.receiveShadow = true;
  grassSpots.forEach((g, i) => {
    dummy.position.set(g.x, g.y, g.z);
    dummy.rotation.set(0, seededRand(i * 59) * Math.PI * 2, 0);
    dummy.scale.setScalar(g.s);
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  });
  grassInst.instanceMatrix.needsUpdate = true;
  group.add(grassInst);

  // =========================================================================
  // 4. 依 ref_lighthouse.jpg 全面精雕內海東北側紅白海岸燈塔岩島 (66, 0, -28)
  // =========================================================================
  const lighthouseGroup = new THREE.Group();
  lighthouseGroup.position.set(66.0, 0.0, -28.0);
  group.add(lighthouseGroup);

  // 方塊切面海蝕岩島基座
  const islandCore = new THREE.Mesh(ledgeGeo, basaltRockMat);
  islandCore.position.y = 0.85;
  islandCore.scale.set(6.2, 2.55, 5.4);
  islandCore.castShadow = true;
  islandCore.receiveShadow = true;
  lighthouseGroup.add(islandCore);

  for (let r = 0; r < 6; r++) {
    const ang = (r / 6) * Math.PI * 2 + 0.35;
    const sub = new THREE.Mesh(r % 2 === 0 ? spireGeo : ledgeGeo, basaltRockMat);
    sub.position.set(Math.cos(ang) * 7.8, 0.18, Math.sin(ang) * 6.5);
    sub.scale.set(1.8 + (r % 2) * 0.55, 1.05 + (r % 3) * 0.22, 1.6);
    sub.rotation.y = ang;
    sub.castShadow = true;
    sub.receiveShadow = true;
    lighthouseGroup.add(sub);
  }

  const lhGrassCap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.4, 0.45, 14), grassCapMat);
  lhGrassCap.scale.set(1.16, 1.0, 0.96);
  lhGrassCap.position.y = 2.42;
  lhGrassCap.receiveShadow = true;
  lighthouseGroup.add(lhGrassCap);

  // 14 階蜿蜒向上的切石階梯小徑（從西南岸邊直通燈塔入口門廊）
  const stepStoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.03,
    color: '#d8d2c4',
    roughness: 0.82,
  });
  enhanceAnimeMaterial(stepStoneMat, sharedUniforms);
  for (let s = 0; s < 14; s++) {
    const u = s / 13;
    const sx = THREE.MathUtils.lerp(-5.6, -2.55, u);
    const sz = THREE.MathUtils.lerp(6.8, 1.85, u) + Math.sin(u * Math.PI) * 1.1;
    const sy = THREE.MathUtils.lerp(0.18, 2.58, u);
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 0.58), stepStoneMat);
    step.position.set(sx, sy, sz);
    step.rotation.y = -0.58 + u * 0.35;
    step.castShadow = true;
    step.receiveShadow = true;
    lighthouseGroup.add(step);
  }

  // 燈塔精雕材質
  const lhWhiteMat = new THREE.MeshStandardMaterial({ color: '#f7f4ec', map: textures.stoneMap, roughness: 0.62 });
  const lhRedMat = new THREE.MeshStandardMaterial({ color: '#d44c3e', roughness: 0.50 });
  const lhDarkMat = new THREE.MeshStandardMaterial({ color: '#2b353c', roughness: 0.42, metalness: 0.62 });
  const lhBrassMat = new THREE.MeshStandardMaterial({ color: '#dfb35e', roughness: 0.28, metalness: 0.85 });
  const lhTimberMat = new THREE.MeshStandardMaterial({ map: textures.woodMap, color: '#7a5236', roughness: 0.72 });
  const lhRoofMat = new THREE.MeshStandardMaterial({ map: textures.roofMap, color: '#a8b8c8', roughness: 0.5 });
  enhanceAnimeMaterial(lhWhiteMat, sharedUniforms);
  enhanceAnimeMaterial(lhRedMat, sharedUniforms);
  enhanceAnimeMaterial(lhDarkMat, sharedUniforms);

  const lhTower = new THREE.Group();
  lhTower.position.y = 2.60;
  lighthouseGroup.add(lhTower);

  // 兩層粗石砌塔基
  const plinth1 = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.58, 0.55, 20), stepStoneMat);
  plinth1.position.y = 0.27;
  const plinth2 = new THREE.Mesh(new THREE.CylinderGeometry(2.28, 2.38, 0.48, 20), stepStoneMat);
  plinth2.position.y = 0.76;
  lhTower.add(plinth1, plinth2);

  // 外凸石造入口門廊 (Vestibule) — 面向西南石階
  const vest = new THREE.Group();
  vest.position.set(-1.35, 0.0, 2.05);
  vest.rotation.y = -0.58;
  const vWall = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.2, 1.55), stepStoneMat);
  vWall.position.y = 1.1;
  const vRoofL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 1.78), lhRoofMat);
  vRoofL.position.set(-0.42, 2.36, 0);
  vRoofL.rotation.z = 0.48;
  const vRoofR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 1.78), lhRoofMat);
  vRoofR.position.set(0.42, 2.36, 0);
  vRoofR.rotation.z = -0.48;
  const vDoor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.55, 0.08), lhTimberMat);
  vDoor.position.set(0, 0.80, 0.76);
  const vDoorArch = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 12).rotateX(Math.PI / 2), lhTimberMat);
  vDoorArch.position.set(0, 1.56, 0.76);
  const vKnob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), lhBrassMat);
  vKnob.position.set(0.24, 0.88, 0.82);
  vest.add(vWall, vRoofL, vRoofR, vDoor, vDoorArch, vKnob);
  lhTower.add(vest);

  // 紅白相間圓錐塔身
  const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 2.24, 3.8, 24), lhWhiteMat);
  seg1.position.y = 2.65;
  const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(1.64, 1.92, 3.6, 24), lhRedMat);
  seg2.position.y = 6.35;
  const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(1.40, 1.64, 3.6, 24), lhWhiteMat);
  seg3.position.y = 9.95;
  lhTower.add(seg1, seg2, seg3);

  // 3 扇內凹拱形小窗（凸起石拱框＋十字窗櫺）
  const winSpecs = [
    { y: 4.3, r: 2.02, a: -0.45 },
    { y: 6.4, r: 1.78, a: 0.72 },
    { y: 8.8, r: 1.56, a: -0.52 },
  ];
  for (const ws of winSpecs) {
    const wg = new THREE.Group();
    wg.position.set(Math.sin(ws.a) * ws.r, ws.y, Math.cos(ws.a) * ws.r);
    wg.rotation.y = ws.a;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.16), stepStoneMat);
    const darkPane = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.19), lhDarkMat);
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.74, 0.21), lhWhiteMat);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.04, 0.21), lhWhiteMat);
    wg.add(frame, darkPane, mullionV, mullionH);
    lhTower.add(wg);
  }

  // 12 根彎弧鑄鐵牛腿托架 + 瞭望台環形甲板 + 24 根真正透空鑄鐵欄杆
  const galleryY = 11.82;
  const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 1.52, 0.34, 24), lhDarkMat);
  galleryDeck.position.y = galleryY;
  lhTower.add(galleryDeck);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 0.46), lhDarkMat);
    corbel.position.set(Math.sin(a) * 1.56, galleryY - 0.34, Math.cos(a) * 1.56);
    corbel.rotation.y = a;
    corbel.rotation.x = 0.35;
    lhTower.add(corbel);
  }

  const railR = 1.96;
  const railTopRing = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.036, 8, 28).rotateX(Math.PI / 2), lhDarkMat);
  railTopRing.position.y = galleryY + 0.86;
  const railMidRing = new THREE.Mesh(new THREE.TorusGeometry(railR, 0.024, 6, 28).rotateX(Math.PI / 2), lhDarkMat);
  railMidRing.position.y = galleryY + 0.46;
  lhTower.add(railTopRing, railMidRing);

  const postGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.86, 6);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const post = new THREE.Mesh(postGeo, lhDarkMat);
    post.position.set(Math.sin(a) * railR, galleryY + 0.44, Math.cos(a) * railR);
    lhTower.add(post);
  }

  // 多稜框格玻璃燈室 + 發光多環層疊金黃菲涅爾透鏡
  const lanternY = 12.92;
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(1.30, 1.34, 0.32, 20), lhDarkMat);
  lanternBase.position.y = galleryY + 0.24;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: '#dff6ff',
    roughness: 0.06,
    metalness: 0.08,
    transparent: true,
    opacity: 0.34,
  });
  const glassDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 1.88, 20), glassMat);
  glassDrum.position.y = lanternY;
  lhTower.add(lanternBase, glassDrum);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.92, 0.055), lhDarkMat);
    bar.position.set(Math.sin(a) * 1.20, lanternY, Math.cos(a) * 1.20);
    bar.rotation.y = a;
    lhTower.add(bar);
  }
  const lanternMidBand = new THREE.Mesh(new THREE.TorusGeometry(1.20, 0.028, 6, 24).rotateX(Math.PI / 2), lhDarkMat);
  lanternMidBand.position.y = lanternY;
  lhTower.add(lanternMidBand);

  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#fff6cc',
    emissive: new THREE.Color('#ffd068'),
    emissiveIntensity: 0.55,
    roughness: 0.12,
  });
  const fresnelCore = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), lanternMat);
  fresnelCore.position.y = lanternY;
  lhTower.add(fresnelCore);
  for (let r = -1; r <= 1; r++) {
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.56 - Math.abs(r) * 0.09, 0.055, 8, 18).rotateX(Math.PI / 2), lhBrassMat);
    lensRing.position.y = lanternY + r * 0.24;
    lhTower.add(lensRing);
  }

  // 8 肋赤紅圓頂 + 4 個迷你通風窗 + 黃銅寶珠 + 十字方位標與風向箭頭
  const cupolaY = 13.86;
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(1.30, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), lhRedMat);
  cupola.position.y = cupolaY;
  const cupolaRim = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.055, 8, 24).rotateX(Math.PI / 2), lhRedMat);
  cupolaRim.position.y = cupolaY + 0.04;
  lhTower.add(cupola, cupolaRim);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.31, 0.028, 6, 14, Math.PI * 0.5), lhRedMat);
    rib.position.y = cupolaY;
    rib.rotation.y = a;
    lhTower.add(rib);
  }
  const ballFinial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), lhBrassMat);
  ballFinial.position.y = cupolaY + 1.42;
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.05, 8), lhBrassMat);
  spire.position.y = cupolaY + 1.98;
  const vaneX = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.032, 0.032), lhBrassMat);
  vaneX.position.y = cupolaY + 1.92;
  const vaneZ = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.85), lhBrassMat);
  vaneZ.position.y = cupolaY + 1.92;
  const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.038, 0.038), lhBrassMat);
  arrowShaft.position.y = cupolaY + 2.28;
  arrowShaft.rotation.y = 0.65;
  lhTower.add(ballFinial, spire, vaneX, vaneZ, arrowShaft);

  lhTower.traverse((o) => {
    if (o.isMesh && o !== glassDrum) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // 夜間旋轉雙向溫暖體積光束
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, lanternY, 0);
  lhTower.add(beamPivot);

  const beamUniforms = {
    uOpacity: { value: 0.0 },
    uBeamColor: { value: new THREE.Color('#ffe29e') },
  };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalMatrix * normal;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uBeamColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        if (uOpacity <= 0.005) discard;
        float uy = clamp(vUv.y, 0.0, 1.0);
        float distFade = pow(max(uy, 1e-4), 1.8) * smoothstep(0.0, 0.04, uy) * (1.0 - smoothstep(0.88, 1.0, uy));
        vec3 nView = vNormalView / max(length(vNormalView), 1e-4);
        vec3 vDir = vViewPos / max(length(vViewPos), 1e-4);
        float ndv = clamp(abs(dot(nView, vDir)), 0.0, 1.0);
        float edgeSoft = pow(max(ndv, 1e-4), 1.7) * smoothstep(0.0, 0.05, ndv);
        float alpha = clamp(distFade * edgeSoft * uOpacity * 0.34, 0.0, 1.0);
        gl_FragColor = vec4(uBeamColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const BEAM_LEN = 96.0;
  const coneGeo = new THREE.ConeGeometry(9.5, BEAM_LEN, 24, 1, true);
  for (const dirSign of [-1, 1]) {
    const cg = coneGeo.clone();
    cg.translate(0, -BEAM_LEN * 0.5, 0);
    cg.rotateZ(dirSign * (Math.PI / 2 - 0.05));
    beamPivot.add(new THREE.Mesh(cg, beamMat));
  }

  // =========================================================================
  // 5. 4 座遠景浮空衛星小島群（統一放入 satelliteGroup 供折射 Pass 遮蔽）
  // =========================================================================
  const satelliteGroup = new THREE.Group();
  satelliteGroup.name = 'SatelliteIslands';
  group.add(satelliteGroup);
  const satelliteIslands = [];
  const satConfigs = [
    { ang: -0.78, dist: 168, y: 8.5, r: 16.0, h: 28.0 },
    { ang: 0.58, dist: 192, y: -3.5, r: 21.0, h: 36.0 },
    { ang: -2.05, dist: 176, y: 12.0, r: 14.5, h: 24.0 },
    { ang: 2.38, dist: 205, y: 4.0, r: 18.0, h: 30.0 },
  ];

  const satRockMat = new THREE.MeshStandardMaterial({
    map: textures.basaltRockMap,
    bumpMap: textures.basaltRockBumpMap,
    bumpScale: 0.20,
    color: '#889fb0',
    roughness: 0.90,
  });
  enhanceAnimeMaterial(satRockMat, sharedUniforms, { shadowTintStrength: 0.48, wettable: false });

  satConfigs.forEach((sc, idx) => {
    const sGroup = new THREE.Group();
    const rockGeo = new THREE.CylinderGeometry(sc.r, sc.r * 0.10, sc.h, 16, 8);
    const rp = rockGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const rx = rp.getX(i), ry = rp.getY(i), rz = rp.getZ(i);
      const a = Math.atan2(rz, rx);
      const yn = (ry + sc.h * 0.5) / sc.h;
      const mod = 1.0 + Math.sin(a * 5 + idx) * 0.14 + Math.sin(yn * Math.PI * 4) * 0.08;
      rp.setXYZ(i, rx * mod, ry, rz * mod);
    }
    rockGeo.computeVertexNormals();
    const rockMesh = new THREE.Mesh(rockGeo, satRockMat);
    rockMesh.position.y = -sc.h * 0.5;
    sGroup.add(rockMesh);

    const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(sc.r * 1.02, sc.r * 1.06, 1.4, 16), grassCapMat);
    const cp = capMesh.geometry.attributes.position;
    for (let k = 0; k < cp.count; k++) {
      if (cp.getY(k) > 0) {
        const cx = cp.getX(k), cz = cp.getZ(k);
        const rr = Math.hypot(cx, cz) / sc.r;
        cp.setY(k, cp.getY(k) + Math.max(0, 1.0 - rr * rr) * 2.2 + Math.sin(cx * 0.25 + idx) * 0.45);
      }
    }
    capMesh.geometry.computeVertexNormals();
    capMesh.position.y = 0.5;
    sGroup.add(capMesh);

    for (let t = 0; t < 4; t++) {
      const ta = (t / 4) * Math.PI * 2 + idx * 0.9;
      const td = sc.r * (0.18 + (t % 2) * 0.28);
      const tH = 4.6 + (t % 3) * 1.9;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, tH, 6), new THREE.MeshStandardMaterial({ map: textures.barkMap, color: '#9c7868', roughness: 0.88 }));
      trunk.position.set(Math.cos(ta) * td, 1.8 + tH * 0.5, Math.sin(ta) * td);
      trunk.rotation.z = Math.sin(ta) * 0.08;
      const crown = new THREE.Mesh(createSpherizedClusterGeo(0.55, 4), t % 2 === 0 ? pineNeedleMat : broadleafMat);
      crown.position.set(Math.cos(ta) * td, 1.8 + tH + 0.2, Math.sin(ta) * td);
      crown.scale.setScalar(5.2 + (t % 3) * 1.5);
      sGroup.add(trunk, crown);
    }

    sGroup.position.set(
      ISLAND_CENTER.x + Math.cos(sc.ang) * sc.dist,
      sc.y,
      ISLAND_CENTER.z + Math.sin(sc.ang) * sc.dist
    );
    mergeStaticMeshesByMaterial(sGroup);
    satelliteGroup.add(sGroup);
    satelliteIslands.push({ group: sGroup, baseY: sc.y, phase: idx * 1.7 });
  });

  // 無損合批所有靜態礁岩、燈塔塔身/欄杆/牛腿/石階/門廊/窗框/圓頂
  mergeStaticMeshesByMaterial(group, { exclude: [beamPivot, satelliteGroup] });

  function update(elapsed, lighthouseBeamStrength = 0.0, fogColor = null) {
    beamPivot.rotation.y = elapsed * 0.42;
    beamUniforms.uOpacity.value = lighthouseBeamStrength;
    lanternMat.emissiveIntensity = 0.45 + lighthouseBeamStrength * 3.0;

    if (fogColor) {
      satRockMat.color.set('#8099ad').lerp(fogColor, 0.40);
    }
    for (const sat of satelliteIslands) {
      sat.group.position.y = sat.baseY + Math.sin(elapsed * 0.35 + sat.phase) * 0.85;
    }
  }

  return { group, satelliteGroup, update };
}

import * as THREE from 'three';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';

// ============================================================================
// 圓形浮空島與閉合 C¹ 連續環島軌道常數
// ============================================================================
export const ISLAND_CENTER = { x: 48.0, z: -4.5 };
export const ISLAND_RADIUS = 74.0;
export const WATER_RADIUS = 68.5;
export const WATERFALL_ANGLES = [-0.65, 0.72, 2.25]; // 東北、東南、西南溢流飛瀑方位角 (rad, 以島心為原點)

// 4 段 C¹ 切線連續解析環道：
// Seg 0: 西側筆直月台段 (0, -18.5) -> (0, +9.5)
// Seg 1: 西南過渡圓弧 C1=(36, +9.5), r=36, phi: π -> BETA
// Seg 2: 東側主大圓弧   C2=(48, -4.5), R_EAST=r+d, phi: BETA -> -BETA
// Seg 3: 西北過渡圓弧 C3=(36, -18.5), r=36, phi: -BETA -> -π
const Z_SEG0_START = -18.5;
const Z_SEG0_END = 9.5;
const L0 = Z_SEG0_END - Z_SEG0_START; // 28.0 m

const R_ARC = 36.0;
const C1 = { x: 36.0, z: Z_SEG0_END };
const C2 = { x: ISLAND_CENTER.x, z: ISLAND_CENTER.z };
const C3 = { x: 36.0, z: Z_SEG0_START };

const D_CENTERS = Math.hypot(C2.x - C1.x, C2.z - C1.z); // sqrt(12^2 + 14^2) ≈ 18.439
const R_EAST = R_ARC + D_CENTERS; // ≈ 54.439 m
const BETA = Math.atan2(C1.z - C2.z, C1.x - C2.x); // ≈ 2.2794226 rad

const L1 = R_ARC * (Math.PI - BETA);
const L2 = R_EAST * (2.0 * BETA);
const L3 = R_ARC * (Math.PI - BETA);

export const TRACK_LENGTH = L0 + L1 + L2 + L3; // ≈ 338.256 m
export const DOCK_S = -0.8 - Z_SEG0_START;    // 17.7 m，精準對應月台停靠點 (0, -0.8)

export function wrapTrackS(s) {
  let w = s % TRACK_LENGTH;
  if (w < 0) w += TRACK_LENGTH;
  return w;
}

/**
 * 依據環道弧長 s (公尺) 取得嚴格 C¹ 連續的軌道位置、切線與右法線（指向環道內海側）
 */
export function getTrackPose(s) {
  const ws = wrapTrackS(s);
  let x, z, tanX, tanZ;

  if (ws < L0) {
    x = 0.0;
    z = Z_SEG0_START + ws;
    tanX = 0.0;
    tanZ = 1.0;
  } else if (ws < L0 + L1) {
    const phi = Math.PI - (ws - L0) / R_ARC;
    x = C1.x + R_ARC * Math.cos(phi);
    z = C1.z + R_ARC * Math.sin(phi);
    tanX = Math.sin(phi);
    tanZ = -Math.cos(phi);
  } else if (ws < L0 + L1 + L2) {
    const phi = BETA - (ws - L0 - L1) / R_EAST;
    x = C2.x + R_EAST * Math.cos(phi);
    z = C2.z + R_EAST * Math.sin(phi);
    tanX = Math.sin(phi);
    tanZ = -Math.cos(phi);
  } else {
    const phi = -BETA - (ws - L0 - L1 - L2) / R_ARC;
    x = C3.x + R_ARC * Math.cos(phi);
    z = C3.z + R_ARC * Math.sin(phi);
    tanX = Math.sin(phi);
    tanZ = -Math.cos(phi);
  }

  // 右法線：月台段 tan=(0,1) -> right=(1,0) 指向東側島心；全程恆指向環島內側水域
  const rightX = tanZ;
  const rightZ = -tanX;
  const yaw = Math.atan2(tanX, tanZ);
  return { x, z, tanX, tanZ, rightX, rightZ, yaw };
}

/**
 * 計算任意世界點 (x, z) 至 4 段閉合環島軌道的最短距離
 */
export function getDistanceToTrack(x, z) {
  // Seg 0 線段距離
  const cz = THREE.MathUtils.clamp(z, Z_SEG0_START, Z_SEG0_END);
  let best = Math.hypot(x, z - cz);

  // Seg 1 圓弧
  const a1 = Math.atan2(z - C1.z, x - C1.x);
  const phi1 = a1 >= BETA && a1 <= Math.PI ? a1 : (a1 < 0 ? Math.PI : (Math.abs(a1 - BETA) < Math.abs(a1 - Math.PI) ? BETA : Math.PI));
  const d1 = Math.hypot(x - (C1.x + R_ARC * Math.cos(phi1)), z - (C1.z + R_ARC * Math.sin(phi1)));
  if (d1 < best) best = d1;

  // Seg 2 大圓弧
  const a2 = Math.atan2(z - C2.z, x - C2.x);
  const phi2 = THREE.MathUtils.clamp(a2, -BETA, BETA);
  const d2 = Math.hypot(x - (C2.x + R_EAST * Math.cos(phi2)), z - (C2.z + R_EAST * Math.sin(phi2)));
  if (d2 < best) best = d2;

  // Seg 3 圓弧
  const a3 = Math.atan2(z - C3.z, x - C3.x);
  const phi3 = a3 <= -BETA && a3 >= -Math.PI ? a3 : (a3 > 0 ? -Math.PI : (Math.abs(a3 + BETA) < Math.abs(a3 + Math.PI) ? -BETA : -Math.PI));
  const d3 = Math.hypot(x - (C3.x + R_ARC * Math.cos(phi3)), z - (C3.z + R_ARC * Math.sin(phi3)));
  if (d3 < best) best = d3;

  return best;
}

function angularDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * 計算點 (x, z) 處的島嶼瀑布溢流缺口遮罩 (0=非缺口, 1=缺口中心)
 */
export function getWaterfallNotchMask(angle) {
  let mask = 0.0;
  for (const wa of WATERFALL_ANGLES) {
    const ad = Math.abs(angularDiff(angle, wa));
    const m = 1.0 - THREE.MathUtils.smoothstep(ad, 0.065, 0.145);
    if (m > mask) mask = m;
  }
  return mask;
}

/**
 * 統一圓形浮空島地表與海床高度查詢函式（供海床網格、周邊建築、植被樹木共用）
 */
export function sampleIslandGroundY(x, z) {
  const dx = x - ISLAND_CENTER.x;
  const dz = z - ISLAND_CENTER.z;
  const r = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);

  const trackDist = getDistanceToTrack(x, z);

  // 基礎淺海深度：內海中央柔和加深 (-0.46 -> -3.5m)，營造寶石青綠到深蔚藍層次
  const lagoonDepth = THREE.MathUtils.smoothstep(trackDist, 2.5, 28.0) * (1.0 - THREE.MathUtils.smoothstep(r, 48.0, 62.0)) * 2.85;
  let y = -0.46 - lagoonDepth;

  // 環島軌道下方碎石道床微微隆起 (Y ≈ -0.25m，清澈淺水恰好浸沒枕木與鋼軌！)
  const trackMound = Math.exp(-(trackDist * trackDist) / 3.6) * 0.22;
  y = Math.max(y, -0.46) + trackMound;
  if (trackDist > 6.5) {
    y = -0.46 - lagoonDepth;
  }

  // 車站西側海岸丘陵（銜接既有擋海石牆 X = -6.75，向西延伸至島緣）
  const westHillMaskX = THREE.MathUtils.smoothstep(-x, 6.2, 11.2);
  const westHillMaskZ = THREE.MathUtils.smoothstep(z, -35.0, -24.0) * (1.0 - THREE.MathUtils.smoothstep(z, 18.0, 29.0));
  const westWave = Math.sin(x * 0.16 + z * 0.12) * 0.48 + Math.cos(z * 0.19 - x * 0.14) * 0.35;
  const westHill = westHillMaskX * westHillMaskZ * (3.15 + THREE.MathUtils.clamp((-x - 6.8) * 0.18, 0, 2.6) + westWave * 0.65);

  // 外環海岸懸崖草坡堤岸 (r ∈ [62.8, 70.8])，在 3 處瀑布溢流口退讓為淺水渠
  const notch = getWaterfallNotchMask(angle);
  const rimRise = THREE.MathUtils.smoothstep(r, 62.2, 68.0) * (1.0 - notch);
  const rimHeightWave = Math.sin(angle * 7.0 + 0.8) * 0.55 + Math.cos(angle * 11.0 - 1.2) * 0.32;
  const rimTerrain = rimRise * (2.65 + rimHeightWave);

  // 內海礁石中洲淺丘 (42, 16) 供黑松礁岩群紮根
  const shoalDist = Math.hypot(x - 42.0, z - 16.0);
  const shoalRise = Math.exp(-(shoalDist * shoalDist) / 48.0) * 1.42;

  // 瀑布口處略微抬平至水線下 -0.22m，避免海床露出阻擋水流
  const spillFloor = notch * THREE.MathUtils.smoothstep(r, 60.0, 68.5);
  if (spillFloor > 0.01) {
    y = THREE.MathUtils.lerp(y, -0.22, spillFloor);
  }

  // 自然水下細沙波紋
  const sandRipple = (1.0 - Math.min(1, rimRise + westHillMaskX * westHillMaskZ)) *
    (Math.sin(x * 1.35 + z * 0.85) * 0.018 + Math.cos(x * 0.6 - z * 1.15) * 0.014);

  // 取最高地形融合
  const landBase = Math.max(westHill, rimTerrain);
  if (landBase > 0.02) {
    y = Math.max(y, -0.35 + landBase);
  }
  if (shoalRise > 0.02) {
    y = Math.max(y, -0.45 + shoalRise);
  }

  // 嚴格確保既有月台範圍與緊鄰軌道不被丘陵掩蓋
  if (trackDist < 2.2) {
    const mound = Math.exp(-(trackDist * trackDist) / 3.6) * 0.22;
    return -0.46 + mound;
  }

  return y + sandRipple;
}

/**
 * 為水下材質 (Y < 0.03) 注入明亮游移的雙層 Voronoi 水底陽光焦散光網 (Animated Underwater Caustics)
 */
export function applyUnderwaterCaustics(material, sharedUniforms, causticsStrengthUniform, extraOptions = {}) {
  enhanceAnimeMaterial(material, sharedUniforms, extraOptions);
  const prevCompile = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${baseKey}_caustics_v1`;

  material.onBeforeCompile = (shader) => {
    prevCompile(shader);
    shader.uniforms.uCausticsStrength = causticsStrengthUniform;

    shader.fragmentShader = `
      uniform float uTime;
      uniform float uCausticsStrength;

      vec2 causticsHash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      // Voronoi 細胞邊緣干涉產生明亮清透的網格狀焦散光紋
      float voronoiCausticLayer(vec2 uv, float t) {
        vec2 n = floor(uv);
        vec2 f = fract(uv);
        float md1 = 8.0;
        float md2 = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = causticsHash22(n + g);
            o = 0.5 + 0.42 * sin(t + 6.2831 * o);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md1) {
              md2 = md1;
              md1 = d;
            } else if (d < md2) {
              md2 = d;
            }
          }
        }
        float edge = sqrt(max(md2, 0.0)) - sqrt(max(md1, 0.0));
        return pow(max(clamp(1.0 - edge * 3.1, 0.0, 1.0), 1e-5), 3.2);
      }
    ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      if (vAnimeWorldPos.y < 0.04 && uCausticsStrength > 0.01) {
        float submergeMask = smoothstep(0.04, -0.05, vAnimeWorldPos.y) * (1.0 - smoothstep(-1.2, -5.8, vAnimeWorldPos.y));
        vec3 wn = vAnimeWorldNormal / max(length(vAnimeWorldNormal), 1e-4);
        float upFacing = clamp(wn.y * 0.75 + 0.35, 0.0, 1.0);
        vec2 cuv = vAnimeWorldPos.xz * 0.78 + normalize(uSunDir).xz * vAnimeWorldPos.y * 0.55;
        float c1 = voronoiCausticLayer(cuv + vec2(uTime * 0.12, -uTime * 0.09), uTime * 1.35);
        float c2 = voronoiCausticLayer(cuv * 1.32 - vec2(uTime * 0.09, uTime * 0.11) + 3.7, uTime * 1.15);
        float caustics = (c1 * 0.62 + c2 * 0.52);
        caustics = pow(max(caustics, 1e-5), 1.25) * 1.35;
        outgoingLight += uSunColor * vec3(0.76, 0.98, 1.0) * caustics * submergeMask * upFacing * uCausticsStrength;
      }
      #include <opaque_fragment>
      `
    );
  };

  return material;
}

/**
 * 建構圓形浮空島內海床、環形道床鵝卵石、閉合雙鋼軌、枕木與架空接觸網電線桿
 */
export function buildSeabedAndRailway({ textures, sharedUniforms, causticsStrengthUniform }) {
  const group = new THREE.Group();
  group.name = 'SeabedAndRailway';

  // =========================================================================
  // 1. 圓形島內淺海沙紋海床、車站西側丘陵與外環草坡堤岸 (Polar Disk 70.5m)
  // =========================================================================
  const SEABED_R = 70.5;
  const radialSegs = 96;
  const angularSegs = 160;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const cSand = new THREE.Color('#dfd3b8');
  const cDeepSand = new THREE.Color('#5a869e');
  const cBallast = new THREE.Color('#9c968b');
  const cGrass = new THREE.Color('#64b05c');
  const cShoreSoil = new THREE.Color('#b6a68a');
  const tmpCol = new THREE.Color();

  for (let ir = 0; ir <= radialSegs; ir++) {
    const r = (ir / radialSegs) * SEABED_R;
    for (let ia = 0; ia <= angularSegs; ia++) {
      const a = (ia / angularSegs) * Math.PI * 2;
      const wx = ISLAND_CENTER.x + Math.cos(a) * r;
      const wz = ISLAND_CENTER.z + Math.sin(a) * r;
      const wy = sampleIslandGroundY(wx, wz);

      positions.push(wx, wy, wz);
      uvs.push(wx * 0.045, wz * 0.045);

      const trackDist = getDistanceToTrack(wx, wz);
      if (wy > 0.24) {
        tmpCol.copy(cShoreSoil).lerp(cGrass, THREE.MathUtils.clamp((wy - 0.24) / 0.85, 0, 1));
      } else {
        tmpCol.copy(cSand);
        const ballastBlend = Math.exp(-(trackDist * trackDist) / 2.9);
        tmpCol.lerp(cBallast, ballastBlend * 0.68);
        const deepBlend = THREE.MathUtils.clamp((-wy - 0.65) / 3.4, 0, 1);
        tmpCol.lerp(cDeepSand, deepBlend);
      }
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  const row = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * row + ia;
      const b = (ir + 1) * row + ia;
      const c = (ir + 1) * row + (ia + 1);
      const d = ir * row + (ia + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  const seabedGeo = new THREE.BufferGeometry();
  seabedGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  seabedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  seabedGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  seabedGeo.setIndex(indices);
  seabedGeo.computeVertexNormals();

  const seabedMat = new THREE.MeshStandardMaterial({
    map: textures.sandMap,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02,
  });
  applyUnderwaterCaustics(seabedMat, sharedUniforms, causticsStrengthUniform, {
    shadowTintStrength: 0.38,
    wettable: false,
  });

  const seabedMesh = new THREE.Mesh(seabedGeo, seabedMat);
  seabedMesh.receiveShadow = true;
  group.add(seabedMesh);

  // =========================================================================
  // 2. 水下鐵道鵝卵石道床 (1,400 顆 InstancedMesh 沿整圈環島軌道散佈)
  // =========================================================================
  function createPebbleGeo() {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = Math.sin(vx * 3.1 + vy * 2.3) * 0.14 + Math.cos(vz * 3.7 - vx * 1.9) * 0.12;
      p.setXYZ(i, vx * (1 + n), vy * (vy < 0 ? 0.45 : 0.65), vz * (1 - n * 0.6));
    }
    g.computeVertexNormals();
    return g;
  }

  const pebbleCount = 1400;
  const pebbleGeo = createPebbleGeo();
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.66,
    metalness: 0.05,
  });
  applyUnderwaterCaustics(pebbleMat, sharedUniforms, causticsStrengthUniform, {
    shadowTintStrength: 0.35,
  });
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  pebbleInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const pebblePalette = ['#a79f92', '#8a9296', '#c2b6a1', '#7b878c', '#b5a58e'];
  for (let i = 0; i < pebbleCount; i++) {
    const s = (i / pebbleCount) * TRACK_LENGTH + Math.random() * 0.6;
    const pose = getTrackPose(s);
    const sideOffset = (Math.random() - 0.5) * 3.2 + (Math.random() > 0.5 ? 0.45 : -0.45) * Math.random() * 1.6;
    const wx = pose.x + pose.rightX * sideOffset;
    const wz = pose.z + pose.rightZ * sideOffset;
    const mound = Math.exp(-(sideOffset * sideOffset) / 3.6) * 0.22;
    const wy = -0.43 + mound;

    const sx = 0.06 + Math.random() * 0.13;
    const sy = sx * (0.52 + Math.random() * 0.35);
    const sz = sx * (0.75 + Math.random() * 0.48);

    dummy.position.set(wx, wy, wz);
    dummy.rotation.set(Math.random() * 0.35, Math.random() * Math.PI * 2, Math.random() * 0.35);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    pebbleInst.setColorAt(i, new THREE.Color(pebblePalette[i % pebblePalette.length]));
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  pebbleInst.instanceColor.needsUpdate = true;
  group.add(pebbleInst);

  // =========================================================================
  // 3. 浸沒於透明淺海中的閉合環島雙鋼軌與枕木
  // =========================================================================
  const TRACK_GAUGE_HALF = 0.58;
  const sleeperCount = 540;
  const sleeperSpacing = TRACK_LENGTH / sleeperCount;
  const sleeperGeo = new THREE.BoxGeometry(2.05, 0.13, 0.24);
  const sleeperMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#7c6a58',
    roughness: 0.82,
    metalness: 0.06,
  });
  applyUnderwaterCaustics(sleeperMat, sharedUniforms, causticsStrengthUniform, {
    shadowTintStrength: 0.35,
  });

  const clipGeo = new THREE.BoxGeometry(0.16, 0.045, 0.28);
  const clipMat = new THREE.MeshStandardMaterial({
    color: '#4c4642',
    roughness: 0.5,
    metalness: 0.65,
  });
  applyUnderwaterCaustics(clipMat, sharedUniforms, causticsStrengthUniform);

  const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const clipInst = new THREE.InstancedMesh(clipGeo, clipMat, sleeperCount * 2);
  sleeperInst.receiveShadow = true;

  for (let i = 0; i < sleeperCount; i++) {
    const s = i * sleeperSpacing;
    const pose = getTrackPose(s);
    dummy.position.set(pose.x, -0.20, pose.z);
    dummy.rotation.set(0, pose.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);

    for (let side = -1; side <= 1; side += 2) {
      const idx = i * 2 + (side === -1 ? 0 : 1);
      dummy.position.set(
        pose.x + pose.rightX * (TRACK_GAUGE_HALF * side),
        -0.13,
        pose.z + pose.rightZ * (TRACK_GAUGE_HALF * side)
      );
      dummy.rotation.set(0, pose.yaw, 0);
      dummy.updateMatrix();
      clipInst.setMatrixAt(idx, dummy.matrix);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  clipInst.instanceMatrix.needsUpdate = true;
  group.add(sleeperInst, clipInst);

  // 閉合工字雙鋼軌 (CatmullRomCurve3 closed = true)
  function buildClosedRailCurve(sideSign) {
    const pts = [];
    const steps = 240;
    for (let i = 0; i < steps; i++) {
      const s = (i / steps) * TRACK_LENGTH;
      const pose = getTrackPose(s);
      pts.push(
        new THREE.Vector3(
          pose.x + pose.rightX * TRACK_GAUGE_HALF * sideSign,
          0,
          pose.z + pose.rightZ * TRACK_GAUGE_HALF * sideSign
        )
      );
    }
    return new THREE.CatmullRomCurve3(pts, true);
  }

  const railWebMat = new THREE.MeshStandardMaterial({
    color: '#6e5648',
    roughness: 0.55,
    metalness: 0.62,
  });
  applyUnderwaterCaustics(railWebMat, sharedUniforms, causticsStrengthUniform);

  const railTopMat = new THREE.MeshStandardMaterial({
    color: '#dce6ee',
    roughness: 0.22,
    metalness: 0.88,
  });
  enhanceAnimeMaterial(railTopMat, sharedUniforms, { rimMultiplier: 1.25 });

  for (const sideSign of [-1, 1]) {
    const railCurve = buildClosedRailCurve(sideSign);
    const webGeo = new THREE.TubeGeometry(railCurve, 320, 0.042, 6, true);
    webGeo.scale(1.0, 1.35, 1.0);
    const webMesh = new THREE.Mesh(webGeo, railWebMat);
    webMesh.position.y = -0.088;
    webMesh.castShadow = true;
    webMesh.receiveShadow = true;
    group.add(webMesh);

    const headGeo = new THREE.TubeGeometry(railCurve, 320, 0.032, 6, true);
    headGeo.scale(1.0, 0.62, 1.0);
    const headMesh = new THREE.Mesh(headGeo, railTopMat);
    headMesh.position.y = -0.036;
    group.add(headMesh);
  }

  // =========================================================================
  // 4. 沿整圈環島軌道內海側延伸的架空接觸網電線桿與雙層懸鏈電線 (Catenary Loop)
  // =========================================================================
  const poleMat = new THREE.MeshStandardMaterial({
    color: '#aeb8bf',
    roughness: 0.62,
    metalness: 0.25,
  });
  enhanceAnimeMaterial(poleMat, sharedUniforms);

  const armMat = new THREE.MeshStandardMaterial({
    color: '#73828c',
    roughness: 0.45,
    metalness: 0.65,
  });
  enhanceAnimeMaterial(armMat, sharedUniforms);

  const insulatorMat = new THREE.MeshStandardMaterial({
    color: '#e8f1f5',
    roughness: 0.25,
    metalness: 0.1,
  });

  const wireMat = new THREE.LineBasicMaterial({
    color: '#34434f',
    transparent: true,
    opacity: 0.78,
  });

  const POLE_OFFSET_RIGHT = 2.05; // 恆位於環島軌道內海側
  const CONTACT_WIRE_Y = 4.62;
  const MESSENGER_WIRE_Y = 5.38;

  const poleCount = 16;
  const poleSs = [];
  for (let i = 0; i < poleCount; i++) {
    // 起點偏移避開車站正對停靠門中央區域
    poleSs.push(wrapTrackS(3.2 + (i / poleCount) * TRACK_LENGTH));
  }
  poleSs.sort((a, b) => a - b);

  const poleCylGeo = new THREE.CylinderGeometry(0.11, 0.145, 6.6, 12);
  const poleBaseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12);
  const horizArmGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.45, 8);
  horizArmGeo.rotateZ(Math.PI / 2);
  const diagBraceGeo = new THREE.CylinderGeometry(0.024, 0.024, 2.35, 8);
  const insulatorGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10);

  const contactWirePoints = [];
  const messengerWirePoints = [];
  const dropperSegments = [];

  for (let idx = 0; idx < poleSs.length; idx++) {
    const s = poleSs[idx];
    const pose = getTrackPose(s);

    const poleGroup = new THREE.Group();
    poleGroup.position.set(
      pose.x + pose.rightX * POLE_OFFSET_RIGHT,
      0,
      pose.z + pose.rightZ * POLE_OFFSET_RIGHT
    );
    poleGroup.rotation.y = pose.yaw;

    const base = new THREE.Mesh(poleBaseGeo, poleMat);
    base.position.y = -0.15;
    const pole = new THREE.Mesh(poleCylGeo, poleMat);
    pole.position.y = 2.95;
    pole.castShadow = true;

    // 懸臂從內側立桿伸回軌道上方 (-X 方向)
    const topArm = new THREE.Mesh(horizArmGeo, armMat);
    topArm.position.set(-1.12, MESSENGER_WIRE_Y, 0);

    const lowArm = new THREE.Mesh(horizArmGeo, armMat);
    lowArm.scale.set(0.92, 1, 1);
    lowArm.position.set(-1.05, CONTACT_WIRE_Y + 0.14, 0);

    const brace = new THREE.Mesh(diagBraceGeo, armMat);
    brace.position.set(-0.98, 5.12, 0);
    brace.rotation.z = 1.18;

    const ins1 = new THREE.Mesh(insulatorGeo, insulatorMat);
    ins1.rotation.z = Math.PI / 2;
    ins1.position.set(-0.28, MESSENGER_WIRE_Y, 0);

    const ins2 = new THREE.Mesh(insulatorGeo, insulatorMat);
    ins2.position.set(-POLE_OFFSET_RIGHT, MESSENGER_WIRE_Y - 0.1, 0);

    poleGroup.add(base, pole, topArm, lowArm, brace, ins1, ins2);
    group.add(poleGroup);

    // 連接至下一桿（最後一桿無縫接回第 0 桿）
    const sCurr = s;
    const sNext = idx < poleSs.length - 1 ? poleSs[idx + 1] : poleSs[0] + TRACK_LENGTH;
    const segs = 12;
    for (let k = 0; k <= segs; k++) {
      if (idx > 0 && k === 0) continue;
      const u = k / segs;
      const ss = THREE.MathUtils.lerp(sCurr, sNext, u);
      const pp = getTrackPose(ss);
      const sag = Math.sin(u * Math.PI) * 0.42;
      const my = MESSENGER_WIRE_Y - 0.12 - sag;
      const cy = CONTACT_WIRE_Y;

      contactWirePoints.push(new THREE.Vector3(pp.x, cy, pp.z));
      messengerWirePoints.push(new THREE.Vector3(pp.x, my, pp.z));

      if (k > 0 && k < segs && k % 2 === 0) {
        dropperSegments.push(
          new THREE.Vector3(pp.x, cy, pp.z),
          new THREE.Vector3(pp.x, my, pp.z)
        );
      }
    }
  }

  const contactLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(contactWirePoints),
    wireMat
  );
  const messengerLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(messengerWirePoints),
    wireMat
  );
  const dropperLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(dropperSegments),
    wireMat
  );
  group.add(contactLine, messengerLine, dropperLines);

  // 無損合批 16 根電線桿靜態子件 (InstancedMesh 與 Line 會自動跳過)
  mergeStaticMeshesByMaterial(group);

  return {
    group,
    contactWireY: CONTACT_WIRE_Y,
  };
}

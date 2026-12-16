import * as THREE from 'three';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';

/**
 * 軌道中心曲線定義：
 * 在前景與車站月台區段 (z >= -44) 保持完全筆直 (x = 0)，確保列車與月台嚴絲合縫對位；
 * 駛離月台往遠海方向 (z < -44) 後，劃出柔和優雅的海岸大弧線延伸至海天消逝點！
 */
export function getTrackX(z) {
  if (z >= -44.0) return 0.0;
  const d = -44.0 - z;
  return Math.pow(d, 1.58) * 0.0135;
}

export function getTrackSlopeX(z) {
  if (z >= -44.0) return 0.0;
  const d = -44.0 - z;
  // dx/dz = -1.58 * 0.0135 * d^0.58
  return -1.58 * 0.0135 * Math.pow(d, 0.58);
}

export function getTrackPose(z) {
  const x = getTrackX(z);
  const dxdz = getTrackSlopeX(z);
  // 當列車往 +Z (進站/前景方向) 行駛時的前進單位向量與偏航角
  const len = Math.hypot(dxdz, 1.0);
  const tanX = dxdz / len;
  const tanZ = 1.0 / len;
  // 法線向右 (+X 側，外側大海方向)
  const rightX = tanZ;
  const rightZ = -tanX;
  const yaw = Math.atan2(tanX, tanZ);
  return { x, z, tanX, tanZ, rightX, rightZ, yaw };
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
 * 建構海底地形、水下碎石道床、鵝卵石、海岸礁石、浸沒工字雙鋼軌、枕木與架空接觸網電線桿
 */
export function buildSeabedAndRailway({ textures, sharedUniforms, causticsStrengthUniform }) {
  const group = new THREE.Group();
  group.name = 'SeabedAndRailway';

  // =========================================================================
  // 1. 淺海沙紋海床與左側綠意海岸斜坡地形 (Seabed & Coastal Embankment)
  // =========================================================================
  const seabedGeo = new THREE.PlaneGeometry(760, 760, 180, 180);
  seabedGeo.rotateX(-Math.PI / 2);
  const posAttr = seabedGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const cSand = new THREE.Color('#dfd3b8');
  const cDeepSand = new THREE.Color('#6a8fa3');
  const cBallast = new THREE.Color('#9c968b');
  const cGrass = new THREE.Color('#6db364');
  const cShoreSoil = new THREE.Color('#b8ab92');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const tx = getTrackX(z);
    const relX = x - tx; // 相對於軌道中心的橫向距離 (負值在車站左側，正值在外海右側)

    let y = -0.46;

    // 軌道正下方碎石道床微微隆起 (Y ≈ -0.25m，清澈淺海恰好浸沒！)
    const trackMound = Math.exp(-(relX * relX) / 3.4) * 0.21;

    // 車站後方左側收斂為優雅的海岸小半島丘陵 (避免鳥瞰時出現無限延伸的條紋綠地)
    const hillMaskZ = THREE.MathUtils.smoothstep(z, -42, -22) * (1.0 - THREE.MathUtils.smoothstep(z, 16, 36));
    const hillMaskX = THREE.MathUtils.smoothstep(-relX, 6.4, 15.0) * (1.0 - THREE.MathUtils.smoothstep(-relX, 34.0, 58.0));
    const hillNoise = Math.sin(x * 0.14 + z * 0.11) * 0.45 + Math.cos(z * 0.21 - x * 0.17) * 0.3;
    const hillHeight = hillMaskX * hillMaskZ * (2.6 + hillNoise);
    // 左側遠方半島外回歸深海
    const seaDropLeft = THREE.MathUtils.smoothstep(-relX, 32.0, 75.0) * 5.2;

    // 向右側外海與遠方大洋逐漸加深，形成寶石青綠 -> 蔚藍 -> 深群青的自然深度梯度
    const seaDropRight = THREE.MathUtils.smoothstep(relX, 3.0, 68.0) * 6.8;
    const seaDropFar = THREE.MathUtils.smoothstep(-z, 45.0, 260.0) * 3.8;
    const sandRipple = (1.0 - hillMaskX * hillMaskZ) * (Math.sin(x * 1.4 + z * 0.9) * 0.02 + Math.cos(x * 0.6 - z * 1.2) * 0.015);

    y = y + trackMound + hillHeight - seaDropRight - seaDropFar - seaDropLeft + sandRipple;
    posAttr.setY(i, y);

    // 頂點色彩混合：海岸青草坡 -> 淺灘暖白細沙 -> 道床灰褐碎石 -> 深海藍灰海床
    if (y > 0.28) {
      tmpCol.copy(cShoreSoil).lerp(cGrass, THREE.MathUtils.clamp((y - 0.28) / 1.1, 0, 1));
    } else {
      tmpCol.copy(cSand);
      const ballastBlend = Math.exp(-(relX * relX) / 2.6);
      tmpCol.lerp(cBallast, ballastBlend * 0.65);
      const deepBlend = THREE.MathUtils.clamp((-y - 0.8) / 5.5, 0, 1);
      tmpCol.lerp(cDeepSand, deepBlend);
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  seabedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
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
  // 2. 水下鐵道鵝卵石道床與前景海岸自然礁石群 (Instanced Pebbles & Coastal Rocks)
  // =========================================================================
  // 製作具雕塑切面感的二次元岩石幾何體
  function createSculptedRockGeo(detail = 1) {
    const g = new THREE.IcosahedronGeometry(1, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const n = Math.sin(vx * 3.1 + vy * 2.3) * 0.16 + Math.cos(vz * 3.7 - vx * 1.9) * 0.14;
      const flattenY = vy < 0 ? 0.48 : 0.68;
      p.setXYZ(i, vx * (1 + n), vy * flattenY * (1 + n * 0.6), vz * (1 - n * 0.7));
    }
    g.computeVertexNormals();
    return g;
  }

  // (a) 水下軌道兩側豐富的圓潤鵝卵石與道床碎石 (900 顆 InstancedMesh)
  const pebbleCount = 900;
  const pebbleGeo = createSculptedRockGeo(0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.65,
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
    // 集中分佈在前景與中景軌道兩側淺水區 (z in [-48, +32])
    const tRand = Math.pow(Math.random(), 0.75);
    const z = 30 - tRand * 82;
    const pose = getTrackPose(z);
    const sideOffset = (Math.random() - 0.5) * 3.6 + (Math.random() > 0.5 ? 0.5 : -0.5) * Math.random() * 2.2;
    const wx = pose.x + pose.rightX * sideOffset;
    const wz = pose.z + pose.rightZ * sideOffset;
    const mound = Math.exp(-(sideOffset * sideOffset) / 3.4) * 0.21;
    const wy = -0.43 + mound;

    const sx = 0.06 + Math.random() * 0.13;
    const sy = sx * (0.55 + Math.random() * 0.4);
    const sz = sx * (0.75 + Math.random() * 0.5);

    dummy.position.set(wx, wy, wz);
    dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI * 2, Math.random() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    pebbleInst.setColorAt(i, new THREE.Color(pebblePalette[i % pebblePalette.length]));
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  pebbleInst.instanceColor.needsUpdate = true;
  group.add(pebbleInst);

  // (b) 淺海砂岩/礁石材質（純自然岩面，無磚塊接縫）
  const rockGeo = createSculptedRockGeo(2);
  const rockMat = new THREE.MeshStandardMaterial({
    color: '#7a8079',
    roughness: 0.86,
    metalness: 0.03,
  });
  applyUnderwaterCaustics(rockMat, sharedUniforms, causticsStrengthUniform, {
    shadowTintStrength: 0.36,
  });

  const coastalRockPlacements = [
    // 右下前景礁石群 (如同概念圖右下角露出水面的礁石與碎石簇！)
    { x: 4.1, y: -0.06, z: 10.6, sx: 1.05, sy: 0.55, sz: 0.85, ry: 0.5 },
    { x: 5.3, y: -0.14, z: 9.8, sx: 0.65, sy: 0.42, sz: 0.58, ry: 1.8 },
    { x: 5.8, y: 0.04, z: 6.2, sx: 1.35, sy: 0.72, sz: 1.05, ry: 2.4 },
    { x: 4.5, y: -0.11, z: 4.4, sx: 0.55, sy: 0.38, sz: 0.52, ry: 0.9 },
    // 月台橋墩前方淺水點綴礁石
    { x: -2.4, y: -0.08, z: 8.6, sx: 0.72, sy: 0.48, sz: 0.62, ry: 1.2 },
    { x: -2.9, y: -0.12, z: -2.5, sx: 0.58, sy: 0.4, sz: 0.5, ry: 2.7 },
    { x: 3.8, y: -0.09, z: -7.5, sx: 0.75, sy: 0.44, sz: 0.65, ry: 0.3 },
  ];
  for (const r of coastalRockPlacements) {
    const m = new THREE.Mesh(rockGeo, rockMat);
    m.position.set(r.x, r.y, r.z);
    m.rotation.y = r.ry;
    m.scale.set(r.sx, r.sy, r.sz);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }

  // =========================================================================
  // 3. 浸沒於透明淺海中的精細雙鋼軌與枕木 (Submerged Steel Rails & Sleepers)
  // =========================================================================
  const TRACK_GAUGE_HALF = 0.58; // 左右鋼軌半軌距
  const Z_START = 42.0;
  const Z_END = -320.0;

  // (a) 枕木 + 鐵道扣件組 (InstancedMesh，共 480 根一路延伸至遠海消逝點)
  const sleeperCount = 480;
  const sleeperSpacing = (Z_START - Z_END) / sleeperCount;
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
    const z = Z_START - i * sleeperSpacing;
    const pose = getTrackPose(z);
    dummy.position.set(pose.x, -0.20, pose.z); // 枕木頂面約在海面下 13.5cm，清晰通透！
    dummy.rotation.set(0, pose.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    sleeperInst.setMatrixAt(i, dummy.matrix);

    // 左右鋼軌扣件墊板
    for (let s = -1; s <= 1; s += 2) {
      const idx = i * 2 + (s === -1 ? 0 : 1);
      dummy.position.set(
        pose.x + pose.rightX * (TRACK_GAUGE_HALF * s),
        -0.13,
        pose.z + pose.rightZ * (TRACK_GAUGE_HALF * s)
      );
      dummy.rotation.set(0, pose.yaw, 0);
      dummy.updateMatrix();
      clipInst.setMatrixAt(idx, dummy.matrix);
    }
  }
  sleeperInst.instanceMatrix.needsUpdate = true;
  clipInst.instanceMatrix.needsUpdate = true;
  group.add(sleeperInst, clipInst);

  // (b) 精細工字鋼軌 (軌腰棕色防鏽 + 軌頂銀亮磨光踏面，正好位於海面微下方 Y ≈ -0.035m！)
  function buildRailCurvePoints(sideSign) {
    const pts = [];
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const z = THREE.MathUtils.lerp(Z_START, Z_END, i / steps);
      const pose = getTrackPose(z);
      pts.push(
        new THREE.Vector3(
          pose.x + pose.rightX * TRACK_GAUGE_HALF * sideSign,
          0,
          pose.z + pose.rightZ * TRACK_GAUGE_HALF * sideSign
        )
      );
    }
    return new THREE.CatmullRomCurve3(pts);
  }

  const railWebMat = new THREE.MeshStandardMaterial({
    color: '#6e5648',
    roughness: 0.55,
    metalness: 0.62,
  });
  applyUnderwaterCaustics(railWebMat, sharedUniforms, causticsStrengthUniform);

  // 軌頂磨光亮銀踏面：反射天空與陽光，勾勒出延伸向地平線的迷人雙軌高光線！
  const railTopMat = new THREE.MeshStandardMaterial({
    color: '#dce6ee',
    roughness: 0.22,
    metalness: 0.88,
  });
  enhanceAnimeMaterial(railTopMat, sharedUniforms, { rimMultiplier: 1.25 });

  for (const sideSign of [-1, 1]) {
    const railCurve = buildRailCurvePoints(sideSign);
    // 軌底與軌腰
    const webGeo = new THREE.TubeGeometry(railCurve, 220, 0.042, 6, false);
    webGeo.scale(1.0, 1.35, 1.0);
    const webMesh = new THREE.Mesh(webGeo, railWebMat);
    webMesh.position.y = -0.088;
    webMesh.castShadow = true;
    webMesh.receiveShadow = true;
    group.add(webMesh);

    // 軌頂踏面 (剛好貼近淺海水面 Y = -0.032m，水波盪漾時隱約閃耀金屬銀光！)
    const headGeo = new THREE.TubeGeometry(railCurve, 220, 0.032, 6, false);
    headGeo.scale(1.0, 0.62, 1.0);
    const headMesh = new THREE.Mesh(headGeo, railTopMat);
    headMesh.position.y = -0.036;
    group.add(headMesh);
  }

  // =========================================================================
  // 4. 沿軌道延伸向海天盡頭的架空接觸網電線桿與雙層懸鏈電線 (Catenary System)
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

  const POLE_OFFSET_RIGHT = 2.05; // 立於軌道右側淺海中
  const CONTACT_WIRE_Y = 4.62;    // 與電車升起的菱形集電弓頂端精確貼合
  const MESSENGER_WIRE_Y = 5.38;  // 上方承力索基準高度

  const poleZs = [];
  for (let z = 24; z >= -262; z -= 22) {
    poleZs.push(z);
  }

  const poleCylGeo = new THREE.CylinderGeometry(0.11, 0.145, 6.6, 12);
  const poleBaseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12);
  const horizArmGeo = new THREE.CylinderGeometry(0.032, 0.032, 2.45, 8);
  horizArmGeo.rotateZ(Math.PI / 2);
  const diagBraceGeo = new THREE.CylinderGeometry(0.024, 0.024, 2.35, 8);
  const insulatorGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10);

  const contactWirePoints = [];
  const messengerWirePoints = [];
  const dropperSegments = [];

  for (let idx = 0; idx < poleZs.length; idx++) {
    const z = poleZs[idx];
    const pose = getTrackPose(z);

    const poleGroup = new THREE.Group();
    poleGroup.position.set(
      pose.x + pose.rightX * POLE_OFFSET_RIGHT,
      0,
      pose.z + pose.rightZ * POLE_OFFSET_RIGHT
    );
    poleGroup.rotation.y = pose.yaw;

    // 浸於海水中的混凝土基座與主立桿
    const base = new THREE.Mesh(poleBaseGeo, poleMat);
    base.position.y = -0.15;
    const pole = new THREE.Mesh(poleCylGeo, poleMat);
    pole.position.y = 2.95;
    pole.castShadow = true;

    // 伸向軌道正上方的三角懸臂支架 (-X 方向伸回軌道中心)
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

    // 連接相鄰兩桿之間的接觸線、自然懸垂承力索與垂直吊弦 (Dropper Wires)
    if (idx < poleZs.length - 1) {
      const zNext = poleZs[idx + 1];
      const segs = 10;
      for (let s = 0; s <= segs; s++) {
        if (idx > 0 && s === 0) continue;
        const u = s / segs;
        const zz = THREE.MathUtils.lerp(z, zNext, u);
        const pp = getTrackPose(zz);
        // 承力索自然拋物下垂 (Catenary Sag)
        const sag = Math.sin(u * Math.PI) * 0.44;
        const my = MESSENGER_WIRE_Y - 0.12 - sag;
        const cy = CONTACT_WIRE_Y;

        contactWirePoints.push(new THREE.Vector3(pp.x, cy, pp.z));
        messengerWirePoints.push(new THREE.Vector3(pp.x, my, pp.z));

        if (s > 0 && s < segs && s % 2 === 0) {
          dropperSegments.push(
            new THREE.Vector3(pp.x, cy, pp.z),
            new THREE.Vector3(pp.x, my, pp.z)
          );
        }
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

  return {
    group,
    contactWireY: CONTACT_WIRE_Y,
  };
}

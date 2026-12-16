import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';

/**
 * 建立沿 3D 曲線漸細的自然彎曲樹幹/樹枝幾何體 (Tapered Spline Branch Geometry)
 * 徹底告別生硬等粗圓柱拼貼
 */
function createTaperedBranchGeo(points, rStart, rEnd, tubularSegs = 20, radialSegs = 8) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const pt = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, pt);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.82));

    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      normal.set(
        cos * N.x + sin * B.x,
        cos * N.y + sin * B.y,
        cos * N.z + sin * B.z
      ).normalize();

      positions.push(
        pt.x + radius * normal.x,
        pt.y + radius * normal.y,
        pt.z + radius * normal.z
      );
      normals.push(normal.x, normal.y, normal.z);
      uvs.push(j / radialSegs, u * 4.0);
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
  geo.setIndex(indices);
  return geo;
}

/**
 * 建立球面化法線 (Spherized Normals) 的交叉櫻花花簇單元幾何
 * 使數千個實例聚合時呈現吉卜力/新海誠動畫般飽滿柔順的蓬鬆樹冠明暗過渡！
 */
function createSpherizedBlossomClusterGeo() {
  const planes = [];
  const angles = [
    [0, 0, 0],
    [0, Math.PI / 3, 0.25],
    [0, (Math.PI * 2) / 3, -0.25],
    [Math.PI / 2.4, 0.4, 0],
  ];
  for (const [rx, ry, rz] of angles) {
    const p = new THREE.PlaneGeometry(1.0, 1.0, 2, 2);
    // 微幅球面鼓起，避免側面看成一條扁線
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const bulge = (0.25 - (x * x + y * y) * 0.5) * 0.35;
      pos.setZ(i, bulge);
    }
    p.rotateX(rx);
    p.rotateY(ry);
    p.rotateZ(rz);
    planes.push(p);
  }
  const merged = mergeGeometries(planes, false);
  // 關鍵技術美術處理：將所有頂點法線改為由球心向外加偏上的柔和球面法線！
  const pos = merged.attributes.position;
  const norm = merged.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i) + 0.38, pos.getZ(i)).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  return merged;
}

export function buildFloraAndDistantVista({ textures, sharedUniforms }) {
  const group = new THREE.Group();
  group.name = 'FloraAndDistantVista';

  // =========================================================================
  // 1. 繁茂盛開的海岸櫻花樹群 (Overarching Blooming Sakura Trees)
  // =========================================================================
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#543e3c',
    roughness: 0.86,
    metalness: 0.02,
  });
  enhanceAnimeMaterial(barkMat, sharedUniforms, { shadowTintStrength: 0.4 });

  const blossomMat = new THREE.MeshStandardMaterial({
    map: textures.blossomClusterMap,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.62,
    metalness: 0.0,
  });
  enhanceAnimeMaterial(blossomMat, sharedUniforms, {
    shadowTintStrength: 0.2,
    rimMultiplier: 0.9,
    windSway: true,
    swayAmp: 0.075,
    swayFreq: 1.55,
    foliageSSS: true,
    sssColor: '#ffb3ce',
  });

  const branchGeos = [];
  const canopyCenters = []; // { pos: Vector3, radius: number }

  // 精心設計 4 株環繞車站候車亭並向月台屋頂上方優雅伸展的大櫻花樹 (完全對應概念圖左上與中後景花海！)
  const treeSpecs = [
    // 主樹 1：左前側大櫻花樹，粗壯彎曲樹幹從左側柵欄後伸向候車亭瓦頂與大鐘上方！
    {
      base: new THREE.Vector3(-9.6, 1.2, 15.5),
      lean: new THREE.Vector3(2.6, 5.2, -1.6),
      trunkR: 0.42,
      scale: 1.18,
      seed: 11,
    },
    // 主樹 2：候車亭正後方高坡巨櫻，蓬鬆花海襯托深藍瓦頂與鑄鐵雨棚
    {
      base: new THREE.Vector3(-8.8, 1.45, -1.8),
      lean: new THREE.Vector3(3.2, 5.8, 0.6),
      trunkR: 0.46,
      scale: 1.25,
      seed: 29,
    },
    // 主樹 3：車站中後段櫻花樹，向雨棚與海面方向探出粉紅花枝
    {
      base: new THREE.Vector3(-8.6, 1.35, -11.2),
      lean: new THREE.Vector3(3.1, 5.1, 1.2),
      trunkR: 0.38,
      scale: 1.08,
      seed: 47,
    },
    // 副樹 4：月台尾端海岸遠側點綴櫻樹，延伸中景層次
    {
      base: new THREE.Vector3(-9.2, 1.1, -19.5),
      lean: new THREE.Vector3(2.6, 4.6, 1.5),
      trunkR: 0.34,
      scale: 0.95,
      seed: 73,
    },
  ];

  // 確定性偽隨機輔助，讓樹形每次載入都保持最佳美術構圖
  function seededRand(s) {
    const x = Math.sin(s * 91.3458) * 47453.5453;
    return x - Math.floor(x);
  }

  for (const spec of treeSpecs) {
    const p0 = spec.base.clone();
    const p1 = p0.clone().add(new THREE.Vector3(spec.lean.x * 0.28, spec.lean.y * 0.38, spec.lean.z * 0.25));
    const p2 = p0.clone().add(new THREE.Vector3(spec.lean.x * 0.68, spec.lean.y * 0.74, spec.lean.z * 0.62));
    const p3 = p0.clone().add(spec.lean);

    branchGeos.push(createTaperedBranchGeo([p0, p1, p2, p3], spec.trunkR, spec.trunkR * 0.28, 18, 9));

    // 從主幹中上段分出 6 根蜿蜒主花枝
    for (let b = 0; b < 6; b++) {
      const s = spec.seed * 17 + b * 31;
      const tStart = 0.42 + (b / 6) * 0.48;
      const origin = p0.clone().lerp(p3, tStart);
      const ang = (b / 6) * Math.PI * 2 + seededRand(s) * 0.6;
      const spread = (1.8 + seededRand(s + 1) * 1.4) * spec.scale;
      const lift = (1.1 + seededRand(s + 2) * 1.2) * spec.scale;

      // 朝向月台與陽光側 (+X) 多伸展一些
      const bx = Math.cos(ang) * spread + 0.55 * spec.scale;
      const bz = Math.sin(ang) * spread * 1.15;
      const mid = origin.clone().add(new THREE.Vector3(bx * 0.52, lift * 0.65, bz * 0.52));
      const tip = origin.clone().add(new THREE.Vector3(bx, lift, bz));

      branchGeos.push(
        createTaperedBranchGeo([origin, mid, tip], spec.trunkR * 0.32, spec.trunkR * 0.07, 12, 6)
      );

      canopyCenters.push({ pos: mid.clone().add(new THREE.Vector3(0, 0.35, 0)), r: 1.25 * spec.scale });
      canopyCenters.push({ pos: tip.clone(), r: 1.55 * spec.scale });

      // 再分出細枝端花團
      for (let sub = -1; sub <= 1; sub += 2) {
        const subTip = tip.clone().add(
          new THREE.Vector3(
            (0.65 + seededRand(s + sub * 7) * 0.5) * sub * 0.6 + 0.3,
            0.35 + seededRand(s + sub * 9) * 0.45,
            sub * (0.75 + seededRand(s + sub * 11) * 0.55)
          )
        );
        branchGeos.push(createTaperedBranchGeo([tip, subTip], spec.trunkR * 0.08, 0.02, 6, 5));
        canopyCenters.push({ pos: subTip, r: 1.28 * spec.scale });
      }
    }
    canopyCenters.push({ pos: p3.clone().add(new THREE.Vector3(0, 0.4, 0)), r: 1.75 * spec.scale });
  }

  const mergedTrunks = mergeGeometries(branchGeos, false);
  const trunksMesh = new THREE.Mesh(mergedTrunks, barkMat);
  trunksMesh.castShadow = true;
  trunksMesh.receiveShadow = true;
  group.add(trunksMesh);

  // 在所有花球中心周圍高密度實例化蓬鬆五瓣櫻花簇 (約 2,200 簇立體花簇！)
  const clusterGeo = createSpherizedBlossomClusterGeo();
  const clustersPerBall = 48;
  const totalClusters = canopyCenters.length * clustersPerBall;
  const blossomInst = new THREE.InstancedMesh(clusterGeo, blossomMat, totalClusters);
  blossomInst.castShadow = true;
  blossomInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTopLight = new THREE.Color('#ffffff');
  const cMidPink = new THREE.Color('#ffdbe9');
  const cDeepSakura = new THREE.Color('#ffc2d9');
  const instCol = new THREE.Color();

  let cIdx = 0;
  canopyCenters.forEach((ball, bIdx) => {
    for (let k = 0; k < clustersPerBall; k++) {
      const seed = bIdx * 131 + k * 17;
      // 黃金螺旋球殼分佈 + 適度半徑抖動，讓花冠飽滿蓬鬆不空洞
      const u = seededRand(seed + 1);
      const v = seededRand(seed + 2);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const rad = ball.r * (0.42 + 0.58 * Math.pow(seededRand(seed + 3), 0.45));

      const ox = rad * Math.sin(phi) * Math.cos(theta);
      const oy = rad * Math.cos(phi) * 0.76; // 略微扁圓蓬鬆雲團比例
      const oz = rad * Math.sin(phi) * Math.sin(theta);

      dummy.position.set(ball.pos.x + ox, ball.pos.y + oy, ball.pos.z + oz);
      dummy.rotation.set(
        seededRand(seed + 4) * Math.PI,
        seededRand(seed + 5) * Math.PI * 2,
        seededRand(seed + 6) * Math.PI
      );
      const s = (0.62 + seededRand(seed + 7) * 0.52) * (ball.r * 0.68);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      blossomInst.setMatrixAt(cIdx, dummy.matrix);

      // 依據在花團中的上下與朝陽位置賦予手繪動畫般的粉白至櫻桃粉漸層！
      const heightNorm = THREE.MathUtils.clamp((oy / ball.r) * 0.5 + 0.5, 0, 1);
      instCol.copy(cDeepSakura).lerp(cMidPink, THREE.MathUtils.clamp(heightNorm * 1.35, 0, 1));
      if (heightNorm > 0.55) {
        instCol.lerp(cTopLight, (heightNorm - 0.55) * 1.8);
      }
      blossomInst.setColorAt(cIdx, instCol);
      cIdx++;
    }
  });
  blossomInst.instanceMatrix.needsUpdate = true;
  blossomInst.instanceColor.needsUpdate = true;
  group.add(blossomInst);

  // =========================================================================
  // 2. 車站後方海岸翠綠灌木叢、野花與隨風搖曳的水岸蘆葦草 (Coastal Greenery & Wildflowers)
  // =========================================================================
  const bushGeo = new THREE.IcosahedronGeometry(1, 2);
  {
    const p = bushGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const puff = 1.0 + 0.14 * Math.sin(vx * 4.2) * Math.cos(vz * 4.2);
      p.setXYZ(i, vx * puff, vy * 0.72 * puff, vz * puff);
    }
    bushGeo.computeVertexNormals();
  }
  const bushMat = new THREE.MeshStandardMaterial({
    color: '#5ca856',
    roughness: 0.78,
  });
  enhanceAnimeMaterial(bushMat, sharedUniforms, {
    shadowTintStrength: 0.42,
    windSway: true,
    swayAmp: 0.04,
    foliageSSS: true,
    sssColor: '#b5f279',
  });

  const bushCount = 52;
  const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;
  const bushTones = ['#58a653', '#6cb85c', '#4b914c', '#7ac466'];

  for (let i = 0; i < bushCount; i++) {
    const bz = THREE.MathUtils.lerp(13.5, -24.0, i / (bushCount - 1)) + (seededRand(i * 5) - 0.5) * 1.2;
    const bx = -7.0 - seededRand(i * 11) * 3.8;
    const by = 0.95 + THREE.MathUtils.clamp((-bx - 6.8) * 0.24, 0, 1.5);
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, seededRand(i * 7) * Math.PI * 2, 0);
    const sc = 0.4 + seededRand(i * 13) * 0.55;
    dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
    bushInst.setColorAt(i, new THREE.Color(bushTones[i % bushTones.length]));
  }
  bushInst.instanceMatrix.needsUpdate = true;
  bushInst.instanceColor.needsUpdate = true;
  group.add(bushInst);

  // 灌木間綻放的海濱野花星點 (暖黃、純白、櫻粉小花朵 InstancedMesh)
  const wildFlowerCount = 140;
  const wfGeo = new THREE.SphereGeometry(0.065, 6, 6);
  const wfMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
  enhanceAnimeMaterial(wfMat, sharedUniforms, { windSway: true, swayAmp: 0.05 });
  const wfInst = new THREE.InstancedMesh(wfGeo, wfMat, wildFlowerCount);
  const wfPalette = ['#fff59e', '#ffffff', '#ffb5d0', '#ffe082'];

  for (let i = 0; i < wildFlowerCount; i++) {
    const fz = THREE.MathUtils.lerp(13.0, -23.0, seededRand(i * 19));
    const fx = -6.75 - seededRand(i * 23) * 2.4;
    const fy = 1.22 + THREE.MathUtils.clamp((-fx - 6.7) * 0.25, 0, 1.2) + seededRand(i * 29) * 0.45;
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.75 + seededRand(i * 31) * 0.7);
    dummy.updateMatrix();
    wfInst.setMatrixAt(i, dummy.matrix);
    wfInst.setColorAt(i, new THREE.Color(wfPalette[i % wfPalette.length]));
  }
  wfInst.instanceMatrix.needsUpdate = true;
  wfInst.instanceColor.needsUpdate = true;
  group.add(wfInst);

  // =========================================================================
  // 3. 遠方孤島紅白海岸燈塔 (Red-and-White Coastal Lighthouse + 夜間旋轉探照光束！)
  // =========================================================================
  // 擺放在右遠方海面 (X = 56, Z = -142)，在主鏡頭中恰位於行駛電車與海天雲塔右側，完美復刻概念圖構圖！
  const lighthouseGroup = new THREE.Group();
  lighthouseGroup.position.set(56.0, 0.0, -142.0);
  group.add(lighthouseGroup);

  const islandRockMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    color: '#76827c',
    roughness: 0.85,
  });
  enhanceAnimeMaterial(islandRockMat, sharedUniforms);

  const islandGrassMat = new THREE.MeshStandardMaterial({
    color: '#5a8f62',
    roughness: 0.82,
  });
  enhanceAnimeMaterial(islandGrassMat, sharedUniforms);

  // 燈塔礁岩小島基座
  const isletBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 11.8, 2.4, 18), islandRockMat);
  isletBase.scale.set(1.25, 1.0, 0.92);
  isletBase.position.y = 0.55;
  const isletCap = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 7.3, 1.1, 16), islandGrassMat);
  isletCap.scale.set(1.2, 1.0, 0.9);
  isletCap.position.y = 2.05;
  lighthouseGroup.add(isletBase, isletCap);

  // 燈塔小島岸邊附屬礁石群
  for (let r = 0; r < 7; r++) {
    const ang = (r / 7) * Math.PI * 2;
    const subRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 + (r % 3) * 0.6, 1), islandRockMat);
    subRock.position.set(Math.cos(ang) * 9.8, 0.25, Math.sin(ang) * 7.6);
    subRock.scale.set(1.3, 0.65, 1.1);
    lighthouseGroup.add(subRock);
  }

  // 紅白相間圓錐燈塔主塔身 (White Base -> Red Band -> White Upper -> Black Gallery -> Glass Lantern -> Red Dome)
  const lhWhiteMat = new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: 0.55 });
  const lhRedMat = new THREE.MeshStandardMaterial({ color: '#d44c42', roughness: 0.52 });
  const lhDarkMat = new THREE.MeshStandardMaterial({ color: '#2b353b', roughness: 0.45, metalness: 0.5 });
  enhanceAnimeMaterial(lhWhiteMat, sharedUniforms);
  enhanceAnimeMaterial(lhRedMat, sharedUniforms);

  const lhTower = new THREE.Group();
  lhTower.position.y = 2.55;
  lighthouseGroup.add(lhTower);

  const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 2.25, 4.2, 24), lhWhiteMat);
  seg1.position.y = 2.1;
  const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(1.64, 1.92, 3.8, 24), lhRedMat);
  seg2.position.y = 6.1;
  const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(1.40, 1.64, 3.8, 24), lhWhiteMat);
  seg3.position.y = 9.9;

  // 瞭望台黑色環形陽台與欄杆
  const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(1.92, 1.55, 0.36, 24), lhDarkMat);
  galleryDeck.position.y = 11.95;
  const galleryRail = new THREE.Mesh(new THREE.CylinderGeometry(1.90, 1.90, 0.65, 24, 1, true), lhDarkMat);
  galleryRail.material = new THREE.MeshStandardMaterial({
    color: '#2b353b',
    wireframe: false,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  galleryRail.position.y = 12.45;

  // 發光玻璃燈室與紅色圓頂風向尖頂
  const lanternMat = new THREE.MeshStandardMaterial({
    color: '#fff9e6',
    emissive: new THREE.Color('#ffd075'),
    emissiveIntensity: 0.25,
    roughness: 0.15,
  });
  const lanternRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 1.85, 20), lanternMat);
  lanternRoom.position.y = 13.05;

  const cupola = new THREE.Mesh(
    new THREE.SphereGeometry(1.28, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    lhRedMat
  );
  cupola.position.y = 13.9;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 10), lhRedMat);
  spire.position.y = 15.45;

  lhTower.add(seg1, seg2, seg3, galleryDeck, galleryRail, lanternRoom, cupola, spire);

  // 燈塔夜間緩慢旋轉的雙向溫暖體積光束錐 (Volumetric Light Beam Cones)
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, 13.05, 0);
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
        // 避免 MSAA 邊緣外插時 vUv.y < 0 或掠射零向量產生 NaN 並經 Bloom 擴散遮蔽畫面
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

  const BEAM_LEN = 125.0;
  const coneGeo = new THREE.ConeGeometry(11.5, BEAM_LEN, 24, 1, true);
  // Cone 頂點在 +Y (vUv.y = 1)，底面在 -Y (vUv.y = 0)
  for (const dirSign of [-1, 1]) {
    const cg = coneGeo.clone();
    cg.translate(0, -BEAM_LEN * 0.5, 0);
    cg.rotateZ(dirSign * (Math.PI / 2 - 0.04)); // 微微向下掠過海面
    const beamMesh = new THREE.Mesh(cg, beamMat);
    beamPivot.add(beamMesh);
  }

  // =========================================================================
  // 4. 遠海層疊空氣透視群島與淡藍遠山 (Distant Atmospheric Mountains & Islands)
  // =========================================================================
  const mountainMat = new THREE.MeshStandardMaterial({
    color: '#6b94ab',
    roughness: 0.92,
    metalness: 0.0,
  });
  enhanceAnimeMaterial(mountainMat, sharedUniforms, { shadowTintStrength: 0.5, wettable: false });

  function createMountainIsland(width, height, depth, seed) {
    // 使用高細分圓頂地形取代生硬圓錐，塑造柔和自然的多峰海岸山脊輪廓
    const g = new THREE.PlaneGeometry(width * 2.2, depth * 2.2, 36, 24);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const nx = x / width, nz = z / depth;
      const r2 = nx * nx + nz * nz;
      const env = Math.max(0, 1.0 - r2);
      const peak1 = Math.exp(-((nx + 0.25) * (nx + 0.25) * 3.8 + nz * nz * 4.5));
      const peak2 = Math.exp(-((nx - 0.32) * (nx - 0.32) * 4.2 + (nz - 0.1) * (nz - 0.1) * 5.0)) * 0.78;
      const ridge = (Math.sin(x * 0.08 + seed) * 0.18 + Math.cos(z * 0.11 - seed) * 0.14 + 0.85);
      const y = (peak1 + peak2) * env * height * ridge - 0.65 - (1.0 - env) * 4.5;
      p.setY(i, y);
    }
    g.computeVertexNormals();
    return g;
  }

  // 遠方海平線兩側島嶼群（刻意留出中央至軌道消逝點與積雨雲之間的遼闊海天留白！）
  const distantIslands = [
    { x: 118, z: -225, w: 42, h: 13.5, d: 24, seed: 1.2 },
    { x: 175, z: -275, w: 58, h: 19.0, d: 30, seed: 2.7 },
    { x: -68, z: -230, w: 54, h: 15.0, d: 28, seed: 4.1 },
    { x: -135, z: -275, w: 72, h: 22.0, d: 36, seed: 5.8 },
  ];
  for (const isl of distantIslands) {
    const m = new THREE.Mesh(createMountainIsland(isl.w, isl.h, isl.d, isl.seed), mountainMat);
    m.position.set(isl.x, 0.0, isl.z);
    group.add(m);
  }

  function update(elapsed, lighthouseBeamStrength = 0.0, fogColor = null) {
    // 燈塔光束緩慢優雅旋轉
    beamPivot.rotation.y = elapsed * 0.42;
    beamUniforms.uOpacity.value = lighthouseBeamStrength;
    lanternMat.emissiveIntensity = 0.2 + lighthouseBeamStrength * 3.2;

    // 遠山隨時間氛圍融合海平線水氣色調
    if (fogColor) {
      mountainMat.color.set('#5f879e').lerp(fogColor, 0.48);
    }
  }

  return {
    group,
    update,
  };
}

import * as THREE from 'three';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';
import { applyUnderwaterCaustics } from './seabedAndTrack.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';

/**
 * 「海の終駅 · THE OCEAN TERMINUS」日式海岸車站精密程式化建模
 * 融合石砌海中橋墩、傳統切妻瓦頂木造候車亭、復古墨綠鑄鐵雕花雨棚與豐富日式生活敘事細節
 */
export function buildCoastalStation({ textures, sharedUniforms, causticsStrengthUniform }) {
  const group = new THREE.Group();
  group.name = 'OceanTerminusStation';

  const PLATFORM_Y = 0.92;
  const EDGE_X = -1.48;      // 緊鄰軌道左側
  const BACK_X = -6.75;
  const PLAT_WIDTH = EDGE_X - BACK_X; // 5.27m
  const PLAT_CENTER_X = (EDGE_X + BACK_X) * 0.5;
  const Z_FRONT = 12.6;
  const Z_BACK = -21.6;
  const PLAT_LEN = Z_FRONT - Z_BACK; // 34.2m
  const PLAT_CENTER_Z = (Z_FRONT + Z_BACK) * 0.5; // -4.5m

  // =========================================================================
  // 材質庫 (全面接入二次元冷暖光影與雨天濕潤反射)
  // =========================================================================
  const stonePierMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.035,
    color: '#c8c3b8',
    roughness: 0.82,
    metalness: 0.04,
  });
  applyUnderwaterCaustics(stonePierMat, sharedUniforms, causticsStrengthUniform);

  const copingStoneMat = new THREE.MeshStandardMaterial({
    map: textures.platformMap,
    color: '#e5dfd2',
    roughness: 0.72,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(copingStoneMat, sharedUniforms);

  const tactileMat = new THREE.MeshStandardMaterial({
    color: '#e8be3b',
    roughness: 0.58,
    metalness: 0.08,
  });
  enhanceAnimeMaterial(tactileMat, sharedUniforms);

  const safetyLineMat = new THREE.MeshStandardMaterial({
    color: '#f5f4ef',
    roughness: 0.65,
  });
  enhanceAnimeMaterial(safetyLineMat, sharedUniforms);

  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#6b4930',
    roughness: 0.74,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(darkTimberMat, sharedUniforms);

  const warmCedarMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#a37149',
    roughness: 0.68,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(warmCedarMat, sharedUniforms);

  const plasterMat = new THREE.MeshStandardMaterial({
    color: '#f6f1e4',
    roughness: 0.85,
    metalness: 0.02,
  });
  enhanceAnimeMaterial(plasterMat, sharedUniforms, { shadowTintStrength: 0.42 });

  const roofTileMat = new THREE.MeshStandardMaterial({
    map: textures.roofMap,
    bumpMap: textures.roofBumpMap,
    bumpScale: 0.045,
    color: '#b8c8d8',
    roughness: 0.48,
    metalness: 0.18,
  });
  enhanceAnimeMaterial(roofTileMat, sharedUniforms, { rimMultiplier: 1.2 });

  // 復古墨綠鑄鐵雨棚骨架材質
  const castIronMat = new THREE.MeshStandardMaterial({
    color: '#2e584e',
    roughness: 0.42,
    metalness: 0.52,
  });
  enhanceAnimeMaterial(castIronMat, sharedUniforms, { rimMultiplier: 1.15 });

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d8ae5e',
    roughness: 0.3,
    metalness: 0.82,
  });
  enhanceAnimeMaterial(brassMat, sharedUniforms);

  const glassWindowMat = new THREE.MeshPhysicalMaterial({
    color: '#dff4ff',
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.46,
    reflectivity: 0.9,
  });

  // 隨時間氛圍調整亮度的動態自發光材質集合
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff6df',
    emissive: new THREE.Color('#ffb85c'),
    emissiveIntensity: 0.2,
    roughness: 0.2,
  });

  const signFaceMat = new THREE.MeshStandardMaterial({
    map: textures.stationSignMap,
    emissiveMap: textures.stationSignMap,
    emissive: new THREE.Color('#fff0cf'),
    emissiveIntensity: 0.12,
    roughness: 0.35,
  });

  const clockFaceMat = new THREE.MeshStandardMaterial({
    map: textures.clockFaceMap,
    emissiveMap: textures.clockFaceMap,
    emissive: new THREE.Color('#ffe8ba'),
    emissiveIntensity: 0.1,
    roughness: 0.35,
  });

  const cafeGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe5b8',
    emissive: new THREE.Color('#ff9d3b'),
    emissiveIntensity: 0.35,
    roughness: 0.6,
  });

  // =========================================================================
  // 1. 海中石砌橋墩基座與厚實花崗岩月台緣石 (Masonry Piers & Platform Deck)
  // =========================================================================
  // 後側擋海石牆 (X = -4.9 ~ -6.75)
  const seawallGeo = new THREE.BoxGeometry(2.2, 1.45, PLAT_LEN - 0.3);
  const seawall = new THREE.Mesh(seawallGeo, stonePierMat);
  seawall.position.set(BACK_X + 1.1, 0.05, PLAT_CENTER_Z);
  seawall.castShadow = true;
  seawall.receiveShadow = true;
  group.add(seawall);

  // 前側浸入清澈淺海的 8 座獨立石砌橋墩 (留出橋墩間的通海孔洞，讓陽光與青綠海水穿透月台下方！)
  const pierCount = 8;
  const pierGeo = new THREE.BoxGeometry(2.65, 1.32, 1.75);
  for (let i = 0; i < pierCount; i++) {
    const pz = THREE.MathUtils.lerp(Z_FRONT - 1.4, Z_BACK + 1.4, i / (pierCount - 1));
    const pier = new THREE.Mesh(pierGeo, stonePierMat);
    pier.position.set(EDGE_X - 1.42, 0.04, pz);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
  }

  // 月台主鋪面大板
  const deckGeo = new THREE.BoxGeometry(PLAT_WIDTH - 0.14, 0.18, PLAT_LEN - 0.16);
  const deck = new THREE.Mesh(deckGeo, copingStoneMat);
  deck.position.set(PLAT_CENTER_X - 0.05, PLATFORM_Y - 0.09, PLAT_CENTER_Z);
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // 靠軌道側突出的倒角花崗岩緣石列 (Segmented Coping Edge Blocks)
  const copingSegs = 22;
  const segLen = PLAT_LEN / copingSegs;
  const copingBlockGeo = new THREE.BoxGeometry(0.46, 0.23, segLen - 0.03);
  for (let i = 0; i < copingSegs; i++) {
    const cz = Z_FRONT - (i + 0.5) * segLen;
    const cb = new THREE.Mesh(copingBlockGeo, copingStoneMat);
    cb.position.set(EDGE_X - 0.21, PLATFORM_Y - 0.095, cz);
    cb.castShadow = true;
    cb.receiveShadow = true;
    group.add(cb);
  }

  // 黃色立體導盲磚帶與白色安全邊線
  const tactileStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.014, PLAT_LEN - 1.2),
    tactileMat
  );
  tactileStrip.position.set(EDGE_X - 0.72, PLATFORM_Y + 0.007, PLAT_CENTER_Z);
  tactileStrip.receiveShadow = true;

  const whiteLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.008, PLAT_LEN - 1.2),
    safetyLineMat
  );
  whiteLine.position.set(EDGE_X - 0.48, PLATFORM_Y + 0.004, PLAT_CENTER_Z);
  group.add(tactileStrip, whiteLine);

  // =========================================================================
  // 2. 日式切妻瓦頂木造候車亭與溫暖車站咖啡小賣部 (Waiting Pavilion & Coffee Kiosk)
  // =========================================================================
  const PAV_Z_FRONT = 5.4;
  const PAV_Z_BACK = -16.4;
  const PAV_LEN = PAV_Z_FRONT - PAV_Z_BACK; // 21.8m
  const PAV_CZ = (PAV_Z_FRONT + PAV_Z_BACK) * 0.5; // -5.5m
  const PAV_FRONT_X = -4.15;
  const PAV_BACK_X = -6.45;
  const PAV_CX = (PAV_FRONT_X + PAV_BACK_X) * 0.5; // -5.3m
  const PAV_W = PAV_FRONT_X - PAV_BACK_X; // 2.3m
  const WALL_H = 3.05;

  const pavilion = new THREE.Group();
  group.add(pavilion);

  // 候車亭木地板微抬高基座
  const pavBase = new THREE.Mesh(
    new THREE.BoxGeometry(PAV_W + 0.2, 0.08, PAV_LEN + 0.2),
    stonePierMat
  );
  pavBase.position.set(PAV_CX, PLATFORM_Y + 0.04, PAV_CZ);
  pavBase.receiveShadow = true;
  pavilion.add(pavBase);

  // 木立柱群 (前後兩排各 6 根深杉木角柱)
  const postGeo = new THREE.BoxGeometry(0.16, WALL_H, 0.16);
  const bayZs = [];
  for (let i = 0; i < 6; i++) {
    bayZs.push(THREE.MathUtils.lerp(PAV_Z_FRONT, PAV_Z_BACK, i / 5));
  }
  for (const bz of bayZs) {
    for (const px of [PAV_FRONT_X, PAV_BACK_X]) {
      const post = new THREE.Mesh(postGeo, darkTimberMat);
      post.position.set(px, PLATFORM_Y + 0.08 + WALL_H * 0.5, bz);
      post.castShadow = true;
      post.receiveShadow = true;
      pavilion.add(post);
    }
  }

  // 縱向與橫向冠樑 (Top & Mid Timber Beams)
  for (const px of [PAV_FRONT_X, PAV_BACK_X]) {
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, PAV_LEN + 0.24), darkTimberMat);
    topBeam.position.set(px, PLATFORM_Y + WALL_H, PAV_CZ);
    topBeam.castShadow = true;
    pavilion.add(topBeam);
  }

  // 後牆分區建構：前 3 跨為半開放木護牆 + 通透玻璃格柵窗 (可見後方盛開櫻花！)，後 2 跨為封閉溫馨咖啡小賣部包廂！
  for (let b = 0; b < 5; b++) {
    const z1 = bayZs[b];
    const z2 = bayZs[b + 1];
    const span = Math.abs(z1 - z2) - 0.14;
    const cz = (z1 + z2) * 0.5;

    // 後牆下半部杉木護牆板 (Wainscoting)
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.12, span), warmCedarMat);
    wainscot.position.set(PAV_BACK_X, PLATFORM_Y + 0.64, cz);
    wainscot.castShadow = true;
    wainscot.receiveShadow = true;
    pavilion.add(wainscot);

    if (b === 0 || b === 2) {
      // 白灰泥牆跨間 (供張貼復古旅行海報與靠牆候車長椅！)
      const upperWall = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.85, span), plasterMat);
      upperWall.position.set(PAV_BACK_X, PLATFORM_Y + 2.12, cz);
      upperWall.castShadow = true;
      upperWall.receiveShadow = true;
      pavilion.add(upperWall);

      // 前排此處全開放供旅客進出候車亭，上方加一道優雅白灰泥垂壁 (gger-transom)
      const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, span), plasterMat);
      frontHeader.position.set(PAV_FRONT_X, PLATFORM_Y + WALL_H - 0.35, cz);
      pavilion.add(frontHeader);
    } else if (b === 1) {
      // 通透日式木格柵大景觀窗跨間 (陽光與後方櫻花花影直接灑入月台！)
      const glassPane = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.45, span), glassWindowMat);
      glassPane.position.set(PAV_BACK_X, PLATFORM_Y + 1.92, cz);
      pavilion.add(glassPane);
      for (let m = -2; m <= 2; m++) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.48, 0.045), darkTimberMat);
        mullion.position.set(PAV_BACK_X, PLATFORM_Y + 1.92, cz + m * (span / 5.2));
        pavilion.add(mullion);
      }
      const transom = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, span), plasterMat);
      transom.position.set(PAV_BACK_X, PLATFORM_Y + 2.84, cz);
      pavilion.add(transom);
    }
  }

  // 左端山牆 (北側/前景側端牆：下半杉木護牆 + 上半白灰泥 + 木格小窗)
  const northWainscot = new THREE.Mesh(new THREE.BoxGeometry(PAV_W - 0.1, 1.15, 0.1), warmCedarMat);
  northWainscot.position.set(PAV_CX, PLATFORM_Y + 0.65, PAV_Z_FRONT);
  const northPlaster = new THREE.Mesh(new THREE.BoxGeometry(PAV_W - 0.1, 1.85, 0.09), plasterMat);
  northPlaster.position.set(PAV_CX, PLATFORM_Y + 2.14, PAV_Z_FRONT);
  pavilion.add(northWainscot, northPlaster);

  // ---- 後段兩跨 (b = 3, 4: Z in [-7.68, -16.4])：溫馨車站咖啡外帶小店 (Station Coffee Kiosk) ----
  const kioskZ1 = bayZs[3];
  const kioskZ2 = bayZs[5];
  const kioskLen = Math.abs(kioskZ1 - kioskZ2) - 0.1;
  const kioskCZ = (kioskZ1 + kioskZ2) * 0.5;

  // 小店封閉外牆與溫暖發光室內空間
  const kioskBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.88, kioskLen), plasterMat);
  kioskBack.position.set(PAV_BACK_X, PLATFORM_Y + 2.12, kioskCZ);
  const kioskSouth = new THREE.Mesh(new THREE.BoxGeometry(PAV_W, WALL_H - 0.1, 0.1), plasterMat);
  kioskSouth.position.set(PAV_CX, PLATFORM_Y + WALL_H * 0.5, kioskZ2);
  const kioskPartition = new THREE.Mesh(new THREE.BoxGeometry(PAV_W, WALL_H - 0.1, 0.1), plasterMat);
  kioskPartition.position.set(PAV_CX, PLATFORM_Y + WALL_H * 0.5, kioskZ1);
  pavilion.add(kioskBack, kioskSouth, kioskPartition);

  // 小店正面朝向月台的木質外帶吧台與溫暖開窗 (X = PAV_FRONT_X = -4.15)
  const kioskLowerFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.08, kioskLen), warmCedarMat);
  kioskLowerFront.position.set(PAV_FRONT_X, PLATFORM_Y + 0.62, kioskCZ);
  const kioskUpperFront = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.72, kioskLen), plasterMat);
  kioskUpperFront.position.set(PAV_FRONT_X, PLATFORM_Y + WALL_H - 0.36, kioskCZ);
  // 木質外推吧台檯面
  const counterBoard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 3.4), darkTimberMat);
  counterBoard.position.set(PAV_FRONT_X + 0.16, PLATFORM_Y + 1.16, kioskCZ + 0.6);
  counterBoard.castShadow = true;
  pavilion.add(kioskLowerFront, kioskUpperFront, counterBoard);

  // 咖啡店室內發光暖牆與吧台小道具 (手沖銅壺、白瓷咖啡杯、玻璃點心罐、招牌匾額)
  const cafeInteriorBox = new THREE.Mesh(
    new THREE.BoxGeometry(PAV_W - 0.35, WALL_H - 0.4, kioskLen - 0.35),
    cafeGlowMat
  );
  cafeInteriorBox.position.set(PAV_CX - 0.1, PLATFORM_Y + 1.55, kioskCZ);
  pavilion.add(cafeInteriorBox);

  // 咖啡壺與咖啡杯精緻小模型
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.18, 12), brassMat);
  kettle.position.set(PAV_FRONT_X + 0.18, PLATFORM_Y + 1.28, kioskCZ + 1.35);
  const cupMat = new THREE.MeshStandardMaterial({ color: '#fffdf8', roughness: 0.25 });
  for (let c = 0; c < 2; c++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.09, 10), cupMat);
    cup.position.set(PAV_FRONT_X + 0.2, PLATFORM_Y + 1.24, kioskCZ + 0.45 - c * 0.24);
    pavilion.add(cup);
  }
  const menuBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.38, 1.45),
    new THREE.MeshStandardMaterial({ color: '#2b3834', roughness: 0.7 })
  );
  menuBoard.position.set(PAV_FRONT_X + 0.08, PLATFORM_Y + 2.48, kioskCZ + 0.6);
  pavilion.add(kettle, menuBoard);

  // ---- 日式傳統雙坡切妻深灰藍瓦頂 (Gabled Tiled Roof + 山牆破風 + 棟瓦鬼瓦) ----
  const ROOF_RIDGE_Y = PLATFORM_Y + WALL_H + 1.28;
  const ROOF_EAVE_Y = PLATFORM_Y + WALL_H - 0.12;
  const ROOF_SPAN_HALF = PAV_W * 0.5 + 0.78; // 屋簷出挑 0.78m
  const slopeLen = Math.hypot(ROOF_SPAN_HALF, ROOF_RIDGE_Y - ROOF_EAVE_Y);
  const slopeAngle = Math.atan2(ROOF_RIDGE_Y - ROOF_EAVE_Y, ROOF_SPAN_HALF);
  const ROOF_TOTAL_Z = PAV_LEN + 1.7;

  // 山牆三角白灰泥牆面 (Gable Triangles)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-PAV_W * 0.5, 0);
  gableShape.lineTo(PAV_W * 0.5, 0);
  gableShape.lineTo(0, ROOF_RIDGE_Y - (PLATFORM_Y + WALL_H));
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.1, bevelEnabled: false });
  gableGeo.rotateY(Math.PI); // 讓 X 對應前後寬度 — 我們改用明確頂點旋轉對齊 X 軸
  const gableShape2 = new THREE.Shape();
  gableShape2.moveTo(-PAV_W * 0.5, 0);
  gableShape2.lineTo(PAV_W * 0.5, 0);
  gableShape2.lineTo(0, ROOF_RIDGE_Y - (PLATFORM_Y + WALL_H) + 0.05);
  gableShape2.closePath();
  const gGeo = new THREE.ShapeGeometry(gableShape2);
  for (const gz of [PAV_Z_FRONT + 0.04, PAV_Z_BACK - 0.04]) {
    const gm = new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape2, { depth: 0.12, bevelEnabled: false }),
      plasterMat
    );
    gm.position.set(PAV_CX, PLATFORM_Y + WALL_H, gz - 0.06);
    pavilion.add(gm);
  }

  // 左右雙坡釉面瓦頂板
  const roofSlabGeo = new THREE.BoxGeometry(slopeLen, 0.11, ROOF_TOTAL_Z);
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(roofSlabGeo, roofTileMat);
    slab.position.set(
      PAV_CX + side * (ROOF_SPAN_HALF * 0.5),
      (ROOF_RIDGE_Y + ROOF_EAVE_Y) * 0.5 + 0.06,
      PAV_CZ
    );
    slab.rotation.z = -side * slopeAngle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    pavilion.add(slab);

    // 前後山牆木造破風板 (Bargeboards)
    for (const endZ of [PAV_CZ + ROOF_TOTAL_Z * 0.5 - 0.06, PAV_CZ - ROOF_TOTAL_Z * 0.5 + 0.06]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.08, 0.18, 0.1), darkTimberMat);
      barge.position.set(
        PAV_CX + side * (ROOF_SPAN_HALF * 0.5),
        (ROOF_RIDGE_Y + ROOF_EAVE_Y) * 0.5,
        endZ
      );
      barge.rotation.z = -side * slopeAngle;
      pavilion.add(barge);
    }
  }

  // 屋脊立體棟瓦與兩端鬼瓦 (Ridge Beam & Onigawara Finials)
  const ridgeCylGeo = new THREE.CylinderGeometry(0.13, 0.15, ROOF_TOTAL_Z + 0.16, 12);
  ridgeCylGeo.rotateX(Math.PI / 2);
  const ridgeMesh = new THREE.Mesh(ridgeCylGeo, roofTileMat);
  ridgeMesh.position.set(PAV_CX, ROOF_RIDGE_Y + 0.12, PAV_CZ);
  ridgeMesh.castShadow = true;
  pavilion.add(ridgeMesh);

  for (const endSign of [-1, 1]) {
    const oni = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.24, 8), roofTileMat);
    oni.rotation.x = Math.PI / 2;
    oni.position.set(PAV_CX, ROOF_RIDGE_Y + 0.18, PAV_CZ + endSign * (ROOF_TOTAL_Z * 0.5 + 0.06));
    pavilion.add(oni);
  }

  // 屋簷下成排木椽條 (Exposed Eave Rafters)
  const rafterGeo = new THREE.BoxGeometry(ROOF_SPAN_HALF * 2.02, 0.06, 0.06);
  for (let rz = PAV_CZ - ROOF_TOTAL_Z * 0.48; rz <= PAV_CZ + ROOF_TOTAL_Z * 0.48; rz += 0.72) {
    const rLeft = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.065, 0.065), darkTimberMat);
    rLeft.position.set(PAV_CX - ROOF_SPAN_HALF * 0.5, (ROOF_RIDGE_Y + ROOF_EAVE_Y) * 0.5 - 0.02, rz);
    rLeft.rotation.z = slopeAngle;
    const rRight = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.065, 0.065), darkTimberMat);
    rRight.position.set(PAV_CX + ROOF_SPAN_HALF * 0.5, (ROOF_RIDGE_Y + ROOF_EAVE_Y) * 0.5 - 0.02, rz);
    rRight.rotation.z = -slopeAngle;
    pavilion.add(rLeft, rRight);
  }

  // =========================================================================
  // 3. 復古墨綠鑄鐵雕花月台雨棚 (Vintage Dark-Green Cast-Iron Filigree Canopy)
  // =========================================================================
  const CANOPY_Z_FRONT = 4.6;
  const CANOPY_Z_BACK = -15.8;
  const CANOPY_LEN = CANOPY_Z_FRONT - CANOPY_Z_BACK; // 20.4m
  const CANOPY_CZ = (CANOPY_Z_FRONT + CANOPY_Z_BACK) * 0.5;
  const CANOPY_BACK_X = PAV_FRONT_X + 0.05; // -4.10
  const CANOPY_FRONT_X = EDGE_X - 0.08;     // -1.56 (延伸覆蓋至月台邊緣！)
  const CANOPY_COL_X = EDGE_X - 0.56;       // -2.04 (前排鑄鐵立柱線)
  const CANOPY_SPAN = CANOPY_FRONT_X - CANOPY_BACK_X; // 2.54m
  const CANOPY_BACK_Y = PLATFORM_Y + 2.86;
  const CANOPY_FRONT_Y = PLATFORM_Y + 2.52;
  const canopyTilt = Math.atan2(CANOPY_BACK_Y - CANOPY_FRONT_Y, CANOPY_SPAN);
  const canopyHypot = Math.hypot(CANOPY_SPAN, CANOPY_BACK_Y - CANOPY_FRONT_Y);

  const canopyGroup = new THREE.Group();
  group.add(canopyGroup);

  // 雨棚頂板 (下層溫潤木紋天花板 + 上層墨綠銅鐵波浪防雨頂 + 四周墨綠壓邊框)
  const canopyRoof = new THREE.Mesh(
    new THREE.BoxGeometry(canopyHypot + 0.25, 0.09, CANOPY_LEN + 0.5),
    castIronMat
  );
  canopyRoof.position.set(
    (CANOPY_BACK_X + CANOPY_FRONT_X) * 0.5,
    (CANOPY_BACK_Y + CANOPY_FRONT_Y) * 0.5 + 0.08,
    CANOPY_CZ
  );
  canopyRoof.rotation.z = -canopyTilt;
  canopyRoof.castShadow = true;
  canopyRoof.receiveShadow = true;

  const canopySoffit = new THREE.Mesh(
    new THREE.BoxGeometry(canopyHypot + 0.15, 0.04, CANOPY_LEN + 0.35),
    warmCedarMat
  );
  canopySoffit.position.set(
    (CANOPY_BACK_X + CANOPY_FRONT_X) * 0.5,
    (CANOPY_BACK_Y + CANOPY_FRONT_Y) * 0.5 + 0.02,
    CANOPY_CZ
  );
  canopySoffit.rotation.z = -canopyTilt;
  canopyGroup.add(canopyRoof, canopySoffit);

  // 前緣縱向墨綠鑄鐵橫樑
  const fasciaBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.18, CANOPY_LEN + 0.4),
    castIronMat
  );
  fasciaBeam.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.04, CANOPY_CZ);
  fasciaBeam.castShadow = true;
  canopyGroup.add(fasciaBeam);

  // 輔助函式：打造精緻復古鑄鐵弧形鏤空渦卷托架 (Cast-Iron Filigree Arch Bracket)
  function createFiligreeBracket(spanW = 0.72, dropH = 0.62) {
    const bGroup = new THREE.Group();
    // 弧形主拱肋
    const curvePts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const bx = spanW * t;
      const by = -dropH * Math.pow(1 - t, 1.85);
      curvePts.push(new THREE.Vector3(bx, by, 0));
    }
    const archCurve = new THREE.CatmullRomCurve3(curvePts);
    const archMesh = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 14, 0.024, 6, false), castIronMat);
    bGroup.add(archMesh);

    // 鏤空幾何圓環裝飾 (歐日明治大正鐵道風格渦卷圓環)
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 6, 16), castIronMat);
    ring1.position.set(spanW * 0.28, -dropH * 0.3, 0);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 6, 14), castIronMat);
    ring2.position.set(spanW * 0.58, -dropH * 0.15, 0);
    bGroup.add(ring1, ring2);
    return bGroup;
  }

  // 4 根古典墨綠鑄鐵圓柱與前後左右雕花拱架
  const canopyColZs = [3.8, -2.5, -8.8, -15.0];
  const colPlinthGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.28, 8);
  const colShaftGeo = new THREE.CylinderGeometry(0.075, 0.095, 2.32, 14);
  const colRingGeo = new THREE.TorusGeometry(0.105, 0.022, 8, 16);
  colRingGeo.rotateX(Math.PI / 2);

  for (const cz of canopyColZs) {
    const plinth = new THREE.Mesh(colPlinthGeo, stonePierMat);
    plinth.position.set(CANOPY_COL_X, PLATFORM_Y + 0.14, cz);
    const shaft = new THREE.Mesh(colShaftGeo, castIronMat);
    shaft.position.set(CANOPY_COL_X, PLATFORM_Y + 1.38, cz);
    shaft.castShadow = true;
    const capRing = new THREE.Mesh(colRingGeo, castIronMat);
    capRing.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.16, cz);
    const midRing = new THREE.Mesh(colRingGeo, castIronMat);
    midRing.scale.setScalar(0.88);
    midRing.position.set(CANOPY_COL_X, PLATFORM_Y + 0.95, cz);
    canopyGroup.add(plinth, shaft, capRing, midRing);

    // 沿月台縱向 (+Z / -Z) 的左右對稱雕花拱形托架
    const bFwd = createFiligreeBracket(0.85, 0.65);
    bFwd.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.08, cz);
    bFwd.rotation.y = -Math.PI / 2;

    const bBack = createFiligreeBracket(0.85, 0.65);
    bBack.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.08, cz);
    bBack.rotation.y = Math.PI / 2;

    // 橫跨月台 (連接候車亭與鑄鐵柱) 的斜撐橫樑與雕花托架
    const crossTie = new THREE.Mesh(new THREE.BoxGeometry(CANOPY_COL_X - CANOPY_BACK_X, 0.09, 0.08), castIronMat);
    crossTie.position.set((CANOPY_COL_X + CANOPY_BACK_X) * 0.5, (CANOPY_FRONT_Y + CANOPY_BACK_Y) * 0.5 - 0.05, cz);
    crossTie.rotation.z = -canopyTilt;

    const bInward = createFiligreeBracket(0.75, 0.58);
    bInward.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.06, cz);
    bInward.rotation.y = Math.PI;

    canopyGroup.add(bFwd, bBack, crossTie, bInward);
  }

  // =========================================================================
  // 4. 指標性敘事細節：站名燈箱、即時走動雙面大鐘、玻璃風鈴、吊籃花朵、長椅、海報與旅行箱
  // =========================================================================

  // (a) 「海の終駅 · THE OCEAN TERMINUS」懸掛雙面發光站牌 (位於第一與第二鑄鐵柱跨間中央 Z = 0.65)
  const SIGN_Z = 0.65;
  const signGroup = new THREE.Group();
  signGroup.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.44, SIGN_Z);
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.92), darkTimberMat);
  signFrame.castShadow = true;
  // 朝向軌道與主鏡頭 (+X) 及朝向月台內側 (-X) 雙面站名牌
  const signPlateGeo = new THREE.PlaneGeometry(1.80, 0.52);
  const signFront = new THREE.Mesh(signPlateGeo, signFaceMat);
  signFront.rotation.y = Math.PI / 2;
  signFront.position.x = 0.075;
  const signBack = new THREE.Mesh(signPlateGeo, signFaceMat);
  signBack.rotation.y = -Math.PI / 2;
  signBack.position.x = -0.075;
  // 懸掛銅吊桿
  for (const dz of [-0.68, 0.68]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), brassMat);
    rod.position.set(0, 0.42, dz);
    signGroup.add(rod);
  }
  signGroup.add(signFrame, signFront, signBack);
  group.add(signGroup);

  // (b) 獨立古典鑄鐵柱雙面復古車站大鐘 (位於雨棚前方 Z = 6.3, X = -2.18，如同概念圖左側醒目的圓鐘！)
  const clockPoleGroup = new THREE.Group();
  clockPoleGroup.position.set(-2.18, PLATFORM_Y, 6.35);
  const cPostBase = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.42, 12), castIronMat);
  cPostBase.position.y = 0.21;
  const cPostShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 2.85, 12), castIronMat);
  cPostShaft.position.y = 1.62;
  cPostShaft.castShadow = true;
  const cArm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.06), castIronMat);
  cArm.position.set(0.24, 2.82, 0);
  const cScroll = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 6, 16), brassMat);
  cScroll.position.set(0.22, 2.66, 0);

  // 圓形黃銅鑲邊鐘殼 (錶盤朝向 +Z 與 -Z，主鏡頭從 +Z 看過去清晰無比！)
  const clockHousing = new THREE.Group();
  clockHousing.position.set(0.46, 2.52, 0);
  const bezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.14, 24).rotateX(Math.PI / 2),
    brassMat
  );
  bezel.castShadow = true;
  const dialGeo = new THREE.CircleGeometry(0.34, 24);
  const dialFwd = new THREE.Mesh(dialGeo, clockFaceMat);
  dialFwd.position.z = 0.074;
  const dialBwd = new THREE.Mesh(dialGeo, clockFaceMat);
  dialBwd.rotation.y = Math.PI;
  dialBwd.position.z = -0.074;
  clockHousing.add(bezel, dialFwd, dialBwd);

  // 3D 立體時針、分針與紅銅秒針 (前後雙面同步轉動)
  const handMat = new THREE.MeshStandardMaterial({ color: '#1b262c', roughness: 0.4 });
  const secHandMat = new THREE.MeshStandardMaterial({ color: '#c43c35', roughness: 0.3 });
  const clockHands = [];

  for (const sideSign of [1, -1]) {
    const hPivot = new THREE.Group();
    const mPivot = new THREE.Group();
    const sPivot = new THREE.Group();
    const zOff = sideSign * 0.082;
    hPivot.position.z = zOff;
    mPivot.position.z = zOff + sideSign * 0.004;
    sPivot.position.z = zOff + sideSign * 0.008;
    if (sideSign === -1) {
      hPivot.rotation.y = Math.PI;
      mPivot.rotation.y = Math.PI;
      sPivot.rotation.y = Math.PI;
    }

    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.19, 0.006), handMat);
    hBar.position.y = 0.075;
    hPivot.add(hBar);

    const mBar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.27, 0.006), handMat);
    mBar.position.y = 0.115;
    mPivot.add(mBar);

    const sBar = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.29, 0.006), secHandMat);
    sBar.position.y = 0.11;
    sPivot.add(sBar);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), brassMat);
    cap.position.z = zOff + sideSign * 0.01;
    clockHousing.add(hPivot, mPivot, sPivot, cap);
    clockHands.push({ hPivot, mPivot, sPivot });
  }

  clockPoleGroup.add(cPostBase, cPostShaft, cArm, cScroll, clockHousing);
  group.add(clockPoleGroup);

  // (c) 隨海風輕晃的日式透明冰藍玻璃風鈴 (Glass Furin & Tanzaku Paper Strip)
  const furinPivots = [];
  const furinGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#bdeeff',
    roughness: 0.06,
    metalness: 0.0,
    transparent: true,
    opacity: 0.62,
  });
  const tanzakuMat = new THREE.MeshStandardMaterial({
    color: '#e6f6ff',
    emissive: new THREE.Color('#8ad4ff'),
    emissiveIntensity: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.6,
  });

  for (const [fx, fy, fz] of [
    [CANOPY_COL_X - 0.12, CANOPY_FRONT_Y - 0.12, 3.05],
    [PAV_FRONT_X + 0.25, CANOPY_BACK_Y - 0.18, -6.8],
  ]) {
    const fRoot = new THREE.Group();
    fRoot.position.set(fx, fy, fz);
    const stringTop = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 6), handMat);
    stringTop.position.y = -0.12;
    const bellDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.76),
      furinGlassMat
    );
    bellDome.position.y = -0.28;

    // 隨風獨立大幅搖擺的短冊紙籤樞紐
    const stripPivot = new THREE.Group();
    stripPivot.position.y = -0.30;
    const stringLow = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 6), handMat);
    stringLow.position.y = -0.09;
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.30, 1, 4), tanzakuMat);
    paper.position.y = -0.31;
    paper.rotation.y = 0.6;
    stripPivot.add(stringLow, paper);

    fRoot.add(stringTop, bellDome, stripPivot);
    group.add(fRoot);
    furinPivots.push({ fRoot, stripPivot, phase: fz * 0.7 });
  }

  // (d) 雨棚懸掛盛開花籃 (Hanging Flower Baskets)
  const basketPotMat = new THREE.MeshStandardMaterial({ color: '#7d5638', roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#4d9c4e', roughness: 0.65 });
  enhanceAnimeMaterial(leafMat, sharedUniforms);
  const flowerColors = ['#ff9ebb', '#fff2a6', '#ffb8d2', '#ffffff'];
  const flowerMats = flowerColors.map((c) => {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
    enhanceAnimeMaterial(m, sharedUniforms);
    return m;
  });

  const basketPivots = [];
  for (const bz of [1.85, -0.55, -5.65, -11.9]) {
    const bPivot = new THREE.Group();
    bPivot.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.12, bz);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.38, 6), castIronMat);
    chain.position.y = -0.19;
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.10, 0.14, 12),
      basketPotMat
    );
    pot.position.y = -0.38;
    bPivot.add(chain, pot);

    // 多簇層次小綠葉團 + 細膩繽紛垂墜小花朵（取代單一綠球）
    for (let lf = 0; lf < 8; lf++) {
      const la = (lf / 8) * Math.PI * 2;
      const lMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 1), leafMat);
      lMesh.scale.set(1.15, 0.7, 1.0);
      lMesh.position.set(Math.cos(la) * 0.12, -0.32 - (lf % 2) * 0.04, Math.sin(la) * 0.12);
      bPivot.add(lMesh);
    }
    for (let f = 0; f < 16; f++) {
      const ang = (f / 16) * Math.PI * 2 + (f % 3) * 0.2;
      const rad = 0.08 + (f % 4) * 0.04;
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 6, 6),
        flowerMats[f % flowerMats.length]
      );
      fl.position.set(Math.cos(ang) * rad, -0.27 - (f % 3) * 0.045, Math.sin(ang) * rad);
      bPivot.add(fl);
    }
    group.add(bPivot);
    basketPivots.push(bPivot);
  }

  // (e) 木製復古候車長椅、旅人皮革旅行箱、旅行海報與分類回收箱
  function createStationBench() {
    const bg = new THREE.Group();
    const seatPlankGeo = new THREE.BoxGeometry(0.09, 0.035, 1.92);
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(seatPlankGeo, warmCedarMat);
      sp.position.set(-0.16 + s * 0.11, 0.45, 0);
      sp.castShadow = true;
      bg.add(sp);
    }
    for (let b = 0; b < 3; b++) {
      const bp = new THREE.Mesh(seatPlankGeo, warmCedarMat);
      bp.position.set(-0.24 - b * 0.025, 0.62 + b * 0.12, 0);
      bp.rotation.z = 0.18;
      bp.castShadow = true;
      bg.add(bp);
    }
    for (const lz of [-0.78, 0.78]) {
      const legF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.06), castIronMat);
      legF.position.set(0.14, 0.225, lz);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.06), castIronMat);
      legB.position.set(-0.24, 0.44, lz);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.055), castIronMat);
      arm.position.set(-0.04, 0.62, lz);
      bg.add(legF, legB, arm);
    }
    return bg;
  }

  const bench1 = createStationBench();
  bench1.position.set(PAV_BACK_X + 0.55, PLATFORM_Y + 0.08, 3.2);
  const bench2 = createStationBench();
  bench2.position.set(PAV_FRONT_X + 0.48, PLATFORM_Y, -3.3);
  const bench3 = createStationBench();
  bench3.position.set(PAV_BACK_X + 0.55, PLATFORM_Y + 0.08, -5.5);
  group.add(bench1, bench2, bench3);

  // 旅人遺留的兩只復古皮革旅行箱 (附黃銅包角與皮提把)
  const leatherMat1 = new THREE.MeshStandardMaterial({ color: '#8c4a2d', roughness: 0.55 });
  const leatherMat2 = new THREE.MeshStandardMaterial({ color: '#c48f5a', roughness: 0.6 });
  enhanceAnimeMaterial(leatherMat1, sharedUniforms);
  enhanceAnimeMaterial(leatherMat2, sharedUniforms);

  const suitcaseGroup = new THREE.Group();
  suitcaseGroup.position.set(PAV_FRONT_X + 0.55, PLATFORM_Y, -1.75);
  const case1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.42, 0.58), leatherMat1);
  case1.position.set(0, 0.21, 0);
  case1.rotation.y = 0.22;
  case1.castShadow = true;
  const handle1 = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 6, 12, Math.PI), leatherMat1);
  handle1.rotation.y = Math.PI / 2 + 0.22;
  handle1.position.set(0, 0.42, 0);

  const case2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.34), leatherMat2);
  case2.position.set(0.32, 0.09, 0.22);
  case2.rotation.y = -0.35;
  case2.castShadow = true;
  suitcaseGroup.add(case1, handle1, case2);
  group.add(suitcaseGroup);

  // 候車亭牆面兩幅復古海岸鐵道旅行海報
  const poster1Mat = new THREE.MeshStandardMaterial({ map: textures.posterLighthouseMap, roughness: 0.55 });
  const poster2Mat = new THREE.MeshStandardMaterial({ map: textures.posterSunsetMap, roughness: 0.55 });
  const posterGeo = new THREE.PlaneGeometry(0.76, 1.02);
  const pFrameGeo = new THREE.BoxGeometry(0.04, 1.10, 0.84);

  const p1Frame = new THREE.Mesh(pFrameGeo, darkTimberMat);
  p1Frame.position.set(PAV_BACK_X + 0.06, PLATFORM_Y + 2.02, 3.7);
  const p1 = new THREE.Mesh(posterGeo, poster1Mat);
  p1.rotation.y = Math.PI / 2;
  p1.position.set(PAV_BACK_X + 0.085, PLATFORM_Y + 2.02, 3.7);

  const p2Frame = new THREE.Mesh(pFrameGeo, darkTimberMat);
  p2Frame.position.set(PAV_BACK_X + 0.06, PLATFORM_Y + 2.02, -5.5);
  const p2 = new THREE.Mesh(posterGeo, poster2Mat);
  p2.rotation.y = Math.PI / 2;
  p2.position.set(PAV_BACK_X + 0.085, PLATFORM_Y + 2.02, -5.5);
  group.add(p1Frame, p1, p2Frame, p2);

  // 月台兩端與後方日式白色/杉木柵欄 (Wooden Picket Fence)
  const fenceMat = new THREE.MeshStandardMaterial({ color: '#d8d2c5', roughness: 0.75 });
  enhanceAnimeMaterial(fenceMat, sharedUniforms);

  function buildFenceSegment(x1, z1, x2, z2) {
    const fg = new THREE.Group();
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    fg.position.set(x1, PLATFORM_Y, z1);
    fg.rotation.y = angle;

    for (const ry of [0.35, 0.78]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, dist), fenceMat);
      rail.position.set(0, ry, dist * 0.5);
      rail.castShadow = true;
      fg.add(rail);
    }
    const pickets = Math.max(2, Math.floor(dist / 0.36));
    const picketGeo = new THREE.BoxGeometry(0.065, 0.96, 0.065);
    for (let i = 0; i <= pickets; i++) {
      const pk = new THREE.Mesh(picketGeo, fenceMat);
      pk.position.set(0, 0.48, (i / pickets) * dist);
      pk.castShadow = true;
      fg.add(pk);
    }
    return fg;
  }

  group.add(
    buildFenceSegment(BACK_X + 0.25, Z_FRONT - 0.3, EDGE_X - 1.2, Z_FRONT - 0.3),
    buildFenceSegment(BACK_X + 0.25, Z_FRONT - 0.3, BACK_X + 0.25, PAV_Z_FRONT + 0.1),
    buildFenceSegment(BACK_X + 0.25, PAV_Z_BACK - 0.1, BACK_X + 0.25, Z_BACK + 0.3),
    buildFenceSegment(BACK_X + 0.25, Z_BACK + 0.3, EDGE_X - 1.2, Z_BACK + 0.3)
  );

  // =========================================================================
  // 5. 車站雨棚與咖啡窗溫暖燈光系統 (隨黃昏/藍調/星夜/微雨平滑點亮)
  // =========================================================================
  const stationLights = [];

  // 雨棚下 2 盞復古黃銅玻璃吊燈燈具 (外觀保留 3 盞，點光精簡為 2 盞覆蓋全月台以提升效能)
  for (const lz of [2.2, -5.2, -12.4]) {
    const lx = (CANOPY_COL_X + CANOPY_BACK_X) * 0.5;
    const ly = CANOPY_FRONT_Y + 0.02;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 14, 1, true), castIronMat);
    shade.position.set(lx, ly, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), lampBulbMat);
    bulb.position.set(lx, ly - 0.06, lz);
    group.add(shade, bulb);
  }
  for (const lz of [1.5, -10.5]) {
    const lx = (CANOPY_COL_X + CANOPY_BACK_X) * 0.5;
    const ly = CANOPY_FRONT_Y - 0.18;
    const ptLight = new THREE.PointLight('#ffbe6b', 0, 18, 1.8);
    ptLight.position.set(lx, ly, lz);
    ptLight.visible = false;
    group.add(ptLight);
    stationLights.push({ light: ptLight, baseIntensity: 20 });
  }

  // 咖啡小賣部溫暖室內主燈
  const cafeLight = new THREE.PointLight('#ffa447', 0, 12, 1.8);
  cafeLight.position.set(PAV_FRONT_X + 0.35, PLATFORM_Y + 1.85, kioskCZ + 0.5);
  cafeLight.visible = false;
  group.add(cafeLight);
  stationLights.push({ light: cafeLight, baseIntensity: 18 });

  // =========================================================================
  // 5. 依 ref_station.jpg 精雕日式候車站立面附加細節
  //    (不更動既有 PLATFORM_Y / pavBase / bench1，確保兩位 VRM 人物零穿模)
  // =========================================================================
  const stationDetailGroup = new THREE.Group();
  stationDetailGroup.name = 'StationRefDetails';
  group.add(stationDetailGroup);

  const hydrangeaMat = new THREE.MeshStandardMaterial({
    map: textures.hydrangeaMap || textures.blossomClusterMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  enhanceAnimeMaterial(hydrangeaMat, sharedUniforms, { foliageSSS: true, sssColor: '#b5d8ff' });

  const wildflowerMat = new THREE.MeshStandardMaterial({
    map: textures.wildflowerClusterMap || textures.coastalGrassMap,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  enhanceAnimeMaterial(wildflowerMat, sharedUniforms, { foliageSSS: true, sssColor: '#fff2b2' });

  function addCrossedFlowerPatch(parent, x, y, z, scale, mat) {
    const fg = new THREE.PlaneGeometry(0.42 * scale, 0.38 * scale);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(fg, mat);
      m.position.set(x, y + 0.16 * scale, z);
      m.rotation.y = (i * Math.PI) / 2 + 0.35;
      parent.add(m);
    }
  }

  // (a) 前後山牆木造框架（虹樑、立束、斜木）與立體雕花木懸魚 (Gegyo)
  for (const endSign of [-1, 1]) {
    const gz = PAV_CZ + endSign * (PAV_LEN * 0.5 + 0.08);
    const beamY = PLATFORM_Y + WALL_H + 0.04;
    const kouryo = new THREE.Mesh(new THREE.BoxGeometry(PAV_W + 0.06, 0.14, 0.10), darkTimberMat);
    kouryo.position.set(PAV_CX, beamY, gz);
    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(PAV_W * 0.56, 0.11, 0.09), darkTimberMat);
    upperBeam.position.set(PAV_CX, beamY + 0.54, gz);
    const tsuka = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.18, 0.10), darkTimberMat);
    tsuka.position.set(PAV_CX, beamY + 0.60, gz);
    stationDetailGroup.add(kouryo, upperBeam, tsuka);

    // 三葉形雕花木懸魚 (Gegyo)
    const gegyoZ = PAV_CZ + endSign * (ROOF_TOTAL_Z * 0.5 - 0.14);
    const gegyoY = ROOF_RIDGE_Y - 0.24;
    const gCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.06, 6).rotateX(Math.PI / 2), warmCedarMat);
    gCenter.position.set(PAV_CX, gegyoY, gegyoZ);
    const gDrop = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 6).rotateZ(Math.PI), warmCedarMat);
    gDrop.position.set(PAV_CX, gegyoY - 0.18, gegyoZ);
    const gLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.055, 6).rotateX(Math.PI / 2), warmCedarMat);
    gLeft.position.set(PAV_CX - 0.18, gegyoY - 0.04, gegyoZ);
    const gRight = gLeft.clone();
    gRight.position.x = PAV_CX + 0.18;
    stationDetailGroup.add(gCenter, gDrop, gLeft, gRight);

    // (b) 雙角立體鬼瓦 (Onigawara Finials)
    const oniZ = PAV_CZ + endSign * (ROOF_TOTAL_Z * 0.5 + 0.08);
    const oniBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.14), roofTileMat);
    oniBase.position.set(PAV_CX, ROOF_RIDGE_Y + 0.22, oniZ);
    stationDetailGroup.add(oniBase);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 6), roofTileMat);
      horn.position.set(PAV_CX + sx * 0.20, ROOF_RIDGE_Y + 0.42, oniZ);
      horn.rotation.z = -sx * 0.42;
      stationDetailGroup.add(horn);
    }
    const oniSeal = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 12), brassMat);
    oniSeal.position.set(PAV_CX, ROOF_RIDGE_Y + 0.20, oniZ + endSign * 0.075);
    stationDetailGroup.add(oniSeal);
  }

  // (c) 屋簷軒丸瓦當列 (InstancedMesh) 與半圓雨水槽＋角柱落水管
  const capRadius = 0.075;
  const eaveCapGeo = new THREE.CylinderGeometry(capRadius, capRadius, 0.10, 8).rotateZ(Math.PI / 2);
  const capCountPerSide = Math.floor(ROOF_TOTAL_Z / 0.34);
  const eaveCapInst = new THREE.InstancedMesh(eaveCapGeo, roofTileMat, capCountPerSide * 2);
  const dmy = new THREE.Object3D();
  let capIdx = 0;
  for (const side of [-1, 1]) {
    const ex = PAV_CX + side * (ROOF_SPAN_HALF - 0.04);
    for (let i = 0; i < capCountPerSide; i++) {
      const ez = PAV_CZ - ROOF_TOTAL_Z * 0.49 + (i / (capCountPerSide - 1)) * (ROOF_TOTAL_Z * 0.98);
      dmy.position.set(ex, ROOF_EAVE_Y + 0.04, ez);
      dmy.rotation.set(0, 0, -side * slopeAngle * 0.5);
      dmy.scale.set(1, 1, 1);
      dmy.updateMatrix();
      eaveCapInst.setMatrixAt(capIdx++, dmy.matrix);
    }
    // 沿屋簷之半圓雨水導槽
    const gutter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, ROOF_TOTAL_Z + 0.08, 8, 1, true, 0, Math.PI).rotateX(Math.PI / 2),
      castIronMat
    );
    gutter.position.set(ex + side * 0.06, ROOF_EAVE_Y - 0.04, PAV_CZ);
    stationDetailGroup.add(gutter);
  }
  eaveCapInst.instanceMatrix.needsUpdate = true;
  stationDetailGroup.add(eaveCapInst);

  // 角柱垂直落水管
  for (const gz of [PAV_Z_FRONT - 0.06, PAV_Z_BACK + 0.06]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, WALL_H - 0.05, 8), castIronMat);
    pipe.position.set(PAV_FRONT_X + 0.14, PLATFORM_Y + WALL_H * 0.5, gz);
    stationDetailGroup.add(pipe);
  }

  // (d) 北山牆（Z = PAV_Z_FRONT）十字木格柵玻璃窗＋斜坡青瓦小庇雨棚＋牆腳 2 座花箱
  {
    const winZ = PAV_Z_FRONT + 0.065;
    const winY = PLATFORM_Y + 1.82;
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.06, 0.07), darkTimberMat);
    winFrame.position.set(PAV_CX, winY, winZ);
    const winGlass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.90, 0.04), glassWindowMat);
    winGlass.position.set(PAV_CX, winY, winZ + 0.01);
    stationDetailGroup.add(winFrame, winGlass);
    for (const mx of [-0.32, 0, 0.32]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.92, 0.055), darkTimberMat);
      bar.position.set(PAV_CX + mx, winY, winZ + 0.02);
      stationDetailGroup.add(bar);
    }
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.04, 0.055), darkTimberMat);
    hBar.position.set(PAV_CX, winY, winZ + 0.02);
    stationDetailGroup.add(hBar);

    // 窗上青瓦小雨庇＋左右木斜撐
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.58), roofTileMat);
    awning.position.set(PAV_CX, winY + 0.72, winZ + 0.24);
    awning.rotation.x = 0.36;
    awning.castShadow = true;
    stationDetailGroup.add(awning);
    for (const sx of [-0.72, 0.72]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), darkTimberMat);
      brace.position.set(PAV_CX + sx, winY + 0.48, winZ + 0.20);
      brace.rotation.x = 0.65;
      stationDetailGroup.add(brace);
    }

    // 北山牆腳 2 座木造花箱（種植繡球花與波斯菊）
    for (const px of [PAV_CX - 0.56, PAV_CX + 0.56]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.28, 0.34), warmCedarMat);
      box.position.set(px, PLATFORM_Y + 0.14, PAV_Z_FRONT + 0.26);
      box.castShadow = true;
      stationDetailGroup.add(box);
      addCrossedFlowerPatch(stationDetailGroup, px - 0.16, PLATFORM_Y + 0.24, PAV_Z_FRONT + 0.26, 0.85, hydrangeaMat);
      addCrossedFlowerPatch(stationDetailGroup, px + 0.16, PLATFORM_Y + 0.24, PAV_Z_FRONT + 0.26, 0.82, wildflowerMat);
    }
  }

  // (e) 墨綠鑄鐵雨棚升級：頂面站縫肋條 (Standing-Seam Ribs) + 連續渦卷鏤空花邊 (Filigree Scrollwork)
  {
    const ribGeo = new THREE.BoxGeometry(canopyHypot + 0.26, 0.036, 0.036);
    const ribCount = Math.floor(CANOPY_LEN / 0.56);
    const ribInst = new THREE.InstancedMesh(ribGeo, castIronMat, ribCount);
    for (let i = 0; i < ribCount; i++) {
      const rz = CANOPY_Z_BACK + (i / (ribCount - 1)) * CANOPY_LEN;
      dmy.position.set(
        (CANOPY_BACK_X + CANOPY_FRONT_X) * 0.5,
        (CANOPY_BACK_Y + CANOPY_FRONT_Y) * 0.5 + 0.135,
        rz
      );
      dmy.rotation.set(0, 0, -canopyTilt);
      dmy.scale.set(1, 1, 1);
      dmy.updateMatrix();
      ribInst.setMatrixAt(i, dmy.matrix);
    }
    ribInst.instanceMatrix.needsUpdate = true;
    stationDetailGroup.add(ribInst);

    // 前緣連續渦卷鏤空圓環花邊
    const scrollCount = Math.floor(CANOPY_LEN / 0.34);
    const scrollGeo = new THREE.TorusGeometry(0.085, 0.014, 6, 12);
    const scrollInst = new THREE.InstancedMesh(scrollGeo, castIronMat, scrollCount);
    for (let i = 0; i < scrollCount; i++) {
      const sz = CANOPY_Z_BACK + 0.2 + (i / (scrollCount - 1)) * (CANOPY_LEN - 0.4);
      dmy.position.set(CANOPY_COL_X, CANOPY_FRONT_Y - 0.19, sz);
      dmy.rotation.set(0, Math.PI / 2, 0);
      dmy.scale.set(1, 1, 1);
      dmy.updateMatrix();
      scrollInst.setMatrixAt(i, dmy.matrix);
    }
    scrollInst.instanceMatrix.needsUpdate = true;
    stationDetailGroup.add(scrollInst);

    // 雨棚前緣雨水導槽
    const cGutter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, CANOPY_LEN + 0.42, 8, 1, true, 0, Math.PI).rotateX(Math.PI / 2),
      castIronMat
    );
    cGutter.position.set(CANOPY_FRONT_X + 0.04, CANOPY_FRONT_Y - 0.02, CANOPY_CZ);
    stationDetailGroup.add(cGutter);
  }

  // (f) 咖啡外帶小賣部精雕：外推斜坡木庇雨棚 + 復古暖黃吊燈 + 三層原木貨架 + 月台黑板立牌
  {
    const kioskAwning = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 3.65), warmCedarMat);
    kioskAwning.position.set(PAV_FRONT_X + 0.28, PLATFORM_Y + 2.34, kioskCZ + 0.6);
    kioskAwning.rotation.z = -0.34;
    kioskAwning.castShadow = true;
    stationDetailGroup.add(kioskAwning);

    // 室內暖黃復古吊燈
    const pendantCord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 6), castIronMat);
    pendantCord.position.set(PAV_FRONT_X - 0.28, PLATFORM_Y + 2.32, kioskCZ + 0.5);
    const pendantShade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.10, 12, 1, true), brassMat);
    pendantShade.position.set(PAV_FRONT_X - 0.28, PLATFORM_Y + 2.04, kioskCZ + 0.5);
    const pendantBulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), lampBulbMat);
    pendantBulb.position.set(PAV_FRONT_X - 0.28, PLATFORM_Y + 1.99, kioskCZ + 0.5);
    stationDetailGroup.add(pendantCord, pendantShade, pendantBulb);

    // 月台雙面復古 A-Frame 黑板立牌（置於咖啡窗旁地面，不擋通行與列車門）
    const aFrame = new THREE.Group();
    aFrame.position.set(PAV_FRONT_X + 0.52, PLATFORM_Y, kioskCZ - 1.55);
    aFrame.rotation.y = 0.42;
    const chalkMat = new THREE.MeshStandardMaterial({ color: '#263330', roughness: 0.78 });
    for (const s of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 0.54), warmCedarMat);
      panel.position.set(s * 0.11, 0.44, 0);
      panel.rotation.z = s * 0.18;
      panel.castShadow = true;
      const slate = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.68, 0.44), chalkMat);
      slate.position.set(s * 0.11, 0.48, 0);
      slate.rotation.z = s * 0.18;
      aFrame.add(panel, slate);
    }
    stationDetailGroup.add(aFrame);

    // 咖啡窗下兩座盛開繡球花木箱
    for (const kz of [kioskCZ + 2.05, kioskCZ - 0.85]) {
      const kBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.66), warmCedarMat);
      kBox.position.set(PAV_FRONT_X + 0.24, PLATFORM_Y + 0.13, kz);
      kBox.castShadow = true;
      stationDetailGroup.add(kBox);
      addCrossedFlowerPatch(stationDetailGroup, PAV_FRONT_X + 0.24, PLATFORM_Y + 0.22, kz - 0.14, 0.82, hydrangeaMat);
      addCrossedFlowerPatch(stationDetailGroup, PAV_FRONT_X + 0.24, PLATFORM_Y + 0.22, kz + 0.14, 0.78, wildflowerMat);
    }
  }

  // 更新函數：驅動時鐘真實走動、玻璃風鈴與花籃微風輕擺、夜間燈光亮度平滑變化
  function update(elapsed, artificialLightFactor, windStrength = 1.0) {
    // 1. 車站大鐘指針走動 (預設呈現浪漫午後 3:12 加上即時經過秒數)
    const totalSec = 3 * 3600 + 12 * 60 + elapsed;
    const secAngle = -((totalSec % 60) / 60) * Math.PI * 2;
    const minAngle = -(((totalSec / 60) % 60) / 60) * Math.PI * 2;
    const hourAngle = -(((totalSec / 3600) % 12) / 12) * Math.PI * 2;
    for (const h of clockHands) {
      h.sPivot.rotation.z = secAngle;
      h.mPivot.rotation.z = minAngle;
      h.hPivot.rotation.z = hourAngle;
    }

    // 2. 日式玻璃風鈴與花籃隨海風優雅搖曳
    for (const fp of furinPivots) {
      const gust = Math.sin(elapsed * 2.1 + fp.phase) * 0.16 + Math.sin(elapsed * 3.7 + fp.phase) * 0.08;
      fp.fRoot.rotation.z = gust * 0.35 * windStrength;
      fp.stripPivot.rotation.z = gust * 1.45 * windStrength;
      fp.stripPivot.rotation.x = Math.cos(elapsed * 2.6 + fp.phase) * 0.18 * windStrength;
    }
    basketPivots.forEach((bp, idx) => {
      bp.rotation.z = Math.sin(elapsed * 1.35 + idx * 1.4) * 0.035 * windStrength;
      bp.rotation.x = Math.cos(elapsed * 1.1 + idx) * 0.025 * windStrength;
    });

    // 3. 燈光與自發光隨時間氛圍平滑變化（白晝強度 < 0.05 自動關閉 PointLight）
    for (const sl of stationLights) {
      const inten = sl.baseIntensity * artificialLightFactor;
      sl.light.intensity = inten;
      sl.light.visible = inten > 0.05;
    }
    lampBulbMat.emissiveIntensity = 0.15 + artificialLightFactor * 2.6;
    signFaceMat.emissiveIntensity = 0.08 + artificialLightFactor * 0.85;
    clockFaceMat.emissiveIntensity = 0.08 + artificialLightFactor * 0.78;
    cafeGlowMat.emissiveIntensity = 0.28 + artificialLightFactor * 1.35;
  }

  // 無損靜態網格合批：保留時鐘指針、風鈴與花籃動態
  const dynamicStationParts = [
    ...clockHands.flatMap((h) => [h.hPivot, h.mPivot, h.sPivot]),
    ...furinPivots.map((f) => f.fRoot),
    ...basketPivots,
  ];
  mergeStaticMeshesByMaterial(group, { exclude: dynamicStationParts });

  return {
    group,
    platformBounds: {
      minX: BACK_X + 0.65,
      maxX: EDGE_X - 0.65,
      minZ: Z_BACK + 0.85,
      maxZ: Z_FRONT - 0.85,
      eyeY: PLATFORM_Y + 1.66,
    },
    update,
  };
}

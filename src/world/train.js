import * as THREE from 'three';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';
import { getTrackPose, TRACK_LENGTH, DOCK_S, wrapTrackS } from './seabedAndTrack.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';

/**
 * 雙節復古流線海上電車 (Emerald Green × Cream Ivory × Champagne Gold)
 * 嚴格對照多視圖設計稿 (`concepts/train_multiview_ref.jpg`) 全面精雕：
 * - 正面立面：外凸導雨簷、翡翠綠雙金線上額帶、砲彈型頭燈、"海の終駅" 行先幕、三扇深度內凹圓角金屬窗框與連桿雨刷、
 *   左右垂直扶手、雙層香檳金 V 字翼形浮雕與中央黃銅車徽、嵌入式霧燈、防爬緩衝器、柴田連結器＋煞車軟管與柵欄排障器
 * - 側面立面：連貫導雨簷＋翡翠綠上楣、6 扇內凹圓角二段升降窗、滑門頂罩＋不鏽鋼扶手＋門檻踏板、
 *   雙層立體凸腰帶、305/306 黃銅車號牌、側面行先牌與百葉散熱格柵
 * - 車頂與底盤：細節化菱形集電弓＋高壓導線、梯形百葉冷氣主機、車削蘑菇通風罩、檢修步板、
 *   鑄鋼雙軸轉向架（螺旋彈簧＋軸箱＋煞車閘瓦＋車削輪心鋼輪）、鰭片電阻箱、雙儲氣筒與 7 褶皺風琴貫通道
 */
export function buildVintageSeaTrain({ textures, sharedUniforms, contactWireY = 4.62 }) {
  const root = new THREE.Group();
  root.name = 'VintageSeaTrain';

  // =========================================================================
  // 電車專屬二次元高級塗裝與工業金屬材質
  // =========================================================================
  const emeraldPaintMat = new THREE.MeshPhysicalMaterial({
    color: '#2b785f',
    bumpMap: textures.trainPanelBumpMap,
    bumpScale: 0.008,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.62,
    clearcoatRoughness: 0.2,
  });
  enhanceAnimeMaterial(emeraldPaintMat, sharedUniforms, { rimMultiplier: 1.25 });

  const ivoryPaintMat = new THREE.MeshPhysicalMaterial({
    color: '#f5eedb',
    bumpMap: textures.trainPanelBumpMap,
    bumpScale: 0.006,
    roughness: 0.38,
    metalness: 0.06,
    clearcoat: 0.44,
    clearcoatRoughness: 0.26,
  });
  enhanceAnimeMaterial(ivoryPaintMat, sharedUniforms, { shadowTintStrength: 0.36 });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#deb668',
    roughness: 0.26,
    metalness: 0.82,
  });
  enhanceAnimeMaterial(goldTrimMat, sharedUniforms);

  const stainlessMat = new THREE.MeshStandardMaterial({
    color: '#d4dde3',
    roughness: 0.24,
    metalness: 0.86,
  });
  enhanceAnimeMaterial(stainlessMat, sharedUniforms);

  const windowSealMat = new THREE.MeshStandardMaterial({
    color: '#465452',
    roughness: 0.62,
    metalness: 0.25,
  });
  enhanceAnimeMaterial(windowSealMat, sharedUniforms);

  const roofGreyMat = new THREE.MeshStandardMaterial({
    color: '#5f6f6b',
    roughness: 0.66,
    metalness: 0.24,
  });
  enhanceAnimeMaterial(roofGreyMat, sharedUniforms);

  const acMetalMat = new THREE.MeshStandardMaterial({
    color: '#9aa6a8',
    roughness: 0.46,
    metalness: 0.45,
  });
  enhanceAnimeMaterial(acMetalMat, sharedUniforms);

  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: '#282e31',
    roughness: 0.56,
    metalness: 0.64,
  });
  enhanceAnimeMaterial(chassisDarkMat, sharedUniforms);

  const bogieCastMat = new THREE.MeshStandardMaterial({
    color: '#3a4246',
    roughness: 0.52,
    metalness: 0.58,
  });
  enhanceAnimeMaterial(bogieCastMat, sharedUniforms);

  const hoseRedMat = new THREE.MeshStandardMaterial({
    color: '#b83c34',
    roughness: 0.48,
    metalness: 0.3,
  });
  enhanceAnimeMaterial(hoseRedMat, sharedUniforms);

  const steelWheelMat = new THREE.MeshStandardMaterial({
    color: '#b3bec7',
    roughness: 0.24,
    metalness: 0.88,
  });
  enhanceAnimeMaterial(steelWheelMat, sharedUniforms);

  const interiorWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#9c6a44',
    roughness: 0.65,
  });
  enhanceAnimeMaterial(interiorWoodMat, sharedUniforms);

  const interiorCreamWallMat = new THREE.MeshStandardMaterial({
    color: '#f8efd9',
    emissive: new THREE.Color('#ffbe6b'),
    emissiveIntensity: 0.08,
    roughness: 0.75,
  });

  const velvetSeatMat = new THREE.MeshStandardMaterial({
    color: '#a83c48',
    roughness: 0.82,
    metalness: 0.02,
  });
  enhanceAnimeMaterial(velvetSeatMat, sharedUniforms);

  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#dff6ff',
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.34,
    reflectivity: 0.95,
  });

  const headlightLensMat = new THREE.MeshStandardMaterial({
    color: '#fffdf2',
    emissive: new THREE.Color('#ffe8a3'),
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });

  const taillightLensMat = new THREE.MeshStandardMaterial({
    color: '#ff4a3d',
    emissive: new THREE.Color('#ff2e24'),
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });

  const cabinBulbMat = new THREE.MeshStandardMaterial({
    color: '#fff8e8',
    emissive: new THREE.Color('#ffb963'),
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  const destSignMat = new THREE.MeshStandardMaterial({
    map: textures.trainDestSignMap,
    emissiveMap: textures.trainDestSignMap,
    emissive: new THREE.Color('#ffecc2'),
    emissiveIntensity: 0.25,
    roughness: 0.32,
  });

  const emblemMat = new THREE.MeshStandardMaterial({
    map: textures.trainEmblemMap,
    roughness: 0.28,
    metalness: 0.72,
    transparent: true,
    alphaTest: 0.3,
  });
  enhanceAnimeMaterial(emblemMat, sharedUniforms);

  const num305Mat = new THREE.MeshStandardMaterial({
    map: textures.trainNumber305Map,
    roughness: 0.34,
    metalness: 0.48,
  });
  enhanceAnimeMaterial(num305Mat, sharedUniforms);

  const num306Mat = new THREE.MeshStandardMaterial({
    map: textures.trainNumber306Map,
    roughness: 0.34,
    metalness: 0.48,
  });
  enhanceAnimeMaterial(num306Mat, sharedUniforms);

  // 車體尺寸常數
  const CAR_LEN = 12.2;
  const CAR_W = 2.60;
  const HALF_W = CAR_W * 0.5; // 1.30m (離月台 X=-1.48 留有精準 18cm 安全間隙)
  const FLOOR_Y = 0.92;       // 與月台完全齊平
  const SILL_Y = 1.76;        // 翡翠綠下牆頂高 / 窗台高度
  const HEADER_Y = 2.74;      // 車窗頂高
  const EAVE_Y = 3.08;        // 屋簷起拱高 (對照參考圖加高上額翡翠綠帶空間)
  const ROOF_TOP_Y = 3.48;    // 拱頂最高點
  const BOGIE_OFFSET = 3.95;  // 前後轉向架中心距車廂中心距離
  const CAR_SPACING = 13.05;  // 兩節車廂中心間距

  const allWheelMeshes = [];
  const platformSideDoors = []; // { mesh, closedZ, dirSign }
  const hangingStraps = [];
  const cabinLights = [];

  // 共用幾何體：圓角立體外窗框生成器 (產生深度內凹窗槽視覺)
  function createRecessedWindowFrame(width, height, depth = 0.055, barT = 0.042, mat = windowSealMat) {
    const fg = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(depth, barT, width), mat);
    top.position.y = height * 0.5 - barT * 0.5;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(depth, barT, width), mat);
    bot.position.y = -height * 0.5 + barT * 0.5;
    const left = new THREE.Mesh(new THREE.BoxGeometry(depth, height, barT), mat);
    left.position.z = -width * 0.5 + barT * 0.5;
    const right = new THREE.Mesh(new THREE.BoxGeometry(depth, height, barT), mat);
    right.position.z = width * 0.5 - barT * 0.5;
    fg.add(top, bot, left, right);
    return fg;
  }

  // =========================================================================
  // 輔助建構：鑄鋼精密雙軸轉向架 (軸箱、多圈螺旋彈簧、減震筒、煞車閘瓦、車削鋼輪)
  // =========================================================================
  const wheelProfile = [
    new THREE.Vector2(0.055, -0.05),
    new THREE.Vector2(0.11, -0.05),
    new THREE.Vector2(0.12, -0.025), // 內凹輪心盤
    new THREE.Vector2(0.31, -0.025),
    new THREE.Vector2(0.32, -0.048), // 輪輞內緣
    new THREE.Vector2(0.38, -0.048), // 踏面外緣
    new THREE.Vector2(0.38, 0.032),  // 踏面內緣
    new THREE.Vector2(0.415, 0.042), // 鋼輪輪緣 (Flange)
    new THREE.Vector2(0.415, 0.058),
    new THREE.Vector2(0.32, 0.058),
    new THREE.Vector2(0.31, 0.022),
    new THREE.Vector2(0.12, 0.022),
    new THREE.Vector2(0.11, 0.05),
    new THREE.Vector2(0.055, 0.05),
  ];
  const latheWheelGeo = new THREE.LatheGeometry(wheelProfile, 24);
  latheWheelGeo.rotateZ(Math.PI / 2);

  function createBogie() {
    const bg = new THREE.Group();
    const WHEEL_R = 0.38;
    const AXLE_Z = 0.84;
    const RAIL_X = 0.58;

    // 左右鑄鋼主側樑 + 拱形上下翼板 + 中央搖枕橫樑
    for (const sx of [-1, 1]) {
      const sideX = sx * (RAIL_X + 0.19);
      const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 2.34), bogieCastMat);
      upperBeam.position.set(sideX, WHEEL_R + 0.22, 0);
      const lowerTie = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 1.96), bogieCastMat);
      lowerTie.position.set(sideX, WHEEL_R - 0.11, 0);

      // 中央搖枕立柱框 + 雙組多圈螺旋避震彈簧 + 中央液壓減震筒
      for (const sz of [-0.28, 0.28]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.08), bogieCastMat);
        col.position.set(sideX, WHEEL_R + 0.06, sz * 1.45);
        bg.add(col);

        // 4 圈螺旋彈簧堆疊
        for (let c = 0; c < 4; c++) {
          const coil = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.017, 6, 12), chassisDarkMat);
          coil.rotation.x = Math.PI / 2;
          coil.position.set(sideX, WHEEL_R - 0.02 + c * 0.044, sz * 0.8);
          bg.add(coil);
        }
      }
      // 垂直油壓減震筒
      const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.32, 10), chassisDarkMat);
      damper.position.set(sideX + sx * 0.05, WHEEL_R + 0.07, 0);
      bg.add(upperBeam, lowerTie, damper);

      // 前後軸箱蓋 (Axle Journal Boxes) 與煞車閘瓦 (Brake Shoes)
      for (const az of [-AXLE_Z, AXLE_Z]) {
        const journalBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.24), bogieCastMat);
        journalBox.position.set(sideX + sx * 0.02, WHEEL_R - 0.036, az);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.06, 10).rotateZ(Math.PI / 2), chassisDarkMat);
        cap.position.set(sideX + sx * 0.1, WHEEL_R - 0.036, az);
        bg.add(journalBox, cap);

        // 輪緣旁弧形煞車閘瓦
        const brakeShoe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.09), chassisDarkMat);
        brakeShoe.position.set(sx * RAIL_X, WHEEL_R - 0.02, az - Math.sign(az) * 0.41);
        brakeShoe.rotation.x = Math.sign(az) * 0.2;
        bg.add(brakeShoe);
      }
    }

    const bolster = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 0.44), bogieCastMat);
    bolster.position.y = WHEEL_R + 0.16;
    bg.add(bolster);

    // 前後兩根車軸與 4 個車削帶輪緣鋼輪
    const axleGeo = new THREE.CylinderGeometry(0.055, 0.055, RAIL_X * 2.32, 10);
    axleGeo.rotateZ(Math.PI / 2);

    for (const az of [-AXLE_Z, AXLE_Z]) {
      const axleGroup = new THREE.Group();
      axleGroup.position.set(0, WHEEL_R - 0.036, az);

      const axle = new THREE.Mesh(axleGeo, chassisDarkMat);
      const spokeBar = new THREE.Mesh(new THREE.BoxGeometry(RAIL_X * 2.08, 0.05, 0.14), chassisDarkMat);
      axleGroup.add(axle, spokeBar);

      for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(latheWheelGeo, steelWheelMat);
        w.position.x = sx * RAIL_X;
        if (sx < 0) w.rotation.y = Math.PI; // 左輪輪緣朝內側 (+X)
        axleGroup.add(w);
      }
      bg.add(axleGroup);
      allWheelMeshes.push(axleGroup);
    }

    return { group: bg, wheelRadius: WHEEL_R };
  }

  // =========================================================================
  // 輔助建構：車頂精密菱形集電弓 (含環紋絕緣礙子、壓縮彈簧筒與高壓導線)
  // =========================================================================
  function createDiamondPantograph(baseY) {
    const pg = new THREE.Group();
    const topY = contactWireY - baseY;
    const midY = topY * 0.52;
    const halfSpanZ = 0.68;
    const halfW = 0.44;

    const frameMat = new THREE.MeshStandardMaterial({
      color: '#5a666e',
      roughness: 0.34,
      metalness: 0.8,
    });
    enhanceAnimeMaterial(frameMat, sharedUniforms);

    // 4 座多節環紋陶瓷絕緣礙子 + 雙壓縮彈簧筒 + 底架
    for (const sx of [-0.46, 0.46]) {
      for (const sz of [-0.42, 0.42]) {
        for (let rib = 0; rib < 3; rib++) {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.025, 10), ivoryPaintMat);
          disc.position.set(sx, 0.025 + rib * 0.038, sz);
          pg.add(disc);
        }
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.13, 8), ivoryPaintMat);
        core.position.set(sx, 0.065, sz);
        pg.add(core);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 1.06), frameMat);
      rail.position.set(sx, 0.14, 0);
      pg.add(rail);
    }

    // 底部中央平衡彈簧筒與主軸
    const springCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.62, 10).rotateZ(Math.PI / 2),
      stainlessMat
    );
    springCyl.position.set(0, 0.16, 0);
    pg.add(springCyl);

    function makeRod(p1, p2, r = 0.018) {
      const curve = new THREE.LineCurve3(p1, p2);
      return new THREE.Mesh(new THREE.TubeGeometry(curve, 2, r, 6, false), frameMat);
    }

    for (const sx of [-halfW, halfW]) {
      const pBaseF = new THREE.Vector3(sx, 0.16, 0.24);
      const pBaseB = new THREE.Vector3(sx, 0.16, -0.24);
      const pKneeF = new THREE.Vector3(sx * 0.92, midY, halfSpanZ);
      const pKneeB = new THREE.Vector3(sx * 0.92, midY, -halfSpanZ);
      const pTopF = new THREE.Vector3(sx * 0.78, topY - 0.04, 0.14);
      const pTopB = new THREE.Vector3(sx * 0.78, topY - 0.04, -0.14);

      pg.add(
        makeRod(pBaseF, pKneeF, 0.02),
        makeRod(pBaseB, pKneeB, 0.02),
        makeRod(pKneeF, pTopF, 0.016),
        makeRod(pKneeB, pTopB, 0.016),
        // 輔助平衡細斜桿
        makeRod(new THREE.Vector3(sx * 0.85, 0.16, 0), new THREE.Vector3(sx * 0.85, midY, 0), 0.01)
      );
    }

    pg.add(
      makeRod(new THREE.Vector3(-halfW * 0.92, midY, halfSpanZ), new THREE.Vector3(halfW * 0.92, midY, halfSpanZ), 0.014),
      makeRod(new THREE.Vector3(-halfW * 0.92, midY, -halfSpanZ), new THREE.Vector3(halfW * 0.92, midY, -halfSpanZ), 0.014)
    );

    for (const sz of [-0.14, 0.14]) {
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.028, 0.065), goldTrimMat);
      shoe.position.set(0, topY - 0.015, sz);
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.045), goldTrimMat);
        horn.position.set(sx * 0.66, topY - 0.045, sz);
        horn.rotation.z = -sx * 0.38;
        pg.add(horn);
      }
      pg.add(shoe);
    }

    return pg;
  }

  // 車頂圓盤蘑菇形自然通風器 (LatheGeometry)
  const mushroomGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.18, 0.0),
    new THREE.Vector2(0.18, 0.07),
    new THREE.Vector2(0.32, 0.09),
    new THREE.Vector2(0.34, 0.13),
    new THREE.Vector2(0.24, 0.19),
    new THREE.Vector2(0.0, 0.21),
  ], 18);

  // 砲彈型流線大頭燈外殼 (LatheGeometry)
  const bulletLampGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.18),
    new THREE.Vector2(0.075, -0.16),
    new THREE.Vector2(0.135, -0.08),
    new THREE.Vector2(0.165, 0.04),
    new THREE.Vector2(0.165, 0.13),
    new THREE.Vector2(0.145, 0.14),
  ], 20);
  bulletLampGeo.rotateX(Math.PI / 2);

  // =========================================================================
  // 輔助建構：單節高精細電車車廂
  // =========================================================================
  function createTrainCar(isFrontCar) {
    const car = new THREE.Group();
    const noseSign = isFrontCar ? 1 : -1;

    const BODY_STRAIGHT_LEN = CAR_LEN - 1.1; // 11.1m 主車身段
    const HALF_BODY_Z = BODY_STRAIGHT_LEN * 0.5; // 5.55m

    // -----------------------------------------------------------------------
    // 1. 底盤鋼樑、鰭片電阻器箱、雙座圓筒儲氣筒與木質地板
    // -----------------------------------------------------------------------
    const underframe = new THREE.Mesh(
      new THREE.BoxGeometry(CAR_W - 0.10, 0.20, CAR_LEN - 0.28),
      chassisDarkMat
    );
    underframe.position.y = FLOOR_Y - 0.11;
    underframe.castShadow = true;
    car.add(underframe);

    // 兩轉向架之間：左側鰭片電阻器箱 + 控制箱；右側雙座圓筒儲氣筒（附金屬箍帶）
    for (const sx of [-1, 1]) {
      // 鰭片電阻器組 (Z = -0.95)
      const resBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 1.48), chassisDarkMat);
      resBox.position.set(sx * 0.68, FLOOR_Y - 0.35, -0.95);
      car.add(resBox);
      for (let f = -0.62; f <= 0.62; f += 0.14) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.28, 0.025), bogieCastMat);
        fin.position.set(sx * 0.68, FLOOR_Y - 0.35, -0.95 + f);
        car.add(fin);
      }

      // 圓筒儲氣筒與雙金屬固定箍帶 (Z = +1.05)
      const airTank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.17, 1.28, 14).rotateX(Math.PI / 2),
        bogieCastMat
      );
      airTank.position.set(sx * 0.72, FLOOR_Y - 0.33, 1.05);
      car.add(airTank);
      for (const sz of [0.65, 1.45]) {
        const strap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.182, 0.182, 0.055, 14).rotateX(Math.PI / 2),
          chassisDarkMat
        );
        strap.position.set(sx * 0.72, FLOOR_Y - 0.33, sz);
        car.add(strap);
      }
    }

    const cabinFloor = new THREE.Mesh(
      new THREE.BoxGeometry(CAR_W - 0.16, 0.04, CAR_LEN - 0.36),
      interiorWoodMat
    );
    cabinFloor.position.y = FLOOR_Y + 0.02;
    cabinFloor.receiveShadow = true;
    car.add(cabinFloor);

    // -----------------------------------------------------------------------
    // 2. 兩側立面：外凸導雨簷、翡翠綠上楣、6 扇內凹二段景觀窗、雙扇滑門與扶手、雙腰帶與車號牌
    // -----------------------------------------------------------------------
    const DOOR_Z_POS = [-3.68, 3.68];
    const DOOR_OPENING_W = 1.16;

    for (const sideSign of [-1, 1]) {
      const wallX = sideSign * (HALF_W - 0.045);
      const isPlatformSide = sideSign === -1;

      // (a) 翡翠綠下半車身分段 (扣除兩扇車門洞口)
      const lowerSegments = [
        [-HALF_BODY_Z, DOOR_Z_POS[0] - DOOR_OPENING_W * 0.5],
        [DOOR_Z_POS[0] + DOOR_OPENING_W * 0.5, DOOR_Z_POS[1] - DOOR_OPENING_W * 0.5],
        [DOOR_Z_POS[1] + DOOR_OPENING_W * 0.5, HALF_BODY_Z],
      ];

      const lowerH = SILL_Y - FLOOR_Y;
      for (const [zA, zB] of lowerSegments) {
        const segL = zB - zA;
        const cz = (zA + zB) * 0.5;
        const extPanel = new THREE.Mesh(new THREE.BoxGeometry(0.065, lowerH, segL), emeraldPaintMat);
        extPanel.position.set(wallX, FLOOR_Y + lowerH * 0.5, cz);
        extPanel.castShadow = true;
        extPanel.receiveShadow = true;

        const intPanel = new THREE.Mesh(new THREE.BoxGeometry(0.03, lowerH - 0.04, segL - 0.02), interiorWoodMat);
        intPanel.position.set(wallX - sideSign * 0.045, FLOOR_Y + lowerH * 0.5, cz);

        // 雙層立體香檳金凸腰帶 (主寬腰帶 + 上緣細襯線 + 下緣細襯線)
        const beltMain = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.062, segL + 0.01), goldTrimMat);
        beltMain.position.set(wallX + sideSign * 0.008, SILL_Y - 0.01, cz);
        const beltSub = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.022, segL + 0.01), goldTrimMat);
        beltSub.position.set(wallX + sideSign * 0.006, SILL_Y - 0.09, cz);

        // 車底階梯防撞裙邊壓條
        const skirtTrim = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.048, segL + 0.01), goldTrimMat);
        skirtTrim.position.set(wallX + sideSign * 0.007, FLOOR_Y + 0.065, cz);
        const skirtBase = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, segL + 0.01), chassisDarkMat);
        skirtBase.position.set(wallX + sideSign * 0.006, FLOOR_Y + 0.018, cz);

        car.add(extPanel, intPanel, beltMain, beltSub, skirtTrim, skirtBase);
      }

      // 中央大段車體：鑲嵌 "305" / "306" 黃銅車號銘牌、側面行先燈箱與立體百葉散熱格柵
      const numPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.22, 0.44),
        isFrontCar ? num305Mat : num306Mat
      );
      numPlate.position.set(wallX + sideSign * 0.034, FLOOR_Y + 0.42, 0.0);
      car.add(numPlate);

      const sideDestBox = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.48), chassisDarkMat);
      sideDestBox.position.set(wallX + sideSign * 0.032, FLOOR_Y + 0.56, 1.95);
      const sideDestFace = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.115), destSignMat);
      sideDestFace.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideDestFace.position.set(wallX + sideSign * 0.05, FLOOR_Y + 0.56, 1.95);
      car.add(sideDestBox, sideDestFace);

      // 兩組百葉散熱通風格柵
      for (const lz of [-2.15, 4.9]) {
        const louverBox = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.24, 0.42), windowSealMat);
        louverBox.position.set(wallX + sideSign * 0.03, FLOOR_Y + 0.34, lz);
        car.add(louverBox);
        for (let sl = -0.08; sl <= 0.08; sl += 0.04) {
          const slat = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.016, 0.36), bogieCastMat);
          slat.position.set(wallX + sideSign * 0.034, FLOOR_Y + 0.34 + sl, lz);
          car.add(slat);
        }
      }

      // (b) 貫穿全車的「象牙白眉樑 + 翡翠綠上額色帶 + 外凸導雨簷」
      const headerLowH = 0.14; // HEADER_Y .. HEADER_Y + 0.14 象牙白眉樑
      const headerIvory = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, headerLowH, BODY_STRAIGHT_LEN),
        ivoryPaintMat
      );
      headerIvory.position.set(wallX, HEADER_Y + headerLowH * 0.5, 0);

      const upperBandH = EAVE_Y - (HEADER_Y + headerLowH); // 0.20m 翡翠綠上額帶！
      const headerEmerald = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, upperBandH, BODY_STRAIGHT_LEN),
        emeraldPaintMat
      );
      headerEmerald.position.set(wallX, HEADER_Y + headerLowH + upperBandH * 0.5, 0);
      headerEmerald.castShadow = true;

      // 上額帶底緣金邊細線 + 屋簷外凸導雨槽 (Rain Gutter)
      const upperGoldLine = new THREE.Mesh(
        new THREE.BoxGeometry(0.094, 0.028, BODY_STRAIGHT_LEN + 0.02),
        goldTrimMat
      );
      upperGoldLine.position.set(wallX + sideSign * 0.004, HEADER_Y + headerLowH, 0);

      const rainGutter = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.038, BODY_STRAIGHT_LEN + 0.08),
        chassisDarkMat
      );
      rainGutter.position.set(wallX + sideSign * 0.022, EAVE_Y - 0.01, 0);

      car.add(headerIvory, headerEmerald, upperGoldLine, rainGutter);

      // (c) 中央 6 扇復古二段升降景觀大窗 (深度內凹金屬窗框 + 木質內框 + 中橫樑)
      const winH = HEADER_Y - SILL_Y;
      const winMidY = (SILL_Y + HEADER_Y) * 0.5;
      const numCenterWins = 6;
      const centerSpan = 6.08; // z = -3.04 .. +3.04

      for (let p = 0; p <= numCenterWins; p++) {
        const pz = -centerSpan * 0.5 + (p / numCenterWins) * centerSpan;
        const pillarW = (p === 0 || p === numCenterWins) ? 0.18 : 0.12;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, winH, pillarW), ivoryPaintMat);
        pillar.position.set(wallX, winMidY, pz);
        pillar.castShadow = true;
        car.add(pillar);

        if (p < numCenterWins) {
          const wz = pz + (centerSpan / numCenterWins) * 0.5;
          const ww = (centerSpan / numCenterWins) - 0.13;

          // 外凹深灰鋁製外窗框
          const recFrame = createRecessedWindowFrame(ww, winH - 0.04, 0.082, 0.034, windowSealMat);
          recFrame.position.set(wallX + sideSign * 0.008, winMidY, wz);
          // 溫潤木質內窗框與二段升降中橫樑
          const sashBar = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.034, ww - 0.02), interiorWoodMat);
          sashBar.position.set(wallX - sideSign * 0.008, winMidY + 0.14, wz);
          // 外凸小窗台壓條
          const sillLip = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, ww + 0.02), goldTrimMat);
          sillLip.position.set(wallX + sideSign * 0.012, SILL_Y + 0.015, wz);

          const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.04, winH - 0.06), windowGlassMat);
          glass.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          glass.position.set(wallX + sideSign * 0.004, winMidY, wz);

          car.add(recFrame, sashBar, sillLip, glass);
        }
      }

      // 前後端駕駛室側窗與端角窗 (含獨立立體窗框)
      for (const endDir of [-1, 1]) {
        const zOuter = endDir * (HALF_BODY_Z - 0.14);
        const zDoorEdge = endDir * (3.68 + DOOR_OPENING_W * 0.5 + 0.08);
        const pOuter = new THREE.Mesh(new THREE.BoxGeometry(0.075, winH, 0.26), ivoryPaintMat);
        pOuter.position.set(wallX, winMidY, zOuter);
        const pDoor = new THREE.Mesh(new THREE.BoxGeometry(0.075, winH, 0.18), ivoryPaintMat);
        pDoor.position.set(wallX, winMidY, zDoorEdge);
        const subWz = (zOuter + zDoorEdge) * 0.5;
        const subWw = Math.abs(zOuter - zDoorEdge) - 0.2;

        const subFrame = createRecessedWindowFrame(subWw, winH - 0.04, 0.082, 0.034, windowSealMat);
        subFrame.position.set(wallX + sideSign * 0.008, winMidY, subWz);
        const subSash = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, subWw - 0.02), interiorWoodMat);
        subSash.position.set(wallX - sideSign * 0.008, winMidY + 0.14, subWz);
        const subGlass = new THREE.Mesh(new THREE.PlaneGeometry(subWw - 0.04, winH - 0.06), windowGlassMat);
        subGlass.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
        subGlass.position.set(wallX + sideSign * 0.004, winMidY, subWz);
        car.add(pOuter, pDoor, subFrame, subSash, subGlass);
      }

      // (d) 雙扇凹槽自動滑動車門 (外凸門頂滑軌導雨罩 + 兩側直立不鏽鋼扶手 + 門檻踏板)
      const doorH = HEADER_Y - FLOOR_Y - 0.02;
      const leafW = DOOR_OPENING_W * 0.5 - 0.012;
      for (const dz of DOOR_Z_POS) {
        // 門頂外凸不鏽鋼滑軌罩 + 門檻防滑踏板
        const trackHood = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, DOOR_OPENING_W + 0.16), stainlessMat);
        trackHood.position.set(wallX + sideSign * 0.028, HEADER_Y - 0.01, dz);
        const threshold = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.032, DOOR_OPENING_W + 0.08), stainlessMat);
        threshold.position.set(wallX + sideSign * 0.01, FLOOR_Y + 0.016, dz);
        car.add(trackHood, threshold);

        // 車門兩側直立不鏽鋼上下車扶手
        for (const gz of [-DOOR_OPENING_W * 0.5 - 0.04, DOOR_OPENING_W * 0.5 + 0.04]) {
          const grabRail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.32, 8), stainlessMat);
          grabRail.position.set(wallX + sideSign * 0.052, FLOOR_Y + 0.78, dz + gz);
          car.add(grabRail);
        }

        for (const leafSign of [-1, 1]) {
          const leafGroup = new THREE.Group();
          const closedZ = dz + leafSign * (leafW * 0.5 + 0.006);
          leafGroup.position.set(wallX - sideSign * 0.034, FLOOR_Y + 0.02, closedZ);

          const dLowH = SILL_Y - FLOOR_Y - 0.02;
          const dLow = new THREE.Mesh(new THREE.BoxGeometry(0.045, dLowH, leafW), emeraldPaintMat);
          dLow.position.y = dLowH * 0.5;
          const dGold = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.048, leafW), goldTrimMat);
          dGold.position.y = dLowH;

          const dUpH = doorH - dLowH;
          for (const fz of [-leafW * 0.42, leafW * 0.42]) {
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.045, dUpH, leafW * 0.16), ivoryPaintMat);
            st.position.set(0, dLowH + dUpH * 0.5, fz);
            leafGroup.add(st);
          }
          const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.12, leafW), ivoryPaintMat);
          topRail.position.set(0, doorH - 0.06, 0);

          // 門扇玻璃內凹鋁窗框 + 中縫防夾黑色橡膠條
          const dWinFrame = createRecessedWindowFrame(leafW * 0.72, dUpH - 0.16, 0.058, 0.024, windowSealMat);
          dWinFrame.position.set(0, dLowH + dUpH * 0.48, 0);
          const rubberEdge = new THREE.Mesh(new THREE.BoxGeometry(0.052, doorH - 0.06, 0.022), chassisDarkMat);
          rubberEdge.position.set(0, doorH * 0.5, -leafSign * (leafW * 0.5 - 0.01));

          const dGlass = new THREE.Mesh(new THREE.PlaneGeometry(leafW * 0.68, dUpH - 0.2), windowGlassMat);
          dGlass.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          dGlass.position.set(sideSign * 0.008, dLowH + dUpH * 0.48, 0);

          leafGroup.add(dLow, dGold, topRail, dWinFrame, rubberEdge, dGlass);
          car.add(leafGroup);

          if (isPlatformSide) {
            platformSideDoors.push({
              mesh: leafGroup,
              closedZ,
              dirSign: leafSign,
            });
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // 3. 精雕正面/尾端駕駛立面 (對照前面圖：導雨簷、翡翠綠額帶、砲彈頭燈、行先幕、三窗框、雙金 V 徽、排障軟管)
    // -----------------------------------------------------------------------
    const noseGroup = new THREE.Group();
    noseGroup.position.z = noseSign * HALF_BODY_Z;
    if (noseSign < 0) noseGroup.rotation.y = Math.PI;
    car.add(noseGroup);

    const NOSE_DEPTH = 0.54;
    const nosePlanShape = new THREE.Shape();
    nosePlanShape.moveTo(-HALF_W, 0);
    nosePlanShape.quadraticCurveTo(-HALF_W, NOSE_DEPTH * 0.88, -HALF_W * 0.52, NOSE_DEPTH * 0.96);
    nosePlanShape.quadraticCurveTo(0, NOSE_DEPTH * 1.12, HALF_W * 0.52, NOSE_DEPTH * 0.96);
    nosePlanShape.quadraticCurveTo(HALF_W, NOSE_DEPTH * 0.88, HALF_W, 0);
    nosePlanShape.lineTo(HALF_W - 0.08, 0);
    nosePlanShape.quadraticCurveTo(0, NOSE_DEPTH * 0.96, -(HALF_W - 0.08), 0);
    nosePlanShape.closePath();

    // 下半流線翡翠綠車鼻 + 車底深金裙線
    const lowerNoseGeo = new THREE.ExtrudeGeometry(nosePlanShape, {
      depth: SILL_Y - FLOOR_Y,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    lowerNoseGeo.rotateX(Math.PI / 2);
    const lowerNoseMesh = new THREE.Mesh(lowerNoseGeo, emeraldPaintMat);
    lowerNoseMesh.position.y = SILL_Y;
    lowerNoseMesh.castShadow = true;
    noseGroup.add(lowerNoseMesh);

    // 上眉樑下段象牙白 (HEADER_Y .. HEADER_Y + 0.14)
    const upperIvoryGeo = new THREE.ExtrudeGeometry(nosePlanShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    upperIvoryGeo.rotateX(Math.PI / 2);
    const upperIvoryMesh = new THREE.Mesh(upperIvoryGeo, ivoryPaintMat);
    upperIvoryMesh.position.y = HEADER_Y + 0.14;
    noseGroup.add(upperIvoryMesh);

    // 上額帶翡翠綠 (HEADER_Y + 0.14 .. EAVE_Y + 0.02) — 與車側翡翠綠上楣無縫連貫！
    const upperEmGeo = new THREE.ExtrudeGeometry(nosePlanShape, {
      depth: EAVE_Y - (HEADER_Y + 0.14) + 0.02,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    upperEmGeo.rotateX(Math.PI / 2);
    const upperEmMesh = new THREE.Mesh(upperEmGeo, emeraldPaintMat);
    upperEmMesh.position.y = EAVE_Y + 0.02;
    upperEmMesh.castShadow = true;
    noseGroup.add(upperEmMesh);

    // 前額與車頂交界弧形外凸導雨簷 (Curved Front Rain-Gutter Visor)
    const visorPts = [
      new THREE.Vector3(-HALF_W - 0.02, EAVE_Y + 0.01, 0.0),
      new THREE.Vector3(-0.78, EAVE_Y + 0.01, NOSE_DEPTH * 0.90),
      new THREE.Vector3(0.0, EAVE_Y + 0.01, NOSE_DEPTH * 1.12),
      new THREE.Vector3(0.78, EAVE_Y + 0.01, NOSE_DEPTH * 0.90),
      new THREE.Vector3(HALF_W + 0.02, EAVE_Y + 0.01, 0.0),
    ];
    const visorMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(visorPts), 24, 0.028, 8, false),
      chassisDarkMat
    );
    noseGroup.add(visorMesh);

    // 前額分色金飾曲線
    const browGoldPts = visorPts.map((v) => new THREE.Vector3(v.x, HEADER_Y + 0.145, v.z));
    const browGoldMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(browGoldPts), 24, 0.016, 6, false),
      goldTrimMat
    );
    noseGroup.add(browGoldMesh);

    // 前擋風 4 根流線立柱 + 3 扇深度內凹圓角金屬框擋風窗 + 雙連桿雨刷
    const frontPillars = [
      { x: -HALF_W + 0.05, z: 0.06, ry: 0 },
      { x: -0.56, z: NOSE_DEPTH * 0.94, ry: -0.22 },
      { x: 0.56, z: NOSE_DEPTH * 0.94, ry: 0.22 },
      { x: HALF_W - 0.05, z: 0.06, ry: 0 },
    ];
    for (const fp of frontPillars) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.11, HEADER_Y - SILL_Y + 0.04, 0.11), ivoryPaintMat);
      pil.position.set(fp.x, (SILL_Y + HEADER_Y) * 0.5, fp.z);
      pil.rotation.y = fp.ry;
      noseGroup.add(pil);
    }

    const winMidFrontY = (SILL_Y + HEADER_Y) * 0.5;
    const frontWinH = HEADER_Y - SILL_Y - 0.04;

    // 中央前擋風玻璃與立體金屬外窗框
    const centerWindshield = new THREE.Mesh(new THREE.PlaneGeometry(1.04, frontWinH), windowGlassMat);
    centerWindshield.position.set(0, winMidFrontY, NOSE_DEPTH * 0.985);
    const centerFrame = createRecessedWindowFrame(1.06, frontWinH + 0.02, 0.07, 0.032, windowSealMat);
    centerFrame.rotation.y = Math.PI / 2;
    centerFrame.position.set(0, winMidFrontY, NOSE_DEPTH * 1.0);
    noseGroup.add(centerWindshield, centerFrame);

    // 雙側斜角前窗、右側二段橫框、連桿雨刷與車角垂直檢修扶手
    for (const sx of [-1, 1]) {
      const sideWindshield = new THREE.Mesh(new THREE.PlaneGeometry(0.80, frontWinH), windowGlassMat);
      sideWindshield.position.set(sx * 0.92, winMidFrontY, NOSE_DEPTH * 0.62);
      sideWindshield.rotation.y = sx * 0.56;

      const sFrame = createRecessedWindowFrame(0.82, frontWinH + 0.02, 0.07, 0.032, windowSealMat);
      sFrame.position.set(sx * 0.92, winMidFrontY, NOSE_DEPTH * 0.635);
      sFrame.rotation.y = Math.PI / 2 + sx * 0.56;
      noseGroup.add(sideWindshield, sFrame);

      // 右側車窗加上復古升降橫框 (對照前面圖右窗特徵)
      if (sx === 1) {
        const rightTransom = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.032, 0.045), windowSealMat);
        rightTransom.position.set(sx * 0.92, winMidFrontY + 0.14, NOSE_DEPTH * 0.64);
        rightTransom.rotation.y = sx * 0.56;
        noseGroup.add(rightTransom);
      }

      // 車頭左右圓角直立金屬扶手 + 前側檢修小踏板
      const cornerGrab = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.72, 8), stainlessMat);
      cornerGrab.position.set(sx * (HALF_W - 0.04), FLOOR_Y + 0.45, 0.16);
      const stepPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.12), stainlessMat);
      stepPlate.position.set(sx * (HALF_W - 0.1), FLOOR_Y - 0.16, 0.24);
      noseGroup.add(cornerGrab, stepPlate);
    }

    // 中央與左側精密平行連桿雨刷
    for (const wx of [-0.36, 0.12]) {
      const armPivot = new THREE.Group();
      armPivot.position.set(wx, SILL_Y + 0.06, NOSE_DEPTH * 1.045);
      armPivot.rotation.z = -0.34;
      const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.46, 0.014), chassisDarkMat);
      arm1.position.y = 0.23;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.36, 0.016), chassisDarkMat);
      blade.position.set(-0.02, 0.38, 0.008);
      blade.rotation.z = 0.32;
      armPivot.add(arm1, blade);
      noseGroup.add(armPivot);
    }

    // 雙層香檳金弧形 V 字翼形浮雕飾條 + 正中央圓形黃銅車徽 (Emblem)
    const vTrimPts = [
      new THREE.Vector3(-HALF_W - 0.01, SILL_Y, 0.0),
      new THREE.Vector3(-0.78, SILL_Y - 0.01, NOSE_DEPTH * 0.86),
      new THREE.Vector3(-0.28, SILL_Y - 0.08, NOSE_DEPTH * 1.03),
      new THREE.Vector3(0.0, SILL_Y - 0.28, NOSE_DEPTH * 1.08),
      new THREE.Vector3(0.28, SILL_Y - 0.08, NOSE_DEPTH * 1.03),
      new THREE.Vector3(0.78, SILL_Y - 0.01, NOSE_DEPTH * 0.86),
      new THREE.Vector3(HALF_W + 0.01, SILL_Y, 0.0),
    ];
    const vTrimCurve = new THREE.CatmullRomCurve3(vTrimPts);
    const vTrimMain = new THREE.Mesh(new THREE.TubeGeometry(vTrimCurve, 36, 0.032, 8, false), goldTrimMat);
    const vTrimLower = new THREE.Mesh(new THREE.TubeGeometry(vTrimCurve, 36, 0.012, 6, false), goldTrimMat);
    vTrimLower.position.y = -0.055;
    noseGroup.add(vTrimMain, vTrimLower);

    // 圓形黃銅鐵道紋章徽飾 (鑲嵌於 V 字領正上方)
    const emblemPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.022, 20).rotateX(Math.PI / 2), goldTrimMat);
    emblemPlate.position.set(0, SILL_Y - 0.08, NOSE_DEPTH * 1.07);
    const emblemFace = new THREE.Mesh(new THREE.CircleGeometry(0.105, 20), emblemMat);
    emblemFace.position.set(0, SILL_Y - 0.08, NOSE_DEPTH * 1.07 + 0.014);
    noseGroup.add(emblemPlate, emblemFace);

    // 發光「海の終駅」行先幕燈箱 (含圓角金屬外框)
    const destBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.23, 0.09), chassisDarkMat);
    destBox.position.set(0, HEADER_Y + 0.24, NOSE_DEPTH * 1.01);
    const destBezel = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.25, 0.03), stainlessMat);
    destBezel.position.set(0, HEADER_Y + 0.24, NOSE_DEPTH * 1.03);
    const destFace = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.18), destSignMat);
    destFace.position.set(0, HEADER_Y + 0.24, NOSE_DEPTH * 1.01 + 0.052);
    noseGroup.add(destBox, destBezel, destFace);

    // 車頭額頭砲彈型流線大頭燈 (Bullet Headlight Housing + Brass Ring + Convex Lens)
    const lampZ = NOSE_DEPTH * 0.90;
    const lampY = EAVE_Y + 0.16;
    const bulletShell = new THREE.Mesh(bulletLampGeo, bogieCastMat);
    bulletShell.position.set(0, lampY, lampZ);
    const lampPedestal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.24), bogieCastMat);
    lampPedestal.position.set(0, lampY - 0.10, lampZ - 0.03);
    const lampRing = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.022, 10, 22), goldTrimMat);
    lampRing.position.set(0, lampY, lampZ + 0.135);
    const topLampLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.135, 20),
      isFrontCar ? headlightLensMat : taillightLensMat
    );
    topLampLens.position.set(0, lampY, lampZ + 0.142);
    noseGroup.add(bulletShell, lampPedestal, lampRing, topLampLens);

    // 嵌入式左右雙圓霧燈 / 尾燈 (深色底座 + 黃銅突出圓環 + 微型遮雨眉)
    for (const sx of [-0.66, 0.66]) {
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.108, 0.116, 0.075, 18).rotateX(Math.PI / 2),
        chassisDarkMat
      );
      sock.position.set(sx, FLOOR_Y + 0.34, NOSE_DEPTH * 0.94);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.016, 8, 18), goldTrimMat);
      bezel.position.set(sx, FLOOR_Y + 0.34, NOSE_DEPTH * 0.94 + 0.038);
      const lens = new THREE.Mesh(
        new THREE.CircleGeometry(0.076, 16),
        isFrontCar ? headlightLensMat : taillightLensMat
      );
      lens.position.set(sx, FLOOR_Y + 0.34, NOSE_DEPTH * 0.94 + 0.042);
      noseGroup.add(sock, bezel, lens);
    }

    // -----------------------------------------------------------------------
    // 4. 防爬緩衝保險桿、柴田密著連結器、雙條氣壓煞車軟管與透空柵欄式排障器
    // -----------------------------------------------------------------------
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.16, 0.24), chassisDarkMat);
    bumper.position.set(0, FLOOR_Y - 0.06, NOSE_DEPTH * 0.89);
    noseGroup.add(bumper);
    // 防爬橫紋飾條
    for (let ry = -0.045; ry <= 0.045; ry += 0.045) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.018, 0.26), bogieCastMat);
      rib.position.set(0, FLOOR_Y - 0.06 + ry, NOSE_DEPTH * 0.89);
      noseGroup.add(rib);
    }

    // 多件式柴田密著連結器 (Coupler Head + Pocket + Electric Box)
    const couplerBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.20, 0.24), bogieCastMat);
    couplerBase.position.set(0, FLOOR_Y - 0.14, NOSE_DEPTH * 0.98);
    const couplerHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.20), chassisDarkMat);
    couplerHead.position.set(0, FLOOR_Y - 0.14, NOSE_DEPTH * 1.15);
    const elecHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.12), bogieCastMat);
    elecHead.position.set(0, FLOOR_Y - 0.25, NOSE_DEPTH * 1.10);
    noseGroup.add(couplerBase, couplerHead, elecHead);

    // 左右雙條垂弧氣壓煞車軟管 + 紅色管口接頭
    for (const sx of [-1, 1]) {
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.42, FLOOR_Y - 0.12, NOSE_DEPTH * 0.96),
        new THREE.Vector3(sx * 0.48, FLOOR_Y - 0.34, NOSE_DEPTH * 1.04),
        new THREE.Vector3(sx * 0.36, FLOOR_Y - 0.46, NOSE_DEPTH * 0.98),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, 0.018, 6, false), chassisDarkMat);
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.06, 8), hoseRedMat);
      valve.position.set(sx * 0.42, FLOOR_Y - 0.12, NOSE_DEPTH * 0.98);
      noseGroup.add(hose, valve);
    }

    // 透空柵欄式排障器 (弧形上下框 + 11 根垂直鋼條)
    const pilotZ = NOSE_DEPTH * 0.78;
    const pilotTopBar = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.045, 0.06), chassisDarkMat);
    pilotTopBar.position.set(0, FLOOR_Y - 0.24, pilotZ);
    const pilotBotBar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.045, 0.06), chassisDarkMat);
    pilotBotBar.position.set(0, FLOOR_Y - 0.56, pilotZ);
    noseGroup.add(pilotTopBar, pilotBotBar);

    for (let s = -5; s <= 5; s++) {
      const sx = s * 0.165;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.34, 0.045), bogieCastMat);
      bar.position.set(sx, FLOOR_Y - 0.40, pilotZ + (1 - Math.abs(s) / 6) * 0.06);
      noseGroup.add(bar);
    }

    // 另一端 (兩車相連內側端牆)
    const innerEndZ = -noseSign * HALF_BODY_Z;
    for (const sx of [-0.82, 0.82]) {
      const endWallL = new THREE.Mesh(new THREE.BoxGeometry(0.86, SILL_Y - FLOOR_Y, 0.1), emeraldPaintMat);
      endWallL.position.set(sx, (FLOOR_Y + SILL_Y) * 0.5, innerEndZ);
      const endWallU = new THREE.Mesh(new THREE.BoxGeometry(0.86, EAVE_Y - SILL_Y, 0.1), ivoryPaintMat);
      endWallU.position.set(sx, (SILL_Y + EAVE_Y) * 0.5, innerEndZ);
      car.add(endWallL, endWallU);
    }

    // -----------------------------------------------------------------------
    // 5. 圓弧拱形車頂、集中式冷氣主機、車削蘑菇通風罩、檢修步板與集電弓
    // -----------------------------------------------------------------------
    const roofArchShape = new THREE.Shape();
    roofArchShape.moveTo(-HALF_W - 0.03, EAVE_Y);
    roofArchShape.quadraticCurveTo(0, ROOF_TOP_Y + 0.32, HALF_W + 0.03, EAVE_Y);
    roofArchShape.lineTo(HALF_W - 0.05, EAVE_Y - 0.03);
    roofArchShape.quadraticCurveTo(0, ROOF_TOP_Y + 0.20, -(HALF_W - 0.05), EAVE_Y - 0.03);
    roofArchShape.closePath();

    const roofLen = CAR_LEN - 0.16;
    const roofGeo = new THREE.ExtrudeGeometry(roofArchShape, {
      depth: roofLen,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 3,
    });
    roofGeo.translate(0, 0, -roofLen * 0.5);
    const roofMesh = new THREE.Mesh(roofGeo, roofGreyMat);
    roofMesh.castShadow = true;
    car.add(roofMesh);

    // 兩側縱向車頂檢修防滑步板 (Catwalk Boards)
    for (const sx of [-0.74, 0.74]) {
      const walkBoard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, CAR_LEN - 1.4), bogieCastMat);
      walkBoard.position.set(sx, ROOF_TOP_Y - 0.12, 0);
      car.add(walkBoard);
    }

    // 大型集中式復古車頂冷氣主機 (梯形外罩 + 側面百葉格柵 + 雙圓形風扇罩網)
    const acZ = isFrontCar ? -1.0 : 0.2;
    const acGroup = new THREE.Group();
    acGroup.position.set(0, ROOF_TOP_Y - 0.04, acZ);
    const acBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 2.35), acMetalMat);
    acBody.position.y = 0.14;
    acBody.castShadow = true;
    const acCap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 2.15), acMetalMat);
    acCap.position.y = 0.30;
    acGroup.add(acBody, acCap);

    // 兩側冷氣散熱百葉格柵
    for (const sx of [-0.60, 0.60]) {
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.18, 1.85), chassisDarkMat);
      grille.position.set(sx, 0.14, 0);
      acGroup.add(grille);
    }
    // 頂部雙圓形風扇格柵
    for (const fz of [-0.56, 0.56]) {
      const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.04, 18), chassisDarkMat);
      fanRing.position.set(0, 0.33, fz);
      const fanRim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 18).rotateX(Math.PI / 2), stainlessMat);
      fanRim.position.set(0, 0.35, fz);
      acGroup.add(fanRing, fanRim);
    }
    car.add(acGroup);

    // 車削蘑菇形圓盤通風器群
    const mushZs = isFrontCar ? [-4.3, -3.1, 1.35] : [-3.8, -2.2, 2.4, 4.0];
    for (const mz of mushZs) {
      const mVent = new THREE.Mesh(mushroomGeo, acMetalMat);
      mVent.position.set(0, ROOF_TOP_Y - 0.04, mz);
      mVent.castShadow = true;
      car.add(mVent);
    }

    // 前車前端裝設細節化菱形集電弓 + 高壓導線管
    if (isFrontCar) {
      const panto = createDiamondPantograph(ROOF_TOP_Y - 0.04);
      panto.position.set(0, ROOF_TOP_Y - 0.04, 3.35);
      car.add(panto);

      const hvPipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 3.8, 6).rotateX(Math.PI / 2),
        goldTrimMat
      );
      hvPipe.position.set(-0.36, ROOF_TOP_Y - 0.02, 1.2);
      car.add(hvPipe);
    }

    // -----------------------------------------------------------------------
    // 6. 溫馨車廂內裝：暖紅天鵝絨座椅、黃銅扶手橫桿、搖曳吊環與溫暖球形吸頂燈
    // -----------------------------------------------------------------------
    for (const sx of [-1, 1]) {
      const seatX = sx * (HALF_W - 0.34);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.12, 5.5), velvetSeatMat);
      cushion.position.set(seatX, FLOOR_Y + 0.42, 0);
      const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 5.46), interiorWoodMat);
      seatBase.position.set(seatX + sx * 0.02, FLOOR_Y + 0.18, 0);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.38, 5.5), velvetSeatMat);
      backrest.position.set(sx * (HALF_W - 0.13), FLOOR_Y + 0.66, 0);
      car.add(cushion, seatBase, backrest);

      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 8.6, 8).rotateX(Math.PI / 2),
        goldTrimMat
      );
      pole.position.set(sx * 0.56, HEADER_Y + 0.16, 0);
      car.add(pole);

      for (let sz = -2.6; sz <= 2.6; sz += 0.86) {
        const strapPivot = new THREE.Group();
        strapPivot.position.set(sx * 0.56, HEADER_Y + 0.16, sz);
        const belt = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.18, 0.008), interiorWoodMat);
        belt.position.y = -0.09;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 6, 12), interiorCreamWallMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.y = -0.22;
        strapPivot.add(belt, ring);
        car.add(strapPivot);
        hangingStraps.push(strapPivot);
      }
    }

    const ceilingLiner = new THREE.Mesh(
      new THREE.BoxGeometry(CAR_W - 0.32, 0.04, CAR_LEN - 0.8),
      interiorCreamWallMat
    );
    ceilingLiner.position.y = EAVE_Y + 0.18;
    car.add(ceilingLiner);

    for (const lz of [-3.2, 0.0, 3.2]) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), cabinBulbMat);
      globe.position.set(0, EAVE_Y + 0.12, lz);
      car.add(globe);
    }

    const carLight = new THREE.PointLight('#ffb660', 0, 12, 1.6);
    carLight.position.set(0, 2.35, 0);
    car.add(carLight);
    cabinLights.push(carLight);

    return car;
  }

  // 建立前後兩節車廂、4 組獨立過彎轉向架、以及 7 層褶皺風琴貫通道
  const car1 = createTrainCar(true);
  const car2 = createTrainCar(false);
  const bogie1F = createBogie();
  const bogie1R = createBogie();
  const bogie2F = createBogie();
  const bogie2R = createBogie();

  const bellows = new THREE.Group();
  const bellowsDarkMat = new THREE.MeshStandardMaterial({ color: '#2b3235', roughness: 0.85 });
  const bellowsPleatMat = new THREE.MeshStandardMaterial({ color: '#3b4448', roughness: 0.78 });
  enhanceAnimeMaterial(bellowsDarkMat, sharedUniforms);
  enhanceAnimeMaterial(bellowsPleatMat, sharedUniforms);

  const bellowsCore = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.94, 1.16), bellowsDarkMat);
  bellows.add(bellowsCore);
  // 7 片立體風琴波紋褶皺框
  for (let p = -3; p <= 3; p++) {
    const pleat = new THREE.Mesh(new THREE.BoxGeometry(1.56, 2.08, 0.085), bellowsPleatMat);
    pleat.position.z = p * 0.16;
    bellows.add(pleat);
  }

  // 前車頭真實聚光頭燈
  const headSpotLight = new THREE.SpotLight('#fff0c8', 0, 52, Math.PI / 6.5, 0.55, 1.6);
  headSpotLight.position.set(0, 3.18, 6.2);
  headSpotLight.target.position.set(0, -0.1, 24.0);
  car1.add(headSpotLight, headSpotLight.target);

  root.add(car1, car2, bogie1F.group, bogie1R.group, bogie2F.group, bogie2R.group, bellows);

  // 無損靜態網格合批：保留車門、吊環、車輪與頭燈動態，大幅減少 ~1,100 Draw Calls
  const dynamicTrainParts = [
    ...platformSideDoors.map((d) => d.mesh),
    ...hangingStraps,
    headSpotLight,
    headSpotLight.target,
  ];
  mergeStaticMeshesByMaterial(car1, { exclude: dynamicTrainParts });
  mergeStaticMeshesByMaterial(car2, { exclude: dynamicTrainParts });
  mergeStaticMeshesByMaterial(bogie1F.group, { exclude: allWheelMeshes });
  mergeStaticMeshesByMaterial(bogie1R.group, { exclude: allWheelMeshes });
  mergeStaticMeshesByMaterial(bogie2F.group, { exclude: allWheelMeshes });
  mergeStaticMeshesByMaterial(bogie2R.group, { exclude: allWheelMeshes });
  mergeStaticMeshesByMaterial(bellows);

  // =========================================================================
  // 列車沿圓形浮空島無限循環運行狀態機與軌道弧長運動學求解器
  // =========================================================================
  let frontCarS = wrapTrackS(DOCK_S - 18.0);
  let speed = 5.4;
  let phase = 'DECELERATING';
  let phaseTimer = 0.0;
  let doorOpenRatio = 0.0;
  let controlMode = 'auto';

  function placeCarOnCurve(carMesh, bogieFront, bogieRear, centerS) {
    const sF = wrapTrackS(centerS + BOGIE_OFFSET);
    const sR = wrapTrackS(centerS - BOGIE_OFFSET);
    const poseF = getTrackPose(sF);
    const poseR = getTrackPose(sR);

    bogieFront.group.position.set(poseF.x, 0, poseF.z);
    bogieFront.group.rotation.y = poseF.yaw;

    bogieRear.group.position.set(poseR.x, 0, poseR.z);
    bogieRear.group.rotation.y = poseR.yaw;

    const midX = (poseF.x + poseR.x) * 0.5;
    const midZ = (poseF.z + poseR.z) * 0.5;
    const carYaw = Math.atan2(poseF.x - poseR.x, poseF.z - poseR.z);

    carMesh.position.set(midX, 0, midZ);
    carMesh.rotation.y = carYaw;
    return { midX, midZ, carYaw, poseF, poseR };
  }

  function setControlMode(mode) {
    controlMode = mode;
    if (mode === 'docked') {
      frontCarS = DOCK_S;
      speed = 0;
      phase = 'DOCKED';
      phaseTimer = 0;
      doorOpenRatio = 1.0;
    } else if (mode === 'cruise') {
      phase = 'APPROACHING';
      doorOpenRatio = 0.0;
    } else if (mode === 'summon') {
      controlMode = 'auto';
      frontCarS = wrapTrackS(DOCK_S - 28.0);
      speed = 6.8;
      phase = 'DECELERATING';
      doorOpenRatio = 0.0;
    }
  }

  const headWorldVec = new THREE.Vector3();
  const tailWorldVec = new THREE.Vector3();

  function update(dt, elapsed, artificialLightFactor = 0.15) {
    const prevSpeed = speed;

    if (controlMode === 'docked') {
      speed = 0;
      doorOpenRatio = THREE.MathUtils.lerp(doorOpenRatio, 1.0, Math.min(1, dt * 4.0));
    } else if (controlMode === 'cruise') {
      speed = 7.5;
      doorOpenRatio = THREE.MathUtils.lerp(doorOpenRatio, 0.0, Math.min(1, dt * 5.0));
      frontCarS = wrapTrackS(frontCarS + speed * dt);
    } else {
      const distToDock = wrapTrackS(DOCK_S - frontCarS);
      if (phase === 'APPROACHING') {
        speed = THREE.MathUtils.lerp(speed, 9.5, Math.min(1, dt * 1.4));
        frontCarS = wrapTrackS(frontCarS + speed * dt);
        const newDist = wrapTrackS(DOCK_S - frontCarS);
        if (newDist <= 36.0 && newDist > 0.05) {
          phase = 'DECELERATING';
        }
      } else if (phase === 'DECELERATING') {
        const remain = distToDock;
        const targetSpd = Math.min(9.5, Math.sqrt(Math.max(0, remain) * 2.15) + 0.12);
        const step = targetSpd * dt;
        if (remain < 0.08 || step >= remain) {
          frontCarS = DOCK_S;
          speed = 0;
          phase = 'OPENING';
          phaseTimer = 0;
        } else {
          speed = targetSpd;
          frontCarS = wrapTrackS(frontCarS + step);
        }
      } else if (phase === 'OPENING') {
        speed = 0;
        phaseTimer += dt;
        doorOpenRatio = THREE.MathUtils.smoothstep(Math.min(1, (phaseTimer - 0.45) / 1.35), 0, 1);
        if (phaseTimer >= 1.9) {
          doorOpenRatio = 1.0;
          phase = 'DOCKED';
          phaseTimer = 0;
        }
      } else if (phase === 'DOCKED') {
        speed = 0;
        phaseTimer += dt;
        if (phaseTimer >= 10.0) {
          phase = 'CLOSING';
          phaseTimer = 0;
        }
      } else if (phase === 'CLOSING') {
        speed = 0;
        phaseTimer += dt;
        doorOpenRatio = 1.0 - THREE.MathUtils.smoothstep(Math.min(1, (phaseTimer - 0.35) / 1.35), 0, 1);
        if (phaseTimer >= 2.0) {
          doorOpenRatio = 0.0;
          phase = 'DEPARTING';
          phaseTimer = 0;
        }
      } else if (phase === 'DEPARTING') {
        phaseTimer += dt;
        speed = Math.min(9.5, speed + dt * 2.2);
        frontCarS = wrapTrackS(frontCarS + speed * dt);
        const departedDist = wrapTrackS(frontCarS - DOCK_S);
        if (departedDist > 32.0) {
          phase = 'APPROACHING';
        }
      }
    }

    const slideDist = doorOpenRatio * 0.56;
    for (const d of platformSideDoors) {
      d.mesh.position.z = d.closedZ + d.dirSign * slideDist;
    }

    const rearCarS = wrapTrackS(frontCarS - CAR_SPACING);
    const c1Info = placeCarOnCurve(car1, bogie1F, bogie1R, frontCarS);
    const c2Info = placeCarOnCurve(car2, bogie2F, bogie2R, rearCarS);

    bellows.position.set(
      (c1Info.midX + c2Info.midX) * 0.5,
      1.98,
      (c1Info.midZ + c2Info.midZ) * 0.5
    );
    bellows.rotation.y = Math.atan2(c1Info.midX - c2Info.midX, c1Info.midZ - c2Info.midZ);

    const wheelRotDelta = (speed * dt) / 0.38;
    for (const wg of allWheelMeshes) {
      wg.rotation.x += wheelRotDelta;
    }

    const accel = dt > 1e-4 ? (speed - prevSpeed) / dt : 0;
    const inertiaPitch = THREE.MathUtils.clamp(-accel * 0.045, -0.18, 0.18);
    hangingStraps.forEach((sp, i) => {
      sp.rotation.x = THREE.MathUtils.lerp(
        sp.rotation.x,
        inertiaPitch + Math.sin(elapsed * 2.4 + i * 0.7) * 0.03 * (0.3 + Math.min(1, speed * 0.15)),
        Math.min(1, dt * 6)
      );
      sp.rotation.z = Math.cos(elapsed * 1.9 + i) * 0.025;
    });

    for (const cl of cabinLights) {
      cl.intensity = 3.5 + artificialLightFactor * 16.0;
    }
    interiorCreamWallMat.emissiveIntensity = 0.06 + artificialLightFactor * 0.48;
    cabinBulbMat.emissiveIntensity = 0.3 + artificialLightFactor * 2.4;
    destSignMat.emissiveIntensity = 0.18 + artificialLightFactor * 0.85;
    headlightLensMat.emissiveIntensity = 1.1 + artificialLightFactor * 2.8;
    headSpotLight.intensity = artificialLightFactor * 85.0;

    const headPose = getTrackPose(frontCarS + CAR_LEN * 0.5);
    const tailPose = getTrackPose(rearCarS - CAR_LEN * 0.5);
    headWorldVec.set(headPose.x, 0, headPose.z);
    tailWorldVec.set(tailPose.x, 0, tailPose.z);

    return {
      frontCarS,
      rearCarS,
      frontCarZ: headPose.z,
      rearCarZ: tailPose.z,
      speed,
      phase,
      doorOpenRatio,
      headWorldPos: headWorldVec,
      tailWorldPos: tailWorldVec,
      car1Group: car1,
      car2Group: car2,
    };
  }

  const initialInfo = update(0.016, 0, 0.12);

  return {
    group: root,
    car1,
    car2,
    setControlMode,
    update,
    getState: () => ({
      frontCarS,
      frontCarZ: headWorldVec.z,
      speed,
      phase,
      controlMode,
      headWorldPos: headWorldVec,
      tailWorldPos: tailWorldVec,
    }),
    initialInfo,
  };
}

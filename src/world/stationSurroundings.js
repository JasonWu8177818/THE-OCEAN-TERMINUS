import * as THREE from 'three';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';
import { applyUnderwaterCaustics, sampleIslandGroundY } from './seabedAndTrack.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';

/**
 * 完善車站周邊生活敘事建築與海濱設施（嚴格不修改既有 station.js）
 * 1. 北端海濱護岸、下水石階、木棧橋與搖曳日式木漁船
 * 2. 西側丘陵庭園：切石飛石小徑、白灰泥青瓦矮牆、石燈籠、木造自行車棚與復古腳踏車、紅郵筒、公告欄、路標、山坡朱紅鳥居與參道石階
 * 3. 南端海濱觀景延伸甲板：白欄杆、觀海長椅、雙筒投幣望遠鏡、復古暖光路燈
 */
export function buildStationSurroundings({ textures, sharedUniforms, causticsStrengthUniform }) {
  const group = new THREE.Group();
  group.name = 'StationSurroundings';

  // 共用材質庫
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneMap,
    bumpMap: textures.stoneBumpMap,
    bumpScale: 0.04,
    color: '#c9c4ba',
    roughness: 0.84,
  });
  applyUnderwaterCaustics(stoneMat, sharedUniforms, causticsStrengthUniform);

  const graniteMat = new THREE.MeshStandardMaterial({
    color: '#b6b8b5',
    roughness: 0.82,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(graniteMat, sharedUniforms);

  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#6b4930',
    roughness: 0.74,
  });
  enhanceAnimeMaterial(darkTimberMat, sharedUniforms);

  const warmCedarMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#a3724b',
    roughness: 0.68,
  });
  enhanceAnimeMaterial(warmCedarMat, sharedUniforms);

  const weatheredDeckMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#8c6f55',
    roughness: 0.82,
  });
  enhanceAnimeMaterial(weatheredDeckMat, sharedUniforms);

  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: '#f2efe6',
    roughness: 0.62,
  });
  enhanceAnimeMaterial(whitePaintMat, sharedUniforms);

  const plasterMat = new THREE.MeshStandardMaterial({
    color: '#f5efe2',
    roughness: 0.85,
  });
  enhanceAnimeMaterial(plasterMat, sharedUniforms, { shadowTintStrength: 0.4 });

  const roofTileMat = new THREE.MeshStandardMaterial({
    map: textures.roofMap,
    bumpMap: textures.roofBumpMap,
    bumpScale: 0.045,
    color: '#b4c5d6',
    roughness: 0.48,
    metalness: 0.18,
  });
  enhanceAnimeMaterial(roofTileMat, sharedUniforms, { rimMultiplier: 1.15 });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#2c3d3b',
    roughness: 0.45,
    metalness: 0.62,
  });
  enhanceAnimeMaterial(ironMat, sharedUniforms);

  const toriiRedMat = new THREE.MeshStandardMaterial({
    color: '#c83b2e',
    roughness: 0.48,
    metalness: 0.05,
  });
  enhanceAnimeMaterial(toriiRedMat, sharedUniforms, { rimMultiplier: 1.15 });

  const postboxRedMat = new THREE.MeshStandardMaterial({
    color: '#d4332a',
    roughness: 0.34,
    metalness: 0.25,
  });
  enhanceAnimeMaterial(postboxRedMat, sharedUniforms);

  const brassMat = new THREE.MeshStandardMaterial({
    color: '#d6ac59',
    roughness: 0.3,
    metalness: 0.82,
  });
  enhanceAnimeMaterial(brassMat, sharedUniforms);

  const ropeMat = new THREE.MeshStandardMaterial({
    color: '#c2a77d',
    roughness: 0.92,
  });

  // 夜間動態暖光材質
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff4d6',
    emissive: new THREE.Color('#ffad45'),
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });

  // =========================================================================
  // 1. 北端海濱護岸、下水石階、木棧橋與搖曳日式木漁船 (Z ∈ [12.6, 20.8], X ∈ [-8.2, -2.5])
  // =========================================================================
  const northGroup = new THREE.Group();
  group.add(northGroup);

  // 銜接月台北端的延伸石砌護堤
  const northRetain = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.55, 4.4), stoneMat);
  northRetain.position.set(-5.85, 0.14, 14.8);
  northRetain.castShadow = true;
  northRetain.receiveShadow = true;
  northGroup.add(northRetain);

  // 向下入水的花崗岩石階 (5 階從月台高度 Y=0.88 銜接至木棧橋高度 Y=0.42)
  for (let i = 0; i < 5; i++) {
    const sy = THREE.MathUtils.lerp(0.84, 0.42, i / 4);
    const sz = 12.9 + i * 0.46;
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 0.48), stoneMat);
    step.position.set(-3.75, sy - 0.09, sz);
    step.castShadow = true;
    step.receiveShadow = true;
    northGroup.add(step);
  }

  // 伸入淺海的木棧橋 (Z = 14.8 -> 20.4, X = -3.75, 寬 1.9m, 橋面 Y = 0.42)
  const pierDeckY = 0.42;
  const plankCount = 18;
  for (let i = 0; i < plankCount; i++) {
    const pz = 14.95 + i * 0.31;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.055, 0.27), weatheredDeckMat);
    plank.position.set(-3.75, pierDeckY, pz);
    plank.castShadow = true;
    plank.receiveShadow = true;
    northGroup.add(plank);
  }
  // 棧橋下方縱樑與浸水木樁
  for (const sx of [-4.52, -2.98]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 5.6), darkTimberMat);
    beam.position.set(sx, pierDeckY - 0.09, 17.6);
    northGroup.add(beam);
    for (let pz = 15.2; pz <= 20.3; pz += 1.7) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 1.35, 10), darkTimberMat);
      pile.position.set(sx, pierDeckY - 0.25, pz);
      pile.castShadow = true;
      northGroup.add(pile);
    }
  }
  // 棧橋左側白色木護欄與右側繫船樁+麻繩
  for (let pz = 15.3; pz <= 20.1; pz += 1.2) {
    const rp = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.72, 0.065), whitePaintMat);
    rp.position.set(-4.62, pierDeckY + 0.36, pz);
    rp.castShadow = true;
    northGroup.add(rp);
  }
  const topRailN = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 5.0), whitePaintMat);
  topRailN.position.set(-4.62, pierDeckY + 0.72, 17.7);
  const midRailN = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 5.0), whitePaintMat);
  midRailN.position.set(-4.62, pierDeckY + 0.42, 17.7);
  northGroup.add(topRailN, midRailN);

  // 繫船樁與纏繞麻繩
  const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.52, 10), darkTimberMat);
  bollard.position.set(-2.96, pierDeckY + 0.22, 19.6);
  const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.024, 6, 14).rotateX(Math.PI / 2), ropeMat);
  ropeCoil.position.set(-2.96, pierDeckY + 0.28, 19.6);
  northGroup.add(bollard, ropeCoil);

  // 停泊於木棧橋旁的精緻日式手搖木漁船 (隨海浪輕柔搖曳)
  const boat = new THREE.Group();
  boat.position.set(-1.75, 0.08, 21.8);
  boat.rotation.y = 0.48;
  group.add(boat);

  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#8f6542',
    roughness: 0.76,
  });
  enhanceAnimeMaterial(hullMat, sharedUniforms);
  const boatTrimMat = new THREE.MeshStandardMaterial({
    color: '#2d5c63',
    roughness: 0.58,
  });
  enhanceAnimeMaterial(boatTrimMat, sharedUniforms);

  // 彎曲船底與船身（以擠出尖艏船形塑造立體船殼）
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -1.65);
  hullShape.quadraticCurveTo(0.68, -1.1, 0.72, 0.0);
  hullShape.quadraticCurveTo(0.68, 1.15, 0.0, 1.95);
  hullShape.quadraticCurveTo(-0.68, 1.15, -0.72, 0.0);
  hullShape.quadraticCurveTo(-0.68, -1.1, 0, -1.65);

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, hullMat);
  hullMesh.position.y = 0.22;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  boat.add(hullMesh);

  // 船舷藍綠色飾邊與內艙橫向坐板
  for (const sx of [-1, 1]) {
    const gunwale = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 2.35), boatTrimMat);
    gunwale.position.set(sx * 0.64, 0.29, 0.05);
    boat.add(gunwale);
  }
  for (const bz of [-0.65, 0.15, 0.95]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.18 - Math.abs(bz) * 0.25, 0.05, 0.28), warmCedarMat);
    bench.position.set(0, 0.22, bz);
    boat.add(bench);
  }
  // 船槳與船頭小提燈
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.2, 8).rotateX(Math.PI / 2), warmCedarMat);
  oarShaft.position.set(0.32, 0.30, 0.1);
  oarShaft.rotation.y = 0.16;
  const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.56), warmCedarMat);
  oarBlade.position.set(0.49, 0.30, -0.82);
  oarBlade.rotation.y = 0.16;
  const bowPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.62, 8), darkTimberMat);
  bowPost.position.set(0, 0.45, 1.55);
  const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), lanternGlowMat);
  bowLantern.position.set(0, 0.72, 1.55);
  boat.add(oarShaft, oarBlade, bowPost, bowLantern);

  // 繫船麻繩（連結船頭至棧橋繫船樁）
  const moorCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.96, pierDeckY + 0.28, 19.6),
    new THREE.Vector3(-2.52, 0.26, 20.6),
    new THREE.Vector3(-1.92, 0.28, 21.6),
  ]);
  const moorLine = new THREE.Mesh(new THREE.TubeGeometry(moorCurve, 12, 0.014, 6, false), ropeMat);
  northGroup.add(moorLine);

  // =========================================================================
  // 2. 車站西側丘陵庭園：矮圍牆、石燈籠、自行車棚、紅郵筒、鳥居與飛石小徑
  // =========================================================================
  const westGroup = new THREE.Group();
  group.add(westGroup);

  // (a) 站後白灰泥配深青瓦矮圍牆 (分段貼合坡面，Z = -19.5 ~ 13.5, 留出鳥居參道缺口)
  const wallRuns = [
    { z1: 9.0, z2: 14.0, x: -7.8 },
    { z1: -3.2, z2: 4.5, x: -7.8 },
    { z1: -19.2, z2: -11.5, x: -7.8 },
  ];
  for (const wr of wallRuns) {
    const len = wr.z2 - wr.z1;
    const cz = (wr.z1 + wr.z2) * 0.5;
    const gy = Math.max(0.85, sampleIslandGroundY(wr.x, cz));
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, len), stoneMat);
    base.position.set(wr.x, gy + 0.14, cz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.92, len), plasterMat);
    body.position.set(wr.x, gy + 0.84, cz);
    body.castShadow = true;
    body.receiveShadow = true;
    const capL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, len + 0.16), roofTileMat);
    capL.position.set(wr.x - 0.12, gy + 1.38, cz);
    capL.rotation.z = 0.28;
    const capR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, len + 0.16), roofTileMat);
    capR.position.set(wr.x + 0.12, gy + 1.38, cz);
    capR.rotation.z = -0.28;
    westGroup.add(base, body, capL, capR);
  }

  // (b) 2 座細緻日式花崗岩石燈籠 (Toro)
  function createStoneLantern(x, z) {
    const gy = sampleIslandGroundY(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy - 0.04, z);

    const kiso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.22, 6), graniteMat);
    kiso.position.y = 0.11;
    const sao = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.82, 8), graniteMat);
    sao.position.y = 0.62;
    const chudai = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.16, 6), graniteMat);
    chudai.position.y = 1.08;
    // 透空火袋（四角石柱 + 中央暖光燈心）
    const glowCore = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.28, 0.20), lanternGlowMat);
    glowCore.position.y = 1.30;
    for (const sx of [-0.14, 0.14]) {
      for (const sz of [-0.14, 0.14]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.30, 0.055), graniteMat);
        pillar.position.set(sx, 1.30, sz);
        g.add(pillar);
      }
    }
    const kasa = new THREE.Mesh(new THREE.ConeGeometry(0.50, 0.26, 6), graniteMat);
    kasa.position.y = 1.56;
    const hoju = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), graniteMat);
    hoju.position.y = 1.72;

    g.add(kiso, sao, chudai, glowCore, kasa, hoju);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }
  westGroup.add(createStoneLantern(-9.6, -5.2));
  westGroup.add(createStoneLantern(-9.6, -9.8));

  // (c) 日式飛石小徑與參道切石階梯（從候車亭後方延伸上山坡鳥居）
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const sx = THREE.MathUtils.lerp(-7.2, -16.8, t);
    const sz = -7.5 + Math.sin(t * Math.PI) * 0.25;
    const sy = sampleIslandGroundY(sx, sz);
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.16, 2.2), graniteMat);
    step.position.set(sx, sy + 0.02, sz);
    step.receiveShadow = true;
    westGroup.add(step);
  }
  // 通往自行車棚與北側庭院的圓潤飛石步道
  const steppingPts = [
    [-7.4, 5.2], [-8.5, 5.6], [-9.6, 5.9], [-10.7, 6.2], [-11.8, 6.5],
    [-8.2, 7.6], [-8.8, 8.9], [-9.1, 10.2], [-8.6, 11.6],
  ];
  for (let i = 0; i < steppingPts.length; i++) {
    const [fx, fz] = steppingPts[i];
    const fy = sampleIslandGroundY(fx, fz);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.10, 8), graniteMat);
    stone.position.set(fx, fy + 0.03, fz);
    stone.scale.set(1.15, 1, 0.85);
    stone.rotation.y = i * 0.7;
    stone.receiveShadow = true;
    westGroup.add(stone);
  }

  // (d) 木造站前自行車棚 (X = -11.8, Z = 6.5) + 2 台精緻復古日式腳踏車
  const shedX = -11.8, shedZ = 6.5;
  const shedY = sampleIslandGroundY(shedX, shedZ);
  const shed = new THREE.Group();
  shed.position.set(shedX, shedY, shedZ);
  shed.rotation.y = 0.08;
  westGroup.add(shed);

  const shedPad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 3.8), stoneMat);
  shedPad.position.y = 0.02;
  shedPad.receiveShadow = true;
  shed.add(shedPad);

  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-1.6, 1.6]) {
      const pH = sx < 0 ? 2.15 : 1.92;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, pH, 0.11), darkTimberMat);
      post.position.set(sx, pH * 0.5, sz);
      post.castShadow = true;
      shed.add(post);
    }
  }
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.11, 4.1), roofTileMat);
  shedRoof.position.set(0, 2.08, 0);
  shedRoof.rotation.z = -0.11;
  shedRoof.castShadow = true;
  shedRoof.receiveShadow = true;
  shed.add(shedRoof);

  // 復古日式腳踏車建構器（車輪、車架、龍頭、菜籃、座墊、土除）
  function createBicycle(colorHex) {
    const bike = new THREE.Group();
    const frameMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.45 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#24292b', roughness: 0.85 });
    const basketMat = new THREE.MeshStandardMaterial({ color: '#8f6942', roughness: 0.72 });
    const wheelGeo = new THREE.TorusGeometry(0.32, 0.028, 8, 20);
    const rimGeo = new THREE.TorusGeometry(0.28, 0.012, 6, 18);

    for (const wz of [-0.52, 0.52]) {
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.position.set(0, 0.34, wz);
      const rim = new THREE.Mesh(rimGeo, brassMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(0, 0.34, wz);
      bike.add(tire, rim);
    }
    const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 1.04, 6);
    const topTube = new THREE.Mesh(barGeo, frameMat);
    topTube.rotation.x = Math.PI / 2 - 0.18;
    topTube.position.set(0, 0.62, 0.0);
    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.58, 6), frameMat);
    seatTube.position.set(0, 0.56, -0.26);
    seatTube.rotation.x = -0.28;
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6), frameMat);
    fork.position.set(0, 0.62, 0.42);
    fork.rotation.x = 0.24;
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 8).rotateZ(Math.PI / 2), brassMat);
    handlebar.position.set(0, 0.96, 0.34);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.24), darkTimberMat);
    saddle.position.set(0, 0.85, -0.34);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, 0.22), basketMat);
    basket.position.set(0, 0.80, 0.52);

    bike.add(topTube, seatTube, fork, handlebar, saddle, basket);
    return bike;
  }
  const bike1 = createBicycle('#2e6e62');
  bike1.position.set(-0.2, 0.10, -0.75);
  bike1.rotation.y = Math.PI * 0.46;
  const bike2 = createBicycle('#d89c4c');
  bike2.position.set(-0.15, 0.10, 0.48);
  bike2.rotation.y = Math.PI * 0.54;
  shed.add(bike1, bike2);

  // (e) 經典日式紅色圓筒郵筒 + 木製公告欄 + 方向路標
  const pbX = -8.65, pbZ = 7.15;
  const pbY = sampleIslandGroundY(pbX, pbZ);
  const postbox = new THREE.Group();
  postbox.position.set(pbX, pbY, pbZ);
  const pbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.36, 12), graniteMat);
  pbBase.position.y = 0.18;
  const pbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.78, 16), postboxRedMat);
  pbBody.position.y = 0.75;
  const pbDome = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), postboxRedMat);
  pbDome.position.y = 1.14;
  const pbSlot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.05), ironMat);
  pbSlot.position.set(0.16, 0.96, 0);
  postbox.add(pbBase, pbBody, pbDome, pbSlot);
  postbox.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  westGroup.add(postbox);

  // 木製車站公告欄
  const boardX = -8.6, boardZ = 4.2;
  const boardY = sampleIslandGroundY(boardX, boardZ);
  const board = new THREE.Group();
  board.position.set(boardX, boardY, boardZ);
  board.rotation.y = Math.PI * 0.5;
  for (const sx of [-0.62, 0.62]) {
    const bp = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.95, 0.09), darkTimberMat);
    bp.position.set(sx, 0.95, 0);
    board.add(bp);
  }
  const bFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.88, 0.08), warmCedarMat);
  bFrame.position.set(0, 1.38, 0);
  const bFace = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.74, 0.02), whitePaintMat);
  bFace.position.set(0, 1.38, 0.045);
  const bRoof = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.09, 0.52), roofTileMat);
  bRoof.position.set(0, 1.96, 0);
  board.add(bFrame, bFace, bRoof);
  westGroup.add(board);

  // (f) 山坡朱紅木造鳥居 (Torii, X = -15.5, Z = -7.5)
  const toriiX = -15.5, toriiZ = -7.5;
  const toriiY = sampleIslandGroundY(toriiX, toriiZ);
  const torii = new THREE.Group();
  torii.position.set(toriiX, toriiY - 0.12, toriiZ);
  torii.rotation.y = Math.PI * 0.5; // 面向車站 (+X)
  westGroup.add(torii);

  const tH = 5.4;
  const tSpan = 3.8;
  for (const sx of [-1, 1]) {
    const pBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.72, 12), graniteMat);
    pBase.position.set(sx * tSpan * 0.5, 0.36, 0);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, tH, 14), toriiRedMat);
    pillar.position.set(sx * tSpan * 0.5, tH * 0.5 + 0.1, 0);
    pillar.rotation.z = -sx * 0.035; // 微微內傾轉び (Korobi)
    pillar.castShadow = true;
    torii.add(pBase, pillar);
  }
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(tSpan + 1.5, 0.26, 0.18), toriiRedMat);
  nuki.position.set(0, tH - 0.92, 0);
  const shimaki = new THREE.Mesh(new THREE.BoxGeometry(tSpan + 2.0, 0.28, 0.30), toriiRedMat);
  shimaki.position.set(0, tH + 0.12, 0);
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(tSpan + 2.55, 0.24, 0.44), ironMat);
  kasagi.position.set(0, tH + 0.36, 0);
  const gakuzuka = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.78, 0.16), ironMat);
  gakuzuka.position.set(0, tH - 0.42, 0);
  torii.add(nuki, shimaki, kasagi, gakuzuka);

  // =========================================================================
  // 3. 南端海濱觀景延伸平台 (Z ∈ [-27.6, -21.6], X ∈ [-6.8, -2.5])
  // =========================================================================
  const southGroup = new THREE.Group();
  group.add(southGroup);

  const deckY = 0.88;
  const sDeck = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.18, 6.0), weatheredDeckMat);
  sDeck.position.set(-4.65, deckY - 0.09, -24.6);
  sDeck.castShadow = true;
  sDeck.receiveShadow = true;
  southGroup.add(sDeck);

  // 浸海支撐石墩
  for (const px of [-6.2, -3.1]) {
    for (const pz of [-22.6, -26.8]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.35, 10), stoneMat);
      pier.position.set(px, 0.16, pz);
      pier.castShadow = true;
      southGroup.add(pier);
    }
  }

  // 三面白色海濱欄杆
  const southRailPosts = [
    [-2.58, -22.2], [-2.58, -24.6], [-2.58, -27.4],
    [-4.65, -27.4], [-6.68, -27.4], [-6.68, -24.6], [-6.68, -22.2],
  ];
  for (const [rx, rz] of southRailPosts) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.08), whitePaintMat);
    p.position.set(rx, deckY + 0.46, rz);
    p.castShadow = true;
    southGroup.add(p);
  }
  const railSideE = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 5.4), whitePaintMat);
  railSideE.position.set(-2.58, deckY + 0.92, -24.75);
  const railSideW = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 5.4), whitePaintMat);
  railSideW.position.set(-6.68, deckY + 0.92, -24.75);
  const railBackS = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 0.09), whitePaintMat);
  railBackS.position.set(-4.63, deckY + 0.92, -27.4);
  southGroup.add(railSideE, railSideW, railBackS);

  // 觀海木質長椅
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-4.65, deckY, -25.4);
  const bSeat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.46), warmCedarMat);
  bSeat.position.y = 0.44;
  const bBack = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.06), warmCedarMat);
  bBack.position.set(0, 0.72, 0.21);
  bBack.rotation.x = 0.14;
  for (const lx of [-0.78, 0.78]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.42), ironMat);
    leg.position.set(lx, 0.22, 0);
    benchGroup.add(leg);
  }
  benchGroup.add(bSeat, bBack);
  southGroup.add(benchGroup);

  // 雙筒投幣觀海望遠鏡
  const scope = new THREE.Group();
  scope.position.set(-3.15, deckY, -26.85);
  scope.rotation.y = Math.PI * 0.72; // 朝向東北內海燈塔與環島彎道
  const scPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.32, 10), ironMat);
  scPole.position.y = 0.66;
  const scHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.36), brassMat);
  scHead.position.y = 1.38;
  scope.add(scPole, scHead);
  southGroup.add(scope);

  // 2 盞夜間暖光復古鑄鐵路燈
  const lampLights = [];
  for (const [lx, lz] of [[-6.25, -26.85], [-2.95, 13.8]]) {
    const baseY = lz > 0 ? 0.88 : deckY;
    const lamp = new THREE.Group();
    lamp.position.set(lx, baseY, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.065, 3.1, 10), ironMat);
    pole.position.y = 1.55;
    pole.castShadow = true;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 12), ironMat);
    shade.position.y = 3.16;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternGlowMat);
    bulb.position.y = 3.04;
    lamp.add(pole, shade, bulb);
    // 2 盞路燈保留外觀，僅南端觀景台保留 1 盞真實點光 (控制全場景 PointLight <= 4)
    if (lz < 0) {
      const pl = new THREE.PointLight('#ffb75e', 0, 14, 1.8);
      pl.position.y = 2.95;
      pl.visible = false;
      lamp.add(pl);
      lampLights.push(pl);
    }
    group.add(lamp);
  }

  // 無損靜態網格合批（保留漁船整體搖曳）
  mergeStaticMeshesByMaterial(boat);
  mergeStaticMeshesByMaterial(group, { exclude: [boat] });

  function update(elapsed, artificialLight = 0.15) {
    // 木漁船隨海浪輕柔搖曳
    boat.position.y = 0.08 + Math.sin(elapsed * 1.35) * 0.032;
    boat.rotation.z = Math.sin(elapsed * 1.1) * 0.045;
    boat.rotation.x = Math.cos(elapsed * 0.9) * 0.025;

    // 夜間石燈籠、船燈與復古路燈同步亮起（白晝自動關閉點光）
    lanternGlowMat.emissiveIntensity = 0.2 + artificialLight * 2.8;
    for (const pl of lampLights) {
      const inten = artificialLight * 11.5;
      pl.intensity = inten;
      pl.visible = inten > 0.05;
    }
  }

  return { group, update };
}

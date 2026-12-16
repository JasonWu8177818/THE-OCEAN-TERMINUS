import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';

/**
 * 將內嵌的 gzip + base64 VRM 資料解壓為 ArrayBuffer
 */
async function decodeEmbeddedGzipVrm(elementId, fallbackUrl) {
  const el = document.getElementById(elementId);
  const raw = el ? el.textContent.trim() : '';
  if (raw && !raw.startsWith('__VRM_')) {
    const binStr = atob(raw);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    const ds = new DecompressionStream('gzip');
    const decompressedStream = new Blob([bytes]).stream().pipeThrough(ds);
    return await new Response(decompressedStream).arrayBuffer();
  }
  const resp = await fetch(fallbackUrl);
  return await resp.arrayBuffer();
}

/**
 * 將 VRM 1.0 材質轉換為融合「海之終站」二次元環境光影的 MeshStandardMaterial
 * 同時保留肌膚通透度、眼部多層 Alpha 混合順序與衣髮陰影質感
 */
function upgradeVrmMaterials(rootScene, sharedUniforms) {
  const skinMaterials = [];
  const matCache = new Map();

  rootScene.traverse((obj) => {
    if (!obj.isMesh) return;
    // 坐姿降低重心後，關閉 frustumCulled 避免被初始站姿包圍球誤裁切
    obj.frustumCulled = false;

    const origList = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextList = origList.map((orig) => {
      if (!orig) return orig;
      if (matCache.has(orig)) return matCache.get(orig);

      const name = orig.name || '';
      const isEyeBlend = /EyeIris|EyeHighlight|FaceBrow|FaceEyelash|FaceEyeline/i.test(name);
      const isSkin = /Face_00_SKIN|Body_00_SKIN|EyeWhite|FaceMouth/i.test(name);
      const isHair = /Hair/i.test(name);

      // 確保貼圖為 SRGB
      if (orig.map) {
        orig.map.colorSpace = THREE.SRGBColorSpace;
      }

      const nextMat = new THREE.MeshStandardMaterial({
        name: orig.name,
        map: orig.map || null,
        normalMap: orig.normalMap || null,
        color: orig.color ? orig.color.clone() : new THREE.Color('#ffffff'),
        roughness: isSkin ? 0.86 : isHair ? 0.62 : 0.72,
        metalness: 0.0,
        side: orig.side !== undefined ? orig.side : THREE.DoubleSide,
        transparent: isEyeBlend || orig.transparent,
        alphaTest: isEyeBlend ? 0.0 : (orig.alphaTest > 0 ? orig.alphaTest : 0.5),
        depthWrite: isEyeBlend ? false : true,
      });

      if (isSkin) {
        // 肌膚在候車亭屋簷陰影下給予柔和底光，避免發灰或暗沉
        nextMat.emissive = new THREE.Color('#ffd6c4');
        nextMat.emissiveMap = orig.map || null;
        nextMat.emissiveIntensity = 0.24;
        skinMaterials.push(nextMat);
      } else if (isEyeBlend) {
        nextMat.emissive = new THREE.Color('#ffffff');
        nextMat.emissiveMap = orig.map || null;
        nextMat.emissiveIntensity = 0.35;
        skinMaterials.push(nextMat);
      }

      enhanceAnimeMaterial(nextMat, sharedUniforms, {
        shadowTintStrength: isSkin ? 0.20 : 0.32,
        rimMultiplier: isSkin ? 0.45 : 0.85,
        wettable: false,
      });

      matCache.set(orig, nextMat);
      return nextMat;
    });

    obj.material = Array.isArray(obj.material) ? nextList : nextList[0];

    // 確保五官 BLEND 層渲染順序正確（眼白 -> 虹膜 -> 眼高光/眼線 -> 眉毛/睫毛）
    const matName = nextList[0]?.name || '';
    if (/EyeIris/i.test(matName)) obj.renderOrder = 2;
    else if (/EyeHighlight|FaceEyeline/i.test(matName)) obj.renderOrder = 3;
    else if (/FaceBrow|FaceEyelash/i.test(matName)) obj.renderOrder = 4;

    if (!/EyeIris|EyeHighlight|FaceBrow|FaceEyelash|FaceEyeline/i.test(matName)) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  return skinMaterials;
}

/**
 * 解析 VRM 1.0 人形骨骼、表情綁定與 SpringBone
 */
async function loadVrmCharacter(elementId, fallbackUrl, sharedUniforms) {
  const buffer = await decodeEmbeddedGzipVrm(elementId, fallbackUrl);
  const loader = new GLTFLoader();
  const gltf = await new Promise((resolve, reject) => {
    loader.parse(buffer, '', resolve, reject);
  });

  const vrmRoot = gltf.scene;
  const json = gltf.parser.json;
  const vrmExt = json.extensions?.VRMC_vrm || {};
  const springExt = json.extensions?.VRMC_springBone || {};

  // 取得人形骨骼索引映射
  const humanBones = {};
  const hbEntries = Object.entries(vrmExt.humanoid?.humanBones || {});
  await Promise.all(
    hbEntries.map(async ([boneName, def]) => {
      if (def && typeof def.node === 'number') {
        humanBones[boneName] = await gltf.parser.getDependency('node', def.node);
      }
    })
  );

  // 取得物理骨骼 (頭髮、裙擺/衣擺)
  const hairJoints = [];
  const clothLegJoints = [];
  for (const spring of springExt.springs || []) {
    const isHair = /Hair/i.test(spring.name || '');
    const isLegCloth = /TopsUpperLeg/i.test(spring.name || '');
    if (!isHair && !isLegCloth) continue;
    for (let j = 0; j < (spring.joints || []).length; j++) {
      const nodeIdx = spring.joints[j].node;
      if (typeof nodeIdx === 'number') {
        const nodeObj = await gltf.parser.getDependency('node', nodeIdx);
        if (isHair && j >= 1) {
          hairJoints.push({ node: nodeObj, baseRx: nodeObj.rotation.x, baseRz: nodeObj.rotation.z, idx: j });
        } else if (isLegCloth && j === 0) {
          clothLegJoints.push(nodeObj);
        }
      }
    }
  }

  // 解析 VRM 1.0 表情目標 (blink, relaxed, happy)
  const expressions = {};
  const presets = vrmExt.expressions?.preset || {};
  for (const exprKey of ['blink', 'relaxed', 'happy']) {
    const binds = presets[exprKey]?.morphTargetBinds || [];
    const resolved = [];
    for (const b of binds) {
      const nodeObj = await gltf.parser.getDependency('node', b.node);
      const meshes = [];
      nodeObj.traverse((child) => {
        if (child.isMesh && child.morphTargetInfluences) {
          meshes.push(child);
        }
      });
      if (meshes.length > 0) {
        resolved.push({ meshes, index: b.index, weight: b.weight ?? 1.0 });
      }
    }
    expressions[exprKey] = resolved;
  }

  const skinMaterials = upgradeVrmMaterials(vrmRoot, sharedUniforms);

  return {
    root: vrmRoot,
    bones: humanBones,
    hairJoints,
    clothLegJoints,
    expressions,
    skinMaterials,
  };
}

function setExpressionWeight(charData, exprName, value) {
  const binds = charData.expressions[exprName];
  if (!binds) return;
  for (const b of binds) {
    for (const m of b.meshes) {
      m.morphTargetInfluences[b.index] = value * b.weight;
    }
  }
}

/**
 * 將骨骼的局部主軸 (+X 或 -X) 在世界空間對準 targetDir，並以 upHint 控制滾轉方向
 */
function orientArmSegmentWorld(bone, isLeft, targetDir, upHint) {
  if (!bone || !bone.parent) return;
  bone.parent.updateMatrixWorld(true);

  const xAxis = targetDir.clone().normalize();
  if (!isLeft) xAxis.negate();

  let zAxis = new THREE.Vector3().crossVectors(xAxis, upHint);
  if (zAxis.lengthSq() < 1e-6) {
    zAxis.set(0, 0, 1).cross(xAxis);
  }
  zAxis.normalize();
  const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();

  const worldMat = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  const targetWorldQuat = new THREE.Quaternion().setFromRotationMatrix(worldMat);

  const parentWorldQuat = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorldQuat);
  bone.quaternion.copy(parentWorldQuat.invert().multiply(targetWorldQuat));
  bone.updateMatrixWorld(true);
}

/**
 * 將 VRM 1.0 角色調整為自然放鬆的候車亭長椅坐姿，並精準對齊鞋底貼地、臀部座面與雙手平放大腿
 */
function applySeatedPose(charData, options) {
  const {
    floorWorldY,
    seatSurfaceWorldY,
    legSpread = 0.08,
    leanBack = -0.06,
    isSkirtOrCoat = false,
    thighHandT = 0.56,
    thighSurfaceOffset = 0.070,
    handInwardAngle = 0.16,
  } = options;

  const b = charData.bones;

  // 1. 脊椎微靠椅背
  if (b.spine) b.spine.rotation.set(leanBack, 0, 0);
  if (b.chest) b.chest.rotation.set(leanBack * 0.7, 0, 0);
  if (b.upperChest) b.upperChest.rotation.set(0.02, 0, 0);

  // 2. 雙腿往前屈膝垂落（VRM 1.0 面向 +Z，負 X 旋轉將大腿向前抬起）
  if (b.leftUpperLeg) b.leftUpperLeg.rotation.set(-1.46, legSpread, legSpread * 0.65);
  if (b.rightUpperLeg) b.rightUpperLeg.rotation.set(-1.46, -legSpread, -legSpread * 0.65);
  if (b.leftLowerLeg) b.leftLowerLeg.rotation.set(1.42, 0, -legSpread * 0.35);
  if (b.rightLowerLeg) b.rightLowerLeg.rotation.set(1.42, 0, legSpread * 0.35);
  if (b.leftFoot) b.leftFoot.rotation.set(0.06, 0, 0);
  if (b.rightFoot) b.rightFoot.rotation.set(0.06, 0, 0);

  // 3. 量測雙腳世界 Y 座標並自動校正 hips.position.y，確保不浮空也不穿模
  if (b.hips) {
    charData.root.updateMatrixWorld(true);
    const footPos = new THREE.Vector3();
    let minFootY = Infinity;
    for (const fBone of [b.leftFoot, b.rightFoot]) {
      if (fBone) {
        fBone.getWorldPosition(footPos);
        if (footPos.y < minFootY) minFootY = footPos.y;
      }
    }
    const hipsPos = new THREE.Vector3();
    b.hips.getWorldPosition(hipsPos);

    // 腳踝骨骼中心到鞋底約 0.125m；臀部骨骼中心到長椅座面約 0.092m
    const soleOffset = 0.125;
    const seatTargetHipsY = seatSurfaceWorldY + 0.092;
    const floorTargetHipsY = hipsPos.y + (floorWorldY - (minFootY - soleOffset));

    // 取兩者較高值附近並自然壓實座面，確保鞋底不陷地且臀部貼實木座板
    const desiredHipsWorldY = Math.max(seatTargetHipsY, (seatTargetHipsY + floorTargetHipsY) * 0.52);
    const deltaY = desiredHipsWorldY - hipsPos.y;
    b.hips.position.y += deltaY;

    // 臀部略微往後靠向椅背 (-Z in local space)
    b.hips.position.z -= 0.025;
  }

  // 4. 若有長版上衣/裙擺前側物理骨骼，輕微向前旋轉避免與坐姿大腿穿模
  if (isSkirtOrCoat) {
    for (const cj of charData.clothLegJoints) {
      const wp = new THREE.Vector3();
      charData.root.updateMatrixWorld(true);
      cj.getWorldPosition(wp);
      // 位於模型前方 (+Z 側) 的衣擺往前抬高，後側保持垂下
      const localZ = charData.root.worldToLocal(wp.clone()).z;
      if (localZ > -0.01) {
        cj.rotation.x = -0.75;
      }
    }
  }

  // 5. 雙臂透過解析 2-Bone IK 與世界空間基底對齊，讓雙手掌心朝下自然平放在大腿上方
  if (b.leftShoulder) b.leftShoulder.rotation.set(0, -0.05, -0.07);
  if (b.rightShoulder) b.rightShoulder.rotation.set(0, 0.05, 0.07);

  charData.root.updateMatrixWorld(true);
  const rootWorldQuat = new THREE.Quaternion();
  charData.root.getWorldQuaternion(rootWorldQuat);
  const charRight = new THREE.Vector3(1, 0, 0).applyQuaternion(rootWorldQuat).normalize();
  const charUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rootWorldQuat).normalize();
  const charForward = new THREE.Vector3(0, 0, 1).applyQuaternion(rootWorldQuat).normalize();

  const solveArmOntoThigh = (isLeft) => {
    const upperArm = isLeft ? b.leftUpperArm : b.rightUpperArm;
    const lowerArm = isLeft ? b.leftLowerArm : b.rightLowerArm;
    const hand = isLeft ? b.leftHand : b.rightHand;
    const upperLeg = isLeft ? b.leftUpperLeg : b.rightUpperLeg;
    const lowerLeg = isLeft ? b.leftLowerLeg : b.rightLowerLeg;
    if (!upperArm || !lowerArm || !hand || !upperLeg || !lowerLeg) return;

    const sideSign = isLeft ? 1 : -1; // 左側為角色 +X

    const hipJoint = new THREE.Vector3();
    const kneeJoint = new THREE.Vector3();
    upperLeg.getWorldPosition(hipJoint);
    lowerLeg.getWorldPosition(kneeJoint);

    // 目標手腕位置：落在大腿中前段頂面，並依大腿軸線微幅貼合
    const thighDir = kneeJoint.clone().sub(hipJoint).normalize();
    const handTarget = hipJoint.clone().lerp(kneeJoint, thighHandT);
    handTarget.addScaledVector(charUp, thighSurfaceOffset);
    // 略偏大腿外側一點點讓手腕姿態更舒展
    handTarget.addScaledVector(charRight, sideSign * 0.008);

    const shoulderPos = new THREE.Vector3();
    const elbowInit = new THREE.Vector3();
    const handInit = new THREE.Vector3();
    upperArm.getWorldPosition(shoulderPos);
    lowerArm.getWorldPosition(elbowInit);
    hand.getWorldPosition(handInit);

    const L1 = shoulderPos.distanceTo(elbowInit);
    const L2 = elbowInit.distanceTo(handInit);

    const toTarget = handTarget.clone().sub(shoulderPos);
    const rawDist = toTarget.length();
    const minDist = Math.abs(L1 - L2) + 0.025;
    const maxDist = (L1 + L2) * 0.985;
    const d = THREE.MathUtils.clamp(rawDist, minDist, maxDist);
    const dirToHand = toTarget.normalize();
    const clampedHandTarget = shoulderPos.clone().addScaledVector(dirToHand, d);

    // 餘弦定理求上臂夾角，極向量往外側、下方、略後方引導手肘自然垂落
    const cosAlpha = THREE.MathUtils.clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
    const poleDir = new THREE.Vector3()
      .addScaledVector(charRight, sideSign * 0.55)
      .addScaledVector(charUp, -0.82)
      .addScaledVector(charForward, -0.22)
      .normalize();

    const bendDir = poleDir.clone().addScaledVector(dirToHand, -poleDir.dot(dirToHand));
    if (bendDir.lengthSq() < 1e-6) {
      bendDir.copy(charRight).multiplyScalar(sideSign);
    } else {
      bendDir.normalize();
    }

    const elbowPos = shoulderPos
      .clone()
      .addScaledVector(dirToHand, L1 * cosAlpha)
      .addScaledVector(bendDir, L1 * sinAlpha);

    const upperDir = elbowPos.clone().sub(shoulderPos).normalize();
    const lowerDir = clampedHandTarget.clone().sub(elbowPos).normalize();

    // 上臂與前臂的滾轉：前臂手背朝上（略偏外側）以銜接平放手掌
    const upperUpHint = charUp.clone().addScaledVector(charForward, 0.35).normalize();
    const lowerUpHint = charUp.clone().addScaledVector(charRight, sideSign * 0.12).normalize();

    orientArmSegmentWorld(upperArm, isLeft, upperDir, upperUpHint);
    orientArmSegmentWorld(lowerArm, isLeft, lowerDir, lowerUpHint);

    // 手掌世界朝向：掌心朝下 (-Y) 貼合大腿上表面，指尖沿大腿向前並略向內收
    const fingerDir = thighDir
      .clone()
      .addScaledVector(charRight, -sideSign * handInwardAngle)
      .addScaledVector(charUp, -0.04)
      .normalize();
    const palmUpHint = charUp.clone().addScaledVector(charForward, 0.08).normalize();
    orientArmSegmentWorld(hand, isLeft, fingerDir, palmUpHint);

    // 指節自然放鬆微彎，避免手掌像僵硬木板
    const curlSign = isLeft ? -1 : 1;
    const prefix = isLeft ? 'left' : 'right';
    const fingerCurLs = [
      ['Index', 0.16, 0.22, 0.10],
      ['Middle', 0.18, 0.24, 0.11],
      ['Ring', 0.20, 0.26, 0.12],
      ['Little', 0.22, 0.28, 0.13],
    ];
    for (const [fName, pCurl, iCurl, dCurl] of fingerCurLs) {
      const pBone = b[`${prefix}${fName}Proximal`];
      const iBone = b[`${prefix}${fName}Intermediate`];
      const dBone = b[`${prefix}${fName}Distal`];
      if (pBone) pBone.rotation.set(0, 0, curlSign * pCurl);
      if (iBone) iBone.rotation.set(0, 0, curlSign * iCurl);
      if (dBone) dBone.rotation.set(0, 0, curlSign * dCurl);
    }
    const thumbMeta = b[`${prefix}ThumbMetacarpal`];
    const thumbProx = b[`${prefix}ThumbProximal`];
    const thumbDist = b[`${prefix}ThumbDistal`];
    if (thumbMeta) thumbMeta.rotation.set(0.08, curlSign * 0.12, curlSign * 0.08);
    if (thumbProx) thumbProx.rotation.set(0.06, curlSign * 0.14, 0);
    if (thumbDist) thumbDist.rotation.set(0.04, curlSign * 0.12, 0);
  };

  solveArmOntoThigh(true);
  solveArmOntoThigh(false);

  // 記錄基準姿態供每幀呼吸與看海微動畫疊加
  charData.basePose = {
    spineRx: b.spine ? b.spine.rotation.x : 0,
    chestRx: b.chest ? b.chest.rotation.x : 0,
    neckRy: 0,
    headRx: 0,
    headRy: 0,
  };
}

/**
 * 建構並管理坐在候車亭長椅上的兩位 VRM 角色 (JASON & rita)
 */
export function createStationCharacters({ sharedUniforms }) {
  const group = new THREE.Group();
  group.name = 'StationCharacters';

  const chars = {
    jason: null,
    rita: null,
  };

  // 候車亭 bench1 座標：X = -5.90, Z = 3.20, 地板 Y = 1.00, 座面 Y = 1.4675
  const FLOOR_Y = 1.00;
  const SEAT_Y = 1.4675;

  const readyPromise = (async () => {
    try {
      const [jasonData, ritaData] = await Promise.all([
        loadVrmCharacter('vrm-jason', './3D_Models/JASON.vrm', sharedUniforms),
        loadVrmCharacter('vrm-rita', './3D_Models/rita.vrm', sharedUniforms),
      ]);

      // JASON 坐在長椅偏左 (Z = 2.86)，面向月台大海略偏右
      jasonData.root.position.set(-5.88, FLOOR_Y, 2.86);
      jasonData.root.rotation.y = Math.PI / 2 - 0.06;
      applySeatedPose(jasonData, {
        floorWorldY: FLOOR_Y,
        seatSurfaceWorldY: SEAT_Y,
        legSpread: 0.11,
        leanBack: -0.06,
        isSkirtOrCoat: false,
        thighHandT: 0.56,
        thighSurfaceOffset: 0.077,
        handInwardAngle: 0.16,
      });
      setExpressionWeight(jasonData, 'relaxed', 0.45);
      group.add(jasonData.root);
      chars.jason = jasonData;

      // rita 坐在長椅偏右 (Z = 3.54)，面向月台大海略偏左，呈現自然並肩互動感
      ritaData.root.position.set(-5.88, FLOOR_Y, 3.54);
      ritaData.root.rotation.y = Math.PI / 2 + 0.09;
      applySeatedPose(ritaData, {
        floorWorldY: FLOOR_Y,
        seatSurfaceWorldY: SEAT_Y,
        legSpread: 0.05,
        leanBack: -0.05,
        isSkirtOrCoat: true,
        thighHandT: 0.54,
        thighSurfaceOffset: 0.068,
        handInwardAngle: 0.14,
      });
      setExpressionWeight(ritaData, 'relaxed', 0.45);
      group.add(ritaData.root);
      chars.rita = ritaData;
    } catch (err) {
      console.error('[VRM Characters Load Error]', err);
    }
  })();

  let blinkTimer = 2.4;

  function update(dt, elapsed, atm) {
    const list = [
      { data: chars.jason, phase: 0.0, isJason: true },
      { data: chars.rita, phase: 1.7, isJason: false },
    ];

    blinkTimer -= dt;
    let blinkAmount = 0.0;
    if (blinkTimer <= 0) {
      // 0.18 秒自然眨眼曲線
      const bProgress = -blinkTimer / 0.18;
      if (bProgress < 1.0) {
        blinkAmount = Math.sin(bProgress * Math.PI);
      } else {
        blinkTimer = 3.2 + Math.random() * 2.8;
      }
    }

    const skinGlow = 0.14 + (1.0 - Math.min(1, atm.artificialLight * 0.45)) * 0.12 + atm.artificialLight * 0.14;

    for (const item of list) {
      const c = item.data;
      if (!c) continue;

      const t = elapsed + item.phase;
      const b = c.bones;

      // 1. 柔和呼吸起伏
      const breath = Math.sin(t * 1.45) * 0.018;
      if (b.spine) b.spine.rotation.x = c.basePose.spineRx + breath * 0.5;
      if (b.chest) b.chest.rotation.x = c.basePose.chestRx + breath;

      // 2. 溫柔看海、看列車與偶爾輕微互望的頭部動態
      const lookYaw = item.isJason
        ? Math.sin(elapsed * 0.35) * 0.14 + Math.max(0, Math.sin(elapsed * 0.18)) * 0.12
        : Math.sin(elapsed * 0.35 + 0.8) * 0.14 - Math.max(0, Math.sin(elapsed * 0.18)) * 0.14;
      const lookPitch = Math.sin(elapsed * 0.5 + item.phase) * 0.04 - 0.03;

      if (b.neck) {
        b.neck.rotation.y = lookYaw * 0.45;
        b.neck.rotation.x = lookPitch * 0.4;
      }
      if (b.head) {
        b.head.rotation.y = lookYaw * 0.55;
        b.head.rotation.x = lookPitch * 0.6;
      }

      // 3. 眨眼控制
      setExpressionWeight(c, 'blink', blinkAmount);

      // 4. 海風輕拂髮絲末梢
      for (const hj of c.hairJoints) {
        const sway = Math.sin(elapsed * 2.1 + hj.idx * 0.8 + item.phase) * 0.028;
        hj.node.rotation.z = hj.baseRz + sway;
        hj.node.rotation.x = hj.baseRx + Math.cos(elapsed * 1.6 + hj.idx) * 0.015;
      }

      // 5. 肌膚亮度隨日夜與車站暖燈微調
      for (const sm of c.skinMaterials) {
        sm.emissiveIntensity = skinGlow;
      }
    }
  }

  return {
    group,
    readyPromise,
    update,
  };
}

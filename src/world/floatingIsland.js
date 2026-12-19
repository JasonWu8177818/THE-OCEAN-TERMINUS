import * as THREE from 'three';
import { enhanceAnimeMaterial } from '../core/animeShaderSetup.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';
import {
  ISLAND_CENTER,
  ISLAND_RADIUS,
  WATERFALL_ANGLES,
  getWaterfallNotchMask,
  sampleIslandGroundY,
} from './seabedAndTrack.js';

function seededRand(s) {
  const x = Math.sin(s * 91.3458 + 12.7) * 47453.5453;
  return x - Math.floor(x);
}

/**
 * 建構具層狀玄武岩切面立體感的浮空碎岩幾何
 */
function createFloatingShardGeo(baseR, height, seed) {
  const radSegs = 12;
  const heightSegs = 8;
  const geo = new THREE.CylinderGeometry(baseR, baseR * 0.08, height, radSegs, heightSegs, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const a = Math.atan2(z, x);
    const yNorm = (y + height * 0.5) / height; // 0 = bottom tip, 1 = top deck

    // 多層水平沉積岩階梯與垂直棱角
    const strata = Math.sin(yNorm * Math.PI * 5.0 + seed) * 0.08;
    const ridge = Math.sin(a * 5.0 + seed * 1.7) * 0.14 + Math.cos(a * 3.0 - seed * 0.9) * 0.10;
    const scaleR = r > 1e-4 ? (1.0 + strata + ridge * (0.4 + 0.6 * (1.0 - yNorm * 0.5))) : 1.0;

    let ny = y;
    if (yNorm > 0.92) {
      ny += Math.sin(x * 1.2 + seed) * 0.12 + Math.cos(z * 1.2 - seed) * 0.12;
    }
    pos.setXYZ(i, x * scaleR, ny, z * scaleR);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 建構圓形浮空島：
 * 1. 外環多層海蝕斷層崖壁 (basaltRockMap + Bump) + 翠綠草皮挑簷 (cliffGrassMap + Bump)
 * 2. 倒錐多峰懸浮岩底 + 8 根鐘乳狀副岩柱
 * 3. 3 處動態海崖飛瀑與底部水霧
 * 4. 18 塊環島漂浮衛星碎岩
 * 5. 環島下方柔光雲海層
 */
export function buildFloatingIsland({ textures, sharedUniforms }) {
  const group = new THREE.Group();
  group.name = 'FloatingIsland';
  group.position.set(ISLAND_CENTER.x, 0, ISLAND_CENTER.z);

  // 專屬崖壁與草坡紋理材質（複製貼圖設定以精準控制圓周重複度）
  const cliffRockMap = textures.basaltRockMap.clone();
  cliffRockMap.needsUpdate = true;
  cliffRockMap.wrapS = cliffRockMap.wrapT = THREE.RepeatWrapping;
  cliffRockMap.repeat.set(16, 3);

  const cliffRockBump = textures.basaltRockBumpMap.clone();
  cliffRockBump.needsUpdate = true;
  cliffRockBump.wrapS = cliffRockBump.wrapT = THREE.RepeatWrapping;
  cliffRockBump.repeat.set(16, 3);

  const cliffMat = new THREE.MeshStandardMaterial({
    map: cliffRockMap,
    bumpMap: cliffRockBump,
    bumpScale: 0.18,
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(cliffMat, sharedUniforms, {
    shadowTintStrength: 0.48,
    wettable: false,
  });

  const underRockMap = textures.basaltRockMap.clone();
  underRockMap.needsUpdate = true;
  underRockMap.wrapS = underRockMap.wrapT = THREE.RepeatWrapping;
  underRockMap.repeat.set(10, 5);

  const underRockBump = textures.basaltRockBumpMap.clone();
  underRockBump.needsUpdate = true;
  underRockBump.wrapS = underRockBump.wrapT = THREE.RepeatWrapping;
  underRockBump.repeat.set(10, 5);

  const underRockMat = new THREE.MeshStandardMaterial({
    map: underRockMap,
    bumpMap: underRockBump,
    bumpScale: 0.22,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(underRockMat, sharedUniforms, {
    shadowTintStrength: 0.55,
    wettable: false,
  });

  const shardRockMat = new THREE.MeshStandardMaterial({
    map: textures.basaltRockMap,
    bumpMap: textures.basaltRockBumpMap,
    bumpScale: 0.14,
    color: '#9aa4aa',
    roughness: 0.86,
    metalness: 0.04,
  });
  enhanceAnimeMaterial(shardRockMat, sharedUniforms, { shadowTintStrength: 0.46 });

  const grassLipMat = new THREE.MeshStandardMaterial({
    map: textures.cliffGrassMap,
    bumpMap: textures.cliffGrassBumpMap,
    bumpScale: 0.08,
    color: '#88c96c',
    roughness: 0.82,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  enhanceAnimeMaterial(grassLipMat, sharedUniforms, {
    shadowTintStrength: 0.32,
    foliageSSS: true,
    sssColor: '#aef080',
  });

  // =========================================================================
  // 1. 外環多層海蝕斷層崖壁 (r ≈ 68.5 ~ 74.5m, Y: +3.2m -> -18m)
  // =========================================================================
  const angSegs = 128;
  const hSegs = 18;
  const cTop = new THREE.Color('#c6cbcd');
  const cMid = new THREE.Color('#7f909c');
  const cBot = new THREE.Color('#476078');
  const cMoss = new THREE.Color('#5a8f63');
  const tmpCol = new THREE.Color();

  {
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    for (let ih = 0; ih <= hSegs; ih++) {
      const v = ih / hSegs; // 0 = 崖頂, 1 = 崖底
      for (let ia = 0; ia <= angSegs; ia++) {
        const u = ia / angSegs;
        const a = u * Math.PI * 2;
        const notch = getWaterfallNotchMask(a);

        // 崖頂高度直接對齊 seabedMesh 外緣真實地形高度，徹底消除西側丘陵與崖壁縫隙
        const edgeX = ISLAND_CENTER.x + Math.cos(a) * 69.2;
        const edgeZ = ISLAND_CENTER.z + Math.sin(a) * 69.2;
        const seabedEdgeY = sampleIslandGroundY(edgeX, edgeZ);
        const topRimH = THREE.MathUtils.lerp(
          Math.max(seabedEdgeY + 0.15, 2.2),
          -0.18,
          notch
        );
        const y = THREE.MathUtils.lerp(topRimH, -17.5, Math.pow(v, 1.08));

        // 多層沉積岩階梯與垂直玄武岩溝槽
        const baseR = THREE.MathUtils.lerp(69.8, 61.5, Math.pow(v, 1.35));
        const strata = Math.sin(v * Math.PI * 7.0 + Math.sin(a * 3.0)) * 1.45;
        const fluting = Math.sin(a * 23.0 + v * 1.4) * 1.15 + Math.cos(a * 37.0 - v * 2.1) * 0.68;
        const majorButtress = Math.sin(a * 9.0 + 0.4) * 2.4 * (0.4 + 0.6 * v);
        const r = baseR + (strata + fluting + majorButtress) * (1.0 - notch * 0.45 * (1.0 - v));

        positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u, v);

        // 頂點色彩：頂部帶些微青苔暖灰、向下漸轉冷藍岩壁陰影
        if (v < 0.25) {
          tmpCol.copy(cMoss).lerp(cTop, THREE.MathUtils.clamp(v / 0.25, 0, 1));
          if (notch > 0.3) tmpCol.lerp(new THREE.Color('#6ca8b5'), notch * 0.55);
        } else if (v < 0.65) {
          tmpCol.copy(cTop).lerp(cMid, (v - 0.25) / 0.4);
        } else {
          tmpCol.copy(cMid).lerp(cBot, (v - 0.65) / 0.35);
        }
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    const row = angSegs + 1;
    for (let ih = 0; ih < hSegs; ih++) {
      for (let ia = 0; ia < angSegs; ia++) {
        const a = ih * row + ia;
        const b = (ih + 1) * row + ia;
        const c = (ih + 1) * row + (ia + 1);
        const d = ih * row + (ia + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const cliffGeo = new THREE.BufferGeometry();
    cliffGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    cliffGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    cliffGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    cliffGeo.setIndex(indices);
    cliffGeo.computeVertexNormals();

    const cliffMesh = new THREE.Mesh(cliffGeo, cliffMat);
    cliffMesh.receiveShadow = true;
    cliffMesh.castShadow = true;
    group.add(cliffMesh);
  }

  // =========================================================================
  // 2. 頂緣有機起伏翠綠草皮挑簷邊 (Grass Lip — 於 3 處瀑布口自動退讓壓低)
  // =========================================================================
  {
    const lipAngSegs = 128;
    const lipRadSegs = 6;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let ir = 0; ir <= lipRadSegs; ir++) {
      const f = ir / lipRadSegs; // 0 = 內緣銜接海床堤岸, 1 = 外緣微垂挑簷
      for (let ia = 0; ia <= lipAngSegs; ia++) {
        const u = ia / lipAngSegs;
        const a = u * Math.PI * 2;
        const notch = getWaterfallNotchMask(a);

        const overhang = Math.sin(a * 19.0) * 0.85 + Math.cos(a * 29.0) * 0.45;
        const rInner = 64.2;
        const rOuter = 71.2 + overhang;
        const r = THREE.MathUtils.lerp(rInner, rOuter, Math.pow(f, 0.85));

        const sampleR = THREE.MathUtils.clamp(r, 64.2, 69.8);
        const terrainY = sampleIslandGroundY(ISLAND_CENTER.x + Math.cos(a) * sampleR, ISLAND_CENTER.z + Math.sin(a) * sampleR);
        const baseTopH = Math.max(terrainY + 0.12, 2.2);
        let y = baseTopH - Math.pow(Math.max(0, f - 0.60) / 0.40, 2.0) * (1.35 + 0.35 * Math.sin(a * 23.0));
        // 瀑布缺口處草皮退讓壓入水下，讓溢流缺口自然敞開
        if (notch > 0.01) {
          y = THREE.MathUtils.lerp(y, -1.65, notch);
        }
        positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u * 14, f * 1.4);
      }
    }

    const row = lipAngSegs + 1;
    for (let ir = 0; ir < lipRadSegs; ir++) {
      for (let ia = 0; ia < lipAngSegs; ia++) {
        const a = ir * row + ia;
        const b = (ir + 1) * row + ia;
        const c = (ir + 1) * row + (ia + 1);
        const d = ir * row + (ia + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const lipGeo = new THREE.BufferGeometry();
    lipGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    lipGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    lipGeo.setIndex(indices);
    lipGeo.computeVertexNormals();

    const lipMesh = new THREE.Mesh(lipGeo, grassLipMat);
    lipMesh.receiveShadow = true;
    lipMesh.castShadow = true;
    group.add(lipMesh);
  }

  // =========================================================================
  // 3. 倒錐多峰懸浮岩底 (Y = -14m -> -54m) + 8 根鐘乳狀副岩柱
  // =========================================================================
  {
    const uAng = 88;
    const uH = 22;
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];

    for (let ih = 0; ih <= uH; ih++) {
      const v = ih / uH; // 0 = -14m 接上外環崖壁, 1 = -54m 尖峰底部
      const y = THREE.MathUtils.lerp(-14.0, -54.0, v);
      const envR = 62.5 * Math.pow(Math.max(0, 1.0 - v), 0.72);
      for (let ia = 0; ia <= uAng; ia++) {
        const u = ia / uAng;
        const a = u * Math.PI * 2;
        const strata = Math.sin(v * Math.PI * 8.0) * 2.1 * (1.0 - v * 0.65);
        const crag = (Math.sin(a * 11.0 + v * 2.0) * 3.8 + Math.cos(a * 19.0 - v * 3.1) * 2.2) * (1.0 - v * 0.5);
        const r = Math.max(0.4, envR + strata + crag);
        positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
        uvs.push(u, v);

        tmpCol.copy(cMid).lerp(cBot, Math.pow(v, 0.7));
        if (v > 0.72) tmpCol.lerp(new THREE.Color('#344c66'), (v - 0.72) / 0.28);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }

    const row = uAng + 1;
    for (let ih = 0; ih < uH; ih++) {
      for (let ia = 0; ia < uAng; ia++) {
        const a = ih * row + ia;
        const b = (ih + 1) * row + ia;
        const c = (ih + 1) * row + (ia + 1);
        const d = ih * row + (ia + 1);
        indices.push(a, d, b, b, d, c);
      }
    }

    const coneGeo = new THREE.BufferGeometry();
    coneGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    coneGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    coneGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    coneGeo.setIndex(indices);
    coneGeo.computeVertexNormals();

    const coneMesh = new THREE.Mesh(coneGeo, underRockMat);
    coneMesh.receiveShadow = true;
    group.add(coneMesh);

    // 8 根大小錯落的鐘乳狀副岩柱，打破單一倒錐剪影
    for (let p = 0; p < 8; p++) {
      const ang = (p / 8) * Math.PI * 2 + seededRand(p * 13) * 0.35;
      const dist = 26 + seededRand(p * 17) * 24;
      const spH = 18 + seededRand(p * 23) * 20;
      const spR = 5.5 + seededRand(p * 29) * 5.2;
      const spireGeo = createFloatingShardGeo(spR, spH, p * 7.1);
      const spirePos = spireGeo.attributes.position;
      const spCols = new Float32Array(spirePos.count * 3);
      for (let k = 0; k < spirePos.count; k++) {
        const yn = (spirePos.getY(k) + spH * 0.5) / spH;
        tmpCol.copy(cBot).lerp(cMid, yn);
        spCols[k * 3] = tmpCol.r;
        spCols[k * 3 + 1] = tmpCol.g;
        spCols[k * 3 + 2] = tmpCol.b;
      }
      spireGeo.setAttribute('color', new THREE.BufferAttribute(spCols, 3));
      const spire = new THREE.Mesh(spireGeo, underRockMat);
      spire.position.set(Math.cos(ang) * dist, -20.0 - spH * 0.36, Math.sin(ang) * dist);
      group.add(spire);
    }
  }

  // =========================================================================
  // 4. 3 處動態海崖飛瀑與底部水霧 (東北 / 東南 / 西南)
  // =========================================================================
  const waterfallUniforms = {
    uTime: { value: 0 },
    uMap: { value: textures.waterfallMap },
    uTint: { value: new THREE.Color('#eefcff') },
  };
  const waterfallMat = new THREE.ShaderMaterial({
    uniforms: waterfallUniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        vec2 uv1 = vec2(vUv.x * 1.4, vUv.y * 2.2 + uTime * 0.65);
        vec2 uv2 = vec2(vUv.x * 2.3 + 0.37, vUv.y * 3.1 + uTime * 0.92);
        vec3 s1 = texture2D(uMap, uv1).rgb;
        vec3 s2 = texture2D(uMap, uv2).rgb;
        vec3 col = mix(s1, s2, 0.42) * uTint;

        // 頂端翻滾白浪、底端漸隱融入雲海
        float topFoam = smoothstep(0.90, 0.99, vUv.y);
        float bottomFade = smoothstep(0.0, 0.28, vUv.y);
        float sideFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        col = mix(col, vec3(0.97, 1.0, 1.0), topFoam * 0.72);
        float alpha = clamp((0.68 + 0.28 * topFoam) * bottomFade * sideFade, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mistMat = new THREE.MeshBasicMaterial({
    color: '#e8f8ff',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const mistGeo = new THREE.SphereGeometry(1, 14, 12);
  const mistClusters = [];

  for (let wIdx = 0; wIdx < WATERFALL_ANGLES.length; wIdx++) {
    const wa = WATERFALL_ANGLES[wIdx];
    const width = 10.6;
    const height = 46.0;
    const wfGeo = new THREE.PlaneGeometry(width, height, 10, 28);
    const p = wfGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const ly = p.getY(i);
      const t = 1.0 - (ly + height * 0.5) / height; // 0 = top crest, 1 = bottom drop
      // 拋物線向外傾瀉水弧
      const outward = Math.sin(t * Math.PI * 0.48) * 6.8 + t * 2.2;
      const curveX = -(lx * lx) * 0.025;
      p.setZ(i, outward + curveX);
    }
    wfGeo.computeVertexNormals();

    const wfMesh = new THREE.Mesh(wfGeo, waterfallMat);
    const startR = 68.2;
    wfMesh.position.set(Math.cos(wa) * startR, -height * 0.5 + 0.02, Math.sin(wa) * startR);
    wfMesh.rotation.y = Math.atan2(Math.cos(wa), Math.sin(wa));
    group.add(wfMesh);

    // 瀑布底部蓬鬆入雲水霧
    for (let m = 0; m < 6; m++) {
      const mist = new THREE.Mesh(mistGeo, mistMat);
      const side = (m - 2.5) * 2.4;
      const outR = startR + 6.5 + seededRand(wIdx * 31 + m) * 4.5;
      const tx = -Math.sin(wa), tz = Math.cos(wa);
      mist.position.set(
        Math.cos(wa) * outR + tx * side,
        -35.0 - seededRand(wIdx * 19 + m) * 7.0,
        Math.sin(wa) * outR + tz * side
      );
      const sc = 4.2 + seededRand(wIdx * 43 + m) * 3.8;
      mist.scale.set(sc * 1.4, sc * 0.72, sc * 1.2);
      group.add(mist);
      mistClusters.push({ mesh: mist, baseY: mist.position.y, phase: m * 1.1 + wIdx * 2.3 });
    }
  }

  // =========================================================================
  // 5. 18 塊環島漂浮衛星碎岩 (Floating Rocks with Grass Caps)
  // =========================================================================
  const floaters = [];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2 + (seededRand(i * 11) - 0.5) * 0.24;
    const dist = 80.0 + seededRand(i * 17) * 38.0;
    const baseY = -22.0 + seededRand(i * 23) * 35.0;
    const r = 1.6 + seededRand(i * 29) * 3.4;
    const h = r * (1.8 + seededRand(i * 31) * 1.4);

    const shardGroup = new THREE.Group();
    const rock = new THREE.Mesh(createFloatingShardGeo(r, h, i * 5.7), shardRockMat);
    rock.castShadow = true;
    rock.receiveShadow = true;
    shardGroup.add(rock);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.96, r * 1.04, r * 0.32, 10),
      grassLipMat
    );
    cap.position.y = h * 0.48;
    shardGroup.add(cap);

    shardGroup.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist);
    shardGroup.rotation.y = seededRand(i * 37) * Math.PI * 2;
    group.add(shardGroup);

    floaters.push({
      group: shardGroup,
      baseY,
      amp: 0.45 + seededRand(i * 41) * 0.65,
      freq: 0.45 + seededRand(i * 47) * 0.45,
      phase: seededRand(i * 53) * Math.PI * 2,
    });
  }

  // =========================================================================
  // 6. 環島下方柔光雲海層 (邊緣 Fresnel 羽化 Shader，杜絕生硬球體邊界)
  // =========================================================================
  const cloudSeaUniforms = {
    uCloudLit: { value: new THREE.Color('#ffffff') },
    uCloudShadow: { value: new THREE.Color('#b8d2ec') },
  };
  const cloudSeaMat = new THREE.ShaderMaterial({
    uniforms: cloudSeaUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 instPos = vec4(position, 1.0);
        vec3 instNormal = normal;
        #ifdef USE_INSTANCING
          instPos = instanceMatrix * instPos;
          instNormal = mat3(instanceMatrix) * instNormal;
        #endif
        vec4 mv = modelViewMatrix * instPos;
        vNormalView = normalize(normalMatrix * instNormal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCloudLit;
      uniform vec3 uCloudShadow;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        float ndv = clamp(abs(dot(vNormalView, vViewDir)), 0.0, 1.0);
        float softEdge = pow(ndv, 1.45);
        float topLit = smoothstep(-0.5, 0.65, vLocalPos.y);
        vec3 col = mix(uCloudShadow, uCloudLit, topLit);
        gl_FragColor = vec4(col, softEdge * 0.68);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const puffGeo = new THREE.SphereGeometry(1, 20, 14);
  const cloudSeaGroup = new THREE.Group();
  const cloudInst = new THREE.InstancedMesh(puffGeo, cloudSeaMat, 48);
  const cDummy = new THREE.Object3D();
  for (let c = 0; c < 48; c++) {
    const ang = (c / 48) * Math.PI * 2 + (seededRand(c * 7) - 0.5) * 0.16;
    const dist = 62.0 + seededRand(c * 13) * 155.0;
    const cy = -31.0 - seededRand(c * 19) * 18.0;
    const sc = 18.0 + seededRand(c * 29) * 28.0;
    cDummy.position.set(Math.cos(ang) * dist, cy, Math.sin(ang) * dist);
    cDummy.rotation.set(0, 0, 0);
    cDummy.scale.set(sc * 1.55, sc * 0.36, sc * 1.35);
    cDummy.updateMatrix();
    cloudInst.setMatrixAt(c, cDummy.matrix);
  }
  cloudInst.instanceMatrix.needsUpdate = true;
  cloudSeaGroup.add(cloudInst);
  group.add(cloudSeaGroup);

  // 無損合批靜態崖壁、副岩柱、飛瀑
  mergeStaticMeshesByMaterial(group, {
    exclude: [
      ...floaters.map((f) => f.group),
      ...mistClusters.map((m) => m.mesh),
      cloudSeaGroup,
    ],
  });

  // =========================================================================
  // 每幀動態更新：瀑布水流捲動、水霧浮動、碎岩漂浮、雲海色溫同步
  // =========================================================================
  function update(elapsed, atm) {
    waterfallUniforms.uTime.value = elapsed;
    if (atm) {
      waterfallUniforms.uTint.value.copy(atm.skyHorizon).lerp(atm.sunColor, 0.35).lerp(new THREE.Color('#ffffff'), 0.45);
      cloudSeaUniforms.uCloudLit.value.copy(atm.cloudLit);
      cloudSeaUniforms.uCloudShadow.value.copy(atm.cloudShadow);
      mistMat.color.copy(atm.cloudLit);
    }

    for (const f of floaters) {
      f.group.position.y = f.baseY + Math.sin(elapsed * f.freq + f.phase) * f.amp;
    }
    for (const m of mistClusters) {
      m.mesh.position.y = m.baseY + Math.sin(elapsed * 0.8 + m.phase) * 0.65;
    }
    cloudSeaGroup.rotation.y = elapsed * 0.008;
  }

  return { group, cloudSeaGroup, update };
}

import * as THREE from 'three';

/**
 * 日式動畫電影級天空與立體巨大積雨雲穹頂 (Anime Sky & Towering Cumulonimbus Dome)
 * - 清透夏空三段大氣散射漸層 + 太陽米氏光暈 (Mie Glow)
 * - 球狀細胞距離場 (Billowing Cellular + FBM) 塑造新海誠/吉卜力風格的圓潤花椰菜狀巨大積雨雲
 * - 太陽方向微步進體積明暗：耀眼金白銀邊 (Silver Lining) + 奶油亮面 + 薰衣草天藍雲底陰影
 * - 夜間平滑浮現璀璨閃爍星辰與斜跨海天的夢幻銀河帶
 */
export function createAnimeSkySystem() {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.55, -0.73).normalize() },
    uSkyZenith: { value: new THREE.Color('#1868d6') },
    uSkyMid: { value: new THREE.Color('#58b4f8') },
    uSkyHorizon: { value: new THREE.Color('#ccf0ff') },
    uSunGlowColor: { value: new THREE.Color('#fff5d6') },
    uCloudLit: { value: new THREE.Color('#ffffff') },
    uCloudSilver: { value: new THREE.Color('#fff6da') },
    uCloudShadow: { value: new THREE.Color('#87b0dc') },
    uCloudCoverage: { value: 0.54 },
    uStarVisibility: { value: 0.0 },
  };

  const vertexShader = /* glsl */ `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = wp.xyz - cameraPosition;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uSunDir;
    uniform vec3 uSkyZenith;
    uniform vec3 uSkyMid;
    uniform vec3 uSkyHorizon;
    uniform vec3 uSunGlowColor;
    uniform vec3 uCloudLit;
    uniform vec3 uCloudSilver;
    uniform vec3 uCloudShadow;
    uniform float uCloudCoverage;
    uniform float uStarVisibility;

    varying vec3 vWorldDir;

    // 3D Hash 與梯度/細胞雜訊：塑造圓潤鼓起的動漫積雲簇
    vec3 hash33(vec3 p) {
      p = vec3(
        dot(p, vec3(127.1, 311.7, 74.7)),
        dot(p, vec3(269.5, 183.3, 246.1)),
        dot(p, vec3(113.5, 271.9, 124.6))
      );
      return fract(sin(p) * 43758.5453123);
    }

    float hash13(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }

    float valueNoise3D(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash13(i + vec3(0,0,0)), hash13(i + vec3(1,0,0)), f.x),
            mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x),
            mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }

    // 反向 Worley 球狀鼓包場：產生一團團圓潤飽滿的積雨雲球體輪廓
    float billowWorley(vec3 p) {
      vec3 id = floor(p);
      vec3 f = fract(p);
      float minDist = 1.0;
      for (int z = -1; z <= 1; z++) {
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec3 neighbor = vec3(float(x), float(y), float(z));
            vec3 pt = hash33(id + neighbor);
            vec3 diff = neighbor + pt - f;
            float d = dot(diff, diff);
            minDist = min(minDist, d);
          }
        }
      }
      return 1.0 - sqrt(clamp(minDist, 0.0, 1.0));
    }

    // 合成巨大動漫積雨雲密度場
    float cloudDensityField(vec3 dir) {
      if (dir.y < -0.02) return 0.0;

      // 將天空方向投影到弧形大氣雲殼座標，使遠方地平線雲塔具有壯麗透視感
      float elev = max(dir.y, 0.005);
      vec2 skyUv = dir.xz / (elev + 0.24);
      vec3 p = vec3(skyUv.x * 0.9, elev * 4.6, skyUv.y * 0.9);

      // 緩慢海風吹拂移動
      vec3 wind = vec3(uTime * 0.012, 0.0, uTime * 0.006);

      // 主體圓潤花椰菜雲團結構 (3 層反向 Worley + 2 層細節 FBM)
      float b1 = billowWorley(p * 1.15 + wind);
      float b2 = billowWorley(p * 2.45 - wind * 1.3 + vec3(4.2, 1.7, 8.1));
      float b3 = billowWorley(p * 5.10 + wind * 1.8);
      float n1 = valueNoise3D(p * 1.8 + wind * 0.7);
      float n2 = valueNoise3D(p * 8.5 + wind * 2.2);

      float puffs = b1 * 0.52 + b2 * 0.28 + b3 * 0.12 + n1 * 0.16 + n2 * 0.06;

      // 遠方海天盡頭 (-Z 偏右，燈塔與軌道消逝點後上方) 塑造標誌性高聳巨型積雨雲峰！
      float azimuthFocus1 = exp(-pow(dir.x - 0.34, 2.0) * 5.2) * step(dir.z, -0.15);
      float azimuthFocus2 = exp(-pow(dir.x + 0.52, 2.0) * 4.0) * step(dir.z, -0.1) * 0.65;
      float towerHeight = 0.16 + 0.34 * azimuthFocus1 + 0.22 * azimuthFocus2;

      // 雲底平整舒展 (elev ~ 0.025)，雲頂向上鼓起形成立體高塔
      float baseCut = smoothstep(0.012, 0.048, dir.y);
      float topEnvelope = 1.0 - smoothstep(towerHeight * 0.55, towerHeight + 0.16, dir.y);

      // 高空輕柔散雲層
      float highWisps = valueNoise3D(vec3(skyUv * 0.45 + wind.xz * 1.5, 2.5)) *
                        smoothstep(0.14, 0.35, dir.y) * (1.0 - smoothstep(0.45, 0.78, dir.y)) * 0.36;

      float raw = puffs * baseCut * topEnvelope + highWisps + (azimuthFocus1 * 0.30 + azimuthFocus2 * 0.15) * baseCut * topEnvelope;
      float threshold = mix(0.76, 0.36, uCloudCoverage);
      return clamp((raw - threshold) * 4.6, 0.0, 1.0);
    }

    void main() {
      vec3 dir = normalize(vWorldDir);
      vec3 sunDir = normalize(uSunDir);

      // 1. 三段式通透二次元天空大氣散射
      float up = clamp(dir.y, 0.0, 1.0);
      vec3 skyCol = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.26, up));
      skyCol = mix(skyCol, uSkyZenith, smoothstep(0.22, 0.82, up));

      // 海平面下方鏡像過渡色（供反射邊界柔和銜接）
      if (dir.y < 0.0) {
        skyCol = mix(uSkyHorizon, uSkyMid * 0.65, clamp(-dir.y * 3.0, 0.0, 1.0));
      }

      // 2. 太陽圓盤與溫暖大氣米氏散射光暈
      float sunCos = max(dot(dir, sunDir), 0.0);
      float mieWide = pow(max(sunCos, 1e-5), 6.0) * 0.32;
      float mieTight = pow(max(sunCos, 1e-5), 48.0) * 0.48;
      float sunDisc = smoothstep(0.9991, 0.99965, dot(dir, sunDir));
      skyCol += uSunGlowColor * (mieWide + mieTight);
      skyCol = mix(skyCol, uSunGlowColor * 2.2, sunDisc * (1.0 - uStarVisibility * 0.4));

      // 3. 璀璨星空與夢幻銀河 (隨藍調與夏夜平滑顯現)
      if (uStarVisibility > 0.01 && dir.y > 0.01) {
        vec3 starCoord = dir * 210.0;
        vec3 cell = floor(starCoord);
        vec3 stF = fract(starCoord) - 0.5;
        vec3 rnd = hash33(cell);
        float dist = length(stF - (rnd - 0.5) * 0.55);
        float twinkle = 0.65 + 0.35 * sin(uTime * (2.2 + rnd.x * 4.5) + rnd.y * 30.0);
        float starMask = smoothstep(0.11, 0.015, dist) * step(0.935, rnd.z) * twinkle;
        vec3 starTint = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.94, 0.82), rnd.x);

        // 斜跨夜空的柔和銀河星雲光帶
        float milkyAxis = abs(dir.x * 0.62 + dir.y * 0.48 - 0.32);
        float milkyNoise = valueNoise3D(dir * 7.5) * 0.6 + valueNoise3D(dir * 16.0) * 0.4;
        float milkyBand = exp(-milkyAxis * milkyAxis * 18.0) * milkyNoise * 0.24;

        float horizonFade = smoothstep(0.02, 0.22, dir.y);
        skyCol += (starTint * starMask * 1.9 + vec3(0.28, 0.45, 0.85) * milkyBand) * uStarVisibility * horizonFade;
      }

      // 4. 立體巨大動漫積雨雲渲染 (重寫：遠海地平線立體圓球塔狀積雨雲 + 高空輕柔舒雲)
      if (dir.y > 0.004) {
        // 以角度座標 (azimuth, elev) 塑造不會被天頂投影拉扁的巨型立體積雨雲塔！
        float az = atan(dir.x, -dir.z + 1e-5); // 0 = 正前方 (-Z)，正值向右 (燈塔側)
        float el = dir.y;
        float drift = uTime * 0.0045;

        // 構建遠海兩座標誌性新海誠風格花椰菜積雨雲塔 (主峰在燈塔左側 az ≈ 0.34，輔峰 az ≈ 0.56 與 az ≈ -0.55)
        vec2 q1 = vec2((az - 0.34 - drift) * 2.9, (el - 0.14) * 5.2);
        vec2 q2 = vec2((az - 0.56 - drift) * 3.6, (el - 0.09) * 6.0);
        vec2 q3 = vec2((az + 0.55 - drift * 0.8) * 2.5, (el - 0.12) * 5.5);

        // 每個雲塔由多層球體包絡 + 柔和 FBM 雲包邊緣構成
        float fbm1 = valueNoise3D(vec3(az * 7.5 - drift * 6.0, el * 14.0, 1.3)) * 0.55
                   + valueNoise3D(vec3(az * 15.0 - drift * 11.0, el * 28.0, 3.7)) * 0.28
                   + valueNoise3D(vec3(az * 30.0, el * 52.0, 7.1)) * 0.17;

        float lobe1 = 1.0 - length(q1 * vec2(1.0, 0.85)) + (fbm1 - 0.42) * 0.65;
        float lobe1Top = 1.0 - length((q1 - vec2(-0.08, 0.58)) * vec2(1.55, 1.25)) + (fbm1 - 0.42) * 0.55;
        float lobe1R = 1.0 - length((q1 - vec2(0.45, -0.06)) * vec2(1.3, 1.35)) + (fbm1 - 0.42) * 0.55;
        float lobe2 = 1.0 - length(q2) + (fbm1 - 0.44) * 0.6;
        float lobe3 = 1.0 - length(q3) + (fbm1 - 0.45) * 0.6;

        float towerRaw = max(max(lobe1, lobe1Top), max(lobe1R, max(lobe2, lobe3)));
        // 雲底平整切齊地平線上方 (el ~ 0.03)
        float baseCut = smoothstep(0.015, 0.055, el);
        float towerD = clamp((towerRaw - mix(0.32, 0.02, uCloudCoverage)) * 2.8, 0.0, 1.0) * baseCut;

        // 輕柔舒展的高空捲雲與遠處散雲
        vec2 highUv = dir.xz / (el + 0.28);
        float wispN = valueNoise3D(vec3(highUv * 0.55 + vec2(uTime * 0.008, 0.0), 4.2)) * 0.65
                    + valueNoise3D(vec3(highUv * 1.45 - vec2(uTime * 0.012, 0.0), 8.4)) * 0.35;
        float wispMask = smoothstep(0.08, 0.28, el) * (1.0 - smoothstep(0.55, 0.88, el));
        float wispD = smoothstep(mix(0.76, 0.52, uCloudCoverage), 0.92, wispN) * wispMask * 0.62;

        float d = max(towerD, wispD);
        if (d > 0.005) {
          // 計算平滑柔和的立體受光：頂部與靠太陽側奶油亮白，雲底與背光核心呈溫柔淡藍灰 (絕不發黑！)
          float heightGrad = smoothstep(0.03, 0.28, el);
          float sunSide = clamp(dot(dir, sunDir) * 0.5 + 0.5, 0.0, 1.0);
          float detailShade = clamp(fbm1 * 1.15 + heightGrad * 0.55 + sunSide * 0.28 - 0.48, 0.0, 1.0);
          // 柔和動畫分層感（避免生硬黑圈邊界）
          float litMix = mix(detailShade, smoothstep(0.28, 0.72, detailShade), 0.55);

          vec3 cCol = mix(uCloudShadow, uCloudLit, litMix);

          // 亮邊銀光僅點綴在雲緣迎光處
          float rimMask = smoothstep(0.62, 0.12, d) * smoothstep(0.02, 0.22, d);
          cCol = mix(cCol, uCloudSilver, rimMask * (0.22 + 0.45 * pow(max(sunCos, 1e-5), 2.5)));

          // 遠處低仰角融入海平線薄霧
          float aerialHaze = 1.0 - smoothstep(0.01, 0.11, el);
          cCol = mix(cCol, uSkyHorizon, aerialHaze * 0.55);

          float alpha = smoothstep(0.02, 0.36, d);
          skyCol = mix(skyCol, cCol, alpha);
        }
      }

      gl_FragColor = vec4(skyCol, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  const skyGeo = new THREE.SphereGeometry(950, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: THREE.BackSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(skyGeo, skyMat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;

  return { mesh, uniforms };
}

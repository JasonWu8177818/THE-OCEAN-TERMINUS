import * as THREE from 'three';

/**
 * 靈魂級雙通道寶石海洋渲染系統 (Dual-Pass Gem-Clear Anime Ocean)
 * 結合：
 * 1. 真實水下折射與深度吸收 (uRefractionMap + uDepthMap -> Beer-Lambert 寶石青綠至深蔚藍過渡，含防鬼影深度校驗)
 * 2. 平面鏡像反射 (uReflectionMap -> 倒映積雨雲、櫻花樹、日式車站、翡翠電車與遠方燈塔)
 * 3. 多層 Gerstner 微波與雙頻干涉陽光星芒碎鑽波光 (Anime Diamond Sun Glints)
 * 4. 礁石/石砌橋墩岸邊呼吸感蕾絲泡沫 (Depth-driven Shoreline Foam)
 * 5. 列車破水動態開爾文 V 字尾跡與車輪白浪泡沫帶 (Train Kelvin Wake & Wheel Foam)
 * 6. 微雨海岸模式下的萬點動態擴散雨滴同心圓漣漪 (Raindrop Concentric Ripples)
 */
export function createAnimeOceanSystem() {
  const uniforms = {
    uTime: { value: 0 },
    uRefractionMap: { value: null },
    uDepthMap: { value: null },
    uReflectionMap: { value: null },
    uCameraNear: { value: 0.25 },
    uCameraFar: { value: 1400.0 },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.55, -0.73).normalize() },
    uSunColor: { value: new THREE.Color('#fff7e4') },
    uShallowClear: { value: new THREE.Color('#8ef5ea') },
    uTurquoise: { value: new THREE.Color('#1ec8c0') },
    uMidBlue: { value: new THREE.Color('#1382c6') },
    uDeepBlue: { value: new THREE.Color('#0c3f86') },
    uHorizonColor: { value: new THREE.Color('#ccf0ff') },
    uSparkleStrength: { value: 1.35 },
    uRainIntensity: { value: 0.0 },
    // 列車涉水動態互動參數
    uTrainHead: { value: new THREE.Vector3(0, 0, 12) },
    uTrainTail: { value: new THREE.Vector3(0, 0, -16) },
    uTrainSpeed: { value: 0.0 },
    uReflMatrix: { value: new THREE.Matrix4() },
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    varying vec3 vWorldPos;
    varying vec4 vClipPos;
    varying float vWaveHeight;
    varying vec4 vReflCoord;
    uniform mat4 uReflMatrix;

    // 輕柔細膩的淺灣 Gerstner 微波，確保軌道與月台水線優雅自然
    vec3 gerstnerOffset(vec2 xz, float t) {
      float h = 0.0;
      h += sin(xz.x * 0.42 + xz.y * 0.28 + t * 1.35) * 0.022;
      h += sin(xz.x * -0.65 + xz.y * 0.52 + t * 1.75) * 0.015;
      h += sin(xz.x * 1.25 + xz.y * -0.95 + t * 2.30) * 0.008;
      // 遠海波浪振幅微增，近處軌道淺灣如鏡般澄澈微漾
      float bayCalm = smoothstep(4.0, 55.0, abs(xz.x) + max(0.0, -xz.y * 0.25));
      h *= mix(0.48, 1.45, bayCalm);
      return vec3(0.0, h, 0.0);
    }

    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 disp = gerstnerOffset(wp.xz, uTime);
      wp.xyz += disp;
      vWaveHeight = disp.y;
      vWorldPos = wp.xyz;
      vClipPos = projectionMatrix * viewMatrix * wp;
      vReflCoord = uReflMatrix * vec4(wp.xyz, 1.0);
      gl_Position = vClipPos;
    }
  `;

  const fragmentShader = /* glsl */ `
    #include <packing>

    uniform float uTime;
    uniform sampler2D uRefractionMap;
    uniform sampler2D uDepthMap;
    uniform sampler2D uReflectionMap;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform vec3 uSunDir;
    uniform vec3 uSunColor;
    uniform vec3 uShallowClear;
    uniform vec3 uTurquoise;
    uniform vec3 uMidBlue;
    uniform vec3 uDeepBlue;
    uniform vec3 uHorizonColor;
    uniform float uSparkleStrength;
    uniform float uRainIntensity;
    uniform vec3 uTrainHead;
    uniform vec3 uTrainTail;
    uniform float uTrainSpeed;

    varying vec3 vWorldPos;
    varying vec4 vClipPos;
    varying float vWaveHeight;
    varying vec4 vReflCoord;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise2D(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    // 多頻流體波紋高度場，用於求取細膩水面解析法線與陽光碎鑽波光
    float waveField(vec2 p, float t) {
      float w = 0.0;
      w += sin(p.x * 1.6 + p.y * 1.1 + t * 1.7) * 0.35;
      w += sin(p.x * -2.3 + p.y * 2.1 + t * 2.2) * 0.25;
      w += noise2D(p * 1.85 + vec2(t * 0.42, -t * 0.31)) * 0.55;
      w += noise2D(p * 4.30 - vec2(t * 0.65, t * 0.48)) * 0.28;
      w += noise2D(p * 9.60 + vec2(t * 1.05, t * 0.72)) * 0.12;
      return w;
    }

    // 雨天海面同心圓擴散雨滴漣漪
    vec3 rainRipples(vec2 p, float t, float intensity) {
      if (intensity <= 0.01) return vec3(0.0);
      vec2 scaled = p * 2.4;
      vec2 cell = floor(scaled);
      vec2 f = fract(scaled);
      vec2 grad = vec2(0.0);
      float ringFoam = 0.0;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          vec2 nb = vec2(float(x), float(y));
          vec2 id = cell + nb;
          float rnd = hash21(id);
          vec2 center = nb + vec2(hash21(id + 7.1), hash21(id + 13.7));
          float life = fract(t * 0.95 + rnd);
          vec2 diff = f - center;
          float dist = length(diff);
          float radius = life * 0.85;
          float fade = (1.0 - life) * (1.0 - life);
          float ring = sin((dist - radius) * 34.0) * exp(-abs(dist - radius) * 14.0) * fade;
          grad += normalize(diff + 1e-4) * ring;
          ringFoam += smoothstep(0.07, 0.0, abs(dist - radius)) * fade * 0.35;
        }
      }
      return vec3(grad * intensity * 0.35, ringFoam * intensity);
    }

    // 點到列車軸線線段之投影與橫向距離，計算列車破水 V 型開爾文尾跡與車輪泡沫
    vec2 computeTrainWake(vec2 xz, float t) {
      float spd = abs(uTrainSpeed);
      if (spd < 0.08) return vec2(0.0);

      vec2 a = uTrainTail.xz;
      vec2 b = uTrainHead.xz;
      vec2 ab = b - a;
      float len2 = max(dot(ab, ab), 0.001);
      vec2 dir = normalize(ab) * sign(uTrainSpeed);
      // 決定真實行進車頭端點
      vec2 bow = uTrainSpeed >= 0.0 ? b : a;
      vec2 stern = uTrainSpeed >= 0.0 ? a : b;

      vec2 relBow = xz - bow;
      float alongFromBow = -dot(relBow, dir); // 車頭後方為正值
      float lateral = abs(dot(relBow, vec2(-dir.y, dir.x)));

      float speedFactor = clamp(spd / 7.5, 0.0, 1.2);
      float wakeRipple = 0.0;
      float wakeFoam = 0.0;

      // 1. 車身與車輪兩側緊貼軌道處 (lateral ~ 0.72m) 的破水白浪泡沫帶
      float trainLen = sqrt(len2);
      if (alongFromBow > -1.2 && alongFromBow < trainLen + 8.0) {
        float railSplashDist = abs(lateral - 0.74);
        float n = noise2D(xz * 5.5 - dir * t * 6.0);
        float bodyMask = smoothstep(trainLen + 7.5, trainLen * 0.7, alongFromBow) * smoothstep(-1.0, 0.4, alongFromBow);
        wakeFoam += smoothstep(0.52, 0.05, railSplashDist) * (0.45 + 0.55 * n) * bodyMask * speedFactor;
      }

      // 2. 向兩側斜後方張開的 V 字型開爾文尾跡波紋 (Kelvin V-Wake)
      if (alongFromBow > -0.5 && alongFromBow < 48.0) {
        float vWidth = 0.85 + alongFromBow * 0.24;
        float distToV = abs(lateral - vWidth);
        float decay = exp(-alongFromBow * 0.055) * smoothstep(-0.4, 1.0, alongFromBow);
        float vWave = sin((lateral - vWidth) * 9.5 - t * 8.0) * exp(-distToV * 1.8) * decay * speedFactor;
        wakeRipple += vWave;
        float n2 = noise2D(xz * 3.8 - dir * t * 4.0);
        wakeFoam += smoothstep(0.65, 0.0, distToV) * decay * (0.3 + 0.7 * n2) * speedFactor * 0.68;
      }

      return vec2(wakeRipple, clamp(wakeFoam, 0.0, 1.0));
    }

    float linearEyeDepth(float rawDepth) {
      float viewZ = perspectiveDepthToViewZ(rawDepth, uCameraNear, uCameraFar);
      return -viewZ;
    }

    void main() {
      vec2 screenUv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
      vec3 V = normalize(cameraPosition - vWorldPos);
      float camDist = length(cameraPosition - vWorldPos);
      vec3 sunDir = normalize(uSunDir);

      // 1. 解析差分波浪法線 + 雨滴漣漪 + 列車尾跡擾動
      float eps = 0.06;
      float h0 = waveField(vWorldPos.xz, uTime);
      float hx = waveField(vWorldPos.xz + vec2(eps, 0.0), uTime);
      float hz = waveField(vWorldPos.xz + vec2(0.0, eps), uTime);

      vec3 rain = rainRipples(vWorldPos.xz, uTime, uRainIntensity);
      vec2 wake = computeTrainWake(vWorldPos.xz, uTime);

      // 距離抗鋸齒衰減，防止遠處海平線法線噪點閃爍
      float normalFade = 1.0 - smoothstep(35.0, 260.0, camDist);
      vec2 slope = vec2((hx - h0) / eps, (hz - h0) / eps) * 0.11 * normalFade;
      slope += rain.xy * normalFade;
      slope += vec2(wake.x * 0.16) * normalFade;

      vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

      // 2. 讀取水下折射與真實水體厚度 (含前景遮擋物防鬼影保護)
      float waterDepthEye = linearEyeDepth(gl_FragCoord.z);
      vec2 refractOffset = N.xz * clamp(0.045 / (1.0 + camDist * 0.04), 0.002, 0.038);
      vec2 refrUv = clamp(screenUv + refractOffset, 0.002, 0.998);

      float rawSceneDepth = texture(uDepthMap, refrUv).r;
      float sceneDepthEye = linearEyeDepth(rawSceneDepth);

      // 若偏移後的像素比水面還近 (例如打到車身或石柱)，取消偏移以避免邊緣偽影
      if (sceneDepthEye < waterDepthEye - 0.02) {
        refrUv = clamp(screenUv, 0.002, 0.998);
        rawSceneDepth = texture(uDepthMap, refrUv).r;
        sceneDepthEye = linearEyeDepth(rawSceneDepth);
      }

      float opticalDepth = max(0.0, sceneDepthEye - waterDepthEye);
      // 重建場景點世界高度，直接得到真實垂直水深
      vec3 rayDir = normalize(vWorldPos - cameraPosition);
      vec3 camFwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
      float sceneDist = sceneDepthEye / max(dot(rayDir, camFwd), 0.05);
      float sceneY = cameraPosition.y + rayDir.y * sceneDist;
      float trueVertical = max(0.0, vWorldPos.y - sceneY);
      // 垂直近似水深（修正斜視角下的光徑膨脹，讓近處淺海軌道區保持極致水晶通透）
      float verticalDepth = rawSceneDepth > 0.9999 ? 12.0 : trueVertical;

      vec3 underwaterScene = texture(uRefractionMap, refrUv).rgb;

      // 3. 二次元理想化寶石海水色階過渡：水晶清透 -> 翡翠青綠 -> 蒂芬妮藍 -> 遠洋深蔚藍
      vec3 waterVolumeTint = mix(uShallowClear, uTurquoise, smoothstep(0.08, 0.95, verticalDepth));
      waterVolumeTint = mix(waterVolumeTint, uMidBlue, smoothstep(0.85, 3.2, verticalDepth));
      waterVolumeTint = mix(waterVolumeTint, uDeepBlue, smoothstep(2.8, 9.5, verticalDepth + camDist * 0.028));

      // 淺處透射率高達 92%，水下鐵軌、枕木、鵝卵石與動態焦散一清二楚！
      vec3 absorption = vec3(0.72, 0.24, 0.19); // 紅光先吸收，保留清澈青綠藍光
      vec3 transmittance = exp(-verticalDepth * absorption * 1.15);
      // 對水下畫面在極淺處再給予微幅清透青綠潤色
      vec3 tintedUnderwater = underwaterScene * mix(vec3(1.0), uShallowClear * 1.08, clamp(verticalDepth * 0.55, 0.0, 0.65));
      vec3 refractedCol = mix(waterVolumeTint, tintedUnderwater, clamp(transmittance, 0.0, 0.95));

      // 4. 平面鏡像反射採樣與 Schlick 菲涅爾曲線
      vec2 reflUv = clamp(vReflCoord.xy / vReflCoord.w + N.xz * 0.04, 0.002, 0.998);
      vec3 reflectedCol = texture(uReflectionMap, reflUv).rgb;

      float ndv = max(dot(N, V), 0.0);
      // 近處垂直向下看時菲涅爾極低(約 0.03)確保水下鐵軌清晰可見；平視遠海時平滑升至高反射鏡面
      float fresnel = mix(0.03, 0.78, pow(max(1.0 - ndv, 1e-5), 5.2));
      vec3 oceanCol = mix(refractedCol, reflectedCol, fresnel);

      // 5. 太陽高光大道與二次元星芒碎鑽波光 (依天光柔和控制，夜景不生硬過白)
      vec3 hv = sunDir + V;
      vec3 H = hv / max(length(hv), 1e-4);
      float specSoft = pow(max(dot(N, H), 1e-5), 110.0) * 0.32;
      float specCore = pow(max(dot(N, H), 1e-5), 560.0) * 1.35;

      float spA = noise2D(vWorldPos.xz * 7.2 + vec2(uTime * 0.9, -uTime * 0.7));
      float spB = noise2D(vWorldPos.xz * 7.8 - vec2(uTime * 0.8, uTime * 1.0));
      float sparkleField = pow(max(clamp(spA * spB * 2.45, 0.0, 1.0), 1e-5), 8.5);
      float sunAlign = smoothstep(0.38, 0.97, max(dot(reflect(-V, N), sunDir), 0.0) * 0.7 + 0.3);
      float diamondGlints = smoothstep(0.55, 0.85, sparkleField) * sunAlign * (1.0 - smoothstep(10.0, 88.0, camDist));

      oceanCol += uSunColor * (specSoft + specCore + diamondGlints * 1.8) * uSparkleStrength * 0.38;

      // 6. 岸邊礁石/石砌橋墩柔和泡沫 + 列車破水白浪 + 雨滴微圈 (隨日夜環境亮度調整，杜絕夜景螢光白邊！)
      float foamNoise = noise2D(vWorldPos.xz * 4.2 + vec2(uTime * 0.35, -uTime * 0.25)) * 0.6
                      + noise2D(vWorldPos.xz * 11.0 - vec2(uTime * 0.6)) * 0.4;
      float breath = 0.5 + 0.5 * sin(uTime * 1.65 - verticalDepth * 16.0);
      // 僅對真正露出或貼近水面的大礁石/橋墩起泡，避免淹沒鋼軌周圍出現生硬白條
      float shoreEdge = (1.0 - smoothstep(0.008, 0.065, verticalDepth)) * step(0.001, rawSceneDepth < 0.9999 ? 1.0 : 0.0);
      float shoreFoam = smoothstep(0.45, 0.85, shoreEdge * (0.45 + 0.55 * foamNoise + 0.18 * breath));
      float contactLine = (1.0 - smoothstep(0.0, 0.022, verticalDepth)) * 0.18 * (0.5 + 0.5 * foamNoise);

      float totalFoam = clamp(max(shoreFoam * 0.65, contactLine) + wake.y * 0.85 + rain.z * 0.45, 0.0, 0.88);
      // 泡沫顏色跟隨環境光：白天雪白微青、黃昏柔和杏金、星夜深月藍灰
      float dayLum = clamp(dot(uHorizonColor, vec3(0.3, 0.6, 0.1)) * 1.15, 0.22, 1.0);
      vec3 foamColor = mix(uHorizonColor * 0.95, uSunColor, 0.35) * (0.42 + 0.58 * dayLum);
      oceanCol = mix(oceanCol, foamColor, totalFoam);

      // 7. 遠洋海天交界柔和薄霧融合 (Seamless Horizon Blend)
      float horizonFog = smoothstep(260.0, 900.0, camDist);
      oceanCol = mix(oceanCol, uHorizonColor, horizonFog * 0.6);

      gl_FragColor = vec4(oceanCol, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  // 高密度極座標圓盤水域幾何，嚴格貼合浮空島圓形水域邊界（Shader 本身零改動）
  function createCircularWaterGeometry(radius = 68.5, radialSegs = 96, angularSegs = 160) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let ir = 0; ir <= radialSegs; ir++) {
      const rFrac = ir / radialSegs;
      const r = rFrac * radius;
      for (let ia = 0; ia <= angularSegs; ia++) {
        const a = (ia / angularSegs) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        positions.push(x, 0, z);
        normals.push(0, 1, 0);
        uvs.push(x / (radius * 2) + 0.5, z / (radius * 2) + 0.5);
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

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }

  const waterGeo = createCircularWaterGeometry(68.5, 96, 160);

  const waterMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: false,
    depthWrite: true,
  });

  const mesh = new THREE.Mesh(waterGeo, waterMat);
  mesh.position.set(48.0, 0.0, -4.5); // 對齊浮空島中心與海平面基準 Y = 0.0
  mesh.renderOrder = 5;

  return { mesh, uniforms };
}

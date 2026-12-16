import * as THREE from 'three';

/**
 * 全域共享的二次元環境美術 Uniforms
 * 讓所有建築、列車、植被與遠景共享一致的動畫電影冷暖光影與雨天濕潤感
 */
export function createSharedAnimeUniforms() {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.4, 0.55, -0.73).normalize() },
    uSunColor: { value: new THREE.Color('#fff7e4') },
    uAnimeShadowTint: { value: new THREE.Color('#4f8ec4') },
    uRimColor: { value: new THREE.Color('#b5ecff') },
    uRimStrength: { value: 0.28 },
    uWetness: { value: 0.0 },
    uArtificialLight: { value: 0.12 },
    uWindStrength: { value: 1.0 },
  };
}

/**
 * 將標準 MeshStandardMaterial / MeshPhysicalMaterial 升級為日式二次元開放世界風格化材質
 * - 注入柔和天空冷色陰影補光（徹底消除死黑與髒灰暗部）
 * - 注入視角與朝天法線耦合的細膩菲涅爾邊緣光（Rim Light）
 * - 支援微雨天氣下的表面濕潤高反射動態調整
 */
export function enhanceAnimeMaterial(material, sharedUniforms, options = {}) {
  const {
    shadowTintStrength = 0.34,
    rimMultiplier = 1.0,
    wettable = true,
    windSway = false,
    swayAmp = 0.08,
    swayFreq = 1.6,
    foliageSSS = false,
    sssColor = '#ffb8d0',
  } = options;

  const sssColObj = new THREE.Color(sssColor);
  const cacheKey = `anime_v1_${swayAmp}_${swayFreq}_${shadowTintStrength}_${rimMultiplier}_${wettable ? 1 : 0}_${windSway ? 1 : 0}_${foliageSSS ? 1 : 0}`;

  material.customProgramCacheKey = () => cacheKey;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uSunColor = sharedUniforms.uSunColor;
    shader.uniforms.uAnimeShadowTint = sharedUniforms.uAnimeShadowTint;
    shader.uniforms.uRimColor = sharedUniforms.uRimColor;
    shader.uniforms.uRimStrength = sharedUniforms.uRimStrength;
    shader.uniforms.uWetness = sharedUniforms.uWetness;
    shader.uniforms.uWindStrength = sharedUniforms.uWindStrength;
    shader.uniforms.uSSSColor = { value: sssColObj };

    // 頂點著色器：傳遞世界空間法線與座標，並支援植物/花冠/風鈴海風搖曳
    shader.vertexShader = `
      uniform float uTime;
      uniform float uWindStrength;
      varying vec3 vAnimeWorldNormal;
      varying vec3 vAnimeWorldPos;
    ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      ${windSway ? `
        vec4 worldBase = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          worldBase = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        float hMask = clamp(transformed.y * 0.8 + 0.5, 0.0, 1.5);
        float gust = sin(uTime * ${swayFreq.toFixed(2)} + worldBase.x * 0.45 + worldBase.z * 0.35)
                   + 0.45 * sin(uTime * ${(swayFreq * 2.1).toFixed(2)} + worldBase.x * 1.3);
        transformed.x += gust * ${swayAmp.toFixed(3)} * hMask * uWindStrength;
        transformed.z += cos(uTime * ${(swayFreq * 0.85).toFixed(2)} + worldBase.z * 0.5) * ${(swayAmp * 0.65).toFixed(3)} * hMask * uWindStrength;
      ` : ''}
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `
      #include <worldpos_vertex>
      vec3 localN = objectNormal;
      #ifdef USE_INSTANCING
        localN = mat3(instanceMatrix) * localN;
      #endif
      vAnimeWorldNormal = normalize(mat3(modelMatrix) * localN);
      vec4 animeWp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        animeWp = instanceMatrix * animeWp;
      #endif
      vAnimeWorldPos = (modelMatrix * animeWp).xyz;
      `
    );

    // 片段著色器：微雨濕潤粗糙度調節 + 二次元通透陰影補色 + 邊緣光 + 櫻花次表面透光
    shader.fragmentShader = `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAnimeShadowTint;
      uniform vec3 uRimColor;
      uniform float uRimStrength;
      uniform float uWetness;
      uniform vec3 uSSSColor;
      varying vec3 vAnimeWorldNormal;
      varying vec3 vAnimeWorldPos;
    ` + shader.fragmentShader;

    if (wettable) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
        #include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, max(0.08, roughnessFactor * 0.38), uWetness * 0.85);
        `
      );
    }

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 animeN = vAnimeWorldNormal / max(length(vAnimeWorldNormal), 1e-4);
      vec3 toCam = cameraPosition - vAnimeWorldPos;
      vec3 animeV = toCam / max(length(toCam), 1e-4);
      float ndl = dot(animeN, normalize(uSunDir));
      float shadowMask = smoothstep(0.32, -0.35, ndl);

      // 二次元理想化冷色陰影注入：讓背光面保持水彩般的通透色彩層次，拒絕死黑
      outgoingLight += diffuseColor.rgb * uAnimeShadowTint * (shadowMask * ${shadowTintStrength.toFixed(3)});

      // 朝天菲涅爾環境邊緣光
      float fres = pow(max(1.0 - max(dot(animeN, animeV), 0.0), 1e-5), 3.6);
      float skyUp = clamp(animeN.y * 0.5 + 0.5, 0.15, 1.0);
      outgoingLight += uRimColor * fres * skyUp * uRimStrength * ${rimMultiplier.toFixed(3)};

      ${foliageSSS ? `
        // 櫻花花冠與葉片逆光次表面散射 (Subsurface Translucent Glow)
        float backLit = pow(max(clamp(dot(animeV, -normalize(uSunDir)) * 0.5 + 0.5, 0.0, 1.0), 1e-5), 2.4);
        float wrapLight = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * uSSSColor * (backLit * 0.42 + wrapLight * 0.18) * uSunColor;
      ` : ''}

      #include <opaque_fragment>
      `
    );
  };

  return material;
}

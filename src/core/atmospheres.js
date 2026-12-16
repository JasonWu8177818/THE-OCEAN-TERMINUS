import * as THREE from 'three';

/**
 * 五大日式動畫電影環境氛圍預設庫
 * 涵蓋天空散射、積雲明暗、寶石海洋吸收與色階、太陽/月光方位、二次元冷暖陰影、建築車廂燈光與天氣參數
 */
export const ATMOSPHERE_PRESETS = {
  afternoon: {
    id: 'afternoon',
    nameZh: '晴朗午後',
    nameEn: 'CLEAR AFTERNOON',
    sunElevationDeg: 33,
    sunAzimuthDeg: 66, // 右前方，照亮車站與列車正面
    sunColor: '#fff7e4',
    sunIntensity: 3.4,
    hemiSkyColor: '#8cd6ff',
    hemiGroundColor: '#3ca8b8',
    hemiIntensity: 0.9,
    animeShadowTint: '#4f8ec4',
    rimColor: '#b5ecff',
    rimStrength: 0.28,
    skyZenith: '#1868d6',
    skyMid: '#58b4f8',
    skyHorizon: '#ccf0ff',
    sunGlowColor: '#fff5d6',
    cloudLit: '#ffffff',
    cloudSilver: '#fff6da',
    cloudShadow: '#87b0dc',
    cloudCoverage: 0.54,
    starVisibility: 0.0,
    oceanShallowClear: '#8ef5ea',
    oceanTurquoise: '#1ec8c0',
    oceanMidBlue: '#1382c6',
    oceanDeepBlue: '#0c3f86',
    causticsStrength: 1.05,
    sparkleStrength: 1.35,
    rainIntensity: 0.0,
    wetness: 0.0,
    fogColor: '#bfeaff',
    fogDensity: 0.0011,
    artificialLight: 0.12, // 白天僅室內深處微光
    lighthouseBeam: 0.0,
    bloomStrength: 0.24,
    bloomThreshold: 0.96,
    exposure: 0.88,
  },
  sunset: {
    id: 'sunset',
    nameZh: '浪漫黃昏',
    nameEn: 'GOLDEN SUNSET',
    sunElevationDeg: 9.5,
    sunAzimuthDeg: 40,
    sunColor: '#ff9e52',
    sunIntensity: 3.1,
    hemiSkyColor: '#ffad82',
    hemiGroundColor: '#485b88',
    hemiIntensity: 1.1,
    animeShadowTint: '#5d5794',
    rimColor: '#ffc285',
    rimStrength: 0.42,
    skyZenith: '#2c3b82',
    skyMid: '#e87e64',
    skyHorizon: '#ffd28a',
    sunGlowColor: '#ffb35c',
    cloudLit: '#ffe3bd',
    cloudSilver: '#ffb44d',
    cloudShadow: '#69568a',
    cloudCoverage: 0.56,
    starVisibility: 0.08,
    oceanShallowClear: '#76dcd0',
    oceanTurquoise: '#2baea8',
    oceanMidBlue: '#27609c',
    oceanDeepBlue: '#1c2b66',
    causticsStrength: 0.72,
    sparkleStrength: 1.75,
    rainIntensity: 0.0,
    wetness: 0.0,
    fogColor: '#f7b486',
    fogDensity: 0.0014,
    artificialLight: 0.78,
    lighthouseBeam: 0.45,
    bloomStrength: 0.28,
    bloomThreshold: 0.94,
    exposure: 0.90,
  },
  twilight: {
    id: 'twilight',
    nameZh: '藍調時分',
    nameEn: 'BLUE HOUR',
    sunElevationDeg: 3.2,
    sunAzimuthDeg: 30,
    sunColor: '#ff8da1',
    sunIntensity: 1.45,
    hemiSkyColor: '#6285d8',
    hemiGroundColor: '#26426e',
    hemiIntensity: 1.15,
    animeShadowTint: '#2d4b8e',
    rimColor: '#9dbdff',
    rimStrength: 0.34,
    skyZenith: '#101e52',
    skyMid: '#3452a0',
    skyHorizon: '#ee8da4',
    sunGlowColor: '#ff9eb0',
    cloudLit: '#f0abc6',
    cloudSilver: '#ffc2cf',
    cloudShadow: '#26386e',
    cloudCoverage: 0.5,
    starVisibility: 0.42,
    oceanShallowClear: '#5ac4d8',
    oceanTurquoise: '#2189b0',
    oceanMidBlue: '#174986',
    oceanDeepBlue: '#0b1f52',
    causticsStrength: 0.35,
    sparkleStrength: 0.85,
    rainIntensity: 0.0,
    wetness: 0.0,
    fogColor: '#6f78b2',
    fogDensity: 0.0014,
    artificialLight: 1.05,
    lighthouseBeam: 0.85,
    bloomStrength: 0.32,
    bloomThreshold: 0.88,
    exposure: 0.94,
  },
  night: {
    id: 'night',
    nameZh: '繁星夏夜',
    nameEn: 'STARRY NIGHT',
    sunElevationDeg: 27, // 月光高度角
    sunAzimuthDeg: 52,
    sunColor: '#a8ccff',
    sunIntensity: 1.15,
    hemiSkyColor: '#3a5c9e',
    hemiGroundColor: '#142a4c',
    hemiIntensity: 0.88,
    animeShadowTint: '#1a3266',
    rimColor: '#7eb2ff',
    rimStrength: 0.32,
    skyZenith: '#050b1f',
    skyMid: '#0d204a',
    skyHorizon: '#1c4073',
    sunGlowColor: '#b8d8ff',
    cloudLit: '#2c4878',
    cloudSilver: '#6285bd',
    cloudShadow: '#0d1a38',
    cloudCoverage: 0.30,
    starVisibility: 1.0,
    oceanShallowClear: '#287594',
    oceanTurquoise: '#104e70',
    oceanMidBlue: '#092a54',
    oceanDeepBlue: '#040e24',
    causticsStrength: 0.16,
    sparkleStrength: 0.42,
    rainIntensity: 0.0,
    wetness: 0.0,
    fogColor: '#0e2246',
    fogDensity: 0.0012,
    artificialLight: 1.25,
    lighthouseBeam: 1.0,
    bloomStrength: 0.36,
    bloomThreshold: 0.85,
    exposure: 0.96,
  },
  rain: {
    id: 'rain',
    nameZh: '微雨海岸',
    nameEn: 'GENTLE RAIN',
    sunElevationDeg: 36,
    sunAzimuthDeg: 60,
    sunColor: '#dcebf7',
    sunIntensity: 1.55,
    hemiSkyColor: '#9ab6cc',
    hemiGroundColor: '#486c7a',
    hemiIntensity: 1.25,
    animeShadowTint: '#4d6f8c',
    rimColor: '#c4e0f5',
    rimStrength: 0.25,
    skyZenith: '#4e6b85',
    skyMid: '#7e9cb3',
    skyHorizon: '#bfd3e0',
    sunGlowColor: '#e3eff7',
    cloudLit: '#cfdce6',
    cloudSilver: '#e6eff5',
    cloudShadow: '#5e778f',
    cloudCoverage: 0.78,
    starVisibility: 0.0,
    oceanShallowClear: '#72cfc8',
    oceanTurquoise: '#299c9e',
    oceanMidBlue: '#25648a',
    oceanDeepBlue: '#1a3c5e',
    causticsStrength: 0.32,
    sparkleStrength: 0.38,
    rainIntensity: 1.0,
    wetness: 1.0,
    fogColor: '#abc2d1',
    fogDensity: 0.0024,
    artificialLight: 0.92,
    lighthouseBeam: 0.65,
    bloomStrength: 0.24,
    bloomThreshold: 0.92,
    exposure: 0.92,
  },
};

const COLOR_KEYS = [
  'sunColor',
  'hemiSkyColor',
  'hemiGroundColor',
  'animeShadowTint',
  'rimColor',
  'skyZenith',
  'skyMid',
  'skyHorizon',
  'sunGlowColor',
  'cloudLit',
  'cloudSilver',
  'cloudShadow',
  'oceanShallowClear',
  'oceanTurquoise',
  'oceanMidBlue',
  'oceanDeepBlue',
  'fogColor',
];

const NUMBER_KEYS = [
  'sunElevationDeg',
  'sunAzimuthDeg',
  'sunIntensity',
  'hemiIntensity',
  'rimStrength',
  'cloudCoverage',
  'starVisibility',
  'causticsStrength',
  'sparkleStrength',
  'rainIntensity',
  'wetness',
  'fogDensity',
  'artificialLight',
  'lighthouseBeam',
  'bloomStrength',
  'bloomThreshold',
  'exposure',
];

export class AtmosphereController {
  constructor(initialId = 'afternoon') {
    this.currentId = initialId;
    this.targetId = initialId;
    this.transitionProgress = 1.0;
    this.transitionSpeed = 0.65; // 約 1.5 秒優雅平滑過渡

    this.state = {};
    this._fromState = {};
    this._targetState = {};
    this._tempColor = new THREE.Color();

    this._applyPresetImmediate(ATMOSPHERE_PRESETS[initialId]);
  }

  _clonePresetToState(preset, out) {
    for (const key of COLOR_KEYS) {
      if (!out[key]) out[key] = new THREE.Color();
      out[key].set(preset[key]);
    }
    for (const key of NUMBER_KEYS) {
      out[key] = preset[key];
    }
    out.sunDirection = out.sunDirection || new THREE.Vector3();
    this._computeSunDirection(out.sunElevationDeg, out.sunAzimuthDeg, out.sunDirection);
  }

  _computeSunDirection(elevDeg, azimDeg, targetVec) {
    const elev = THREE.MathUtils.degToRad(elevDeg);
    const azim = THREE.MathUtils.degToRad(azimDeg);
    // -Z 為遠方海天盡頭方向，太陽位於遠海偏側上方
    const cosE = Math.cos(elev);
    targetVec.set(
      Math.sin(azim) * cosE,
      Math.sin(elev),
      -Math.cos(azim) * cosE
    ).normalize();
  }

  _applyPresetImmediate(preset) {
    this._clonePresetToState(preset, this.state);
    this._clonePresetToState(preset, this._fromState);
    this._clonePresetToState(preset, this._targetState);
  }

  setAtmosphere(id) {
    if (!ATMOSPHERE_PRESETS[id]) return;
    if (id === this.targetId && this.transitionProgress >= 1.0) return;

    // 將當前插值中的即時狀態存為新起點，確保連續點擊切換也絲滑無跳變
    for (const key of COLOR_KEYS) {
      this._fromState[key].copy(this.state[key]);
    }
    for (const key of NUMBER_KEYS) {
      this._fromState[key] = this.state[key];
    }

    this.currentId = id;
    this.targetId = id;
    this._clonePresetToState(ATMOSPHERE_PRESETS[id], this._targetState);
    this.transitionProgress = 0.0;
  }

  update(dt) {
    if (this.transitionProgress < 1.0) {
      this.transitionProgress = Math.min(1.0, this.transitionProgress + dt * this.transitionSpeed);
      const t = THREE.MathUtils.smoothstep(this.transitionProgress, 0.0, 1.0);

      for (const key of COLOR_KEYS) {
        this.state[key].copy(this._fromState[key]).lerp(this._targetState[key], t);
      }
      for (const key of NUMBER_KEYS) {
        this.state[key] = THREE.MathUtils.lerp(this._fromState[key], this._targetState[key], t);
      }
      this._computeSunDirection(
        this.state.sunElevationDeg,
        this.state.sunAzimuthDeg,
        this.state.sunDirection
      );
    }
    return this.state;
  }
}

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { AtmosphereController, ATMOSPHERE_PRESETS } from './core/atmospheres.js';
import { createSharedAnimeUniforms } from './core/animeShaderSetup.js';
import { createProceduralTextures } from './core/textures.js';
import { OceanSoundscape } from './core/audio.js';
import { createAnimeSkySystem } from './shaders/skyClouds.js';
import { createAnimeOceanSystem } from './shaders/ocean.js';
import { buildSeabedAndRailway, getTrackPose } from './world/seabedAndTrack.js';
import { buildCoastalStation } from './world/station.js';
import { buildVintageSeaTrain } from './world/train.js';
import { buildFloraAndDistantVista } from './world/floraAndVista.js';
import { buildFloatingIsland } from './world/floatingIsland.js';
import { buildStationSurroundings } from './world/stationSurroundings.js';
import { createParticles } from './world/particles.js';
import { createStationCharacters } from './world/characters.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------
const canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
} catch (e) {
  $('#webglError').style.display = 'flex';
  throw e;
}
const maxPR = Math.min(window.devicePixelRatio || 1, parseFloat(params.get('pr') || '1.4'));
let currentPR = maxPR;
renderer.setPixelRatio(currentPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.3, 1400);
camera.position.set(5.5, 1.6, 20);

// ---------------------------------------------------------------------
// 內容建構
// ---------------------------------------------------------------------
const atmosphere = new AtmosphereController('afternoon');
const shared = createSharedAnimeUniforms();
const causticsUniform = { value: 1.0 };
const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());

const sky = createAnimeSkySystem();
scene.add(sky.mesh);

const ocean = createAnimeOceanSystem();
scene.add(ocean.mesh);
ocean.uniforms.uCameraNear.value = camera.near;
ocean.uniforms.uCameraFar.value = camera.far;

const seabed = buildSeabedAndRailway({ textures, sharedUniforms: shared, causticsStrengthUniform: causticsUniform });
scene.add(seabed.group);

const station = buildCoastalStation({ textures, sharedUniforms: shared, causticsStrengthUniform: causticsUniform });
scene.add(station.group);

const train = buildVintageSeaTrain({ textures, sharedUniforms: shared, contactWireY: seabed.contactWireY });
scene.add(train.group);

const flora = buildFloraAndDistantVista({ textures, sharedUniforms: shared, causticsStrengthUniform: causticsUniform });
scene.add(flora.group);

const floatingIsland = buildFloatingIsland({ textures, sharedUniforms: shared });
scene.add(floatingIsland.group);

const stationSurroundings = buildStationSurroundings({ textures, sharedUniforms: shared, causticsStrengthUniform: causticsUniform });
scene.add(stationSurroundings.group);

const particles = createParticles(textures);
scene.add(particles.group);

const characters = createStationCharacters({ sharedUniforms: shared });
scene.add(characters.group);
window.__charactersReady = false;
characters.readyPromise.then(() => { window.__charactersReady = true; });

// 光源
const hemi = new THREE.HemisphereLight('#8cd6ff', '#3ca8b8', 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff7e4', 3.0);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -34; sc.right = 34; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 220;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
sun.target.position.set(-3, 1, -5);
scene.add(sun, sun.target);

// 環境貼圖 (由天空即時烘焙，供金屬/玻璃反射)
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new THREE.Mesh(sky.mesh.geometry, sky.mesh.material);
envSky.frustumCulled = false;
envScene.add(envSky);
let envRT = null;
function bakeEnvironment() {
  if (envRT) envRT.dispose();
  const prevShadow = renderer.shadowMap.enabled;
  envRT = pmrem.fromScene(envScene, 0, 0.1, 2000);
  scene.environment = envRT.texture;
  renderer.shadowMap.enabled = prevShadow;
}
scene.environmentIntensity = 0.55;

// ---------------------------------------------------------------------
// 水面反射 / 折射渲染目標
// ---------------------------------------------------------------------
const reflRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, samples: 0 });
reflRT.texture.generateMipmaps = false;
const refrRT = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType });
refrRT.depthTexture = new THREE.DepthTexture(512, 512);
refrRT.depthTexture.type = THREE.UnsignedIntType;
ocean.uniforms.uReflectionMap.value = reflRT.texture;
ocean.uniforms.uRefractionMap.value = refrRT.texture;
ocean.uniforms.uDepthMap.value = refrRT.depthTexture;

const virtualCam = new THREE.PerspectiveCamera();
const reflClip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.04);
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _rot = new THREE.Matrix4();
const _normal = new THREE.Vector3(0, 1, 0);

function updateReflectionCamera() {
  camera.updateMatrixWorld();
  const camPos = _v1.setFromMatrixPosition(camera.matrixWorld);
  const view = new THREE.Vector3().copy(camPos).negate().reflect(_normal).negate();
  _rot.extractRotation(camera.matrixWorld);
  const look = new THREE.Vector3(0, 0, -1).applyMatrix4(_rot).add(camPos);
  const target = look.negate().reflect(_normal).negate();
  virtualCam.position.copy(view);
  virtualCam.up.set(0, 1, 0).applyMatrix4(_rot).reflect(_normal);
  virtualCam.lookAt(target);
  virtualCam.near = camera.near;
  virtualCam.far = camera.far;
  virtualCam.updateMatrixWorld();
  virtualCam.projectionMatrix.copy(camera.projectionMatrix);
  const tm = ocean.uniforms.uReflMatrix.value;
  tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  tm.multiply(virtualCam.projectionMatrix);
  tm.multiply(virtualCam.matrixWorldInverse);
}

let lastReflCamPos = new THREE.Vector3(1e9, 1e9, 1e9);
let lastReflCamQuat = new THREE.Quaternion();
let forceReflUpdate = true;

function renderWaterPasses() {
  ocean.mesh.visible = false;

  // 陰影貼圖智慧節流：行進/轉場每 2 幀更新，停靠靜止每 6 幀更新
  const trainMoving = Math.abs(trainInfo.speed) > 0.05 || trainInfo.phase === 'OPENING' || trainInfo.phase === 'CLOSING';
  const atmTransition = atmosphere.transitionProgress < 1.0;
  const shadowInterval = (trainMoving || atmTransition) ? 2 : 6;
  if (frame <= 3 || frame % shadowInterval === 0) {
    renderer.shadowMap.needsUpdate = true;
  }

  // 1. 折射 Pass：暫時隱藏永遠不在水下的高空雲海、遠景衛星島與空中粒子
  const prevCloudVis = floatingIsland.cloudSeaGroup.visible;
  const prevSatVis = flora.satelliteGroup.visible;
  const prevPartVis = particles.group.visible;
  floatingIsland.cloudSeaGroup.visible = false;
  flora.satelliteGroup.visible = false;
  particles.group.visible = false;

  renderer.setRenderTarget(refrRT);
  renderer.clear();
  renderer.render(scene, camera);

  floatingIsland.cloudSeaGroup.visible = prevCloudVis;
  flora.satelliteGroup.visible = prevSatVis;
  particles.group.visible = prevPartVis;

  // 2. 鏡像反射 Pass：隔幀更新（相機大幅轉動或切換模式時立即更新）
  const camMoved = camera.position.distanceToSquared(lastReflCamPos) > 0.04 ||
    (1.0 - Math.abs(camera.quaternion.dot(lastReflCamQuat))) > 0.0008;
  if (forceReflUpdate || frame <= 3 || frame % 2 === 0 || camMoved) {
    updateReflectionCamera();
    renderer.clippingPlanes = [reflClip];
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, virtualCam);
    renderer.clippingPlanes = [];
    lastReflCamPos.copy(camera.position);
    lastReflCamQuat.copy(camera.quaternion);
    forceReflUpdate = false;
  }

  renderer.setRenderTarget(null);
  ocean.mesh.visible = true;
}

// ---------------------------------------------------------------------
// 後製
// ---------------------------------------------------------------------
const composerRT = new THREE.WebGLRenderTarget(innerWidth * currentPR, innerHeight * currentPR, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, composerRT);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.7, 0.8);
composer.addPass(bloom);
const gradePass = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.1 }, uVig: { value: 0.28 }, uTint: { value: new THREE.Color('#ffffff') } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSat; uniform float uVig; uniform vec3 uTint; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb *= uTint;
      vec2 d = vUv - 0.5; d.x *= 1.1;
      float v = smoothstep(0.35, 0.95, length(d));
      c.rgb *= 1.0 - v * uVig;
      gl_FragColor = c;
    }`,
});
composer.addPass(gradePass);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------------
// 控制 / 相機
// ---------------------------------------------------------------------
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.6;
controls.maxDistance = 260;
controls.maxPolarAngle = Math.PI * 0.60;
controls.zoomToCursor = false;
controls.target.set(2, 2.3, -8);

const PRESETS = {
  hero: { pos: [6.2, 2.5, 16.5], target: [-1.5, 2.1, -6], fov: 50 },
  low: { pos: [2.4, 0.5, 19], target: [0, 0.0, -34], fov: 52 },
  pavilion: { pos: [-2.4, 2.05, 5.2], target: [-5.85, 1.85, 3.18], fov: 44 },
  aerial: { pos: [48, 86, 146], target: [48, -5, -4.5], fov: 46 },
};

const SHOTS = [
  { a: [7, 1.6, 22], b: [5, 1.8, 17], ta: [1, 2.4, -8], tb: [1, 2.5, -8], fov: 46 },
  { a: [2.2, 0.35, 16], b: [1.4, 0.4, 11], ta: [0, 0.5, -30], tb: [0, 0.8, -30], fov: 50 },
  { a: [15, 4.2, 8], b: [12, 3.4, -4], ta: [-4, 2.6, -6], tb: [-4, 2.8, -8], fov: 44 },
  { a: [-0.6, 2.4, 11], b: [-3, 3.0, 6], ta: [-7, 5.0, -1], tb: [-7, 5.6, -3], fov: 55 },
  { a: [48, 88, 148], b: [122, 62, 74], ta: [48, -6, -4.5], tb: [48, -4, -4.5], fov: 46 },
  { a: [-2.7, 2.1, 2], b: [-2.4, 2.1, -4], ta: [58, 3.8, -24], tb: [66, 4.2, -28], fov: 56 },
];
const SHOT_DUR = 11;

let mode = 'hero'; // hero | low | aerial (orbit 可控) | walk | follow | cabin | cinema | free
let tween = null;
const smoothPos = new THREE.Vector3();
const smoothTarget = new THREE.Vector3();
let smoothInit = false;
let walk = { x: -2.7, z: 3.5, yaw: 0.35, pitch: 0.0 };
let cabinLook = { yaw: 0, pitch: 0 };
let cinema = { t: 0, idx: 0 };
const keys = {};
let dragging = false, lastPX = 0, lastPY = 0;

function easeInOut(t) { return t * t * (3 - 2 * t); }

function gotoPreset(name) {
  const p = PRESETS[name];
  mode = name;
  controls.enabled = false;
  tween = {
    t: 0, dur: 2.4,
    fromPos: camera.position.clone(), fromTarget: controls.target.clone(), fromFov: camera.fov,
    toPos: new THREE.Vector3(...p.pos), toTarget: new THREE.Vector3(...p.target), toFov: p.fov,
  };
}

function setMode(name) {
  if (name === 'hero' || name === 'low' || name === 'pavilion' || name === 'aerial') {
    gotoPreset(name);
  } else {
    mode = name;
    tween = null;
    controls.enabled = false;
    smoothInit = false;
    if (name === 'cinema') { cinema.t = 0; cinema.idx = 0; }
    if (name === 'walk') { camera.fov = 62; camera.updateProjectionMatrix(); }
    if (name === 'cabin') { camera.fov = 62; camera.updateProjectionMatrix(); cabinLook = { yaw: 0, pitch: 0 }; }
    if (name === 'follow') { camera.fov = 46; camera.updateProjectionMatrix(); }
  }
  document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === name));
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
let trainInfo = train.initialInfo;

function updateCamera(dt) {
  if (tween) {
    tween.t += dt / tween.dur;
    const k = easeInOut(Math.min(1, tween.t));
    camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
    controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
    camera.fov = THREE.MathUtils.lerp(tween.fromFov, tween.toFov, k);
    camera.updateProjectionMatrix();
    camera.lookAt(controls.target);
    if (tween.t >= 1) { tween = null; controls.enabled = true; }
    return;
  }
  if (mode === 'hero' || mode === 'low' || mode === 'pavilion' || mode === 'aerial') {
    controls.update();
    if (camera.position.y < 0.22) camera.position.y = 0.22;
    return;
  }

  let dp, dt2;
  if (mode === 'walk') {
    const b = station.platformBounds;
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const r = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const sp = (keys.ShiftLeft ? 4.5 : 2.4) * dt;
    const fx = -Math.sin(walk.yaw), fz = -Math.cos(walk.yaw);
    walk.x += (fx * f + -fz * r) * sp;
    walk.z += (fz * f + fx * r) * sp;
    walk.x = THREE.MathUtils.clamp(walk.x, b.minX, b.maxX);
    walk.z = THREE.MathUtils.clamp(walk.z, b.minZ, b.maxZ);
    camera.position.set(walk.x, b.eyeY, walk.z);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(walk.pitch, walk.yaw, 0);
    return;
  }
  if (mode === 'cabin') {
    const car = train.car1;
    car.updateMatrixWorld(true);
    // 坐在靠月台側座位望向對側海景大窗、燈塔與海平線！
    dp = car.localToWorld(_a.set(-0.42, 2.02, 0.4));
    const y = cabinLook.yaw;
    dt2 = car.localToWorld(_b.set(-0.42 + Math.cos(y) * 6, 1.82 + cabinLook.pitch * 4, 0.4 - Math.sin(y) * 6 - 1.2));
    camera.position.copy(dp);
    camera.lookAt(dt2);
    return;
  }
  if (mode === 'follow') {
    const car = train.car1;
    car.updateMatrixWorld(true);
    dp = car.localToWorld(_a.set(7.2, 1.15, 8.5));
    dt2 = car.localToWorld(_b.set(0, 1.9, 1.5));
  } else if (mode === 'cinema') {
    cinema.t += dt;
    if (cinema.t > SHOT_DUR) { cinema.t = 0; cinema.idx = (cinema.idx + 1) % SHOTS.length; }
    const s = SHOTS[cinema.idx];
    const k = easeInOut(cinema.t / SHOT_DUR);
    dp = _a.set(...s.a).lerp(_c.set(...s.b), k);
    dt2 = _b.set(...s.ta).lerp(_d.set(...s.tb), k);
    camera.fov += (s.fov - camera.fov) * Math.min(1, dt * 1.5);
    camera.updateProjectionMatrix();
  } else {
    return;
  }
  if (!smoothInit) { smoothPos.copy(dp); smoothTarget.copy(dt2); smoothInit = true; }
  const k = 1 - Math.exp(-dt * (mode === 'cinema' ? 2.2 : 3.2));
  smoothPos.lerp(dp, k);
  smoothTarget.lerp(dt2, k);
  camera.position.copy(smoothPos);
  camera.lookAt(smoothTarget);
}

// 輸入
canvas.addEventListener('pointerdown', (e) => {
  dragging = true; lastPX = e.clientX; lastPY = e.clientY;
  sound.init();
});
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  if (mode === 'walk') {
    walk.yaw -= dx * 0.0042;
    walk.pitch = THREE.MathUtils.clamp(walk.pitch - dy * 0.0036, -1.1, 1.1);
  } else if (mode === 'cabin') {
    cabinLook.yaw = THREE.MathUtils.clamp(cabinLook.yaw + dx * 0.004, -1.5, 1.5);
    cabinLook.pitch = THREE.MathUtils.clamp(cabinLook.pitch - dy * 0.003, -0.45, 0.6);
  }
});
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  sound.init();
  if (e.code === 'KeyH') togglePhoto();
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyP') capture();
  if (e.code === 'KeyF') toggleFull();
  const num = { Digit1: 'hero', Digit2: 'low', Digit3: 'walk', Digit4: 'pavilion', Digit5: 'follow', Digit6: 'cabin', Digit7: 'aerial', Digit8: 'cinema' }[e.code];
  if (num) setMode(num);
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

// ---------------------------------------------------------------------
// UI
// ---------------------------------------------------------------------
const sound = new OceanSoundscape();
function toggleSound() {
  const muted = sound.toggleMute();
  $('#btnSound').classList.toggle('off', muted);
}
function togglePhoto() { document.body.classList.toggle('photo'); }
function toggleFull() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
  else document.exitFullscreen?.();
}
let wantCapture = false;
function capture() { wantCapture = true; }

document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.cam)));
let autoCycle = false, cycleTimer = 0, cycleIdx = 0;
const ATM_ORDER = ['afternoon', 'sunset', 'twilight', 'night', 'rain'];
function setAtm(id) {
  atmosphere.setAtmosphere(id);
  document.querySelectorAll('[data-atm]').forEach((x) => { if (x.dataset.atm !== 'auto') x.classList.toggle('on', x.dataset.atm === id); });
  const p = ATMOSPHERE_PRESETS[id];
  $('#atmName').textContent = `${p.nameZh} · ${p.nameEn}`;
  atmDirty = 0;
}
document.querySelectorAll('[data-atm]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.atm === 'auto') {
    autoCycle = !autoCycle; b.classList.toggle('on', autoCycle); cycleTimer = 0;
  } else {
    autoCycle = false; $('#btnAuto').classList.remove('on'); setAtm(b.dataset.atm); cycleIdx = ATM_ORDER.indexOf(b.dataset.atm);
  }
}));
document.querySelectorAll('[data-train]').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('[data-train]').forEach((x) => x.classList.toggle('on', x === b));
  const m = b.dataset.train;
  if (m === 'auto') train.setControlMode('summon');
  else train.setControlMode(m);
  if (m === 'summon' || m === 'auto') {
    // 召喚後維持自然運行
    document.querySelectorAll('[data-train]').forEach((x) => x.classList.toggle('on', x.dataset.train === 'auto'));
  }
}));
$('#btnSound').addEventListener('click', () => { sound.init(); toggleSound(); });
$('#btnPhoto').addEventListener('click', togglePhoto);
$('#btnFull').addEventListener('click', toggleFull);
$('#btnCapture').addEventListener('click', capture);

// ---------------------------------------------------------------------
// 氛圍套用
// ---------------------------------------------------------------------
let atmDirty = 0;
function applyAtmosphere(s) {
  shared.uSunDir.value.copy(s.sunDirection);
  shared.uSunColor.value.copy(s.sunColor);
  shared.uAnimeShadowTint.value.copy(s.animeShadowTint);
  shared.uRimColor.value.copy(s.rimColor);
  shared.uRimStrength.value = s.rimStrength;
  shared.uWetness.value = s.wetness;
  shared.uArtificialLight.value = s.artificialLight;
  causticsUniform.value = s.causticsStrength;

  const su = sky.uniforms;
  su.uSunDir.value.copy(s.sunDirection);
  su.uSkyZenith.value.copy(s.skyZenith);
  su.uSkyMid.value.copy(s.skyMid);
  su.uSkyHorizon.value.copy(s.skyHorizon);
  su.uSunGlowColor.value.copy(s.sunGlowColor);
  su.uCloudLit.value.copy(s.cloudLit);
  su.uCloudSilver.value.copy(s.cloudSilver);
  su.uCloudShadow.value.copy(s.cloudShadow);
  su.uCloudCoverage.value = s.cloudCoverage;
  su.uStarVisibility.value = s.starVisibility;

  const ou = ocean.uniforms;
  ou.uSunDir.value.copy(s.sunDirection);
  ou.uSunColor.value.copy(s.sunColor);
  ou.uShallowClear.value.copy(s.oceanShallowClear);
  ou.uTurquoise.value.copy(s.oceanTurquoise);
  ou.uMidBlue.value.copy(s.oceanMidBlue);
  ou.uDeepBlue.value.copy(s.oceanDeepBlue);
  ou.uHorizonColor.value.copy(s.skyHorizon);
  ou.uSparkleStrength.value = s.sparkleStrength;
  ou.uRainIntensity.value = s.rainIntensity;

  sun.color.copy(s.sunColor);
  sun.intensity = s.sunIntensity;
  sun.position.copy(sun.target.position).addScaledVector(s.sunDirection, 100);
  hemi.color.copy(s.hemiSkyColor);
  hemi.groundColor.copy(s.hemiGroundColor);
  hemi.intensity = s.hemiIntensity;

  bloom.strength = s.bloomStrength;
  bloom.threshold = s.bloomThreshold;
  renderer.toneMappingExposure = s.exposure;
  gradePass.uniforms.uSat.value = 1.08 + s.rainIntensity * -0.12;
}

// ---------------------------------------------------------------------
// Resize
// ---------------------------------------------------------------------
function onResize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(currentPR);
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  bloom.resolution.set(w, h);
  const aspect = h > 0 ? w / h : 16 / 9;
  const rw = Math.max(64, Math.min(960, Math.floor(w * currentPR * 0.65)));
  const rh = Math.max(64, Math.floor(rw / aspect));
  refrRT.setSize(rw, rh);
  refrRT.depthTexture.image.width = rw; refrRT.depthTexture.image.height = rh;
  const lrw = Math.max(64, Math.min(640, Math.floor(w * currentPR * 0.45)));
  const lrh = Math.max(64, Math.floor(lrw / aspect));
  reflRT.setSize(lrw, lrh);
  forceReflUpdate = true;
}
addEventListener('resize', onResize);
onResize();

// ---------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------
let last = performance.now();
let elapsed = 0;
let frame = 0;
let perfAccumMs = 0;
let perfSamples = 0;

function loop() {
  const now = performance.now();
  const rawMs = now - last;
  let dt = Math.min(0.05, rawMs / 1000);
  last = now;
  elapsed += dt;
  frame++;

  // 動態自適應 DPR 守門員：保底 30+ FPS 且在效能充裕時自動恢復最高畫質
  if (frame > 20) {
    perfAccumMs += Math.min(rawMs, 200);
    perfSamples++;
    if (perfSamples >= 45) {
      const avgMs = perfAccumMs / perfSamples;
      perfAccumMs = 0;
      perfSamples = 0;
      if (avgMs > 34.0 && currentPR > 0.85) {
        currentPR = Math.max(0.85, +(currentPR - 0.12).toFixed(2));
        onResize();
      } else if (avgMs < 22.0 && currentPR < maxPR) {
        currentPR = Math.min(maxPR, +(currentPR + 0.10).toFixed(2));
        onResize();
      }
    }
  }

  if (autoCycle) {
    cycleTimer += dt;
    if (cycleTimer > 45) { cycleTimer = 0; cycleIdx = (cycleIdx + 1) % ATM_ORDER.length; setAtm(ATM_ORDER[cycleIdx]); }
  }

  const s = atmosphere.update(dt);
  applyAtmosphere(s);
  if (atmosphere.transitionProgress < 1.0) {
    if (frame % 12 === 0) bakeEnvironment();
    atmDirty = 1;
  } else if (atmDirty) {
    bakeEnvironment(); atmDirty = 0;
  }

  shared.uTime.value = elapsed;
  sky.uniforms.uTime.value = elapsed;
  ocean.uniforms.uTime.value = elapsed;
  // 天空與雲跟隨相機位置，確保無窮遠感
  sky.mesh.position.copy(camera.position);

  const prevPhase = trainInfo.phase;
  trainInfo = train.update(dt, elapsed, s.artificialLight);
  const st = train.getState();
  ocean.uniforms.uTrainHead.value.copy(st.headWorldPos);
  ocean.uniforms.uTrainTail.value.copy(st.tailWorldPos);
  ocean.uniforms.uTrainSpeed.value = trainInfo.speed;

  station.update(elapsed, s.artificialLight, 1.0);
  stationSurroundings.update(elapsed, s.artificialLight);
  floatingIsland.update(elapsed, s);
  flora.update(elapsed, s.lighthouseBeam, s.fogColor);
  particles.update(dt, elapsed, s, trainInfo, camera);
  characters.update(dt, elapsed, s);

  sound.update(dt, {
    rainIntensity: s.rainIntensity,
    trainSpeed: trainInfo.speed,
    trainDistance: camera.position.distanceTo(st.headWorldPos),
    trainPhase: trainInfo.phase === 'OPENING' ? 'OPENING' : trainInfo.phase === 'CLOSING' ? 'CLOSING' : '',
  });

  updateCamera(dt);
  camera.updateMatrixWorld();

  renderer.info.reset();
  renderWaterPasses();
  composer.render(dt);

  if (wantCapture) {
    wantCapture = false;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ocean-terminus-${Date.now()}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
  }

  if (frame === 3) {
    $('#loader').classList.add('done');
    window.__ready = true;
  }
}

// 初始環境
applyAtmosphere(atmosphere.update(0));
bakeEnvironment();

// URL 參數 (除錯 / 截圖用)
const q = {
  atm: params.get('atm'), cam: params.get('cam'), hide: params.get('hide'), dock: params.get('dock'),
};
if (q.atm && ATMOSPHERE_PRESETS[q.atm]) {
  setAtm(q.atm); atmosphere.transitionProgress = 1.0;
  atmosphere._applyPresetImmediate(ATMOSPHERE_PRESETS[q.atm]);
  applyAtmosphere(atmosphere.state); bakeEnvironment(); atmDirty = 0;
}
if (q.dock) train.setControlMode(q.dock === 'cruise' ? 'cruise' : 'docked');
if (q.cam) {
  setMode(q.cam);
  if (tween) { tween.t = 1; }
}
if (q.hide) document.body.classList.add('photo');
for (let i = 0; i < 4; i++) { train.update(0.05, 0, atmosphere.state.artificialLight); }

window.__ocean = { setMode, setAtm, train, camera, controls, scene, renderer, atmosphere, particles };

renderer.setAnimationLoop(loop);

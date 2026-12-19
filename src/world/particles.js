import * as THREE from 'three';
import { getTrackPose, ISLAND_CENTER, wrapTrackS } from './seabedAndTrack.js';
import { mergeStaticMeshesByMaterial } from '../core/optimizeGeometry.js';

function rnd(a = 0, b = 1) {
  return a + Math.random() * (b - a);
}

/**
 * 動態粒子與生物：飄落櫻花、海面漂浮花瓣、微雨、海鳥、列車破水水花
 */
export function createParticles(textures) {
  const group = new THREE.Group();
  group.name = 'Particles';
  const dummy = new THREE.Object3D();

  // ------------------------------------------------------------------
  // 1. 飄落櫻花花瓣
  // ------------------------------------------------------------------
  const PETALS = 520;
  const petalGeo = new THREE.PlaneGeometry(0.11, 0.11);
  const petalMat = new THREE.MeshBasicMaterial({
    map: textures.sakuraPetalMap,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
    color: '#ffffff',
  });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, PETALS);
  petalInst.frustumCulled = false;
  const petals = [];
  function spawnPetal(p, initial) {
    p.x = rnd(-11, 6);
    p.y = initial ? rnd(0.3, 9) : rnd(6, 10);
    p.z = rnd(-24, 14);
    p.vx = rnd(0.35, 0.95);
    p.vy = rnd(-0.55, -0.22);
    p.vz = rnd(-0.25, 0.25);
    p.rx = rnd(0, 6.28);
    p.ry = rnd(0, 6.28);
    p.rz = rnd(0, 6.28);
    p.sx = rnd(1.2, 3.4);
    p.ph = rnd(0, 6.28);
    p.s = rnd(0.7, 1.4);
  }
  for (let i = 0; i < PETALS; i++) {
    const p = {};
    spawnPetal(p, true);
    petals.push(p);
  }
  group.add(petalInst);

  // ------------------------------------------------------------------
  // 2. 海面漂浮花瓣
  // ------------------------------------------------------------------
  const FLOATERS = 220;
  const floatMat = new THREE.MeshBasicMaterial({
    map: textures.sakuraPetalMap,
    alphaTest: 0.3,
    side: THREE.DoubleSide,
  });
  const floatInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.12), floatMat, FLOATERS);
  floatInst.frustumCulled = false;
  const floaters = [];
  for (let i = 0; i < FLOATERS; i++) {
    floaters.push({
      x: rnd(-1, 56),
      z: rnd(-38, 30),
      rot: rnd(0, 6.28),
      s: rnd(0.8, 1.6),
      ph: rnd(0, 6.28),
    });
  }
  group.add(floatInst);

  // ------------------------------------------------------------------
  // 3. 微雨 (LineSegments, shader 迴圈，跟隨相機)
  // ------------------------------------------------------------------
  const RAIN = 3200;
  const rainPos = new Float32Array(RAIN * 2 * 3);
  const rainSeed = new Float32Array(RAIN * 2);
  for (let i = 0; i < RAIN; i++) {
    const x = rnd(0, 1), y = rnd(0, 1), z = rnd(0, 1);
    for (let k = 0; k < 2; k++) {
      rainPos[(i * 2 + k) * 3] = x;
      rainPos[(i * 2 + k) * 3 + 1] = y;
      rainPos[(i * 2 + k) * 3 + 2] = z;
      rainSeed[i * 2 + k] = k; // 0 = 尾, 1 = 頭
    }
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rainSeed, 1));
  const rainUniforms = {
    uTime: { value: 0 },
    uCam: { value: new THREE.Vector3() },
    uIntensity: { value: 0 },
    uColor: { value: new THREE.Color('#cfe3f2') },
  };
  const rainMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uCam;
      attribute float aEnd;
      varying float vA;
      void main() {
        vec3 box = vec3(46.0, 26.0, 46.0);
        vec3 p = position;
        float speed = 17.0 + fract(p.x * 91.7) * 5.0;
        float y = mod(p.y * box.y - uTime * speed, box.y);
        vec3 w = vec3(p.x * box.x, y, p.z * box.z) - vec3(box.x, 0.0, box.z) * 0.5;
        w.x += floor((uCam.x - w.x) / box.x + 0.5) * box.x;
        w.z += floor((uCam.z - w.z) / box.z + 0.5) * box.z;
        w.y += floor((uCam.y - 4.0 - w.y) / box.y + 0.5) * box.y;
        w.y = max(w.y, -0.5);
        float len = 0.55;
        w += vec3(0.08, 1.0, 0.03) * len * aEnd;
        vA = mix(0.05, 0.55, aEnd) * step(0.0, w.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform vec3 uColor;
      varying float vA;
      void main() {
        gl_FragColor = vec4(uColor, vA * uIntensity);
      }
    `,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.visible = false;
  group.add(rain);

  // ------------------------------------------------------------------
  // 4. 依 ref_seagull.jpg 精雕雙段振翅日本黑尾鷗 (Umineko, 共 12 隻)
  // ------------------------------------------------------------------
  const gullWhiteMat = new THREE.MeshStandardMaterial({ color: '#f7fafc', roughness: 0.58, side: THREE.DoubleSide });
  const gullMantleMat = new THREE.MeshStandardMaterial({ color: '#c4cfd9', roughness: 0.62 });
  const gullBeakMat = new THREE.MeshStandardMaterial({ color: '#e8b638', roughness: 0.35 });
  const gullTipRedMat = new THREE.MeshStandardMaterial({ color: '#c83b2e', roughness: 0.35 });
  const gullEyeMat = new THREE.MeshBasicMaterial({ color: '#1b2026' });
  const gullFootMat = new THREE.MeshStandardMaterial({ color: '#c98f7a', roughness: 0.65 });
  const gullTailBandMat = new THREE.MeshStandardMaterial({ color: '#242b33', roughness: 0.68, side: THREE.DoubleSide });
  const gullWingMat = new THREE.MeshStandardMaterial({
    map: textures.seagullWingMap,
    roughness: 0.56,
    side: THREE.DoubleSide,
  });

  // 雕塑流線鳥身 (LatheGeometry 朝 +Z 飛行)
  const bodyProfile = [
    new THREE.Vector2(0.0, -0.44),
    new THREE.Vector2(0.055, -0.32),
    new THREE.Vector2(0.115, -0.14),
    new THREE.Vector2(0.145, 0.04),
    new THREE.Vector2(0.125, 0.22),
    new THREE.Vector2(0.088, 0.34),
    new THREE.Vector2(0.068, 0.42),
    new THREE.Vector2(0.0, 0.48),
  ];
  const gullBodyGeo = new THREE.LatheGeometry(bodyProfile, 12);
  gullBodyGeo.rotateX(Math.PI / 2);
  gullBodyGeo.scale(0.92, 0.78, 1.0);

  // 建構帶 UV 的弧形雙段翼面 (inner: UV.x 0 -> 0.55; outer: UV.x 0.55 -> 1.0)
  function createWingSegmentGeo(sign, isOuter) {
    const segLen = isOuter ? 0.66 : 0.58;
    const cRoot = isOuter ? 0.26 : 0.34;
    const cTip = isOuter ? 0.06 : 0.26;
    const sweepTip = isOuter ? -0.26 : -0.05;
    const archH = isOuter ? 0.015 : 0.045;
    const u0 = isOuter ? 0.54 : 0.0;
    const u1 = isOuter ? 1.0 : 0.56;

    const g = new THREE.PlaneGeometry(segLen, 1.0, 6, 3);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i) + segLen * 0.5; // 0 -> segLen
      const t = lx / segLen;
      const ly = p.getY(i) + 0.5; // 0=後緣, 1=前緣
      const chord = THREE.MathUtils.lerp(cRoot, cTip, t);
      const wx = sign * lx;
      const wz = (ly - 0.38) * chord + sweepTip * t * t;
      const camber = Math.sin(ly * Math.PI) * 0.025 + Math.sin(t * Math.PI) * archH;
      p.setXYZ(i, wx, camber, wz);
      uv.setXY(i, THREE.MathUtils.lerp(u0, u1, t), ly);
    }
    g.computeVertexNormals();
    return g;
  }

  const innerWingL = createWingSegmentGeo(-1, false);
  const outerWingL = createWingSegmentGeo(-1, true);
  const innerWingR = createWingSegmentGeo(1, false);
  const outerWingR = createWingSegmentGeo(1, true);

  function createDetailedSeagull() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(gullBodyGeo, gullWhiteMat);
    const backMantle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), gullMantleMat);
    backMantle.scale.set(0.95, 0.42, 2.2);
    backMantle.position.set(0, 0.06, -0.02);

    // 頭部、黑眼珠與金黃紅尖彎喙
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), gullWhiteMat);
    head.scale.set(0.92, 0.9, 1.18);
    head.position.set(0, 0.035, 0.42);
    for (const ex of [-0.056, 0.056]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), gullEyeMat);
      eye.position.set(ex, 0.06, 0.46);
      g.add(eye);
    }
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.14, 7).rotateX(Math.PI / 2), gullBeakMat);
    beak.position.set(0, 0.022, 0.56);
    const beakTip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), gullTipRedMat);
    beakTip.position.set(0, 0.018, 0.625);

    // 扇形白尾羽＋黑尾鷗黑色次端橫帶（緊密銜接）
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.045, 0);
    tailShape.lineTo(-0.20, -0.25);
    tailShape.quadraticCurveTo(0, -0.32, 0.20, -0.25);
    tailShape.lineTo(0.045, 0);
    tailShape.closePath();
    const tailGeo = new THREE.ShapeGeometry(tailShape);
    tailGeo.rotateX(Math.PI / 2);
    const tail = new THREE.Mesh(tailGeo, gullWhiteMat);
    tail.position.set(0, 0.016, -0.34);

    const bandGeo = new THREE.PlaneGeometry(0.32, 0.052);
    bandGeo.rotateX(-Math.PI / 2);
    const tailBand = new THREE.Mesh(bandGeo, gullTailBandMat);
    tailBand.position.set(0, 0.019, -0.575);
    const tailBandBot = tailBand.clone();
    tailBandBot.position.y = 0.013;

    // 腹後收攏的粉橘小腳
    for (const fx of [-0.036, 0.036]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.13), gullFootMat);
      foot.position.set(fx, -0.068, -0.24);
      g.add(foot);
    }

    // 雙段式左右翼樞軸
    const inL = new THREE.Group();
    inL.position.set(-0.09, 0.05, 0.06);
    inL.add(new THREE.Mesh(innerWingL, gullWingMat));
    const outL = new THREE.Group();
    outL.position.set(-0.56, 0.01, -0.04);
    outL.add(new THREE.Mesh(outerWingL, gullWingMat));
    inL.add(outL);

    const inR = new THREE.Group();
    inR.position.set(0.09, 0.05, 0.06);
    inR.add(new THREE.Mesh(innerWingR, gullWingMat));
    const outR = new THREE.Group();
    outR.position.set(0.56, 0.01, -0.04);
    outR.add(new THREE.Mesh(outerWingR, gullWingMat));
    inR.add(outR);

    g.add(body, backMantle, head, beak, beakTip, tail, tailBand, tailBandBot, inL, inR);
    mergeStaticMeshesByMaterial(g, { exclude: [inL, inR] });
    return { g, inL, outL, inR, outR };
  }

  const gulls = [];
  for (let i = 0; i < 12; i++) {
    const bird = createDetailedSeagull();
    const isLow = i < 4;
    bird.g.scale.setScalar(isLow ? 1.35 + (i % 2) * 0.2 : 1.45 + Math.random() * 0.45);
    group.add(bird.g);
    gulls.push({
      ...bird,
      cx: isLow ? (18 + i * 12) : (ISLAND_CENTER.x + rnd(-16, 16)),
      cz: isLow ? (-14 + (i % 2) * 16) : (ISLAND_CENTER.z + rnd(-16, 16)),
      r: isLow ? rnd(16, 28) : rnd(26, 62),
      y: isLow ? rnd(8.5, 14.5) : rnd(16, 32),
      w: rnd(0.11, 0.20) * (i % 2 ? 1 : -1),
      ph: rnd(0, 6.28),
      flap: rnd(4.2, 6.0),
    });
  }

  // ------------------------------------------------------------------
  // 5. 列車破水水花
  // ------------------------------------------------------------------
  const SPLASH = 320;
  const splashMat = new THREE.MeshBasicMaterial({ color: '#f4fdff', transparent: true, opacity: 0.78, depthWrite: false });
  const splashInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 5), splashMat, SPLASH);
  splashInst.frustumCulled = false;
  const splash = [];
  for (let i = 0; i < SPLASH; i++) splash.push({ life: 0, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, s: 1 });
  let splashCursor = 0;
  group.add(splashInst);

  const tint = new THREE.Color();

  function update(dt, elapsed, atm, trainInfo, camera) {
    // 光照亮度係數 (供無光照材質壓暗)
    const bright = THREE.MathUtils.clamp(atm.sunIntensity / 3.0, 0.18, 1.0);
    tint.copy(atm.hemiSkyColor).lerp(atm.sunColor, 0.5).multiplyScalar(0.45 + 0.75 * bright);
    petalMat.color.copy(tint);
    floatMat.color.copy(tint);
    gullWhiteMat.color.copy(tint).lerp(new THREE.Color('#ffffff'), 0.35);
    gullWingMat.color.copy(tint).lerp(new THREE.Color('#ffffff'), 0.45);
    splashMat.color.copy(tint).lerp(new THREE.Color('#ffffff'), 0.4);

    // 飄落花瓣
    for (let i = 0; i < PETALS; i++) {
      const p = petals[i];
      p.x += (p.vx + Math.sin(elapsed * 0.7 + p.ph) * 0.35) * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + Math.cos(elapsed * 0.6 + p.ph) * 0.25) * dt;
      p.rx += p.sx * dt;
      p.ry += p.sx * 0.7 * dt;
      p.rz += p.sx * 0.4 * dt;
      if (p.y < 0.04 || p.x > 24) spawnPetal(p, false);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      petalInst.setMatrixAt(i, dummy.matrix);
    }
    petalInst.instanceMatrix.needsUpdate = true;

    // 漂浮花瓣
    for (let i = 0; i < FLOATERS; i++) {
      const f = floaters[i];
      f.x += (0.22 + Math.sin(elapsed * 0.3 + f.ph) * 0.06) * dt;
      f.z += Math.cos(elapsed * 0.25 + f.ph) * 0.07 * dt;
      if (f.x > 62) f.x = -1;
      dummy.position.set(f.x, 0.05 + Math.sin(elapsed * 1.4 + f.ph) * 0.01, f.z);
      dummy.rotation.set(-Math.PI / 2 + Math.sin(elapsed + f.ph) * 0.1, 0, f.rot + elapsed * 0.05);
      dummy.scale.setScalar(f.s);
      dummy.updateMatrix();
      floatInst.setMatrixAt(i, dummy.matrix);
    }
    floatInst.instanceMatrix.needsUpdate = true;

    // 雨
    rain.visible = atm.rainIntensity > 0.01;
    rainUniforms.uTime.value = elapsed;
    rainUniforms.uCam.value.copy(camera.position);
    rainUniforms.uIntensity.value = atm.rainIntensity;
    rainUniforms.uColor.value.copy(atm.skyHorizon).lerp(new THREE.Color('#ffffff'), 0.5);

    // 海鷗（自然交替：優雅平展滑翔 ↔ 雙段相位差波浪振翅）
    for (const b of gulls) {
      const a = elapsed * b.w + b.ph;
      b.g.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(elapsed * 0.5 + b.ph) * 1.15, b.cz + Math.sin(a) * b.r * 0.82);
      const dx = -Math.sin(a) * Math.sign(b.w);
      const dz = Math.cos(a) * 0.82 * Math.sign(b.w);
      b.g.rotation.y = Math.atan2(dx, dz);
      b.g.rotation.z = -Math.sign(b.w) * 0.24;

      // 滑翔/振翅交替係數 (0.28 = 優雅滑翔, 1.0 = 積極振翅)
      const flapEnergy = 0.28 + 0.72 * THREE.MathUtils.smoothstep(Math.sin(elapsed * 0.42 + b.ph), -0.25, 0.55);
      const fIn = Math.sin(elapsed * b.flap + b.ph) * 0.38 * flapEnergy + 0.08;
      const fOut = Math.sin(elapsed * b.flap + b.ph - 0.65) * 0.32 * flapEnergy - 0.14;
      b.inL.rotation.z = -fIn;
      b.outL.rotation.z = -fOut;
      b.inR.rotation.z = fIn;
      b.outR.rotation.z = fOut;
    }

    // 水花
    if (trainInfo && Math.abs(trainInfo.speed) > 0.6) {
      const rate = Math.min(1.0, Math.abs(trainInfo.speed) / 7.0) * 220 * dt;
      let n = Math.floor(rate + Math.random());
      while (n-- > 0) {
        const s = splash[splashCursor];
        splashCursor = (splashCursor + 1) % SPLASH;
        const sSpan = wrapTrackS(trainInfo.frontCarS - trainInfo.rearCarS);
        const sSample = wrapTrackS(trainInfo.rearCarS - 5.5 + Math.random() * (sSpan + 11.3));
        const pose = getTrackPose(sSample);
        const side = Math.random() < 0.5 ? -1 : 1;
        const off = side * rnd(0.75, 1.05);
        s.x = pose.x + pose.rightX * off;
        s.z = pose.z + pose.rightZ * off;
        s.y = 0.0;
        s.vx = pose.rightX * side * rnd(0.3, 1.1) - pose.tanX * trainInfo.speed * 0.15;
        s.vz = pose.rightZ * side * rnd(0.3, 1.1) - pose.tanZ * trainInfo.speed * 0.15;
        s.vy = rnd(1.0, 2.6);
        s.life = rnd(0.5, 1.0);
        s.s = rnd(0.6, 1.5);
      }
    }
    for (let i = 0; i < SPLASH; i++) {
      const s = splash[i];
      if (s.life > 0) {
        s.life -= dt;
        s.vy -= 7.5 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.y < 0) s.life = 0;
      }
      if (s.life > 0) {
        dummy.position.set(s.x, s.y, s.z);
        dummy.scale.setScalar(s.s * Math.min(1, s.life * 3));
      } else {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      splashInst.setMatrixAt(i, dummy.matrix);
    }
    splashInst.instanceMatrix.needsUpdate = true;
  }

  return { group, gulls, update };
}

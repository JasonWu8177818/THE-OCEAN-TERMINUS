import * as THREE from 'three';
import { getTrackPose } from './seabedAndTrack.js';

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
      x: rnd(-2, 32),
      z: rnd(-45, 26),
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
  // 4. 海鳥
  // ------------------------------------------------------------------
  const gullMat = new THREE.MeshLambertMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  function wingGeo(sign) {
    const g = new THREE.BufferGeometry();
    const v = new Float32Array([
      0, 0, 0.16, 0, 0, -0.14, sign * 0.9, 0.05, -0.18,
      0, 0, 0.16, sign * 0.9, 0.05, -0.18, sign * 0.95, 0.03, 0.02,
    ]);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.computeVertexNormals();
    return g;
  }
  const wingL = wingGeo(-1);
  const wingR = wingGeo(1);
  const bodyGeo = new THREE.SphereGeometry(0.14, 8, 6);
  bodyGeo.scale(0.8, 0.7, 2.0);
  const gulls = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyGeo, gullMat));
    const wl = new THREE.Mesh(wingL, gullMat);
    const wr = new THREE.Mesh(wingR, gullMat);
    g.add(wl, wr);
    g.scale.setScalar(1.4 + Math.random() * 0.5);
    group.add(g);
    gulls.push({
      g, wl, wr,
      cx: rnd(0, 30), cz: rnd(-60, -20),
      r: rnd(14, 48), y: rnd(9, 26),
      w: rnd(0.12, 0.22) * (i % 2 ? 1 : -1),
      ph: rnd(0, 6.28),
      flap: rnd(4.5, 7.5),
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
    gullMat.color.copy(tint);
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
      if (f.x > 34) f.x = -2;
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

    // 海鳥
    for (const b of gulls) {
      const a = elapsed * b.w + b.ph;
      b.g.position.set(b.cx + Math.cos(a) * b.r, b.y + Math.sin(elapsed * 0.5 + b.ph) * 1.2, b.cz + Math.sin(a) * b.r * 0.8);
      const dx = -Math.sin(a) * Math.sign(b.w);
      const dz = Math.cos(a) * 0.8 * Math.sign(b.w);
      b.g.rotation.y = Math.atan2(dx, dz);
      b.g.rotation.z = -Math.sign(b.w) * 0.25;
      const fl = Math.sin(elapsed * b.flap + b.ph) * 0.45 + 0.1;
      b.wl.rotation.z = -fl;
      b.wr.rotation.z = fl;
    }

    // 水花
    if (trainInfo && Math.abs(trainInfo.speed) > 0.6) {
      const rate = Math.min(1.0, Math.abs(trainInfo.speed) / 7.0) * 220 * dt;
      let n = Math.floor(rate + Math.random());
      while (n-- > 0) {
        const s = splash[splashCursor];
        splashCursor = (splashCursor + 1) % SPLASH;
        const zz = THREE.MathUtils.lerp(trainInfo.rearCarZ - 5.5, trainInfo.frontCarZ + 5.8, Math.random());
        const pose = getTrackPose(zz);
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

  return { group, update };
}

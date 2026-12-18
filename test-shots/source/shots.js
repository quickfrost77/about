import * as THREE from 'three';
import { glowSprite } from './props.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake, ikArm } from './anim.js';
import { court, candle, setSky } from './maha.js';
import { makeDuryodhana, makeShakuni, goblet, splash, blinkAt, GOLD, brocadeMat } from './hero.js';
import { ENV } from './env.js';

const A = 3.7;                      // shot 4 length
export const DURATION = 7.4;
const DU0 = 0.6, SK0 = A + 1.45;    // voice start times (global)
export const CAPTIONS = [
  [0.72, 'Everything they have'], [2.05, 'will be mine', 3.45],
  [SK0 + 0.1, 'Leave it to me'], [SK0 + 1.2, 'nephew', SK0 + 2.1],
];
export const FADES = [[7.0, 7.4, 7.45, 7.5]];
export const TITLES = [];

const env = (t, key, t0) => { const a = ENV[key], i = (t - t0) * 60; if (i < 0 || i >= a.length - 1) return 0; const k = Math.floor(i), f = i - k; return a[k] * (1 - f) + a[k + 1] * f; };
const SKY_COURT = [0x0a0406, 0x1a0a0a, 0x2a1210, 0x0a0404];
function mood(scene, { hemi = [0x6080a0, 0x100808, 0.35], key = [0x9fc8ff, 1.6], rim = [0xffa050, 2.5], ground = false, sky = SKY_COURT } = {}) {
  setSky(scene, ...sky);
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.color.set(hemi[0]); o.groundColor.set(hemi[1]); o.intensity = hemi[2]; }
    if (o.isMesh && o.material?.isShadowMaterial) o.visible = ground;
  });
  scene.userData.key.color.set(key[0]); scene.userData.key.intensity = key[1];
  const r = scene.children.find(o => o.isDirectionalLight && o !== scene.userData.key); r.color.set(rim[0]); r.intensity = rim[1];
  return r;
}
function seat() {
  const g = new THREE.Group();
  const red = brocadeMat('#5a0a14', '#d8a040', { motif: 'lotus', rep: [3, 2], metal: 0.5, rough: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.48, 0.62), GOLD); base.position.y = 0.24; g.add(base);
  const cush = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.58), red); cush.position.y = 0.53; g.add(cush);
  for (const s of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.56, 20), GOLD); arm.rotation.x = Math.PI / 2; arm.position.set(s * 0.4, 0.72, 0); g.add(arm); const lion = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 14), GOLD); lion.position.set(s * 0.4, 0.74, 0.29); g.add(lion); const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), GOLD); leg.position.set(s * 0.4, 0.6, 0.25); g.add(leg); }
  g.traverse(c => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } });
  return g;
}
// seated base pose
const SIT = { pelvis: [0, 0, 0], lHip: [-1.5, 0, 0.12], rHip: [-1.5, 0, -0.12], lKn: [1.45, 0, 0], rKn: [1.45, 0, 0], lAn: [0.05, 0, 0], rAn: [0.05, 0, 0], drop: -0.37 };
function darken(g) { g.traverse(o => { if (!o.isMesh) return; const m = o.material; if (m.map && m.map.repeat?.x === 10) { m.color.set(0x3a2a24); m.clearcoat = 0; m.roughness = 0.55; m.envMapIntensity = 0.15; } else if (m.color && m.color.getHex() === 0xd8c4a0) { o.material = m.clone(); o.material.color.set(0x5a4a3c); } }); return g; }
function lamps(scene, n = 9, seed = 1) { // far court lamps for bokeh
  for (let i = 0; i < n; i++) { const a = -1.2 + (i / (n - 1)) * 2.4; const g = glowSprite(i % 3 ? 0xffa040 : 0xffc070, 0.35 + (i % 2) * 0.2); g.position.set(Math.sin(a) * 4.2, 1.2 + (i % 3) * 0.6, -Math.cos(a) * 4.2); scene.add(g); }
}

// ============ SHOT 4 : Duryodhana close-up, crushes the goblet ============
function s4({ makeStage }) {
  const scene = makeStage({ shadowSize: 0.7, sunDir: [-1.4, 2.2, 2.2], sun: 1.6 });
  const rim = mood(scene, { key: [0xa8d0ff, 2.2], rim: [0xff9a40, 3.2], hemi: [0x506080, 0x120806, 0.4] });
  rim.position.set(2.5, 2.5, -3);
  scene.userData.key.shadow.mapSize.set(2048, 2048);
  scene.userData.key.target.position.set(0, 1.3, 0);
  scene.add(darken(court({ radius: 4.6 }))); lamps(scene);
  const warm = new THREE.PointLight(0xff8a30, 3, 5, 1.5); warm.position.set(-1.2, 1.6, -1.2); scene.add(warm);
  const st = seat(); scene.add(st);
  const d = makeDuryodhana(); scene.add(d.root);
  const gob = goblet(); gob.position.set(-0.088, -0.108, 0.056); gob.rotation.z = -Math.PI / 2; d.j.lWr.add(gob);
  const drops = splash(80, gob.wineMat, { speed: 0.9, up: 0.5, size: 0.005 }); scene.add(drops);
  const c = cam(30);
  const hd = d.head;
  return { scene, camera: c, update(lt) {
    const br = Math.sin(lt * 2.4) * 0.5 + 0.5;              // heavy breathing
    const turn = easeInOut(range(lt, 1.85, 2.3));
    d.setPose({ ...SIT,
      spine: [0.06, 0, 0], chest: [0.02 + br * 0.025, 0.08 * (1 - turn), 0],
      neck: [0.05 - 0.04 * turn, lerp(-0.18, 0, turn), 0], head: [lerp(0.04, -0.02, turn), lerp(-0.28, 0.02, turn), lerp(0.04, 0, turn)],
      rSh: [-0.35, 0, -0.18], rEl: [-1.1, 0, 0], lSh: [0, 0, 0.1], lEl: [-0.4, 0, 0] });
    // goblet arm: rises into frame, then crush
    const rise = easeInOut(range(lt, 1.7, 2.35));
    const ck = easeOut(range(lt, 2.45, 2.72));
    const trem = ck > 0 ? 0.0025 * Math.sin(lt * 60) * (1 - range(lt, 2.8, 3.4)) : 0;
    const tgt = V(lerp(0.22, 0.19, rise) + trem, lerp(1.05, 1.27, rise) + ck * 0.01, lerp(0.22, 0.25, rise));
    ikArm(d, 'l', tgt, V(0.55, 0.75, -0.1), V(-1, 0.1, 0.15));
    { // palm faces inward, thumb up, fingers forward: goblet stays upright
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0.25, 0, -0.97).normalize(), V(-0.97, 0, -0.25).normalize()));
      const pq = d.j.lEl.getWorldQuaternion(new THREE.Quaternion()); d.j.lWr.quaternion.copy(pq.invert().multiply(q));
    }
    d.hands.l.set({ curl: lerp(0.5, 0.92, ck), thumb: lerp(0.55, 0.9, ck), spread: 0.05 });
    d.hands.r.set({ curl: 0.85, thumb: 0.7 });
    gob.crush(ck);
    scene.updateMatrixWorld(true);
    const wp = gob.localToWorld(V(0, 0.11, 0)); drops.position.copy(wp); drops.update(lt - 2.5);
    // face
    const H = hd.st, v = env(lt, 'du', DU0);
    const ang = smooth(range(lt, 0.2, 1.6)) * 0.7 + 0.3 * ck;
    H.open = clamp(v * 0.62); H.browIn = 0.35 + ang * 0.65;
    H.smL = -0.15 - 0.25 * ang + (lt > 2.9 ? 0.0 : 0); H.smR = -0.1 - 0.15 * ang + 0.55 * smooth(range(lt, 2.95, 3.4));
    H.lidU = 1.17 + 0.17 * ang; H.lidL = 2.04 - 0.12 * ang;
    H.look = [lerp(-0.32, 0.0, easeInOut(range(lt, 1.75, 2.1))), lerp(0.0, 0.05, turn)];
    H.blink = blinkAt(lt, [0.32, 1.83]);
    hd.apply();
    // camera: slow push, kick on the crush
    const k = easeInOut(range(lt, 0, A)), s = shake(lt, 0.6), kick = Math.exp(-(((lt - 2.55) / 0.12) ** 2));
    const cp = [lerp(0.1, 0.08, k) + s[0] + kick * 0.004, lerp(1.32, 1.31, k) + s[1] - kick * 0.006, lerp(1.2, 0.98, k) + s[2] - kick * 0.02];
    place(c, cp, [0.1, 1.29, 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.33, 0.08)), aperture: 0.012, maxblur: 0.014 }, bloom: 0.55, exposure: 1.05 };
  } };
}

// ============ SHOT 5 : Shakuni steps out of the dark, hand on his shoulder ============
function s5({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.0, sunDir: [-2.0, 2.4, 1.6], sun: 0.9 });
  const rim = mood(scene, { key: [0x8aa8ff, 1.1], rim: [0xff8a40, 2.0], hemi: [0x403a60, 0x0a0404, 0.25] });
  rim.position.set(1.5, 2.5, -3);
  scene.userData.key.shadow.mapSize.set(2048, 2048);
  scene.add(darken(court({ radius: 4.2 }))); lamps(scene, 7);
  const st = seat(); st.rotation.y = 0.35; scene.add(st);
  const d = makeDuryodhana(); d.root.rotation.y = 0.35; scene.add(d.root);
  const gob = goblet(); gob.crush(1); gob.position.set(-0.088, -0.108, 0.056); gob.rotation.z = -Math.PI / 2; d.j.lWr.add(gob);
  const s = makeShakuni(); scene.add(s.root);
  // candle in the foreground + one beside them
  const cd = candle(); cd.position.set(0.62, 0.92, 0.55); scene.add(cd);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.1, 1.05, 16), GOLD); stand.position.set(0.62, 0.46, 0.55); stand.scale.y = 0.88; scene.add(stand);
  cd.light.distance = 3; cd.light.decay = 1.4;
  const fill = new THREE.PointLight(0xffa050, 0, 2.5, 1.5); scene.add(fill);
  const c = cam(30);
  const P0 = V(0.9, 0, -1.6), P1 = V(0.42, 0, -0.36);
  return { scene, camera: c, update(lt) {
    // Duryodhana: still seething, then turns toward his uncle
    const br = Math.sin(lt * 2.2 + 1) * 0.5 + 0.5;
    const notice = easeInOut(range(lt, 1.35, 1.7)), turn = easeInOut(range(lt, 2.0, 2.7));
    d.setPose({ ...SIT, spine: [0.08, 0, 0], chest: [0.03 + br * 0.02, 0, 0],
      neck: [0.12 - 0.08 * turn, 0.1 * turn, 0], head: [0.06 - 0.04 * turn, -0.15 + 0.4 * turn, -0.05 * turn],
      rSh: [-0.35, 0, -0.18], rEl: [-1.1, 0, 0], lSh: [-0.15, 0, 0.2], lEl: [-1.25, 0, 0], lWr: [0, 0, 0.3] });
    d.hands.l.set({ curl: 0.9, thumb: 0.85 }); d.hands.r.set({ curl: 0.85, thumb: 0.7 });
    const DH = d.head.st;
    DH.browIn = 1 - 0.45 * turn; DH.lidU = 1.3 - 0.12 * turn; DH.lidL = 1.94 + 0.08 * turn; DH.smL = -0.35 + 0.25 * turn; DH.smR = -0.2 + 0.15 * turn; DH.open = 0;
    DH.look = [lerp(-0.05, 0.35, notice) * (1 - turn) + 0.32 * turn, lerp(-0.12, -0.05, notice)];
    DH.blink = blinkAt(lt, [0.7, 1.62]); d.head.apply();
    // Shakuni: walk in, lean, hand on shoulder
    const w = easeInOut(range(lt, 0, 1.15));
    const pos = P0.clone().lerp(P1, w);
    const step = Math.sin(w * Math.PI * 4) * (1 - range(lt, 0.9, 1.15));
    s.root.position.set(pos.x, Math.abs(step) * 0.012, pos.z);
    s.root.rotation.y = lerp(-0.35, -0.75, w) + step * 0.03;
    const lean = easeInOut(range(lt, 1.0, 1.6));
    s.setPose({ spine: [0.08 + 0.12 * lean, 0, 0.03 * step], chest: [0.1 + 0.2 * lean, 0.1 * lean, 0], neck: [0.05 + 0.15 * lean, 0.15 * lean, 0], head: [0.05, 0.25 * lean, 0.12 * lean],
      lSh: [0.1 - 0.4 * lean, 0, 0.15], lEl: [-0.5 - 0.6 * lean, 0, 0], rSh: [0.1, 0, -0.12], rEl: [-0.3, 0, 0],
      lHip: [step * 0.25, 0, 0.04], rHip: [-step * 0.25, 0, -0.04] });
    const reach = easeInOut(range(lt, 0.85, 1.35));
    scene.updateMatrixWorld(true);
    const shp = d.j.lSh.localToWorld(V(0.0, 0.07, 0.03));
    const rest = s.j.rSh.localToWorld(V(0, -0.55, 0.12));
    const tgt = rest.clone().lerp(shp.clone().add(V(0, 0.06, 0)), reach);
    ikArm(s, 'r', tgt, s.root.localToWorld(V(-0.6, 1.1, -0.2)), V(0, -1, 0.2));
    s.j.rWr.rotation.set(0.3 * reach, 0, -0.2 * reach);
    const sq = smooth(range(lt, 2.2, 2.45)) * (1 - smooth(range(lt, 2.7, 3.0)));
    s.hands.r.set({ curl: 0.25 + 0.25 * reach + 0.2 * sq, thumb: 0.3, spread: 0.15 });
    s.hands.l.set({ curl: 0.45, thumb: 0.4 });
    const SH = s.head.st, v = env(lt, 'sk', SK0 - A);
    SH.open = clamp(v * 0.55); SH.browIn = 0.15; SH.browUp = [0.9 * smooth(range(lt, 1.2, 1.6)), 0.1];
    SH.lidU = 1.32; SH.lidL = 1.95;
    SH.smL = 0.1 + 0.15 * lean + 0.45 * smooth(range(lt, 2.75, 3.1)); SH.smR = 0.35 * lean;
    const lookCam = smooth(range(lt, 2.95, 3.2));
    SH.look = [lerp(lerp(0.0, 0.25, lean), -0.05, lookCam), lerp(-0.25 * lean, 0.02, lookCam)];
    SH.blink = blinkAt(lt, [0.45, 2.9]); s.head.apply();
    // light: Shakuni comes out of the dark into the candle
    const f = 1 + 0.12 * Math.sin(lt * 17) * Math.sin(lt * 5.3) + 0.05 * Math.sin(lt * 31);
    cd.light.intensity = 1.2 * f; cd.flame.scale.setScalar(0.12 * f);
    fill.position.set(pos.x + 0.3, 1.6, pos.z + 0.7); fill.intensity = 0.35 * w * f;
    // camera: slow push, slight arc
    const k = easeInOut(range(lt, 0, A)), sh = shake(lt, 0.5, 3);
    place(c, [lerp(0.62, 0.55, k) + sh[0], lerp(1.42, 1.44, k) + sh[1], lerp(2.0, 1.72, k) + sh[2]], [lerp(0.16, 0.17, k), lerp(1.42, 1.44, k), -0.12]);
    const sHead = s.j.head.getWorldPosition(V(0, 0, 0)), dHead = d.j.head.getWorldPosition(V(0, 0, 0));
    const fp = dHead.clone().lerp(sHead, smooth(range(lt, 1.3, 1.7)) * 0.6);
    return { dof: { focus: c.position.distanceTo(fp), aperture: 0.01, maxblur: 0.014 }, bloom: 0.7, exposure: 0.92 };
  } };
}

export const SHOTS = [
  { start: 0, end: A, build: s4 },
  { start: A, end: DURATION, build: s5 },
];

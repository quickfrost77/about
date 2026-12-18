import * as THREE from 'three';
import { mace, glowSprite, sparks, rippleOverlay } from './props.js';
import { kf, lerp, smooth, easeOut, easeIn, easeInOut, range, clamp, V, cam, place, shake } from './anim.js';
import { makeIndian, dice, board, coins, idol, silkFold, candle, court, throne, palace, sariRibbons, setSky, GOLD } from './maha.js';
import { WORDS } from './words.js';

export const DURATION = 52.0;
const ST = 15.8, SD = 1.6; // stakes: start, seconds per stake
const ITEMS = ['His gold', 'His kingdom', 'His brothers', 'Himself', 'Draupadi'];

// [start, text, end?]  — a leading '!' shows the caption in red
export const CAPTIONS = [
  [0.35, 'Indraprastha'], [2.0, 'The shining kingdom'], [3.15, 'of the Pandavas', 5.0],
  [5.81, 'Everything they have'], [7.15, 'will be mine', 9.4],
  [9.8, 'Leave it to me'], [10.94, 'nephew'], [12.54, 'The dice'], [13.22, 'obey only me', 15.6],
  ...ITEMS.flatMap((it, k) => [[ST + k * SD + 0.1, it], [ST + k * SD + 0.95, '!LOST', ST + (k + 1) * SD - 0.02]]),
  [24.11, 'You lose'], [24.88, 'again', 26.5],
  [27.0, 'If he lost'], [27.79, 'himself first'], [29.06, 'by what right'], [29.89, 'did he stake'], [30.59, 'me?', 32.0],
  [32.5, 'Krishna!', 34.4],
  [39.9, 'Duryodhana!'], [41.52, 'I will break'], [42.3, 'your thigh', 43.9], [44.08, 'This is my'], [44.9, '!vow!', 46.5],
];
export const FADES = [[46.72, 46.95, 47.0, 47.3]];
// [start, end, html] big title overlay
export const TITLES = [[47.5, 52.0, '<div class="t1">DHARMA YUDDHA</div><div class="t2">EPISODE 1</div><div class="t3">The Game of Dice</div>']];

// ---------- helpers ----------
function talk(t, line) {
  for (const [s, e, l] of WORDS) if (l === line && t >= s - 0.02 && t <= e + 0.03) return 0.3 + 0.45 * Math.abs(Math.sin((t - s) * 13));
  return 0;
}
const idle = (t, k = 1) => Math.sin(t * 1.6) * 0.012 * k;
const STAND = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07] };
const pose = (h, t, extra = {}) => { const p = { ...STAND, ...extra }; p.chest = [idle(t) + (extra.chest?.[0] || 0), extra.chest?.[1] || 0, extra.chest?.[2] || 0]; h.setPose(p); };
function mood(scene, { sky = null, hemi = [0xcfe4ff, 0x7f93ad, 0.75], key = [0xfff3e6, 2.3], rim = [0xdbe9ff, 1.2], ground = true } = {}) {
  if (sky) setSky(scene, ...sky);
  scene.traverse(o => {
    if (o.isHemisphereLight) { o.color.set(hemi[0]); o.groundColor.set(hemi[1]); o.intensity = hemi[2]; }
    if (o.isMesh && o.material?.isShadowMaterial) o.visible = ground;
  });
  scene.userData.key.color.set(key[0]); scene.userData.key.intensity = key[1];
  const r = scene.children.find(o => o.isDirectionalLight && o !== scene.userData.key); r.color.set(rim[0]); r.intensity = rim[1];
}
function hold(h, obj, side = 'r', pos = [0, -0.1, 0.02], rot = [0, 0, 0]) { obj.position.set(...pos); obj.rotation.set(...rot); h.j[side + 'Wr'].add(obj); return obj; }
const SKY_DUSK = [0x2a1a4a, 0xd0703a, 0xffc070, 0x6a3a20];
const SKY_COURT = [0x120604, 0x2a0e08, 0x4a1a0c, 0x1a0804];
const SKY_ENVY = [0x020a06, 0x0a2214, 0x1c4426, 0x06100a];
const SKY_BLOOD = [0x200404, 0x7a1008, 0xff5a20, 0x2a0804];

// cast (built once per shot)
const DURYO = { skin: 0xa86a45, top: 'bare', dhoti: 0x3a0a10, scarf: 0x1a1a1a, crown: true, gem: 'green', beard: 'goatee', sash: 0x101010 };
const SHAKUNI = { skin: 0xb07a55, top: 0x3a1450, dhoti: 0x2a0e3a, long: true, beard: 'long', beardColor: 0x6a6460, hair: 0x5a5450, turban: 0x5a1a70 };
const DRAUPADI = { female: true, skin: 0xb57a55, top: 0xa00c24, dhoti: 0xc0102c };
const YUDHI = { skin: 0xb07050, top: 'bare', dhoti: 0xf0e2c0, scarf: 0xe0a020, crown: true };
const BHIMA = { skin: 0x9a5c38, top: 'bare', dhoti: 0xd08a1a, scarf: 0xb01010, crown: 'small', scale: 1.12 };
const BHISHMA = { skin: 0xc08a66, top: 0xf2eee4, dhoti: 0xf2eee4, long: true, beard: 'white', hair: 0xe8e4dc, crown: 'small' };
const DUSHA = { skin: 0xa86a45, top: 'bare', dhoti: 0x5a1010, scarf: 0x202020, crown: 'small', beard: 'goatee' };

// ============ 1: Indraprastha at dawn ============
function s1({ makeStage }) {
  const scene = makeStage({ shadowSize: 12, sunDir: [-6, 5, -8], sun: 2.0 });
  mood(scene, { sky: SKY_DUSK, hemi: [0xffd0a0, 0x6a4030, 0.9], key: [0xffb070, 2.4], rim: [0xffa060, 1.5] });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0xb08050, roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(30, 6), new THREE.MeshPhysicalMaterial({ color: 0x3a5a7a, roughness: 0.05, metalness: 0.2, clearcoat: 1 })); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.02, 8); scene.add(water);
  const p = palace(); scene.add(p);
  const sun = glowSprite(0xffb060, 14); sun.position.set(-4, 7, -30); scene.add(sun);
  const sun2 = glowSprite(0xfff0d0, 4); sun2.position.copy(sun.position); scene.add(sun2);
  const c = cam(40);
  return { scene, camera: c, update(t) {
    p.flag.rotation.y = Math.sin(t * 4) * 0.3;
    const k = easeInOut(range(t, 0, 5.6));
    place(c, [lerp(-3, 1.5, k), lerp(1.5, 2.6, k), lerp(34, 22, k)], [0, lerp(5.2, 4.2, k), 0]);
    return { bloom: 0.9, exposure: 1.05 };
  } };
}

// ============ 2: Duryodhana, green with envy ============
function s2({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [3, 5, 3], sun: 1.4 });
  mood(scene, { sky: SKY_ENVY, hemi: [0x40a060, 0x102010, 0.6], key: [0x9affb0, 1.6], rim: [0x40ff80, 2.2], ground: false });
  scene.add(court({ radius: 5 }));
  const d = makeIndian(DURYO); scene.add(d.root); d.root.position.set(0, 0, 0); d.root.rotation.y = 0.35;
  const m = hold(d, mace(), 'r', [0, -0.08, 0.02], [Math.PI + 0.5, 0, 0]);
  // the Pandavas far away, in warm light
  const glow = glowSprite(0xffc060, 5); glow.position.set(-1.6, 1.6, -6); scene.add(glow);
  const pandavas = [0, 1, 2, 3, 4].map(i => { const h = makeIndian({ ...YUDHI, crown: i === 0, dhoti: [0xf0e2c0, 0xd08a1a, 0xe0d0a0, 0xc0c0f0, 0xe0e0e0][i] }); h.root.position.set(-2.6 + i * 0.55, 0, -5.5); h.root.rotation.y = 0.3; scene.add(h.root); pose(h, i); return h; });
  const c = cam(30);
  return { scene, camera: c, update(lt, t) {
    pose(d, lt, { rSh: [-0.35, 0, -0.35], rEl: [-2.3, 0, 0], lSh: [0.1, 0, 0.25], lEl: [-0.4, 0, 0], neck: [0.05, -0.45, 0], head: [0.02, -0.15, 0] });
    d.setMouth(talk(t, 'du'));
    pandavas.forEach((h, i) => pose(h, lt + i));
    const k = easeInOut(range(lt, 0, 4));
    const s = shake(lt, 0.5);
    place(c, [lerp(0.75, 0.45, k) + s[0], lerp(1.62, 1.7, k) + s[1], lerp(2.3, 1.5, k)], [lerp(0.05, 0.0, k), lerp(1.55, 1.68, k), 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.68, 0.1)), aperture: 0.006, maxblur: 0.012 }, bloom: 0.6 };
  } };
}

// ============ 3: Shakuni and his dice, by candlelight ============
function s3({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [2, 4, 3], sun: 0.6 });
  mood(scene, { sky: SKY_COURT, hemi: [0x704030, 0x100404, 0.35], key: [0xffa060, 0.8], rim: [0xff8040, 1.6], ground: false });
  scene.add(court({ radius: 4.5 }));
  const sk = makeIndian(SHAKUNI); scene.add(sk.root); sk.root.rotation.y = -0.25;
  const dc = [dice(0), dice(2)]; dc.forEach((x, i) => hold(sk, x, 'r', [0.02 * i - 0.01, -0.14, 0.05 + 0.03 * i]));
  const cd = candle(); cd.position.set(0.35, 1.05, 0.55); scene.add(cd);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, 1.05, 16), GOLD); stand.position.set(0.35, 0.525, 0.55); scene.add(stand);
  const dg = glowSprite(0xffe0a0, 0.2); scene.add(dg);
  const c = cam(30);
  return { scene, camera: c, update(lt, t) {
    pose(sk, lt, { spine: [0.15, 0, 0], chest: [0.25, 0, 0], neck: [-0.2, 0, 0], head: [-0.1, 0.1, 0.05],
      rSh: [-1.0, 0.1, -0.15], rEl: [-1.0 - 0.15 * Math.sin(lt * 3), 0, 0], rWr: [0, 0, 0.4 + 0.3 * Math.sin(lt * 2.5)], lSh: [-0.2, 0, 0.2], lEl: [-0.6, 0, 0] });
    sk.setMouth(talk(t, 'sk'));
    dc.forEach((x, i) => { x.rotation.set(lt * (1.5 + i), lt * (2 + i), i); });
    const f = 1 + 0.15 * Math.sin(lt * 17) * Math.sin(lt * 5.3);
    cd.light.intensity = 2.5 * f; cd.flame.scale.setScalar(0.12 * f);
    scene.updateMatrixWorld(true);
    const dp = dc[0].getWorldPosition(V(0, 0, 0)); dg.position.copy(dp); dg.material.opacity = 0.5 * smooth(range(lt, 2.6, 3.4));
    // face, then rack to the dice on "The dice..."
    const k = easeInOut(range(lt, 2.7, 3.7));
    const face = V(0.02, 1.62, 0.12);
    const look = face.clone().lerp(dp, 0.45 * k);
    const s = shake(lt, 0.4);
    place(c, [lerp(-0.55, -0.45, k) + s[0], lerp(1.62, 1.55, k) + s[1], lerp(1.25, 1.5, k) - lt * 0.02], [look.x, look.y, look.z]);
    return { dof: { focus: c.position.distanceTo(look), aperture: 0.014, maxblur: 0.016 }, bloom: 0.75, exposure: 1.1 };
  } };
}

// ============ 4: the stakes — dice fall five times ============
function s4({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.6, sunDir: [1, 6, 2], sun: 1.6 });
  mood(scene, { sky: SKY_COURT, hemi: [0x805030, 0x200804, 0.5], key: [0xffc080, 1.8], rim: [0xff6030, 1.0], ground: false });
  const b = board(1.6); scene.add(b);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x2a0c06 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; scene.add(floor);
  const stakes = [coins(46, 3), new THREE.Group(), new THREE.Group(), new THREE.Group(), silkFold()];
  // kingdom = a gold crown, brothers = four idols, himself = a big idol
  { const g = stakes[1]; const cr = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 24), GOLD); cr.position.y = 0.06; g.add(cr); const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 24), GOLD); bd.position.y = 0.02; g.add(bd); }
  for (let i = 0; i < 4; i++) { const x = idol(); x.position.set(-0.09 + i * 0.06, 0, 0); stakes[2].add(x); }
  { const x = idol(0xf0f0f0); x.scale.setScalar(1.6); stakes[3].add(x); }
  stakes.forEach(s => { s.position.set(-0.15, 0.05, 0.2); scene.add(s); });
  const dc = [dice(1), dice(3)]; dc.forEach(x => scene.add(x));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 64), new THREE.MeshBasicMaterial({ visible: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.052; scene.add(disc);
  const rp = rippleOverlay(disc);
  const sp = sparks(90, { speed: 0.9, spread: 1.4, gravity: -3, life: 0.6, size: 0.012, seed: 5, dir: V(0, 1, 0) }); scene.add(sp);
  const c = cam(36);
  return { scene, camera: c, update(lt) {
    const k = Math.min(4, Math.floor(lt / SD)), u = lt - k * SD;
    stakes.forEach((s, i) => {
      const gone = easeIn(range(u, 1.0, 1.45));
      s.visible = i === k; s.position.set(lerp(-0.15, 1.6, i === k ? gone : 0), 0.05, lerp(0.2, -0.3, i === k ? gone : 0));
      s.rotation.y = lt * 0.5;
    });
    // two dice thrown from the left, slow-motion bounce
    dc.forEach((x, i) => {
      const p = easeOut(range(u, 0, 0.85));
      const bounce = Math.abs(Math.sin(p * Math.PI * 3)) * (1 - p) * 0.25;
      x.position.set(lerp(-1.4, 0.15 + i * 0.12, p), 0.075 + bounce, lerp(-0.55, -0.15 + i * 0.16, p));
      x.rotation.set((1 - p) * (10 + i * 3) + (k + i) * 1.57, (1 - p) * 6 + i * 0.6, (1 - p) * 8);
    });
    const hit = u - 0.95;
    sp.position.set(-0.15, 0.06, 0.2); sp.update(hit);
    const U = rp.material.uniforms;
    U.uCenter.value.set(-0.15, -0.2, 0); U.uRadius.value = hit > 0 ? 0.05 + easeOut(range(hit, 0, 0.6)) * 0.9 : 0;
    U.uAmp.value = hit > 0 ? 1 - smooth(range(hit, 0.3, 0.65)) : 0; U.uTime.value = lt; U.uRings.value = 60; U.uSpot.value = 0.12; U.uSpotAmp.value = 0.6;
    const s = shake(lt, hit > 0 && hit < 0.3 ? 3 : 0.4, k);
    const zoom = easeInOut(range(lt, 0, 8)) * 0.35;
    place(c, [0.05 + s[0], lerp(1.55, 1.25, zoom) + s[1], lerp(1.15, 0.85, zoom)], [-0.05, 0.05, 0.0]);
    return { dof: { focus: c.position.distanceTo(V(-0.1, 0.05, 0.1)), aperture: 0.01, maxblur: 0.012 }, bloom: 0.7 };
  } };
}

// ============ 5: Shakuni grins ============
function s5({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-2, 4, 3], sun: 0.8 });
  mood(scene, { sky: SKY_COURT, hemi: [0x704030, 0x100404, 0.4], key: [0xffa060, 1.2], rim: [0xff5020, 2.0], ground: false });
  scene.add(court({ radius: 4.5 }));
  const sk = makeIndian(SHAKUNI); scene.add(sk.root); sk.root.rotation.y = 0.3;
  const dc = hold(sk, dice(1), 'l', [0, -0.13, 0.05]);
  const c = cam(28);
  return { scene, camera: c, update(lt, t) {
    pose(sk, lt, { spine: [0.1, 0, 0], chest: [0.15, 0, 0], neck: [-0.15, 0, 0], head: [-0.15, -0.2, 0.1], lSh: [-1.3, 0, 0.2], lEl: [-1.3, 0, 0], rSh: [0.1, 0, -0.2] });
    sk.setMouth(Math.max(talk(t, 'sk2'), 0.25 + 0.1 * Math.sin(lt * 9)));
    dc.rotation.set(lt * 3, lt * 2, 0);
    const k = easeInOut(range(lt, 0, 2.9));
    place(c, [lerp(0.25, 0.12, k), lerp(1.5, 1.58, k), lerp(1.05, 0.75, k)], [0.05, 1.62, 0.1]);
    return { dof: { focus: c.position.distanceTo(V(0.05, 1.62, 0.1)), aperture: 0.01, maxblur: 0.014 }, bloom: 0.6 };
  } };
}

// ============ 6: Draupadi's question to the court ============
function elders(scene) {
  const out = [];
  [[2.0, -1.2, -0.9], [2.6, -0.2, -1.2], [1.4, -2.0, -0.6]].forEach(([x, z, ry], i) => {
    const e = makeIndian(i === 0 ? BHISHMA : { ...BHISHMA, beard: 'long', beardColor: 0x8a8480, top: 0xe0c890, dhoti: 0xe0c890 });
    e.root.position.set(x, 0, z); e.root.rotation.y = ry; scene.add(e.root);
    const seat = throne(); seat.position.set(x, 0, z); seat.rotation.y = ry; seat.translateZ(-0.12); scene.add(seat);
    out.push(e);
  });
  return out;
}
const SEATED = (t, i) => ({ lHip: [-1.5, 0, 0.1], rHip: [-1.5, 0, -0.1], lKn: [1.5, 0, 0], rKn: [1.5, 0, 0], drop: -0.36, lSh: [-0.5, 0, 0.15], rSh: [-0.5, 0, -0.15], lEl: [-0.9, 0, 0], rEl: [-0.9, 0, 0], neck: [0.45, 0, 0], head: [0.25 + 0.03 * Math.sin(t + i), 0, 0], spine: [0.1, 0, 0] });
function s6({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [-2, 6, 4], sun: 1.6 });
  mood(scene, { sky: SKY_COURT, hemi: [0x906040, 0x201008, 0.55], key: [0xffc090, 1.9], rim: [0xff6040, 1.6], ground: false });
  scene.add(court({ radius: 4.8 }));
  const dr = makeIndian(DRAUPADI); scene.add(dr.root); dr.root.rotation.y = 0.55;
  const el = elders(scene);
  const c = cam(34);
  return { scene, camera: c, update(lt, t) {
    const pt = easeOut(range(lt, 0.6, 1.3));
    pose(dr, lt, { rSh: [lerp(0.05, -1.45, pt), 0, lerp(-0.16, -0.1, pt)], rEl: [lerp(-0.25, -0.1, pt), 0, 0], lSh: [0.05, 0, 0.2], lEl: [-0.5, 0, 0], neck: [-0.05, -0.2, 0], head: [-0.08, -0.1, 0] });
    dr.setMouth(talk(t, 'dr'));
    el.forEach((e, i) => e.setPose(SEATED(lt, i)));
    const k = easeInOut(range(lt, 0, 5.6));
    place(c, [lerp(-1.2, -0.75, k), lerp(1.5, 1.62, k), lerp(3.6, 1.9, k)], [lerp(0.4, 0.05, k), lerp(1.2, 1.55, k), 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.55, 0)), aperture: 0.004, maxblur: 0.01 }, bloom: 0.6 };
  } };
}

// ============ 7: "Krishna!" — the endless sari ============
function s7({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [0, 8, 2], sun: 1.4 });
  mood(scene, { sky: SKY_COURT, hemi: [0xffd0a0, 0x402010, 0.45], key: [0xfff0c0, 1.6], rim: [0xffc060, 1.6], ground: false });
  scene.add(court({ radius: 4.8 }));
  const dr = makeIndian(DRAUPADI); scene.add(dr.root);
  const du = makeIndian(DUSHA); du.root.position.set(1.15, 0, 0.35); du.root.rotation.y = -1.6; scene.add(du.root);
  const rib = sariRibbons(); scene.add(rib);
  const light = glowSprite(0xfff0c0, 0.1); light.position.set(0, 4.2, 0); scene.add(light);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, 5, 40, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.y = 2.5; scene.add(beam);
  const hold1 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V(0, 0, 0), V(1, 0, 0)), 4, 0.03, 6), new THREE.MeshStandardMaterial({ color: 0xc0102c })); scene.add(hold1);
  const pt = new THREE.PointLight(0xffe0a0, 0, 8); pt.position.set(0, 3, 0.5); scene.add(pt);
  const c = cam(36);
  return { scene, camera: c, update(lt, t) {
    const g = smooth(range(lt, 0.4, 2.2));
    pose(dr, lt, { lSh: [-2.75, 0, -0.32], rSh: [-2.75, 0, 0.32], lEl: [-0.55, 0, 0], rEl: [-0.55, 0, 0], neck: [-0.35 * g, 0, 0], head: [-0.15 * g, 0, 0] });
    dr.setMouth(talk(t, 'dr2'));
    const fall = easeIn(range(lt, 4.6, 5.6));
    pose(du, lt, { chest: [lerp(-0.35, -0.6, fall), 0, 0], lSh: [-1.35, 0, -0.05], rSh: [-1.35, 0, 0.05], lEl: [-0.2, 0, 0], rEl: [-0.2, 0, 0],
      lHip: [lerp(-0.4, -1.5, fall), 0, 0.05], rHip: [lerp(0.25, -1.4, fall), 0, -0.05], lKn: [lerp(0.5, 0.3, fall), 0, 0], rKn: [lerp(0.2, 0.3, fall), 0, 0], drop: lerp(-0.08, -0.62, fall), neck: [-0.2, 0, 0] });
    du.setMouth(0.3 + 0.4 * fall);
    rib.visible = lt > 1.1; if (rib.visible) rib.rebuild(lt, smooth(range(lt, 1.1, 6.5)));
    // the end of the sari, held by Dushasana
    scene.updateMatrixWorld(true);
    const hand = du.j.lWr.getWorldPosition(V(0, 0, 0));
    const from = V(0.18, 1.15, 0.12);
    hold1.geometry.dispose(); hold1.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, from.clone().lerp(hand, 0.5).add(V(0, -0.15, 0)), hand), 20, 0.03, 6);
    hold1.visible = fall < 0.6;
    light.scale.setScalar(0.1 + 4 * g); beam.material.opacity = 0.12 * g; pt.intensity = 3 * g;
    const ang = lerp(-0.25, 0.55, easeInOut(range(lt, 0, 7.3)));
    const R = lerp(4.6, 5.6, easeInOut(range(lt, 0, 7.3)));
    place(c, [Math.sin(ang) * R, lerp(1.3, 1.8, range(lt, 0, 7.3)), Math.cos(ang) * R], [0.3, lerp(1.35, 1.75, range(lt, 1, 7)), 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.4, 0)), aperture: 0.002, maxblur: 0.008 }, bloom: 0.45 + 0.4 * g, exposure: 0.85 };
  } };
}

// ============ 8: Bhima's vow ============
function s8({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [-4, 3, -5], sun: 1.8 });
  mood(scene, { sky: SKY_BLOOD, hemi: [0xff8060, 0x200804, 0.55], key: [0xff7040, 2.2], rim: [0xff4020, 2.4] });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ color: 0x3a1408, roughness: 0.95 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshBasicMaterial({ visible: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.01; scene.add(disc);
  const rp = rippleOverlay(disc);
  const sun = glowSprite(0xff5020, 16); sun.position.set(4, 4, -30); scene.add(sun);
  const bh = makeIndian(BHIMA); scene.add(bh.root); bh.root.rotation.y = 0.2;
  const m = mace(); m.scale.setScalar(1.35); hold(bh, m, 'r', [0, -0.08, 0.02], [Math.PI, 0, 0]);
  const sp = sparks(160, { speed: 2.2, spread: 1.6, gravity: -6, life: 0.9, size: 0.03, seed: 11, dir: V(0, 1, 0.3), color: [1, 0.5, 0.15] }); scene.add(sp);
  const dust = glowSprite(0xff9a60, 0.1); scene.add(dust);
  const HIT = 44.95 - 39.6;
  const c = cam(38);
  return { scene, camera: c, update(lt, t) {
    const up = easeOut(range(lt, 0.2, 1.4)), slam = easeIn(range(lt, HIT - 0.35, HIT));
    const armX = lerp(lerp(0.05, -2.9, up), -1.0, slam);
    pose(bh, lt, { rSh: [armX, 0, lerp(-0.16, 0.1, up)], lSh: [armX, 0, lerp(0.16, -0.1, up)], rEl: [-0.35, 0, 0], lEl: [-0.35, 0, 0],
      chest: [lerp(-0.15 * up, 0.45, slam), 0, 0], spine: [0.15 * slam, 0, 0], neck: [lerp(-0.2 * up, -0.35, slam), 0, 0],
      lHip: [-0.4 * slam, 0, 0.15], rHip: [0.2 * slam, 0, -0.15], lKn: [0.5 * slam, 0, 0], drop: -0.15 * slam });
    bh.setMouth(talk(t, 'bh'));
    scene.updateMatrixWorld(true);
    const hp = m.head.getWorldPosition(V(0, 0, 0)); hp.y = 0.02;
    const it = lt - HIT;
    sp.position.copy(hp); sp.update(it);
    dust.position.copy(hp).add(V(0, 0.2, 0)); dust.scale.setScalar(it > 0 ? 0.5 + it * 4 : 0.01); dust.material.opacity = it > 0 ? Math.max(0, 0.9 - it * 0.8) : 0;
    const U = rp.material.uniforms; U.uCenter.value.set(hp.x, -hp.z, 0);
    U.uRadius.value = it > 0 ? 0.1 + easeOut(range(it, 0, 1.4)) * 2.8 : 0; U.uAmp.value = it > 0 ? 1 - smooth(range(it, 0.8, 1.6)) : 0;
    U.uTime.value = lt; U.uRings.value = 22; U.uSpot.value = 0.35; U.uSpotAmp.value = 0.9;
    const s = shake(lt, it > 0 && it < 0.6 ? 6 * (1 - it / 0.6) : 0.6, 3);
    const k = easeInOut(range(lt, 0, HIT));
    place(c, [lerp(1.9, 1.3, k) + s[0], lerp(0.9, 1.0, k) + s[1], lerp(5.6, 4.6, k)], [0.2, lerp(1.55, 1.25, k), 0.3]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.3, 0)), aperture: 0.002, maxblur: 0.008 }, bloom: it > 0 ? 0.9 : 0.6 };
  } };
}

// ============ 9: title — two dice land in gold light ============
function s9({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.2, sunDir: [-1, 5, 2], sun: 2.0 });
  mood(scene, { sky: [0x0a0402, 0x2a1004, 0x5a2a08, 0x0a0402], hemi: [0xffc080, 0x200804, 0.5], key: [0xffd090, 2.2], rim: [0xffa040, 1.8], ground: false });
  scene.add(board(1.6));
  const dc = [dice(0), dice(2)]; dc.forEach(x => scene.add(x));
  const g = glowSprite(0xffa040, 3); g.position.set(0, 0.6, -1.5); scene.add(g);
  const sp = sparks(80, { speed: 0.5, spread: 1.5, gravity: -1, life: 1.2, size: 0.01, seed: 2, dir: V(0, 1, 0) }); sp.position.set(0, 0.06, 0); scene.add(sp);
  const c = cam(34);
  return { scene, camera: c, update(lt) {
    dc.forEach((x, i) => {
      const p = easeOut(range(lt, 0.1 + i * 0.25, 1.4 + i * 0.25));
      const bounce = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p) * 0.2;
      x.position.set(-0.12 + i * 0.24, lerp(0.9, 0.075, p) + bounce, 0.05 - i * 0.1);
      x.rotation.set((1 - p) * 9 + i, 0.4 + i * 0.8 + (1 - p) * 4, (1 - p) * 6);
    });
    sp.update(lt - 1.0);
    const k = easeInOut(range(lt, 0, 5));
    place(c, [lerp(0.4, 0.1, k), lerp(0.35, 0.5, k), lerp(1.4, 1.1, k)], [0, 0.15, 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 0.08, 0)), aperture: 0.01, maxblur: 0.012 }, bloom: 0.8 };
  } };
}

export const SHOTS = [
  { start: 0.0, end: 5.6, build: s1 }, { start: 5.6, end: 9.6, build: s2 }, { start: 9.6, end: ST, build: s3 },
  { start: ST, end: ST + 5 * SD, build: s4 }, { start: ST + 5 * SD, end: 26.7, build: s5 }, { start: 26.7, end: 32.3, build: s6 },
  { start: 32.3, end: 39.6, build: s7 }, { start: 39.6, end: 47.0, build: s8 }, { start: 47.0, end: DURATION, build: s9 },
];

// Ep 1 storyboard: one 3D key frame per shot (15 shots, 1 s each on the timeline; still rendered at i + 0.6).
import * as THREE from 'three';
import { glowSprite, sparks, mace } from './props.js';
import { lerp, V, cam, place, ikArm } from './anim.js';
import { court, candle, setSky, palace, dice, board, coins, sariRibbons } from './maha.js';
import { makeDuryodhana, makeShakuni, makeRoyal, makeSage, makeDraupadi, GOLD, RUBY, EMERALD, PEARL, brocadeMat, strip } from './hero.js';
import { mood, seat, darken, lamps, SIT, s4, s5 } from './shots.js';

export const DURATION = 15;
const cap = (i, text) => [i - 1, text, i];
export const CAPTIONS = [
  cap(1, 'One roll…'), cap(2, 'Indraprastha'), cap(4, 'will be mine'), cap(5, 'nephew'), cap(6, 'obey only me'),
  cap(8, '!LOST'), cap(9, 'You lose… again'), cap(10, 'by what right?'), cap(12, 'Krishna!'), cap(14, 'This is my vow!'),
];
export const FADES = [];
export const TITLES = [[14, 15, '<div class="t1">DHARMA YUDDHA</div><div class="t2">EPISODE 1</div><div class="t3">The Game of Dice</div>']];

// ---------- cast ----------
const CAST = {
  yudhi: () => makeRoyal({ skin: 0x8a5a3a, armour: ['#efe4c8', '#b08a3a', 'lotus', 0.5], dhoti: 0xf0e6cc, sash: 0xd07010, crown: 'mukut', gem: PEARL, beard: 'short', moustache: 'curl', tilak: 0xd06010, seed: 21 }),
  bhima: () => makeRoyal({ skin: 0x6e4024, armour: ['#2a1206', '#e09038', 'paisley', 0.85], dhoti: 0xd07a18, sash: 0xa00c18, crown: 'band', gem: RUBY, beard: 'short', moustache: 'curl', jaw: 0.1, chin: 1.35, bulk: 1.25, scale: 1.1, seed: 22 }),
  arjuna: () => makeRoyal({ skin: 0x6a4630, armour: ['#0c1a40', '#d0a850', 'paisley', 0.8], dhoti: 0xe8d8a8, sash: 0x2050b0, crown: 'mukut', gem: EMERALD, moustache: 'curl', seed: 23 }),
  nakula: () => makeRoyal({ skin: 0x8a5a3a, armour: ['#0c3a2c', '#d8c070', 'lotus', 0.7], dhoti: 0xe0e8d8, sash: 0x10806a, crown: 'band', gem: EMERALD, seed: 24 }),
  sahadeva: () => makeRoyal({ skin: 0x845436, armour: ['#3a3a48', '#e0d0a0', 'lotus', 0.85], dhoti: 0xe8e0d0, sash: 0x6a50a0, crown: 'band', gem: PEARL, seed: 25 }),
  dusha: () => makeRoyal({ skin: 0x80492e, armour: ['#0a0a0c', '#b0b0c0', 'paisley', 0.95], dhoti: 0x4a0a0e, sash: 0x5a0a10, cape: 0x200406, crown: 'mukut', crownH: 0.5, gem: RUBY, beard: 'short', moustache: 'droop', jaw: 0.12, chin: 1.3, seed: 26 }),
  bhishma: () => makeSage({ skin: 0x9a6a4a, hair: 0xe8e4dc, robe: ['#ece8de', '#c8a050'], shawl: ['#e8d8b0', '#b08a3a'], head: 'crown', gem: PEARL, hollow: 0.35 }),
  drona: () => makeSage({ skin: 0x8a5a3a, hair: 0x9a948c, brow: 0xa8a298, robe: ['#b0581a', '#e8c060'], shawl: ['#7a2a0a', '#e8c060'], head: 'topknot', tilak: 0xe0e0d8, hollow: 0.5 }),
};
const STAND = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07] };
const SITP = (x = {}) => ({ ...SIT, rSh: [-0.35, 0, -0.18], rEl: [-1.1, 0, 0], lSh: [-0.35, 0, 0.18], lEl: [-1.1, 0, 0], spine: [0.04, 0, 0], ...x });
function face(h, s) { const st = h.head.st; Object.assign(st, { open: 0, smL: 0, smR: 0, look: [0, 0], lidU: 1.15, lidL: 2.05, blink: 0, browIn: 0, browUp: [0, 0] }, s); h.head.apply(); }
function put(h, scene, x, y, z, ry = 0) { h.root.position.set(x, y, z); h.root.rotation.y = ry; scene.add(h.root); return h; }
function sitOn(h, scene, x, z, ry = 0, y = 0) { const st = seat(); st.position.set(x, y, z); st.rotation.y = ry; scene.add(st); return put(h, scene, x, y, z, ry); }
const W = (h, side, local) => h.j[side + 'Wr'].localToWorld(local.clone());
function hall(scene, { radius = 4.4, lampN = 9 } = {}) { scene.add(darken(court({ radius }))); lamps(scene, lampN); }
function beam(scene, x, z, op = 0.12) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.3, 5, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  b.position.set(x, 2.5, z); scene.add(b); return b;
}
function cloth(pts, r, color) { return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 8), new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xffd0a0) })); }
const wrap = (fn, lt, gt = null) => (a) => { const b = fn(a); const u = b.update; b.update = () => u(lt, gt ?? lt); return b; };

// ============ 1: HOOK — two dice hang in gold light, Shakuni's eyes behind ============
function k1({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.5, sunDir: [-1, 4, 2], sun: 1.2 });
  mood(scene, { key: [0xffc070, 2.2], rim: [0xffa040, 3.0], hemi: [0x805030, 0x100404, 0.4] });
  hall(scene, { radius: 4 });
  const sk = put(makeShakuni(), scene, 0.12, 0, -0.75, -0.1);
  sk.setPose({ ...STAND, chest: [0.12, 0, 0], neck: [0.05, 0, 0], head: [0.06, 0, 0], rSh: [-1.0, 0, -0.1], rEl: [-1.2, 0, 0] });
  sk.hands.r.set({ curl: 0.2, thumb: 0.3, spread: 0.25 });
  face(sk, { lidU: 1.36, smL: 0.35, smR: 0.1, browUp: [0.3, 0.7], look: [0, -0.15] });
  const d1 = dice(0), d2 = dice(2); scene.add(d1, d2);
  d1.position.set(-0.04, 1.2, 0.3); d1.rotation.set(0.7, 0.5, 0.8);
  d2.position.set(0.08, 1.14, 0.36); d2.rotation.set(1.3, -0.6, 0.25);
  const g = glowSprite(0xffb050, 0.45); g.position.set(0.02, 1.18, 0.2); scene.add(g);
  const dust = sparks(120, { speed: 0.45, spread: 2, gravity: 0.2, life: 2.5, size: 0.008, seed: 4, dir: V(0, 1, 0) }); dust.position.set(0.02, 1.15, 0.3); scene.add(dust); dust.update(0.9);
  const c = cam(30);
  return { scene, camera: c, update() {
    place(c, [0.04, 1.32, 1.55], [0.06, 1.38, 0.0]);
    return { dof: { focus: c.position.distanceTo(V(0.02, 1.17, 0.33)), aperture: 0.012, maxblur: 0.012 }, bloom: 0.8, exposure: 0.8 };
  } };
}

// ============ 2: Indraprastha at dawn ============
function k2({ makeStage }) {
  const scene = makeStage({ shadowSize: 14, sunDir: [-6, 5, -8], sun: 2.0 });
  mood(scene, { sky: [0x2a1a4a, 0xd0703a, 0xffc070, 0x6a3a20], hemi: [0xffd0a0, 0x6a4030, 0.9], key: [0xffb070, 2.4], rim: [0xffa060, 1.5], ground: true });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x8a7a48, roughness: 0.9 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 7), new THREE.MeshPhysicalMaterial({ color: 0x4a6a8a, roughness: 0.04, metalness: 0.3, clearcoat: 1 })); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.03, 9); scene.add(water);
  const p = palace(); scene.add(p);
  const marble = new THREE.MeshStandardMaterial({ color: 0xf0e4cc, roughness: 0.55 });
  const r = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 40; i++) { // town around the palace
    const x = (r() - 0.5) * 44, z = -6 - r() * 18; if (Math.abs(x) < 8 && z > -9) continue;
    const w = 1 + r() * 2, h = 0.8 + r() * 2.4;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), marble); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
    if (r() < 0.5) { const d = new THREE.Mesh(new THREE.SphereGeometry(w * 0.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), r() < 0.4 ? GOLD : marble); d.position.set(x, h, z); d.scale.y = 1.2; scene.add(d); }
  }
  const leaf = new THREE.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.8 }), bark = new THREE.MeshStandardMaterial({ color: 0x4a3020 });
  for (let i = 0; i < 26; i++) { // trees along the river bank
    const x = -22 + i * 1.7 + r(), z = 4.8 + r() * 1.2; if (Math.abs(x) < 1.5) continue;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.2, 8), bark); t.position.set(x, 0.6, z); scene.add(t);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 + r() * 0.3, 1), leaf); c.position.set(x, 1.5, z); c.castShadow = true; scene.add(c);
  }
  const birdM = new THREE.MeshBasicMaterial({ color: 0x1a1010 });
  for (let i = 0; i < 9; i++) { const b = new THREE.Group(); for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.03, 0.08), birdM); w.position.x = s * 0.15; w.rotation.z = s * 0.35; b.add(w); } b.position.set(-3 + i * 0.7 + r(), 7 + r() * 1.5, 14 - r() * 4); b.scale.setScalar(0.8 + r() * 0.5); scene.add(b); }
  const sun = glowSprite(0xffb060, 14); sun.position.set(-4, 7, -30); scene.add(sun);
  const sun2 = glowSprite(0xfff0d0, 4); sun2.position.copy(sun.position); scene.add(sun2);
  const c = cam(40);
  return { scene, camera: c, update() { place(c, [-0.8, 2.2, 27], [0, 4.6, 0]); return { bloom: 0.9, exposure: 1.05 }; } };
}

// ============ 3: the Pandavas laugh on their thrones; Duryodhana walks in ============
function k3({ makeStage }) {
  const scene = makeStage({ shadowSize: 3.5, sunDir: [1, 6, 4], sun: 2.2 });
  mood(scene, { key: [0xffe0b0, 2.4], rim: [0xffb060, 2.0], hemi: [0xffd0a0, 0x301810, 0.7] });
  hall(scene, { radius: 4.6, lampN: 11 });
  const dais = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.22, 1.6), new THREE.MeshPhysicalMaterial({ color: 0xe8dcc4, roughness: 0.4, clearcoat: 0.5 })); dais.position.set(0, 0.11, -2.0); dais.receiveShadow = true; scene.add(dais);
  const ids = ['nakula', 'bhima', 'yudhi', 'arjuna', 'sahadeva'], X = [-1.36, -0.68, 0, 0.68, 1.36];
  const P = ids.map((id, i) => sitOn(CAST[id](), scene, X[i], -2.0, -X[i] * 0.12, 0.22));
  P.forEach((h, i) => {
    const toward = i < 2 ? 0.35 : i > 2 ? -0.35 : 0;
    h.setPose(SITP({ chest: [-0.06, toward * 0.4, 0], neck: [-0.06, toward * 0.5, 0], head: [-0.1, toward * 0.4, 0.04 * (i - 2)], rSh: [-0.5, 0, -0.25], rEl: [-1.3, 0, 0] }));
    face(h, { open: i === 1 ? 0.75 : 0.35 + 0.1 * (i % 2), smL: 0.85, smR: 0.85, lidU: 1.3, lidL: 1.9, browUp: [0.3, 0.3], look: [toward * 0.6, 0.05] });
    h.hands.l.set({ curl: 0.4 }); h.hands.r.set({ curl: 0.4 });
  });
  const du = put(makeDuryodhana(), scene, -0.42, 0, 2.2, Math.PI - 0.25);
  du.setPose({ ...STAND, lHip: [-0.25, 0, 0.07], rHip: [0.2, 0, -0.07], lKn: [0.3, 0, 0], rSh: [0.15, 0, -0.18], lSh: [-0.12, 0, 0.18], rEl: [-0.4, 0, 0], lEl: [-0.3, 0, 0] });
  du.hands.l.set({ curl: 0.9, thumb: 0.8 }); du.hands.r.set({ curl: 0.9, thumb: 0.8 });
  beam(scene, 0, -2.0, 0.06);
  const c = cam(40);
  return { scene, camera: c, update() {
    place(c, [0.3, 1.85, 4.6], [-0.05, 1.15, -1.9]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.3, -1.9)), aperture: 0.006, maxblur: 0.012 }, bloom: 0.7, exposure: 1.05 };
  } };
}

// ============ 6: Shakuni — "The dice obey only me" ============
function k6({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.2, sunDir: [-1.5, 2.5, 2], sun: 0.8 });
  const rim = mood(scene, { key: [0x8aa8ff, 1.0], rim: [0xff8a40, 2.6], hemi: [0x403a60, 0x0a0404, 0.25] }); rim.position.set(2, 2.5, -3);
  hall(scene, { radius: 4.2, lampN: 7 });
  const sk = put(makeShakuni(), scene, 0, 0, 0, 0.15);
  sk.setPose({ ...STAND, spine: [0.08, 0, 0], chest: [0.14, 0, 0], neck: [0.12, 0, 0], head: [0.1, -0.05, 0.06] });
  scene.updateMatrixWorld(true);
  ikArm(sk, 'r', V(0.0, 1.3, 0.33), V(-0.6, 0.9, -0.2), V(0, 1, 0.1));
  sk.hands.r.set({ curl: 0.3, thumb: 0.25, spread: 0.25 });
  sk.setPose && null;
  face(sk, { lidU: 1.3, lidL: 1.95, smL: 0.55, smR: 0.15, browUp: [0.1, 0.8], browIn: 0.1, look: [0.02, -0.4] });
  scene.updateMatrixWorld(true);
  const pp = W(sk, 'r', V(0, -0.055, 0.035));
  const d1 = dice(1), d2 = dice(3); scene.add(d1, d2);
  d1.position.copy(pp).add(V(-0.03, 0.035, 0.01)); d1.rotation.set(0, 0.5, 0);
  d2.position.copy(pp).add(V(0.035, 0.04, 0.03)); d2.rotation.set(0.3, -0.7, 0.2);
  const g = glowSprite(0xffd890, 0.25); g.position.copy(pp).add(V(0, 0.05, 0.02)); scene.add(g);
  const cd = candle(); cd.position.set(0.32, 1.0, 0.5); scene.add(cd); cd.light.intensity = 0.6;
  const c = cam(30);
  return { scene, camera: c, update() {
    place(c, [0.1, 1.5, 1.25], [0.0, 1.48, 0.05]);
    return { dof: { focus: c.position.distanceTo(pp), aperture: 0.018, maxblur: 0.012 }, bloom: 0.75, exposure: 1.05 };
  } };
}

// ============ 7: top-down — the game begins ============
function k7({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [0.5, 6, 1], sun: 2.0 });
  mood(scene, { key: [0xffd090, 2.2], rim: [0xff8040, 1.4], hemi: [0x907050, 0x201008, 0.55] });
  hall(scene, { radius: 4.0 });
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.42, 1.0), GOLD); table.position.y = 0.21; scene.add(table);
  const b = board(0.92); b.position.y = 0.42; scene.add(b);
  const d1 = dice(0), d2 = dice(2); scene.add(d1, d2); d1.position.set(-0.08, 0.47, 0.02); d1.rotation.y = 0.6; d2.position.set(0.1, 0.47, -0.06); d2.rotation.y = -0.4;
  const sk = sitOn(makeShakuni(), scene, 0, -0.95, 0);
  const yu = sitOn(CAST.yudhi(), scene, 0, 0.95, Math.PI);
  for (const h of [sk, yu]) h.setPose(SITP({ chest: [0.25, 0, 0], neck: [0.25, 0, 0], head: [0.2, 0, 0], rSh: [-1.0, 0, -0.15], rEl: [-0.7, 0, 0], lSh: [-0.9, 0, 0.15], lEl: [-0.8, 0, 0] }));
  face(sk, { smL: 0.5, lidU: 1.35, look: [0, -0.4] }); face(yu, { lidU: 1.25, look: [0, -0.4] });
  const du = put(makeDuryodhana(), scene, 0.55, 0, -1.65, 0.1); du.setPose({ ...STAND, rSh: [0.1, 0, -0.35], lSh: [0.1, 0, 0.35], rEl: [-1.9, 0, 0], lEl: [-1.9, 0, 0] });
  const bh = put(CAST.bhima(), scene, -0.55, 0, 1.7, Math.PI); bh.setPose(STAND);
  const ar = put(CAST.arjuna(), scene, 0.55, 0, 1.75, Math.PI); ar.setPose(STAND);
  const bs = sitOn(CAST.bhishma(), scene, -1.75, -0.6, 1.25); bs.setPose(SITP());
  const dr = sitOn(CAST.drona(), scene, 1.75, -0.4, -1.25); dr.setPose(SITP());
  const c = cam(40);
  return { scene, camera: c, update() {
    place(c, [0.0, 4.6, 0.6], [0, 0.4, 0.05]);
    return { bloom: 0.55, exposure: 1.0 };
  } };
}

// ============ 8: the stakes — dice land, the stake slides away, LOST ============
function k8({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.6, sunDir: [-1, 4, 3], sun: 1.6 });
  mood(scene, { key: [0xffc080, 1.8], rim: [0xff5030, 2.2], hemi: [0x704030, 0x100404, 0.4] });
  hall(scene, { radius: 4.2, lampN: 7 });
  const yu = sitOn(CAST.yudhi(), scene, 0, 0, 0);
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.8), GOLD); table.position.set(0, 0.25, 0.75); scene.add(table);
  const b = board(0.92); b.position.set(0, 0.5, 0.75); scene.add(b);
  const d1 = dice(2), d2 = dice(0); scene.add(d1, d2); d1.position.set(-0.12, 0.55, 0.85); d1.rotation.y = 0.9; d2.position.set(0.05, 0.55, 0.95); d2.rotation.y = -0.3;
  const cn = coins(46, 3); cn.position.set(0.32, 0.52, 0.7); scene.add(cn);
  yu.setPose(SITP({ spine: [0.08, 0, 0], chest: [0.06, 0, 0], neck: [0.08, 0, 0], head: [0.1, 0.05, -0.06], rSh: [-0.9, 0, -0.12], rEl: [-0.5, 0, 0], lSh: [-0.9, 0, 0.12], lEl: [-0.5, 0, 0] }));
  yu.hands.l.set({ curl: 0.25 }); yu.hands.r.set({ curl: 0.25 });
  face(yu, { browIn: -0.7, browUp: [0.9, 0.9], lidU: 1.42, lidL: 1.98, smL: -0.45, smR: -0.45, open: 0.12, look: [0.05, -0.5] });
  const red = new THREE.PointLight(0xff2010, 0.8, 3, 1.5); red.position.set(0.4, 0.9, 1.0); scene.add(red);
  const c = cam(32);
  return { scene, camera: c, update() {
    place(c, [0.1, 1.28, 1.6], [0.02, 1.25, 0.3]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.45, 0.1)), aperture: 0.01, maxblur: 0.012 }, bloom: 0.6, exposure: 1.0 };
  } };
}

// ============ 9: low angle — Shakuni throws his head back and laughs ============
function k9({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.5, sunDir: [-1, 1.2, 2.5], sun: 1.4 });
  const rim = mood(scene, { key: [0xffa060, 1.8], rim: [0xff3010, 3.2], hemi: [0x503040, 0x100404, 0.35], sky: [0x100204, 0x3a0808, 0x6a1408, 0x100204] }); rim.position.set(-2, 3, -3);
  hall(scene, { radius: 3.8, lampN: 9 });
  const sk = put(makeShakuni(), scene, 0, 0, 0, 0.2);
  sk.setPose({ ...STAND, spine: [-0.08, 0, 0], chest: [-0.12, 0, 0.04], neck: [-0.25, 0, 0], head: [-0.25, 0.12, 0.08], rSh: [-2.3, 0, -0.35], rEl: [-0.55, 0, 0], lSh: [0.15, 0, 0.75], lEl: [-0.6, 0, 0] });
  sk.hands.r.set({ curl: 0.75, thumb: 0.6 }); sk.hands.l.set({ curl: 0.2, spread: 0.3 });
  face(sk, { open: 0.95, smL: 0.9, smR: 0.9, lidU: 1.42, lidL: 1.85, browUp: [0.45, 0.6], look: [0, 0.2] });
  scene.updateMatrixWorld(true);
  const hp = W(sk, 'r', V(0, -0.07, 0.03));
  const d1 = dice(3); d1.position.copy(hp).add(V(0, 0.04, 0.03)); d1.rotation.set(0.2, 0.4, 1.2); scene.add(d1);
  const c = cam(38);
  return { scene, camera: c, update() {
    place(c, [0.3, 1.12, 0.95], [0.02, 1.62, 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.68, 0.05)), aperture: 0.006, maxblur: 0.012 }, bloom: 0.8, exposure: 1.0 };
  } };
}

// ============ 10: Draupadi questions the court; the elders look away ============
function k10({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [-2, 5, 4], sun: 1.9 });
  mood(scene, { key: [0xffc090, 2.0], rim: [0xff6040, 2.0], hemi: [0x906040, 0x201008, 0.5] });
  hall(scene, { radius: 4.6 });
  const dr = put(makeDraupadi(), scene, -0.15, 0, 0.35, 0.55);
  const bs = sitOn(CAST.bhishma(), scene, 0.75, -1.0, -0.55);
  const dn = sitOn(CAST.drona(), scene, -0.75, -1.25, 0.45);
  bs.setPose(SITP({ chest: [0.15, 0, 0], neck: [0.35, 0, 0], head: [0.25, 0.15, 0] })); face(bs, { lidU: 1.6, lidL: 1.9, browUp: [0.6, 0.6], browIn: -0.3, smL: -0.3, smR: -0.3, look: [0, -0.5] });
  dn.setPose(SITP({ neck: [0.1, 0.45, 0], head: [0.15, 0.35, 0] })); face(dn, { lidU: 1.45, browUp: [0.5, 0.5], browIn: -0.2, smL: -0.25, smR: -0.25, look: [0.4, -0.2] });
  dr.setPose({ ...STAND, chest: [-0.05, 0.1, 0], neck: [-0.05, 0.1, 0], head: [-0.08, 0.15, 0.04], lSh: [-0.6, 0, 0.1], lEl: [-1.7, 0, 0] });
  scene.updateMatrixWorld(true);
  const sh = dr.j.rSh.getWorldPosition(V(0, 0, 0));
  ikArm(dr, 'r', sh.clone().add(V(1.35, 1.5 - sh.y, -0.75).normalize().multiplyScalar(0.6)), sh.clone().add(V(0, -0.6, -0.2)), V(0, 0, 1));
  dr.hands.r.set({ fing: [0.0, 0.9, 0.95, 0.95], thumb: 0.8 }); dr.hands.l.set({ curl: 0.35 });
  face(dr, { open: 0.45, browIn: 0.55, browUp: [0.35, 0.35], lidU: 1.1, lidL: 2.0, smL: -0.2, smR: -0.2, look: [0.45, 0.05] });
  const c = cam(34);
  return { scene, camera: c, update() {
    place(c, [-0.35, 1.55, 3.4], [0.05, 1.25, -0.5]);
    return { dof: { focus: c.position.distanceTo(V(-0.2, 1.55, 0.2)), aperture: 0.004, maxblur: 0.01 }, bloom: 0.6, exposure: 1.0 };
  } };
}

// ============ 11: Dushasana grabs the end of her sari and pulls ============
function k11({ makeStage }) {
  const scene = makeStage({ shadowSize: 3, sunDir: [2, 4, 3], sun: 1.6 });
  const rim = mood(scene, { key: [0xffb080, 1.8], rim: [0xff3020, 3.0], hemi: [0x704030, 0x100404, 0.4] }); rim.position.set(-3, 3, -2);
  hall(scene, { radius: 4.4 });
  const dr = put(makeDraupadi(), scene, -0.32, 0, -0.05, 0.9);
  const du = put(CAST.dusha(), scene, 0.5, 0, 0.3, -1.35);
  dr.setPose({ ...STAND, spine: [0.05, -0.25, 0], chest: [0.1, -0.2, -0.05], neck: [0.05, 0.25, 0], head: [-0.05, 0.3, 0.06] });
  du.setPose({ ...STAND, spine: [-0.12, 0, 0], chest: [-0.12, 0.15, 0], neck: [0.12, -0.1, 0], head: [0.1, -0.1, 0], lHip: [-0.45, 0, 0.1], rHip: [0.35, 0, -0.1], lKn: [0.35, 0, 0], rKn: [0.1, 0, 0] });
  scene.updateMatrixWorld(true);
  const waist = dr.j.spine.localToWorld(V(0.12, -0.05, 0.14));
  const gr1 = V(0.2, 1.05, 0.38), gr2 = V(0.1, 1.02, 0.3);
  ikArm(du, 'l', gr1, V(0.95, 1.1, 0.9), V(-1, 0, 0)); ikArm(du, 'r', gr2, V(0.8, 1.0, -0.4), V(-1, 0, 0));
  du.hands.l.set({ curl: 0.85, thumb: 0.8 }); du.hands.r.set({ curl: 0.85, thumb: 0.8 });
  const chest = dr.j.chest.localToWorld(V(0.02, 0.18, 0.2));
  ikArm(dr, 'l', chest.clone().add(V(0.0, 0, 0.0)), dr.j.lSh.getWorldPosition(V(0, 0, 0)).add(V(0.3, -0.4, -0.3)), V(0, 0, 1));
  ikArm(dr, 'r', waist.clone().add(V(0.02, 0.05, 0.06)), dr.j.rSh.getWorldPosition(V(0, 0, 0)).add(V(-0.3, -0.4, -0.2)), V(0, 0, 1));
  dr.hands.l.set({ curl: 0.75 }); dr.hands.r.set({ curl: 0.85 });
  face(dr, { open: 0.4, browUp: [0.9, 0.9], browIn: -0.5, lidU: 0.95, lidL: 2.1, look: [0.5, 0] });
  face(du, { open: 0.3, smL: 0.75, smR: 0.45, browIn: 0.7, lidU: 1.25, look: [-0.3, 0] });
  const m = cloth([waist, waist.clone().lerp(gr2, 0.35).add(V(0, -0.12, 0.05)), waist.clone().lerp(gr2, 0.7).add(V(0, -0.06, 0.03)), gr2, gr1], 0.03, 0x9a0c1e); scene.add(m);
  const c = cam(36);
  return { scene, camera: c, update() {
    place(c, [0.22, 1.5, 3.3], [0.16, 1.25, 0]);
    return { dof: { focus: c.position.distanceTo(V(0.1, 1.3, 0.15)), aperture: 0.004, maxblur: 0.01 }, bloom: 0.6, exposure: 1.0 };
  } };
}

// ============ 12: "Krishna!" — hands joined above her head, light pours down ============
function k12({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [0, 8, 1.5], sun: 1.8 });
  mood(scene, { key: [0xfff0c0, 2.2], rim: [0xffc060, 2.0], hemi: [0x504060, 0x100404, 0.3] });
  hall(scene, { radius: 4.4 });
  const dr = put(makeDraupadi(), scene, 0, 0, 0, 0.1);
  dr.setPose({ ...STAND, chest: [-0.08, 0, 0], neck: [-0.2, 0, 0], head: [-0.18, 0, 0] });
  scene.updateMatrixWorld(true);
  const top = V(0.02, 2.02, 0.1);
  ikArm(dr, 'l', top.clone().add(V(0.02, 0, 0)), V(0.9, 1.6, 0), V(-1, 0, 0)); ikArm(dr, 'r', top.clone().add(V(-0.02, 0, 0)), V(-0.9, 1.6, 0), V(1, 0, 0));
  dr.hands.l.set({ curl: 0.05, thumb: 0.1, spread: 0 }); dr.hands.r.set({ curl: 0.05, thumb: 0.1, spread: 0 });
  face(dr, { open: 0.5, blink: 1, browUp: [0.7, 0.7], browIn: -0.3, smL: 0, smR: 0 });
  beam(scene, 0, 0, 0.09);
  const g = glowSprite(0xfff0c0, 2.5); g.position.set(0, 3.6, 0); scene.add(g);
  const pt = new THREE.PointLight(0xffe0a0, 3, 6); pt.position.set(0, 3, 0.6); scene.add(pt);
  const motes = sparks(140, { speed: 0.5, spread: 2, gravity: -0.15, life: 3, size: 0.012, seed: 8, dir: V(0, -1, 0), color: [1, 0.9, 0.6] }); motes.position.set(0, 2.9, 0); scene.add(motes); motes.update(2.2);
  const c = cam(38);
  return { scene, camera: c, update() {
    place(c, [0.22, 1.3, 1.45], [0, 1.72, 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.6, 0.05)), aperture: 0.004, maxblur: 0.01 }, bloom: 0.8, exposure: 0.85 };
  } };
}

// ============ 13: the endless sari ============
function k13({ makeStage }) {
  const scene = makeStage({ shadowSize: 4, sunDir: [0, 8, 2], sun: 1.4 });
  mood(scene, { key: [0xfff0c0, 1.6], rim: [0xffc060, 1.6], hemi: [0xffd0a0, 0x402010, 0.45] });
  hall(scene, { radius: 4.8 });
  const dr = put(makeDraupadi(), scene, 0, 0, 0, 0.15);
  dr.setPose({ ...STAND, neck: [-0.15, 0, 0], head: [-0.12, 0, 0] });
  scene.updateMatrixWorld(true);
  const nm = dr.j.chest.localToWorld(V(0, 0.2, 0.3));
  ikArm(dr, 'l', nm.clone().add(V(0.012, 0, 0)), dr.j.lSh.getWorldPosition(V(0, 0, 0)).add(V(0.4, -0.3, -0.2)), V(-1, 0.3, 0.2));
  ikArm(dr, 'r', nm.clone().add(V(-0.012, 0, 0)), dr.j.rSh.getWorldPosition(V(0, 0, 0)).add(V(-0.4, -0.3, -0.2)), V(1, 0.3, 0.2));
  dr.hands.l.set({ curl: 0.05, thumb: 0.15, spread: 0 }); dr.hands.r.set({ curl: 0.05, thumb: 0.15, spread: 0 });
  face(dr, { blink: 1, smL: 0.2, smR: 0.2, browUp: [0.2, 0.2] });
  const rib = sariRibbons(); scene.add(rib); rib.rebuild(3.2, 0.78);
  const du = put(CAST.dusha(), scene, 1.05, 0, 0.6, -1.75);
  du.setPose({ ...STAND, spine: [-0.15, 0, 0], chest: [-0.3, 0, 0.05], neck: [0.2, 0, 0], lHip: [-0.6, 0, 0.12], rHip: [0.4, 0, -0.1], lKn: [0.6, 0, 0], drop: -0.1 });
  scene.updateMatrixWorld(true);
  const g1 = V(0.8, 1.05, 0.6), g2 = V(0.74, 1.0, 0.5);
  ikArm(du, 'l', g1, V(1.2, 1.1, 1.2), V(-1, 0, 0)); ikArm(du, 'r', g2, V(1.2, 1.0, 0.0), V(-1, 0, 0));
  du.hands.l.set({ curl: 0.85 }); du.hands.r.set({ curl: 0.85 });
  face(du, { open: 0.55, browUp: [0.8, 0.8], browIn: -0.2, lidU: 0.95, smL: -0.3, smR: -0.3, look: [-0.3, 0.2] });
  const waist = dr.j.spine.localToWorld(V(0.15, 0, 0.12));
  scene.add(cloth([waist, waist.clone().lerp(g2, 0.5).add(V(0, -0.2, 0.1)), g2, g1], 0.03, 0xd01030));
  const RIB = [0xff8a1a, 0xd01030, 0xffd040, 0x1aa060, 0xf05aa0];
  for (let i = 0; i < 9; i++) { // heaps of cloth at his feet
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.12 + i * 0.015, 0.035, 8, 24), new THREE.MeshPhysicalMaterial({ color: RIB[i % 5], roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xffffff) }));
    t.rotation.x = Math.PI / 2 + (i % 3) * 0.1; t.position.set(0.6 + (i % 3) * 0.12, 0.035 + Math.floor(i / 3) * 0.05, 0.85 - (i % 2) * 0.15); t.scale.z = 0.6; scene.add(t);
  }
  beam(scene, 0, 0, 0.12);
  const gl = glowSprite(0xfff0c0, 3); gl.position.set(0, 3.8, 0); scene.add(gl);
  const pt = new THREE.PointLight(0xffe0a0, 3, 8); pt.position.set(0, 3, 0.5); scene.add(pt);
  const c = cam(38);
  return { scene, camera: c, update() {
    place(c, [0.25, 1.7, 4.4], [0.62, 1.45, 0]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.4, 0)), aperture: 0.002, maxblur: 0.008 }, bloom: 0.85, exposure: 0.9 };
  } };
}

// ============ 14: Bhima's vow — the mace hits the floor ============
function k14({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5, sunDir: [-2, 3, 3], sun: 1.6 });
  const rim = mood(scene, { key: [0xff8a50, 2.2], rim: [0xff3010, 3.4], hemi: [0x803020, 0x100202, 0.45], sky: [0x200404, 0x6a1008, 0xc03a10, 0x200404] }); rim.position.set(2, 3, -3);
  hall(scene, { radius: 4.2 });
  const bh = put(CAST.bhima(), scene, 0, 0, 0, -0.2);
  bh.setPose({ ...STAND, spine: [0.25, 0, 0], chest: [0.3, 0, 0], neck: [-0.35, 0, 0], head: [-0.2, 0, 0], lHip: [-0.85, 0, 0.18], rHip: [0.35, 0, -0.16], lKn: [1.1, 0, 0], rKn: [0.6, 0, 0], lAn: [-0.25, 0, 0], drop: -0.28 });
  const m = mace(); m.scale.setScalar(1.5); scene.add(m);
  const hit = V(-0.05, 0.11, 0.95), grip = V(0.0, 0.82, 0.3);
  m.position.copy(grip); m.quaternion.setFromUnitVectors(V(0, 1, 0), hit.clone().sub(grip).normalize());
  scene.updateMatrixWorld(true);
  const ax = hit.clone().sub(grip).normalize();
  ikArm(bh, 'r', grip.clone().addScaledVector(ax, 0.02), V(-0.8, 1.2, 0.2), V(0, 0, 1));
  ikArm(bh, 'l', grip.clone().addScaledVector(ax, 0.13), V(0.8, 1.2, 0.2), V(0, 0, 1));
  bh.hands.l.set({ curl: 0.95, thumb: 0.9 }); bh.hands.r.set({ curl: 0.95, thumb: 0.9 });
  face(bh, { open: 1, browIn: 1, lidU: 1.0, lidL: 2.0, smL: -0.1, smR: -0.1, look: [0, 0.25] });
  const sp = sparks(220, { speed: 2.4, spread: 1.6, gravity: -6, life: 0.9, size: 0.03, seed: 11, dir: V(0, 1, 0.3), color: [1, 0.5, 0.15] }); sp.position.copy(hit); scene.add(sp); sp.update(0.12);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.03, 8, 80), new THREE.MeshBasicMaterial({ color: 0xff5020, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, toneMapped: false, depthWrite: false })); ring.rotation.x = Math.PI / 2; ring.position.copy(hit).setY(0.02); ring.scale.set(1, 1, 1); scene.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(0.45); scene.add(ring2);
  const flash = glowSprite(0xff7030, 1.6); flash.position.copy(hit).add(V(0, 0.1, 0)); scene.add(flash);
  const L = new THREE.PointLight(0xff5020, 4, 4); L.position.copy(hit).add(V(0, 0.3, 0.2)); scene.add(L);
  const c = cam(40);
  return { scene, camera: c, update() {
    place(c, [0.9, 0.42, 2.7], [0.05, 0.85, 0.35]);
    return { dof: { focus: c.position.distanceTo(V(0, 1.2, 0.2)), aperture: 0.003, maxblur: 0.008 }, bloom: 1.0, exposure: 1.0 };
  } };
}

// ============ 15: title — two dice land in gold light ============
function k15({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.2, sunDir: [-1, 5, 2], sun: 2.0 });
  mood(scene, { sky: [0x0a0402, 0x2a1004, 0x5a2a08, 0x0a0402], hemi: [0xffc080, 0x200804, 0.5], key: [0xffd090, 2.2], rim: [0xffa040, 1.8] });
  scene.add(board(1.6));
  const d1 = dice(0), d2 = dice(2); scene.add(d1, d2); d1.position.set(-0.12, 0.075, 0.05); d1.rotation.y = 0.4; d2.position.set(0.12, 0.075, -0.05); d2.rotation.y = 1.2;
  const g = glowSprite(0xffa040, 3); g.position.set(0, 0.6, -1.5); scene.add(g);
  const sp = sparks(80, { speed: 0.5, spread: 1.5, gravity: -1, life: 1.2, size: 0.01, seed: 2, dir: V(0, 1, 0) }); sp.position.set(0, 0.06, 0); scene.add(sp); sp.update(0.5);
  const c = cam(34);
  return { scene, camera: c, update() { place(c, [0.12, 0.42, 0.78], [0, 0.2, 0]); return { dof: { focus: c.position.distanceTo(V(0, 0.08, 0)), aperture: 0.01, maxblur: 0.012 }, bloom: 0.8 }; } };
}

const B = [k1, k2, k3, wrap(s4, 2.7), wrap(s5, 3.1, 3.7 + 3.1), k6, k7, k8, k9, k10, k11, k12, k13, k14, k15];
export const SHOTS = B.map((build, i) => ({ start: i, end: i + 1, build }));

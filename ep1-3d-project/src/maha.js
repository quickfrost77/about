// Mahabharata cast, props and sets for the cartoon engine (built on makeHuman).
import * as THREE from 'three';
import { makeHuman } from './human.js';
import { materials } from './materials.js';
import { glowSprite } from './props.js';

const shadow = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const sph = (r, mat, p = [0, 0, 0], s = [1, 1, 1], seg = 28) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat); m.position.set(...p); m.scale.set(...s); return m;
};

export const GOLD = new THREE.MeshPhysicalMaterial({ color: 0xe2ad4c, metalness: 1, roughness: 0.28, clearcoat: 0.5, emissive: 0x3a2200, emissiveIntensity: 0.25 });
const RUBY = new THREE.MeshPhysicalMaterial({ color: 0xd0102a, roughness: 0.1, clearcoat: 1, emissive: 0x500008, emissiveIntensity: 0.6 });
const EMERALD = new THREE.MeshPhysicalMaterial({ color: 0x0fa060, roughness: 0.1, clearcoat: 1, emissive: 0x003318, emissiveIntensity: 0.5 });
const cloth = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, bumpMap: materials().cloth.bumpMap, bumpScale: 1.2 });
const silk = color => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.4, side: THREE.DoubleSide });

function under(obj, anc) { for (let o = obj; o; o = o.parent) if (o === anc) return true; return false; }

function lathe(pts, sx = 1.13, sz = 0.8, mat) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 56);
  g.scale(sx, 1, sz); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.material.side = THREE.DoubleSide; return m;
}

function crown(scale = 1, gemMat = RUBY) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.098, 0.055, 40, 1, true), GOLD); band.material.side = THREE.DoubleSide; g.add(band);
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.2, 40), GOLD); top.position.y = 0.125; g.add(top);
  const tier = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 10, 40), GOLD); tier.rotation.x = Math.PI / 2; tier.position.y = 0.07; g.add(tier);
  g.add(sph(0.022, GOLD, [0, 0.235, 0]));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 8), GOLD);
    c.position.set(Math.sin(a) * 0.1, 0.05, Math.cos(a) * 0.1); c.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35); g.add(c);
  }
  g.add(sph(0.022, gemMat, [0, 0.0, 0.103], [1, 1.2, 0.6]));
  g.scale.setScalar(scale);
  return shadow(g);
}

// opts: skin, top ('bare' | hex), dhoti, hair, beard ('none'|'goatee'|'long'|'white'), crown, turban, female, scale, long (robe to ankles)
export function makeIndian(o = {}) {
  const h = makeHuman('none');
  const M = materials(), j = h.j;
  const skin = M.skin.clone(); skin.color.set(o.skin ?? 0xb57650);
  const hair = M.hair.clone(); hair.color.set(o.hair ?? 0x14100c);
  const beard = M.beard.clone(); beard.color.set(o.beard === 'white' ? 0xe8e4dc : (o.beardColor ?? 0x1a120c));
  const top = o.top === 'bare' || o.top == null ? skin : cloth(o.top);
  const dh = o.female ? silk(o.dhoti ?? 0xb0102a) : cloth(o.dhoti ?? 0xe8d6a8, 0.8);
  const sleeve = o.female ? cloth(o.top ?? 0xb0102a) : top;
  h.root.traverse(m => {
    if (!m.isMesh) return;
    if (m.material === M.skin) m.material = skin;
    else if (m.material === M.hair) m.material = hair;
    else if (m.material === M.beard) {
      if (o.female || o.beard === 'none' || o.beard === 'long' || o.beard === 'white') m.visible = o.beard === 'goatee' && !o.female;
      m.material = beard;
    } else if (m.material.transparent && m.material.opacity === 0.2) m.visible = false; // stubble
    else if (m.material === M.cloth) {
      if (under(m, j.lKn) || under(m, j.rKn)) m.material = (o.long || o.female) ? dh : skin;
      else if (under(m, j.lHip) || under(m, j.rHip)) m.material = dh;
      else if (under(m, j.lEl) || under(m, j.rEl)) m.material = o.female ? skin : top;
      else if (under(m, j.lSh) || under(m, j.rSh)) m.material = sleeve;
      else if (m.parent === j.spine) m.material = dh;
      else m.material = top === skin ? skin : top;
    }
  });
  if (o.beard === 'goatee') {} // keep engine goatee
  if (o.beard === 'long' || o.beard === 'white') {
    const jaw = j.head.children[0];
    jaw.add(sph(0.075, beard, [0, -0.085, 0.07], [1.0, 1.7, 0.75]));
    jaw.add(sph(0.05, beard, [0, -0.18, 0.08], [0.8, 1.4, 0.6]));
    const mst = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.07, 4, 8), beard); mst.rotation.z = Math.PI / 2; mst.position.set(0, 0.04, 0.104); j.head.add(mst);
  }
  // dhoti / robe / sari skirt
  if (o.female) {
    const sk = lathe([[0.17, 0.06], [0.2, -0.15], [0.27, -0.55], [0.34, -0.93]], 1.1, 0.85, dh); j.pelvis.add(sk);
    const u = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 8, 48, Math.PI * 1.15), GOLD); u.position.set(0, 0.16, 0.0); u.rotation.set(0.2, 0, 2.2); u.scale.set(1, 1, 0.75); j.chest.add(u);
    // long open hair
    j.head.add(sph(0.11, hair, [0, 0.09, -0.04], [0.95, 1.08, 0.98]));
    const fall = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 16), hair); fall.position.set(0, -0.2, -0.085); fall.scale.set(1.25, 1, 0.55); j.head.add(fall);
    j.head.add(sph(0.007, RUBY, [0, 0.145, 0.098]));                                  // bindi
    const tikka = sph(0.014, GOLD, [0, 0.168, 0.096]); j.head.add(tikka);
  } else {
    const len = o.long ? -0.93 : -0.5;
    const d = lathe([[0.19, 0.08], [0.2, -0.05], [0.24, len * 0.6], [o.long ? 0.3 : 0.25, len]], 1.13, 0.82, dh); j.spine.add(d);
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.022, 10, 48), o.sash ? cloth(o.sash) : GOLD); sash.rotation.x = Math.PI / 2; sash.scale.set(1.13, 0.8, 1); sash.position.y = 0.06; j.spine.add(sash);
    if (o.top === 'bare' || o.top == null) { // uttariya scarf across the chest
      const u = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 48, Math.PI * 1.15), cloth(o.scarf ?? 0xd8a020)); u.position.set(0, 0.16, 0.0); u.rotation.set(0.2, 0, 2.2); u.scale.set(1, 1, 0.75); j.chest.add(u);
    }
  }
  // jewellery
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 8, 40), GOLD); neck.rotation.x = Math.PI / 2 + 0.35; neck.scale.set(1.1, 1, 0.8); neck.position.set(0, 0.315, 0.035); j.chest.add(neck);
  j.chest.add(sph(0.016, o.gem === 'green' ? EMERALD : RUBY, [0, 0.27, 0.12], [1, 1.2, 0.7]));
  for (const k of ['l', 'r']) {
    const ab = new THREE.Mesh(new THREE.TorusGeometry(0.057, 0.009, 8, 32), GOLD); ab.rotation.x = Math.PI / 2; ab.position.y = -0.1; j[k + 'Sh'].add(ab);
    const br = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.008, 8, 32), GOLD); br.rotation.x = Math.PI / 2; br.position.y = -0.24; j[k + 'El'].add(br);
    for (const m of j[k + 'An'].children) if (m.geometry?.type === 'CylinderGeometry' && m.position.y > 0.03) m.material = GOLD; // anklets
  }
  if (o.crown) { const c = crown(o.crown === 'small' ? 0.8 : 1, o.gem === 'green' ? EMERALD : RUBY); c.position.set(0, 0.215, -0.005); c.rotation.x = -0.12; j.head.add(c); }
  if (o.turban) {
    const tm = cloth(o.turban);
    const tb = sph(0.118, tm, [0, 0.16, -0.01], [1.0, 0.75, 1.05]); j.head.add(tb);
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 10, 40), tm); wrap.rotation.x = Math.PI / 2 - 0.15; wrap.position.set(0, 0.155, 0); j.head.add(wrap);
    j.head.add(sph(0.018, EMERALD, [0, 0.165, 0.118]));
  }
  if (o.scale) h.root.scale.setScalar(o.scale);
  shadow(h.root);
  return h;
}

// ---------- props ----------
const IVORY = new THREE.MeshPhysicalMaterial({ color: 0xf1e4c4, roughness: 0.35, clearcoat: 0.8 });
const PIP = new THREE.MeshStandardMaterial({ color: 0x7a0a10, roughness: 0.5 });
export function dice(seed = 0) { // long pasa die, long axis = x
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.048, 0.048), IVORY); g.add(b);
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1]];
  faces.forEach(([ax, s], fi) => {
    const n = 1 + ((fi + seed) % 4);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.04;
      const p = sph(0.0065, PIP, ax === 0 ? [x, s * 0.024, 0] : [x, 0, s * 0.024], ax === 0 ? [1, 0.4, 1] : [1, 1, 0.4], 12);
      g.add(p);
    }
  });
  return shadow(g);
}

function boardTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  x.fillStyle = '#5a2a12'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 3000; i++) { x.fillStyle = `rgba(${30 + Math.random() * 40},${10 + Math.random() * 15},0,0.15)`; x.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 60, 1); }
  x.strokeStyle = '#e8c070'; x.lineWidth = 6; x.strokeRect(40, 40, 944, 944);
  x.fillStyle = '#7a1018'; x.fillRect(392, 60, 240, 904); x.fillRect(60, 392, 904, 240);
  x.strokeStyle = '#e8c070'; x.lineWidth = 3;
  for (let i = 0; i <= 3; i++) { x.beginPath(); x.moveTo(392 + i * 80, 60); x.lineTo(392 + i * 80, 964); x.stroke(); x.beginPath(); x.moveTo(60, 392 + i * 80); x.lineTo(964, 392 + i * 80); x.stroke(); }
  for (let i = 0; i <= 11; i++) { const p = 60 + i * 75.3; x.beginPath(); x.moveTo(392, p); x.lineTo(632, p); x.stroke(); x.beginPath(); x.moveTo(p, 392); x.lineTo(p, 632); x.stroke(); }
  x.fillStyle = '#e8c070'; x.beginPath(); x.arc(512, 512, 70, 0, 7); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function board(size = 1.6) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(size, 0.05, size), [materials().woodDark, materials().woodDark, new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.6 }), materials().woodDark, materials().woodDark, materials().woodDark]);
  top.position.y = 0.025; g.add(top);
  return shadow(g);
}
export function coins(n = 40, seed = 1) {
  const g = new THREE.Group(); let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 20), GOLD);
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.1, h = Math.max(0, 0.08 - d) * r() * 1.5;
    c.position.set(Math.cos(a) * d, 0.004 + h, Math.sin(a) * d); c.rotation.set(r() * 0.5, 0, r() * 0.5); g.add(c);
  }
  return shadow(g);
}
export function idol(color = 0xe2ad4c) { // small figurine (a "brother" on the board)
  const g = new THREE.Group(); const m = color === 0xe2ad4c ? GOLD : new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.3 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.012, 20), m));
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.07, 16), m); b.position.y = 0.04; g.add(b);
  g.add(sph(0.016, m, [0, 0.088, 0])); const c = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.025, 12), m); c.position.y = 0.11; g.add(c);
  return shadow(g);
}
export function silkFold(color = 0xb0102a) {
  const g = new THREE.Group(); const m = silk(color);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.15), m); b.position.y = 0.006 + i * 0.012; b.rotation.y = i * 0.05; g.add(b); }
  const bd = new THREE.Mesh(new THREE.BoxGeometry(0.222, 0.004, 0.03), GOLD); bd.position.set(0, 0.05, 0.06); g.add(bd);
  return shadow(g);
}
export function candle() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.03, 24), GOLD); base.position.y = 0.015; g.add(base);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0xf0e0c0 })); w.position.y = 0.05; g.add(w);
  const fl = glowSprite(0xffa040, 0.12); fl.position.y = 0.1; g.add(fl); g.flame = fl;
  const core = glowSprite(0xfff0c0, 0.04); core.position.y = 0.095; g.add(core);
  const L = new THREE.PointLight(0xff9a40, 2.5, 4, 1.6); L.position.y = 0.12; g.add(L); g.light = L;
  return shadow(g);
}

// ---------- sets ----------
const MARBLE = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let k = 0; k < 8; k++) { x.fillStyle = (i + k) % 2 ? '#e9dcc4' : '#3a1a14'; x.fillRect(i * 64, k * 64, 64, 64); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 10); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
export function court({ pillars = 10, radius = 4.2, floor = true } = {}) {
  const g = new THREE.Group();
  if (floor) { const f = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshPhysicalMaterial({ map: MARBLE, roughness: 0.25, clearcoat: 0.6 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; g.add(f); }
  const stone = new THREE.MeshStandardMaterial({ color: 0xd8c4a0, roughness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8a1a14, roughness: 0.7 });
  for (let i = 0; i < pillars; i++) {
    const a = Math.PI * 0.15 + (i / (pillars - 1)) * Math.PI * 0.7 + Math.PI;
    const p = new THREE.Group(); p.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.6, 24), stone); sh.position.y = 1.9; p.add(sh);
    for (const y of [0.15, 3.65]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), GOLD); b.position.y = y; p.add(b); }
    for (const y of [1.2, 2.4]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 8, 24), GOLD); r.rotation.x = Math.PI / 2; r.position.y = y; p.add(r); }
    const lamp = glowSprite(0xffb050, 0.9); lamp.position.set(0, 2.8, 0.35); p.add(lamp);
    g.add(shadow(p));
  }
  // back wall with arches
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(radius + 1.2, radius + 1.2, 5, 48, 1, true, Math.PI * 1.05 + Math.PI / 2, Math.PI * 0.9), red);
  wall.material.side = THREE.BackSide; wall.position.y = 2.5; g.add(wall);
  return g;
}
export function throne() {
  const g = new THREE.Group(); const red = cloth(0x8a1020);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.7), GOLD); seat.position.y = 0.25; g.add(seat);
  const cush = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.6), red); cush.position.y = 0.55; g.add(cush);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 40, 1, false, 0, Math.PI), GOLD); back.rotation.x = Math.PI / 2; back.position.set(0, 0.95, -0.32); g.add(back);
  return shadow(g);
}
export function palace() {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.8 });
  const dome = (r, y, x = 0, z = 0, mat = GOLD) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat); d.position.set(x, y, z); d.scale.y = 1.25; g.add(d);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * 0.9, 16), GOLD); sp.position.set(x, y + r * 1.25 + r * 0.4, z); g.add(sp);
  };
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 0.6, 7), marble); base.position.y = 0.3; g.add(base);
  const hall = new THREE.Mesh(new THREE.BoxGeometry(7, 3.2, 4), marble); hall.position.y = 2.2; g.add(hall);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 1.2, 40), marble); drum.position.y = 4.4; g.add(drum);
  dome(1.9, 5.0);
  for (const x of [-5, 5]) { const w = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 3.4), marble); w.position.set(x, 1.8, 0); g.add(w); dome(1.2, 3.0, x, 0); }
  for (const [x, z] of [[-6.7, 3], [6.7, 3], [-6.7, -3], [6.7, -3]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 6, 20), marble); t.position.set(x, 3.3, z); g.add(t); dome(0.5, 6.3, x, z);
  }
  for (let i = 0; i < 5; i++) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.05), dark); a.position.set(-2.4 + i * 1.2, 1.6, 2.02); g.add(a); const top = new THREE.Mesh(new THREE.CircleGeometry(0.4, 20, 0, Math.PI), dark); top.position.set(-2.4 + i * 1.2, 2.4, 2.03); g.add(top); }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshStandardMaterial({ color: 0xff8a1a, side: THREE.DoubleSide })); flag.position.set(0.45, 8.6, 0); g.add(flag); g.flag = flag;
  return shadow(g);
}

// Endless sari: silk ribbons spiralling out of Draupadi. rebuild(t, grow) each frame (depends only on t).
const RIB = [0xff8a1a, 0xd01030, 0xffd040, 0x1aa060, 0xf05aa0, 0xff5a10, 0x7a3ae0];
export function sariRibbons() {
  const g = new THREE.Group();
  const mats = RIB.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xffffff), emissive: c, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
  const meshes = mats.map(m => { const x = new THREE.Mesh(new THREE.BufferGeometry(), m); x.castShadow = true; g.add(x); return x; });
  g.rebuild = (t, grow) => {
    meshes.forEach((m, k) => {
      const pts = [];
      const n = 48;
      for (let i = 0; i < n; i++) {
        const L = (i / (n - 1)) * Math.max(0.02, grow);
        const ang = L * 11 + t * 1.8 + k * (Math.PI * 2 / RIB.length);
        const r = 0.3 + 1.25 * L ** 1.3;
        pts.push(new THREE.Vector3(Math.cos(ang) * r, 1.0 + L * 1.9 + Math.sin(ang * 0.5 + k) * 0.2 * L, Math.sin(ang) * r));
      }
      m.geometry.dispose();
      m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.035 + 0.02 * (k % 3), 6, false);
      m.scale.set(1, 1, 1);
    });
  };
  return g;
}

export function setSky(scene, top, mid, horizon, floorC) {
  const u = scene.userData.sky.material.uniforms;
  u.top.value.set(top); u.mid.value.set(mid); u.horizon.value.set(horizon); u.floorC.value.set(floorC);
}

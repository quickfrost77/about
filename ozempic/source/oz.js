// "Ozempic, explained like you're 5": 3D storyboard key frames (13 shots, 1 s each; still at i + 0.6).
import * as THREE from 'three';
import { glowSprite, sparks } from './props.js';
import { V, cam, place, ikArm } from './anim.js';
import { setSky } from './maha.js';
import { makeModern, xray, GOLD } from './hero.js';
import { SIT } from './shots.js';

export const DURATION = 13;
const cap = (i, text) => [i - 1, text, i];
export const CAPTIONS = [
  cap(1, 'This tiny pen'), cap(2, 'like you\'re 5'), cap(3, 'a messenger'), cap(4, 'I\'m full!'), cap(5, 'gone in minutes'),
  cap(6, 'lasts a week'), cap(7, 'empties slowly'), cap(8, 'less sugar'), cap(9, 'eat less'), cap(10, 'nausea'),
  cap(11, 'weight comes back'), cap(12, 'cheaper copies'), cap(13, 'ask a doctor'),
];
export const FADES = [];
export const TITLES = [];

// ---------- helpers ----------
const STAND = { lSh: [0.05, 0, 0.16], rSh: [0.05, 0, -0.16], lEl: [-0.25, 0, 0], rEl: [-0.25, 0, 0], lHip: [0, 0, 0.07], rHip: [0, 0, -0.07], lAn: [0, 0, -0.07], rAn: [0, 0, 0.07] };
function face(h, s) { const st = h.head.st; Object.assign(st, { open: 0, smL: 0, smR: 0, look: [0, 0], lidU: 1.15, lidL: 2.05, blink: 0, browIn: 0, browUp: [0, 0] }, s); h.head.apply(); }
const W = (h, side, local) => h.j[side + 'Wr'].localToWorld(local.clone());
const shadowAll = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.6, ...o });
function sky(scene, kind) {
  if (kind === 'studio') setSky(scene, 0x2f7fe0, 0x5ea6f0, 0xa8d4f8, 0xb8dcf8);
  if (kind === 'body') { setSky(scene, 0x3a0814, 0x6a1424, 0x9a2a3a, 0x2a0610); scene.fog = new THREE.FogExp2(0x5a1020, 0.12); scene.traverse(o => { if (o.isMesh && o.material?.isShadowMaterial) o.visible = false; }); }
}
function lights(scene, { key = [0xfff3e6, 2.2], hemi = [0xcfe4ff, 0x7f93ad, 0.8], rim = [0xdbe9ff, 1.2] } = {}) {
  scene.traverse(o => { if (o.isHemisphereLight) { o.color.set(hemi[0]); o.groundColor.set(hemi[1]); o.intensity = hemi[2]; } });
  scene.userData.key.color.set(key[0]); scene.userData.key.intensity = key[1];
  const r = scene.children.find(o => o.isDirectionalLight && o !== scene.userData.key); r.color.set(rim[0]); r.intensity = rim[1];
}
function textTex(text, { w = 512, h = 256, bg = null, fg = '#ffffff', font = 'bold 150px Montserrat, Arial', stroke = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (stroke) { x.lineWidth = 14; x.strokeStyle = stroke; x.strokeText(text, w / 2, h / 2 + 6); }
  x.fillStyle = fg; x.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function label(text, wm, hm, o = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), new THREE.MeshBasicMaterial({ map: textTex(text, o), transparent: !o.bg, toneMapped: false, side: THREE.DoubleSide })); return m; }
const man = () => makeModern({ skin: 0x9a6444, shirt: 0x2a6ad0, pants: 0x2a3550, hair: 0x120c08, moustache: 'curl', seed: 31 });

// ---------- props ----------
export function pen() { // generic weekly injector pen (no brand marks)
  const g = new THREE.Group();
  const white = phys(0xf2f4f6, { roughness: 0.3 }), blue = phys(0x1a5ad8), grey = phys(0x9aa4ae, { metalness: 0.6, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.13, 32), white); g.add(body);
  const win = new THREE.Mesh(new THREE.CylinderGeometry(0.0107, 0.0107, 0.03, 32, 1, true, -0.6, 1.2), phys(0x8ad0ff, { transmission: 0.5, roughness: 0.05 })); win.position.y = -0.02; g.add(win);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0108, 0.0108, 0.012, 32), blue); band.position.y = 0.03; g.add(band);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 0.022, 24), blue); dial.position.y = 0.076; g.add(dial);
  for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.02, 0.003), blue); const a = i / 12 * 6.28; r.position.set(Math.sin(a) * 0.0118, 0.076, Math.cos(a) * 0.0118); r.rotation.y = a; g.add(r); }
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.01, 24), grey); btn.position.y = 0.092; g.add(btn);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.0105, 0.018, 24), grey); tip.position.y = -0.074; g.add(tip);
  return shadowAll(g);
}
function messenger(kind = 'body', s = 1) {
  const g = new THREE.Group();
  const col = kind === 'oz' ? 0x30c8ff : 0x7ae8ff;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.05, 40, 30), phys(col, { emissive: col, emissiveIntensity: 0.55, roughness: 0.2 })); g.add(body); g.body = body;
  const eyeW = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }), eyeB = new THREE.MeshStandardMaterial({ color: 0x101018, roughness: 0.2 });
  for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 20, 14), eyeW); e.position.set(x * 0.017, 0.01, 0.044); g.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.006, 14, 10), eyeB); p.position.set(x * 0.017, 0.01, 0.055); g.add(p); }
  const sm = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0028, 8, 20, Math.PI), eyeB); sm.rotation.z = Math.PI; sm.position.set(0, -0.012, 0.047); g.add(sm);
  if (kind === 'oz') { // gold helmet: built to last
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.053, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), GOLD); g.add(hm);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.03, 0.06), GOLD); crest.position.y = 0.055; g.add(crest);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.005, 8, 40), GOLD); rim.rotation.x = Math.PI / 2; rim.position.y = 0.028; g.add(rim);
  }
  const glow = glowSprite(col, 0.28); g.add(glow); g.glow = glow;
  g.scale.setScalar(s);
  return g;
}
function stomach({ opacity = 1 } = {}) {
  const g = new THREE.Group();
  const m = phys(0xf08a9a, { roughness: 0.45, clearcoat: 0.8, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity >= 1 });
  const curve = new THREE.CatmullRomCurve3([[-0.02, 0.2, 0], [0.0, 0.12, 0], [0.05, 0.03, 0], [0.04, -0.07, 0], [-0.04, -0.11, 0], [-0.12, -0.08, 0], [-0.16, -0.03, 0]].map(p => new THREE.Vector3(...p)));
  const tg = new THREE.TubeGeometry(curve, 80, 1, 40, false);
  const P = tg.attributes.position, fr = curve.computeFrenetFrames(80, false);
  for (let i = 0; i <= 80; i++) { const u = i / 80, c = curve.getPointAt(u), r = 0.022 + 0.068 * Math.sin(Math.min(1, Math.max(0, (u - 0.12) / 0.8)) * Math.PI) ** 0.8; for (let k = 0; k <= 40; k++) { const id = i * 41 + k; const v = new THREE.Vector3(P.getX(id), P.getY(id), P.getZ(id)).sub(c).multiplyScalar(r); P.setXYZ(id, c.x + v.x, c.y + v.y, c.z + v.z); } }
  tg.computeVertexNormals();
  g.add(new THREE.Mesh(tg, m)); g.mat = m;
  return g;
}
function brain() {
  const geo = new THREE.SphereGeometry(1, 160, 120); const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const fold = 0.045 * Math.sin(x * 14 + Math.sin(y * 9) * 2.2) * Math.sin(y * 12 + z * 7) + 0.03 * Math.sin(z * 18 + x * 5);
    const groove = -0.12 * Math.exp(-((x / 0.06) ** 2)) * Math.max(0, y + 0.2);
    const r = 1 + fold + groove;
    P.setXYZ(i, x * r * 0.82, y * r * 0.72 * (y < -0.3 ? 0.85 : 1), z * r);
  }
  geo.computeVertexNormals();
  const g = new THREE.Group(); const m = new THREE.Mesh(geo, phys(0xf4a0b4, { roughness: 0.5, clearcoat: 0.6, sheen: 1, sheenColor: new THREE.Color(0xffd0dc) })); g.add(m); g.mat = m.material;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.6, 24), m.material); stem.position.set(0, -0.75, -0.15); stem.rotation.x = 0.3; g.add(stem);
  return g;
}
function turtle() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), phys(0x2a8a3a)); shell.scale.y = 0.7; g.add(shell);
  const skin = phys(0x8ad06a);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.022, 20, 14), skin); head.position.set(0, 0.015, 0.07); g.add(head);
  for (const x of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.005, 10, 8), new THREE.MeshStandardMaterial({ color: 0x101010 })); e.position.set(x * 0.009, 0.024, 0.088); g.add(e); }
  for (const [x, z] of [[-0.045, 0.035], [0.045, 0.035], [-0.045, -0.035], [0.045, -0.035]]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 8), skin); l.position.set(x, 0.0, z); l.scale.y = 0.6; g.add(l); }
  return shadowAll(g);
}
function calendar() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 600; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1024, 600); x.fillStyle = '#e0342c'; x.fillRect(0, 0, 1024, 140);
  x.fillStyle = '#fff'; x.font = 'bold 90px Montserrat, Arial'; x.textAlign = 'center'; x.fillText('1 WEEK', 512, 105);
  const D = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  for (let i = 0; i < 7; i++) { const cx = 75 + i * 139; x.strokeStyle = '#c8ccd4'; x.lineWidth = 6; x.strokeRect(cx - 62, 180, 124, 380); x.fillStyle = '#333'; x.font = 'bold 64px Montserrat, Arial'; x.fillText(D[i], cx, 260); x.strokeStyle = '#18b048'; x.lineWidth = 22; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 35, 420); x.lineTo(cx - 8, 455); x.lineTo(cx + 40, 360); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const g = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.586, 0.03), [phys(0xdddddd), phys(0xdddddd), phys(0xdddddd), phys(0xdddddd), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), phys(0xdddddd)]);
  return shadowAll(g);
}
function stopwatch(txt = '2 min') {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 16, 48), phys(0xe0342c)); g.add(rim);
  const f = new THREE.Mesh(new THREE.CircleGeometry(0.16, 48), new THREE.MeshStandardMaterial({ map: textTex(txt, { w: 512, h: 512, bg: '#ffffff', fg: '#222', font: 'bold 110px Montserrat, Arial' }) })); g.add(f);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 20), phys(0xe0342c)); knob.position.y = 0.2; g.add(knob);
  return shadowAll(g);
}
function sugarCube(s = 0.05) { return new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, sheen: 1, sheenColor: new THREE.Color(0xffffff), emissive: 0x404040 })); }
function key() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.009, 10, 32), GOLD); g.add(ring);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.013, 0.008), GOLD); shaft.position.x = 0.075; g.add(shaft);
  for (const x of [0.1, 0.118]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.025, 0.008), GOLD); t.position.set(x, -0.016, 0); g.add(t); }
  g.add(glowSprite(0xffd070, 0.12));
  return shadowAll(g);
}
function redCell() { const m = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.03, 16, 32), phys(0xc0182a, { roughness: 0.4 })); m.scale.z = 0.8; return m; }
function thali() {
  const g = new THREE.Group(); const steel = new THREE.MeshPhysicalMaterial({ color: 0xd8dce0, metalness: 1, roughness: 0.2 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.16, 0.015, 48), steel));
  const bowl = (x, z, c) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.035, 32), steel); b.position.set(x, 0.025, z); g.add(b); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.004, 32), phys(c, { clearcoat: 0.8 })); f.position.set(x, 0.04, z); g.add(f); };
  bowl(-0.09, -0.07, 0xe0a020); bowl(0.0, -0.1, 0x8a3a10); bowl(0.09, -0.07, 0x3a8a2a);
  const rice = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), phys(0xfaf6ec, { roughness: 0.9, clearcoat: 0 })); rice.position.set(-0.03, 0.008, 0.06); rice.scale.y = 0.6; g.add(rice);
  const roti = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.006, 32), phys(0xd8a060, { roughness: 0.8, clearcoat: 0 })); roti.position.set(0.08, 0.015, 0.05); roti.rotation.z = 0.2; g.add(roti);
  return shadowAll(g);
}
function table(w = 1.0, d = 0.6, hgt = 0.74) {
  const g = new THREE.Group(); const wood = phys(0xb07a48, { roughness: 0.5, clearcoat: 0.3 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), wood); top.position.y = hgt; g.add(top);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, hgt, 12), wood); l.position.set(x * (w / 2 - 0.05), hgt / 2, z * (d / 2 - 0.05)); g.add(l); }
  return shadowAll(g);
}
function stool(hgt = 0.58) { const g = new THREE.Group(); const m = phys(0xe0342c); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), m); s.position.y = hgt - 0.025; g.add(s); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, hgt - 0.05, 20), phys(0x30343a)); l.position.y = (hgt - 0.05) / 2; g.add(l); return shadowAll(g); }
function bathScale(txt) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.42), phys(0xf4f6f8)); b.position.y = 0.025; g.add(b);
  const d = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: textTex(txt, { w: 512, h: 192, bg: '#10202a', fg: '#4af0a0', font: 'bold 120px Montserrat, Arial' }), toneMapped: false }));
  d.rotation.x = -Math.PI / 2; d.position.set(0, 0.051, 0.15); g.add(d);
  return shadowAll(g);
}
function curveGraph() { // weight: down while on it, then two-thirds back up after stopping
  const g = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.04), phys(0xffffff, { roughness: 0.6, clearcoat: 0.1 })); g.add(board);
  const pts = []; for (let i = 0; i <= 60; i++) { const u = i / 60; const y = u < 0.55 ? 0.3 - 0.55 * (1 - (1 - u / 0.55) ** 2) : -0.25 + 0.37 * (1 - Math.exp(-(u - 0.55) * 6)); pts.push(new THREE.Vector3(-0.65 + u * 1.3, y, 0.03)); }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.018, 10), phys(0xe0342c, { emissive: 0x400000 })); g.add(tube);
  const ax = phys(0x30343a); const a1 = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.012, 0.01), ax); a1.position.set(0, -0.42, 0.03); g.add(a1); const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.84, 0.01), ax); a2.position.set(-0.66, 0, 0.03); g.add(a2);
  const stop = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.8, 0.01), phys(0x8a94a0)); stop.position.set(0.065, 0, 0.03); g.add(stop);
  const l1 = label('on it', 0.36, 0.12, { fg: '#1a5ad8', font: 'bold 120px Montserrat, Arial' }); l1.position.set(-0.3, 0.38, 0.04); g.add(l1);
  const l2 = label('stopped', 0.42, 0.12, { fg: '#e0342c', font: 'bold 120px Montserrat, Arial' }); l2.position.set(0.38, 0.38, 0.04); g.add(l2);
  return shadowAll(g);
}
const STOM_LOCAL = V(0.06, 0.16, 0.04);

// ============ 1: HOOK — "This tiny pen made millions of people lose weight" ============
function o1({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-2, 5, 4], sun: 2.4 }); sky(scene, 'studio'); lights(scene);
  const h = man(); scene.add(h.root); h.root.rotation.y = -0.15;
  h.setPose({ ...STAND, neck: [0.06, 0.08, 0], head: [0.08, 0.1, 0.05], lSh: [0.05, 0, 0.18] });
  scene.updateMatrixWorld(true);
  ikArm(h, 'r', V(-0.1, 1.5, 0.3), V(-0.7, 0.9, -0.2), V(0, 0, 1));
  h.hands.r.set({ curl: 0.75, thumb: 0.6 });
  face(h, { open: 0.45, browUp: [0.8, 0.8], smL: 0.35, smR: 0.35, lidU: 1.05, look: [-0.35, 0.25] });
  scene.updateMatrixWorld(true);
  const p = pen(); p.scale.setScalar(1.6); p.position.copy(W(h, 'r', V(0, -0.06, 0.035))); p.rotation.z = 0.15; scene.add(p);
  const gl = glowSprite(0xbfe6ff, 0.5); gl.position.copy(p.position).add(V(0, 0.12, 0.02)); scene.add(gl);
  const sp = sparks(60, { speed: 0.35, spread: 2, gravity: 0, life: 2, size: 0.012, seed: 3, dir: V(0, 1, 0), color: [0.8, 0.9, 1] }); sp.position.copy(p.position).add(V(0, 0.1, 0)); scene.add(sp); sp.update(0.6);
  const c = cam(34);
  return { scene, camera: c, update() { place(c, [0.05, 1.45, 1.45], [-0.12, 1.5, 0.1]); return { dof: { focus: c.position.distanceTo(p.position), aperture: 0.006, maxblur: 0.01 }, bloom: 0.6 }; } };
}

// ============ 2: "Here's how it works, like you're five" — toy blocks ============
function o2({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.2, sunDir: [-2, 5, 4], sun: 2.4 }); sky(scene, 'studio'); lights(scene);
  const blk = (ch, col, s, pos, ry) => { const t = textTex(ch, { w: 256, h: 256, bg: col, fg: '#ffffff', font: 'bold 190px Montserrat, Arial' }); const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 0.6 })); m.position.set(...pos); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  blk('A', '#e0342c', 0.16, [-0.2, 0.08, 0], 0.3); blk('B', '#1a5ad8', 0.16, [-0.02, 0.08, 0.05], -0.15); blk('C', '#18b048', 0.16, [-0.11, 0.24, 0.02], 0.1);
  blk('5', '#f0a018', 0.26, [0.25, 0.13, -0.05], -0.35);
  const p = pen(); p.scale.setScalar(2.2); p.rotation.z = Math.PI / 2 - 0.25; p.position.set(0.0, 0.035, 0.22); scene.add(p);
  const c = cam(34);
  return { scene, camera: c, update() { place(c, [0.05, 0.42, 1.15], [0.02, 0.17, 0]); return { dof: { focus: c.position.distanceTo(V(0, 0.15, 0.05)), aperture: 0.008, maxblur: 0.01 }, bloom: 0.4 }; } };
}

// ============ 3: you eat → your tummy sends a messenger to your brain ============
function o3({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-2, 5, 4], sun: 2.0 }); sky(scene, 'studio'); lights(scene);
  const st = stool(); scene.add(st);
  const tb = table(0.9, 0.6, 0.74); tb.position.set(0, 0, 0.5); scene.add(tb);
  const th = thali(); th.position.set(0.0, 0.76, 0.42); scene.add(th);
  const h = xray(man(), { opacity: 0.2 }); scene.add(h.root);
  h.setPose({ ...SIT, drop: -0.37, chest: [0.08, 0, 0], neck: [0.05, 0, 0], head: [0.1, 0, 0] });
  scene.updateMatrixWorld(true);
  ikArm(h, 'l', V(0.2, 0.8, 0.35), V(0.7, 0.9, -0.2), V(0, 1, 0));
  { const hp = h.j.head.getWorldPosition(V(0, 0, 0)); ikArm(h, 'r', hp.add(V(-0.04, -0.12, 0.16)), V(-0.7, 0.8, 0.1), V(0.3, 0, 1)); } h.hands.r.set({ curl: 0.6, thumb: 0.5 }); h.hands.l.set({ curl: 0.3 });
  face(h, { open: 0.35, smL: 0.4, smR: 0.4, lidU: 1.2, look: [0, -0.3] });
  scene.updateMatrixWorld(true);
  const sto = stomach(); sto.scale.setScalar(0.85); sto.position.copy(h.j.spine.localToWorld(STOM_LOCAL.clone())); scene.add(sto);
  const sg = glowSprite(0xff90a0, 0.5); sg.position.copy(sto.position); scene.add(sg);
  const head = h.j.head.getWorldPosition(V(0, 0, 0)).add(V(0.12, 0.2, 0));
  const ms = [0.25, 0.55, 0.85].map((u, i) => { const m = messenger('body', i === 1 ? 1.1 : 0.8); m.position.lerpVectors(sto.position, head, u).add(V(0.16 * Math.sin(u * Math.PI), 0, 0.14)); scene.add(m); return m; });
  const trail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([sto.position.clone().add(V(0, 0.05, 0.1)), sto.position.clone().lerp(head, 0.5).add(V(0.16, 0, 0.16)), head.clone().add(V(0, 0, 0.1))]), 40, 0.006, 8), new THREE.MeshBasicMaterial({ color: 0x9af0ff, transparent: true, opacity: 0.6, toneMapped: false })); scene.add(trail);
  const hg = glowSprite(0x9af0ff, 0.6); hg.position.copy(head); scene.add(hg);
  const c = cam(34);
  return { scene, camera: c, update() { place(c, [0.75, 1.3, 2.4], [0.0, 1.12, 0.1]); return { dof: { focus: c.position.distanceTo(V(0, 1.2, 0.1)), aperture: 0.004, maxblur: 0.01 }, bloom: 0.7 }; } };
}

// ============ 4: inside the head — "I'm full!" ============
function o4({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-1, 3, 4], sun: 1.6 }); sky(scene, 'body'); lights(scene, { key: [0xffe0e0, 2.0], hemi: [0xffb0c0, 0x400818, 0.7], rim: [0xff8090, 1.8] });
  const b = brain(); b.scale.setScalar(0.5); b.position.set(0, 1.5, -0.2); b.rotation.y = -0.4; scene.add(b);
  for (let i = 0; i < 9; i++) { const s = glowSprite(0x60ff90, 0.18 + (i % 3) * 0.05); const a = i * 0.8; s.position.set(Math.cos(a) * 0.3, 1.5 + Math.sin(a * 1.7) * 0.18, 0.05 + Math.sin(a) * 0.15); scene.add(s); }
  const m = messenger('body', 1.6); m.position.set(0.18, 1.32, 0.35); m.rotation.y = -0.3; scene.add(m);
  const sign = label('FULL!', 0.22, 0.1, { bg: '#18b048', fg: '#ffffff', font: 'bold 150px Montserrat, Arial' }); sign.position.set(0.28, 1.48, 0.38); sign.rotation.y = -0.3; scene.add(sign);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 8), phys(0x8a5a2a)); pole.position.set(0.28, 1.38, 0.375); scene.add(pole);
  const c = cam(36);
  return { scene, camera: c, update() { place(c, [0.3, 1.45, 1.95], [0.06, 1.45, 0]); return { dof: { focus: c.position.distanceTo(m.position), aperture: 0.006, maxblur: 0.01 }, bloom: 0.9 }; } };
}

// ============ 5: the body's messenger vanishes in minutes ============
function o5({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-1, 3, 4], sun: 1.6 }); sky(scene, 'body'); lights(scene, { key: [0xffe0e0, 2.0], hemi: [0xffb0c0, 0x400818, 0.7], rim: [0xff8090, 1.8] });
  const m = messenger('body', 2.0); m.position.set(-0.05, 1.45, 0); scene.add(m);
  m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; } });
  const sp = sparks(160, { speed: 0.5, spread: 1.6, gravity: 0.1, life: 1.5, size: 0.02, seed: 6, dir: V(1, 0.4, 0), color: [0.5, 0.95, 1] }); sp.position.copy(m.position); scene.add(sp); sp.update(0.5);
  const sw = stopwatch('2 min'); sw.position.set(0.0, 1.9, -0.2); sw.rotation.set(0, -0.3, 0.1); scene.add(sw);
  const c = cam(36);
  return { scene, camera: c, update() { place(c, [0.0, 1.6, 1.45], [0.0, 1.62, 0]); return { dof: { focus: c.position.distanceTo(m.position), aperture: 0.005, maxblur: 0.01 }, bloom: 0.9 }; } };
}

// ============ 6: Ozempic = a copy that lasts a whole week ============
function o6({ makeStage }) {
  const scene = makeStage({ shadowSize: 1.6, sunDir: [-2, 5, 4], sun: 2.4 }); sky(scene, 'studio'); lights(scene);
  const cal = calendar(); cal.position.set(0, 0.3, -0.3); cal.rotation.x = -0.15; scene.add(cal);
  const m = messenger('oz', 2.2); m.position.set(-0.08, 0.14, 0.2); scene.add(m);
  const p = pen(); p.scale.setScalar(2.4); p.position.set(0.2, 0.16, 0.12); p.rotation.z = -0.2; scene.add(p);
  const c = cam(34);
  return { scene, camera: c, update() { place(c, [0.05, 0.5, 1.85], [0.02, 0.32, 0]); return { dof: { focus: c.position.distanceTo(m.position), aperture: 0.005, maxblur: 0.01 }, bloom: 0.6 }; } };
}

// ============ 7: the stomach empties slowly ============
function o7({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-1, 3, 4], sun: 1.6 }); sky(scene, 'body'); lights(scene, { key: [0xffe0e0, 2.2], hemi: [0xffb0c0, 0x400818, 0.8], rim: [0xff8090, 1.8] });
  const s = stomach({ opacity: 0.55 }); s.scale.setScalar(4.2); s.position.set(0.1, 1.45, -0.3); scene.add(s);
  const foods = [0xe0a020, 0x8a3a10, 0x3a8a2a, 0xfaf6ec, 0xd8a060];
  for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035 + (i % 4) * 0.008, 1), phys(foods[i % 5], { roughness: 0.6 })); const a = i * 2.4; f.position.set(0.1 + Math.cos(a) * 0.17 + 0.05, 1.37 + Math.sin(a * 1.3) * 0.13 - 0.1, -0.3 + Math.sin(a) * 0.08); scene.add(f); }
  const exitP = V(0.1 - 0.16 * 4.2, 1.45 - 0.03 * 4.2, -0.3);
  const t = turtle(); t.scale.setScalar(2.2); t.position.copy(exitP).add(V(0.12, -0.05, 0.35)); t.rotation.y = -1.2; scene.add(t);
  const sign = label('SLOW', 0.2, 0.08, { bg: '#f0c018', fg: '#222', font: 'bold 150px Montserrat, Arial' }); sign.position.copy(exitP).add(V(0.16, 0.18, 0.33)); scene.add(sign);
  const c = cam(38);
  return { scene, camera: c, update() { place(c, [-0.15, 1.5, 2.3], [-0.12, 1.38, -0.2]); return { dof: { focus: c.position.distanceTo(V(-0.1, 1.4, -0.2)), aperture: 0.003, maxblur: 0.008 }, bloom: 0.6 }; } };
}

// ============ 8: helps clear sugar from the blood ============
function o8({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-1, 3, 4], sun: 1.2 }); sky(scene, 'body'); lights(scene, { key: [0xffd0d0, 1.6], hemi: [0xff9090, 0x300410, 0.8], rim: [0xff6070, 1.6] });
  const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 8, 48, 1, true), phys(0xb0283a, { side: THREE.BackSide, roughness: 0.6 })); vessel.rotation.x = Math.PI / 2; vessel.position.set(0, 1.5, -2.5); scene.add(vessel);
  const r = (() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 26; i++) { const c = redCell(); c.position.set((r() - 0.5) * 0.9, 1.5 + (r() - 0.5) * 0.8, -0.4 - r() * 4); c.rotation.set(r() * 3, r() * 3, 0); scene.add(c); }
  for (let i = 0; i < 8; i++) { const sc = sugarCube(0.06); sc.position.set((r() - 0.5) * 0.7, 1.5 + (r() - 0.5) * 0.6, -0.3 - r() * 2.5); sc.rotation.set(r(), r(), r()); scene.add(sc); }
  const k1 = key(); k1.scale.setScalar(1.6); k1.position.set(-0.12, 1.55, 0.2); k1.rotation.set(0.3, 0.4, 0.2); scene.add(k1);
  const near = sugarCube(0.09); near.position.set(0.12, 1.45, 0.25); near.rotation.set(0.4, 0.6, 0.1); scene.add(near);
    const c = cam(40);
  return { scene, camera: c, update() { place(c, [0.0, 1.5, 0.95], [0, 1.5, -1]); return { dof: { focus: c.position.distanceTo(k1.position), aperture: 0.006, maxblur: 0.01 }, bloom: 0.45 }; } };
}

// ============ 9: people eat less → the weight comes off ============
function o9({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-2, 5, 4], sun: 2.2 }); sky(scene, 'studio'); lights(scene);
  const sc = bathScale('▼ 12 kg'); scene.add(sc);
  const big = label('▼ kg', 0.5, 0.25, { bg: '#18b048', fg: '#ffffff', font: 'bold 150px Montserrat, Arial' }); big.position.set(0.58, 1.25, 0.1); big.rotation.y = -0.15; scene.add(big);
  const h = man(); h.root.position.y = 0.05; scene.add(h.root);
  h.setPose({ ...STAND, neck: [0.35, 0, 0], head: [0.25, 0, 0], lSh: [-0.2, 0, 0.5], rSh: [-0.2, 0, -0.5], lEl: [-1.6, 0, 0], rEl: [-1.6, 0, 0] });
  h.hands.l.set({ curl: 0.9, thumb: 0.7 }); h.hands.r.set({ curl: 0.9, thumb: 0.7 });
  face(h, { open: 0.5, smL: 0.9, smR: 0.9, browUp: [0.6, 0.6], lidU: 1.1, look: [0, -0.6] });
  const c = cam(36);
  return { scene, camera: c, update() { place(c, [0.55, 1.05, 3.3], [0.18, 0.95, 0]); return { dof: { focus: c.position.distanceTo(V(0, 1.0, 0.1)), aperture: 0.003, maxblur: 0.008 }, bloom: 0.4 }; } };
}

// ============ 10: side effect — nausea ============
function o10({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-2, 5, 4], sun: 2.2 }); sky(scene, 'studio'); lights(scene);
  const h = man(); scene.add(h.root);
  h.head.root.traverse(o => { if (o.isMesh && o.material?.color && o.material.sheen !== undefined && o.material.vertexColors) { o.material = o.material.clone(); o.material.color.lerp(new THREE.Color(0x7ab84a), 0.45); } });
  h.setPose({ ...STAND, spine: [0.15, 0, 0], chest: [0.12, 0, 0], neck: [0.15, 0, 0], head: [0.1, 0, 0.1] });
  scene.updateMatrixWorld(true);
  const belly = h.j.spine.localToWorld(V(0.0, 0.08, 0.2));
  ikArm(h, 'l', belly.clone().add(V(0.05, 0, 0)), V(0.6, 0.9, 0.2), V(0, 0, 1)); ikArm(h, 'r', h.j.head.getWorldPosition(V(0, 0, 0)).add(V(-0.02, -0.08, 0.14)), V(-0.6, 1.0, 0.2), V(0, 0, 1));
  h.hands.l.set({ curl: 0.3 }); h.hands.r.set({ curl: 0.6, thumb: 0.5 });
  face(h, { open: 0.2, smL: -0.5, smR: -0.5, browUp: [0.8, 0.8], browIn: -0.4, lidU: 1.35, look: [0, -0.2] });
  const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.008, 8, 64, Math.PI * 1.6), new THREE.MeshBasicMaterial({ color: 0x6ad040, toneMapped: false })); swirl.position.copy(h.j.head.getWorldPosition(V(0, 0, 0))).add(V(0, 0.2, 0)); swirl.rotation.x = Math.PI / 2 - 0.3; scene.add(swirl);
  const sw2 = swirl.clone(); sw2.scale.setScalar(0.65); sw2.position.y += 0.03; sw2.rotation.z = 1.2; scene.add(sw2);
  const c = cam(34);
  return { scene, camera: c, update() { place(c, [0.25, 1.5, 1.45], [0.0, 1.45, 0]); return { dof: { focus: c.position.distanceTo(V(0, 1.6, 0.1)), aperture: 0.004, maxblur: 0.008 }, bloom: 0.4 }; } };
}

// ============ 11: stop it → most of the weight can come back ============
function o11({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5, sunDir: [-2, 5, 4], sun: 2.2 }); sky(scene, 'studio'); lights(scene);
  const gr = curveGraph(); gr.position.set(0.1, 2.0, -0.7); gr.scale.setScalar(0.85); scene.add(gr);
  const h = man(); h.root.position.set(-0.12, 0, 0.25); h.root.rotation.y = 0.1; scene.add(h.root);
  h.setPose({ ...STAND, chest: [-0.05, 0, 0], neck: [-0.05, 0, 0], head: [-0.05, -0.1, 0.05] });
  h.setPose({ ...STAND, chest: [-0.05, 0, 0], neck: [-0.05, 0, 0], head: [-0.05, -0.1, 0.05], lSh: [-0.3, 0, 0.6], rSh: [-0.3, 0, -0.6], lEl: [-1.3, 0, 0], rEl: [-1.3, 0, 0] });
  h.hands.l.set({ curl: 0.05, spread: 0.5 }); h.hands.r.set({ curl: 0.05, spread: 0.5 });
  face(h, { open: 0.75, browUp: [1, 1], lidU: 0.95, lidL: 2.15, look: [0, 0] });
  const c = cam(36);
  return { scene, camera: c, update() { place(c, [0.0, 1.55, 2.9], [0.02, 1.62, -0.2]); return { dof: { focus: c.position.distanceTo(V(0, 1.6, 0.1)), aperture: 0.002, maxblur: 0.006 }, bloom: 0.4 }; } };
}

// ============ 12: India — cheaper copies went on sale in 2026 ============
function o12({ makeStage }) {
  const scene = makeStage({ shadowSize: 2, sunDir: [-2, 5, 4], sun: 2.2 }); sky(scene, 'studio'); lights(scene);
  const shelfM = phys(0xf4f6f8, { roughness: 0.5 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.05), phys(0x18a060, { roughness: 0.7 })); back.position.set(0, 1.3, -0.35); scene.add(back);
  const cols = [0x1a5ad8, 0xe0342c, 0x18b048, 0xf0a018, 0x8a40d0];
  [0.75, 1.15, 1.55].forEach((y, r) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.4), shelfM); s.position.set(0, y, -0.15); s.castShadow = s.receiveShadow = true; scene.add(s);
    for (let i = 0; i < 9; i++) { const p = pen(); p.scale.setScalar(1.9); p.children.forEach(ch => { if (ch.material?.color?.getHex() === 0x1a5ad8) { ch.material = ch.material.clone(); ch.material.color.set(cols[(i + r) % 5]); } }); p.position.set(-0.6 + i * 0.15, y + 0.14, -0.15 + (i % 2) * 0.06); scene.add(p); }
  });
  const tag = label('₹ ↓', 0.42, 0.2, { bg: '#f0c018', fg: '#1a1a1a', font: 'bold 160px Arial' }); tag.position.set(0.25, 1.95, -0.1); tag.rotation.z = -0.08; scene.add(tag);
  const tag2 = label('2026', 0.3, 0.12, { bg: '#ffffff', fg: '#e0342c', font: 'bold 150px Montserrat, Arial' }); tag2.position.set(-0.35, 1.95, -0.1); tag2.rotation.z = 0.06; scene.add(tag2);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.5), phys(0xffffff, { roughness: 0.4 })); counter.position.set(0, 0.45, 0.7); counter.castShadow = counter.receiveShadow = true; scene.add(counter);
  const c = cam(36);
  return { scene, camera: c, update() { place(c, [0.1, 1.55, 2.4], [0.0, 1.35, -0.2]); return { dof: { focus: c.position.distanceTo(V(0, 1.3, -0.15)), aperture: 0.002, maxblur: 0.006 }, bloom: 0.4 }; } };
}

// ============ 13: "It's a medicine, not a shortcut. Only with a doctor." ============
function o13({ makeStage }) {
  const scene = makeStage({ shadowSize: 2.5, sunDir: [-2, 5, 4], sun: 2.2 }); sky(scene, 'studio'); lights(scene);
  const dr = makeModern({ skin: 0x8a5638, shirt: 0x6a9ad8, pants: 0x3a3f48, hair: 0x2a2a2a, coat: true, glasses: true, beard: 'short', seed: 33 });
  dr.root.position.set(-0.26, 0, 0); dr.root.rotation.y = 0.45; scene.add(dr.root);
  dr.setPose({ ...STAND, neck: [0, -0.15, 0], head: [0.02, -0.2, 0.04] });
  scene.updateMatrixWorld(true);
  ikArm(dr, 'r', V(-0.5, 1.58, 0.22), V(-1.0, 0.9, 0.0), V(0.3, 0, 1)); dr.hands.r.set({ fing: [0.0, 0.95, 0.95, 0.95], thumb: 0.8 });
  ikArm(dr, 'l', V(-0.05, 1.12, 0.25), V(0.2, 0.8, -0.4), V(0, 1, 0.2)); dr.hands.l.set({ curl: 0.75, thumb: 0.6 });
  face(dr, { open: 0.35, smL: 0.25, smR: 0.25, browUp: [0.3, 0.6], lidU: 1.15, look: [0.1, 0.05] });
  scene.updateMatrixWorld(true);
  const p = pen(); p.scale.setScalar(1.6); p.position.copy(W(dr, 'l', V(0, -0.06, 0.035))); p.rotation.z = Math.PI / 2 - 0.3; scene.add(p);
  const h = man(); h.root.position.set(0.42, 0, -0.1); h.root.rotation.y = -0.6; scene.add(h.root);
  h.setPose({ ...STAND, head: [0.05, 0.1, 0] }); face(h, { smL: 0.3, smR: 0.3, look: [-0.3, 0], browUp: [0.3, 0.3] });
  const c = cam(36);
  return { scene, camera: c, update() { place(c, [-0.1, 1.55, 2.85], [-0.1, 1.38, 0]); return { dof: { focus: c.position.distanceTo(V(-0.3, 1.6, 0)), aperture: 0.002, maxblur: 0.006 }, bloom: 0.4 }; } };
}

const B = [o1, o2, o3, o4, o5, o6, o7, o8, o9, o10, o11, o12, o13];
export const SHOTS = B.map((build, i) => ({ start: i, end: i + 1, build }));

// High-detail hero characters for close-ups: sculpted head with morphs, rigged eyes/lids/brows,
// articulated hands, costumes that hide the joints. Built on the makeHuman skeleton.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makeHuman, torsoShell } from './human.js';
import { materials } from './materials.js';
import { rng } from './textures.js';

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const G = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
const shadow = o => { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
const mesh = (g, m, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => { const x = new THREE.Mesh(g, m); x.position.set(...p); x.scale.set(...s); x.rotation.set(...r); return x; };
const SPH = (seg = 32) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75));

// ---------------- materials ----------------
export const GOLD = new THREE.MeshPhysicalMaterial({ color: 0xe8b450, metalness: 1, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.2 });
export const GOLD_DARK = new THREE.MeshPhysicalMaterial({ color: 0xa8742a, metalness: 1, roughness: 0.38 });
export const RUBY = new THREE.MeshPhysicalMaterial({ color: 0xc00c22, roughness: 0.05, clearcoat: 1, emissive: 0x4a0008, emissiveIntensity: 0.6 });
export const EMERALD = new THREE.MeshPhysicalMaterial({ color: 0x0a9a5a, roughness: 0.05, clearcoat: 1, emissive: 0x00301a, emissiveIntensity: 0.6 });
export const PEARL = new THREE.MeshPhysicalMaterial({ color: 0xf4eee0, roughness: 0.2, clearcoat: 1, sheen: 1, sheenColor: new THREE.Color(0xffe8f0) });
const EYEWHITE = new THREE.MeshPhysicalMaterial({ color: 0xece6dc, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
const BLACK = new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.3 });
const MOUTH = new THREE.MeshStandardMaterial({ color: 0x1e0806, roughness: 0.9 });
const TEETH = new THREE.MeshStandardMaterial({ color: 0xeee6d6, roughness: 0.35 });
const CATCH = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });

export function skinMat(color) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, sheen: 0.7, sheenColor: new THREE.Color(0xff8a6a), sheenRoughness: 0.55, bumpMap: materials().skin.bumpMap, bumpScale: 0.25, clearcoat: 0.06, clearcoatRoughness: 0.5 });
}
function hairTex(seed = 4, dark = '#0b0806', light = '#3a2a20') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d'); const r = rng(seed);
  x.fillStyle = dark; x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 1400; i++) { x.strokeStyle = light; x.globalAlpha = 0.15 + r() * 0.35; x.lineWidth = 0.6 + r(); const px = r() * 256, py = r() * 512; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + (r() - 0.5) * 12, py + 30, px + (r() - 0.5) * 10, py + 60 + r() * 40); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function hairMat(color = 0x14100c, seed = 4) {
  const base = new THREE.Color(color), hi = base.clone().lerp(new THREE.Color(0x8a6a50), 0.35);
  const t = hairTex(seed, '#' + base.getHexString(), '#' + hi.getHexString());
  return new THREE.MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: 2.5, roughness: 0.55, sheen: 1, sheenColor: new THREE.Color(0x8a7060), sheenRoughness: 0.35, side: THREE.DoubleSide });
}
// ornate brocade / filigree: returns {map, metal}
export function brocade(base = '#1a0a0e', line = '#d8a446', seed = 3, motif = 'paisley', rep = [6, 4]) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const m = document.createElement('canvas'); m.width = m.height = S; const y = m.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S); y.fillStyle = '#000'; y.fillRect(0, 0, S, S);
  const r = rng(seed);
  for (let i = 0; i < 4000; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.03})`; x.fillRect(r() * S, r() * S, r() * 3, r() * 3); }
  const draw = (g, col) => {
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 7;
    // border bands
    for (const yy of [18, S - 18]) { g.beginPath(); g.moveTo(0, yy); g.lineTo(S, yy); g.stroke(); }
    for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(k * 32 + 16, 40, 7, 0, 7); g.fill(); g.beginPath(); g.arc(k * 32 + 16, S - 40, 7, 0, 7); g.fill(); }
    g.lineWidth = 5;
    for (const [cx, cy] of [[S / 4, S / 4 + 20], [3 * S / 4, 3 * S / 4 - 20], [3 * S / 4, S / 4 + 20], [S / 4, 3 * S / 4 - 20]]) {
      if (motif === 'paisley') {
        g.beginPath(); g.ellipse(cx, cy + 10, 42, 60, 0.5, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.ellipse(cx + 4, cy + 14, 22, 34, 0.5, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(cx - 30, cy - 40); g.quadraticCurveTo(cx - 10, cy - 90, cx + 30, cy - 70); g.stroke();
        for (let a = 0; a < 8; a++) { g.beginPath(); g.arc(cx + 4 + Math.cos(a * 0.8) * 46, cy + 14 + Math.sin(a * 0.8) * 62, 5, 0, 7); g.fill(); }
      } else { // lotus diamond
        g.beginPath(); g.moveTo(cx, cy - 70); g.lineTo(cx + 60, cy); g.lineTo(cx, cy + 70); g.lineTo(cx - 60, cy); g.closePath(); g.stroke();
        for (let a = 0; a < 8; a++) { g.save(); g.translate(cx, cy); g.rotate(a * Math.PI / 4); g.beginPath(); g.ellipse(0, -22, 9, 20, 0, 0, Math.PI * 2); g.stroke(); g.restore(); }
        g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill();
      }
    }
  };
  draw(x, line); draw(y, '#fff');
  const mk = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t; };
  return { map: mk(c, true), metal: mk(m, false) };
}
export function brocadeMat(base, line, opts = {}) {
  const b = brocade(base, line, opts.seed ?? 3, opts.motif ?? 'paisley', opts.rep ?? [6, 4]);
  return new THREE.MeshPhysicalMaterial({ map: b.map, metalnessMap: b.metal, metalness: opts.metal ?? 0.9, roughness: opts.rough ?? 0.55, sheen: opts.sheen ?? 0.6, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.5, bumpMap: b.metal, bumpScale: 1.5, side: THREE.DoubleSide });
}

// tube whose radius follows r(u) and optional flattening
function taperTube(pts, rFn, { seg = 48, rad = 10, flat = 1, mat }) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false);
  const P = g.attributes.position, fr = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u), r = rFn(u);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j; const v = new THREE.Vector3(P.getX(k), P.getY(k), P.getZ(k)).sub(c);
      const nb = fr.binormals[i], nn = fr.normals[i];
      const a = v.dot(nn), b = v.dot(nb);
      const w = c.clone().addScaledVector(nn, a * r).addScaledVector(nb, b * r * flat);
      P.setXYZ(k, w.x, w.y, w.z);
    }
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
// flat cloth strip along a path; side(u) gives the width direction
export function strip(pts, width, mat, { seg = 40, side = () => new THREE.Vector3(1, 0, 0), wFn = () => 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u), s = side(u).clone().normalize().multiplyScalar(width * wFn(u) / 2);
    pos.push(c.x - s.x, c.y - s.y, c.z - s.z, c.x + s.x, c.y + s.y, c.z + s.z); uv.push(0, u * 4, 1, u * 4);
    if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// ---------------- head ----------------
const S = 0.1;
function shape(x, y, z, o) {
  const front = sm(0.1, 0.85, z);
  let X = x * 0.8, Y = y * 1.12, Z = z * 0.94;
  if (z < 0) Z *= 1.06;
  if (y < 0) { const t = -y; X *= 1 - o.jaw * t ** 1.7; Z *= 1 - 0.06 * t * (1 - front); }
  X *= 1 - 0.05 * G(y, 0.35, 0.25);
  Z -= 0.05 * front * G(y, 0.1, 0.5);
  Z += 0.055 * front * G(y, 0.27, 0.07) * G(x, 0, 0.55);                 // brow ridge
  for (const s of [-1, 1]) {
    Z -= 0.075 * front * G(x, s * 0.34, 0.13) * G(y, 0.14, 0.085);     // eye sockets
    Z += (0.035 - o.hollow * 0.05) * front * G(x, s * 0.46, 0.14) * G(y, -0.06, 0.12); // cheekbones
    Z -= o.hollow * 0.06 * front * G(x, s * 0.42, 0.14) * G(y, -0.35, 0.14);        // hollow cheeks
  }
  Z += 0.05 * front * G(x, 0, 0.26) * G(y, -0.45, 0.16);                // muzzle
  Z += 0.06 * front * G(x, 0, 0.2) * G(y, -0.82, 0.12) * o.chin;        // chin
  Y -= 0.08 * front * sm(-0.5, -0.9, y);
  return [X, Y, Z];
}
const PIV = [0, -0.12, -0.25]; // jaw hinge (unit)
function jawRot(Y, Z, a) { const y = Y - PIV[1], z = Z - PIV[2]; return [PIV[1] + y * Math.cos(a) - z * Math.sin(a), PIV[2] + y * Math.sin(a) + z * Math.cos(a)]; }
const JAW_A = 0.32;

function headGeometry(o) {
  const g = new THREE.SphereGeometry(1, 192, 144);
  const P = g.attributes.position, n = P.count;
  const open = new Float32Array(n * 3), smL = new Float32Array(n * 3), smR = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const tint = new THREE.Color(o.blush ?? 0xff9080);
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    const [X, Y, Z] = shape(x, y, z, o);
    P.setXYZ(i, X * S, Y * S, Z * S);
    const front = sm(0.1, 0.85, z);
    // jaw open
    const w = sm(-0.4, -0.56, y) * sm(-0.6, 0.15, z);
    const [Y2, Z2] = jawRot(Y, Z, JAW_A);
    open[i * 3 + 1] = (Y2 - Y) * w * S; open[i * 3 + 2] = (Z2 - Z) * w * S;
    // smiles (per side)
    for (const [arr, s] of [[smL, 1], [smR, -1]]) {
      const k = G(x, s * 0.22, 0.11) * G(y, -0.47, 0.1) * front;
      const ch = G(x, s * 0.35, 0.15) * G(y, -0.22, 0.12) * front;
      arr[i * 3] = s * 0.03 * k * S; arr[i * 3 + 1] = (0.07 * k + 0.035 * ch) * S; arr[i * 3 + 2] = (-0.02 * k + 0.015 * ch) * S;
    }
    // vertex tint: warm cheeks/nose/lips, darker around eyes, lighter forehead
    let r = 1, gg = 1, b = 1;
    const cheek = Math.max(G(x, 0.42, 0.18), G(x, -0.42, 0.18)) * G(y, -0.2, 0.18) * front;
    const lips = G(x, 0, 0.2) * G(y, -0.47, 0.06) * front;
    const eyes = Math.max(G(x, 0.34, 0.16), G(x, -0.34, 0.16)) * G(y, 0.16, 0.1) * front;
    const k1 = cheek * 0.35 + lips * 0.6;
    r = 1 + (tint.r - 1) * k1 * 0.4; gg = 1 + (tint.g - 1) * k1 * 0.7; b = 1 + (tint.b - 1) * k1 * 0.7;
    const d = 1 - eyes * (o.eyeShade ?? 0.28); r *= d; gg *= d; b *= d;
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = b;
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.morphAttributes.position = [new THREE.BufferAttribute(open, 3), new THREE.BufferAttribute(smL, 3), new THREE.BufferAttribute(smR, 3)];
  g.morphTargetsRelative = true;
  return g;
}
export function surf(x, y, o, inset = 0) { // shaped surface point (meters) toward unit dir (x,y,+z)
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const [X, Y, Z] = shape(x, y, z, o);
  return new THREE.Vector3(X * S, Y * S, Z * S - inset);
}
// alpha mask over sphere UVs: fn(u around [0..1], v up [0..1]) -> 0..1 ; u=0.25 is the face
function maskTex(fn, W = 512, H = 256, seed = 1) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const img = x.createImageData(W, H); const r = rng(seed);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const a = fn(i / W, 1 - j / H, r) * 255; const k = (j * W + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.max(0, Math.min(255, a)); img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); const t = new THREE.CanvasTexture(c); return t;
}
const du = (u, c = 0.25) => { let d = Math.abs(u - c); return Math.min(d, 1 - d); }; // angular distance in u

function makeEye(r, skin, irisCol, lashCol) {
  const g = new THREE.Group(), ball = new THREE.Group(); g.add(ball);
  ball.add(mesh(SPH(32), EYEWHITE, [0, 0, 0], [r, r, r]));
  const irisM = new THREE.MeshPhysicalMaterial({ color: irisCol, roughness: 0.15, clearcoat: 1 });
  ball.add(mesh(SPH(32), irisM, [0, 0, r * 0.84], [r * 0.5, r * 0.5, r * 0.22]));
  ball.add(mesh(SPH(24), BLACK, [0, 0, r * 0.93], [r * 0.24, r * 0.24, r * 0.12]));
  const hl = mesh(SPH(12), CATCH, [r * 0.3, r * 0.3, r * 0.95], [r * 0.09, r * 0.09, r * 0.05]); g.add(hl);
  const L = 1.7, LL = 1.05, R1 = r * 1.1, R2 = r * 1.07;
  const lidU = new THREE.Group(); g.add(lidU);
  lidU.add(new THREE.Mesh(new THREE.SphereGeometry(R1, 40, 20, 0, Math.PI * 2, 0, L), skin));
  const lashM = new THREE.MeshStandardMaterial({ color: lashCol, roughness: 0.6 });
  const lash = new THREE.Mesh(new THREE.TorusGeometry(R1 * Math.sin(L), r * 0.1, 6, 40, Math.PI), lashM); lash.rotation.x = Math.PI / 2; lash.position.y = R1 * Math.cos(L); lash.scale.y = 1.0; lidU.add(lash);
  const crease = new THREE.Mesh(new THREE.TorusGeometry(R1 * 1.04 * Math.sin(1.2), r * 0.04, 4, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.25 })); crease.rotation.x = Math.PI / 2; crease.position.y = R1 * 1.04 * Math.cos(1.2); g.add(crease);
  const lidL = new THREE.Group(); g.add(lidL);
  lidL.add(new THREE.Mesh(new THREE.SphereGeometry(R2, 40, 14, 0, Math.PI * 2, Math.PI - LL, LL), skin));
  const lashL = new THREE.Mesh(new THREE.TorusGeometry(R2 * Math.sin(Math.PI - LL), r * 0.05, 4, 32, Math.PI), lashM); lashL.rotation.x = Math.PI / 2; lashL.position.y = R2 * Math.cos(Math.PI - LL); lidL.add(lashL);
  g.set = (up, lo, yaw, pitch) => {
    ball.rotation.set(-pitch, yaw, 0, 'YXZ');
    lidU.rotation.x = up - pitch * 0.6 - L;
    lidL.rotation.x = Math.max(lo - pitch * 0.3, up + 0.04) - (Math.PI - LL);
  };
  shadow(g); hl.castShadow = false; crease.castShadow = false;
  return g;
}

function bentCapsule(r, len, mat, { bendY = 0, bendZ = 0, sx = 1, sz = 0.6 } = {}) {
  const g = new THREE.CapsuleGeometry(r, len, 6, 20); g.rotateZ(Math.PI / 2);
  const P = g.attributes.position, h = len / 2 + r;
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), k = (x / h) ** 2; P.setY(i, P.getY(i) + bendY * k); P.setZ(i, P.getZ(i) * sz - bendZ * k); P.setX(i, x * sx); }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// o: skin, hair, brow, beard ('short'|'long'|'none'), moustache ('curl'|'droop'|'none'), jaw, chin, hollow, iris, hairline ('crown'|'turban'), age
export function makeHead(o) {
  o = { jaw: 0.3, chin: 1, hollow: 0, ...o };
  const skin = o.skinMat;
  const headSkin = skin.clone(); headSkin.vertexColors = true;
  const root = new THREE.Group(); root.position.y = 0.055;
  const geo = headGeometry(o);
  const face = new THREE.Mesh(geo, headSkin); root.add(face);
  const morphers = [face];
  const hair = o.hairMat, browM = o.browMat || hair;
  // jaw group (pivot at hinge)
  const jaw = new THREE.Group(); jaw.position.set(0, PIV[1] * S, PIV[2] * S); root.add(jaw);
  const toJaw = v => v.clone().sub(jaw.position);
  // nose
  const ng = SPH(48); { const P = ng.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const t = (1 - y) / 2; P.setXYZ(i, x * (0.045 + 0.075 * t) * S, y * 0.2 * S, z * (0.05 + 0.1 * t ** 1.4) * S); } ng.computeVertexNormals(); }
  const nb = surf(0, -0.03, o); const nose = new THREE.Mesh(ng, headSkin.clone()); nose.material.vertexColors = false; nose.position.set(0, nb.y, nb.z - 0.045 * S); nose.rotation.x = -0.12; root.add(nose);
  const tip = surf(0, -0.2, o); root.add(mesh(SPH(32), nose.material, [0, tip.y + 0.012 * S, tip.z + 0.06 * S], [0.062 * S, 0.056 * S, 0.06 * S]));
  for (const s of [-1, 1]) root.add(mesh(SPH(24), nose.material, [s * 0.072 * S, tip.y - 0.008 * S, tip.z + 0.0 * S], [0.04 * S, 0.036 * S, 0.042 * S]));
  for (const s of [-1, 1]) root.add(mesh(SPH(12), MOUTH, [s * 0.036 * S, tip.y - 0.034 * S, tip.z + 0.03 * S], [0.018 * S, 0.008 * S, 0.016 * S]));
  // ears
  for (const s of [-1, 1]) { const e = mesh(SPH(32), nose.material, [s * 0.775 * S, 0.0, -0.06 * S], [0.12 * S, 0.27 * S, 0.17 * S], [0, s * 0.35, s * 0.08]); root.add(e); }
  // eyes
  const eyes = {}; const er = o.eyeR ?? 0.0135;
  for (const s of [-1, 1]) {
    const p = surf(s * 0.34, 0.14, o); const e = makeEye(er, headSkin.clone(), o.iris ?? 0x3a2212, o.lash ?? 0x0a0604);
    e.traverse(m => { if (m.isMesh && m.material.vertexColors) m.material.vertexColors = false; });
    e.position.set(p.x, p.y, p.z + 0.003 - er); e.rotation.y = s * 0.1; root.add(e); eyes[s] = e;
  }
  // brows
  const brows = {};
  for (const s of [-1, 1]) {
    const bp = surf(s * 0.33, 0.29, o);
    const b = new THREE.Group(); b.position.set(bp.x, bp.y, bp.z + 0.002); root.add(b);
    const br = taperTube([[-s * 0.016, -0.002, -0.001], [s * 0.004, 0.003, 0.001], [s * 0.022, 0.0, -0.003], [s * 0.032, -0.006, -0.008]], u => (o.browW ?? 0.0042) * (1.15 - 0.75 * u), { mat: browM, flat: 0.55, seg: 24, rad: 8 });
    b.add(br); b.rotation.y = s * 0.25; brows[s] = b;
  }
  // mouth: dark interior, teeth, lips
  const mp = surf(0, -0.47, o);
  const inner = mesh(SPH(32), MOUTH, [0, mp.y, mp.z - 0.004], [0.022, 0.002, 0.008]); root.add(inner);
  const teeth = mesh(SPH(24), TEETH, [0, mp.y + 0.0015, mp.z - 0.0035], [0.016, 0.0035, 0.006]); root.add(teeth);
  const lipM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(o.lip ?? 0x8a4a3e), roughness: 0.38, clearcoat: 0.25, sheen: 0.5, sheenColor: new THREE.Color(0xffb0a0) });
  const lipU = bentCapsule(0.0042, 0.03, lipM, { bendY: -0.003, bendZ: 0.006, sz: 0.55 }); lipU.position.set(0, mp.y + 0.0042, mp.z - 0.0005); root.add(lipU);
  const lipLp = toJaw(new THREE.Vector3(0, mp.y - 0.004, mp.z - 0.001));
  const lipL = bentCapsule(0.0048, 0.024, lipM, { bendY: 0.003, bendZ: 0.007, sz: 0.6 }); lipL.position.copy(lipLp); jaw.add(lipL);
  // hair cap / beard shells (share morphs)
  const shell = (scale, mat) => { const m = new THREE.Mesh(geo, mat); m.scale.setScalar(scale); root.add(m); morphers.push(m); return m; };
  if (o.hairline !== 'none') {
    const hm = hair.clone(); hm.alphaMap = maskTex((u, v, r) => {
      const d = du(u); // 0 at face centre .. 0.5 back
      let thr = o.hairline === 'turban' ? 0.45 + 0.1 * sm(0.15, 0.0, d) : 0.73 - 0.03 * Math.cos(d * 30) * sm(0.12, 0.0, d);
      if (d > 0.12 && d < 0.2) thr = Math.min(thr, 0.5);                  // sideburns
      if (d > 0.2) thr = Math.min(thr, o.hairline === 'turban' ? 0.4 : 0.3); // back of head / nape
      return v > thr + (r() - 0.5) * 0.012 ? 1 : 0;
    }, 512, 256, 3);
    hm.alphaTest = 0.5; hm.transparent = false; hm.side = THREE.FrontSide;
    shell(1.035, hm);
  }
  if (o.beard && o.beard !== 'none') {
    const bm = (o.beardMat || hair).clone(); bm.alphaMap = maskTex((u, v, r) => {
      const d = du(u); if (d > 0.2) return 0;
      const top = o.beard === 'long' ? 0.36 : 0.34;
      const mouthHole = G(d, 0, 0.07) * G(v, 0.36, 0.035);
      const inRegion = v < top - 0.08 * sm(0.08, 0.2, d) ? 1 : 0;
      const cheekLine = d > 0.14 ? (v < 0.45 && v > 0.2 ? 1 : 0) : 0;
      const a = Math.max(inRegion, cheekLine * 0) * (1 - (mouthHole > 0.5 ? 1 : 0));
      return a * (r() < 0.985 ? 1 : 0);
    }, 512, 256, 5);
    bm.alphaTest = 0.5; bm.side = THREE.FrontSide;
    shell(1.03, bm);
  }
  // moustache
  if (o.moustache === 'curl') {
    for (const s of [-1, 1]) {
      const m = taperTube([[0, 0, 0], [s * 0.012, -0.002, -0.001], [s * 0.026, -0.008, -0.007], [s * 0.034, -0.004, -0.014], [s * 0.032, 0.004, -0.016]], u => 0.0055 * (1 - 0.8 * u) + 0.0012, { mat: o.beardMat || hair, flat: 0.7, seg: 30 });
      m.position.set(0, mp.y + 0.0095, mp.z + 0.003); root.add(m);
    }
  } else if (o.moustache === 'droop') {
    for (const s of [-1, 1]) {
      const m = taperTube([[0, 0, 0], [s * 0.012, -0.002, -0.002], [s * 0.022, -0.012, -0.006], [s * 0.026, -0.03, -0.006], [s * 0.026, -0.05, -0.002]], u => 0.004 * (1 - 0.7 * u) + 0.001, { mat: o.beardMat || hair, flat: 0.7, seg: 30 });
      m.position.set(0, mp.y + 0.009, mp.z + 0.003); root.add(m);
    }
  }
  if (o.beard === 'long') { // long pointed beard on the jaw
    const cp = toJaw(surf(0, -0.8, o));
    const lb = taperTube([[0, 0.012, -0.02], [0, -0.025, 0.02], [0, -0.075, 0.05], [0.004, -0.125, 0.07], [0.012, -0.17, 0.075]], u => 0.045 * (1 - u) ** 1.2 + 0.003, { mat: o.beardMat || hair, flat: 0.55, seg: 40, rad: 16 });
    lb.position.copy(cp); lb.scale.x = 1.4; jaw.add(lb);
  }
  if (o.tilak) { const tp = surf(0, 0.42, o); root.add(mesh(SPH(12), new THREE.MeshStandardMaterial({ color: o.tilak, roughness: 0.5 }), [0, tp.y, tp.z + 0.0005], [0.0028, 0.016, 0.002])); }
  shadow(root);
  const st = { open: 0, smL: 0, smR: 0, look: [0, 0], lidU: 1.15, lidL: 2.05, blink: 0, browIn: 0, browUp: [0, 0] };
  function apply() {
    for (const m of morphers) { m.morphTargetInfluences[0] = st.open; m.morphTargetInfluences[1] = st.smL; m.morphTargetInfluences[2] = st.smR; }
    jaw.rotation.x = st.open * JAW_A;
    inner.scale.y = 0.0015 + st.open * 0.011; inner.position.y = mp.y - st.open * 0.0035;
    inner.scale.x = 0.014 + 0.004 * st.open + 0.004 * (st.smL + st.smR);
    teeth.visible = st.open > 0.12;
    lipU.position.y = mp.y + 0.0042 + 0.0008 * st.open + 0.002 * (st.smL + st.smR) * 0.5;
    lipU.scale.x = lipL.scale.x = 1 + 0.12 * (st.smL + st.smR) * 0.5;
    const bl = st.blink;
    for (const s of [-1, 1]) {
      const up = st.lidU + (1.98 - st.lidU) * bl, lo = st.lidL + (1.92 - st.lidL) * bl;
      eyes[s].set(up, lo, st.look[0], st.look[1]);
      const k = s === 1 ? 1 : 0;
      brows[s].position.y = surf(s * 0.33, 0.29, o).y - st.browIn * 0.0028 + st.browUp[k] * 0.005;
      brows[s].rotation.z = s * (st.browIn * 0.32 - st.browUp[k] * 0.12);
    }
  }
  apply();
  return { root, jaw, st, apply, eyes, morphers };
}

// ---------------- hands ----------------
const FINGERS = [[0.027, [0.038, 0.025, 0.02], 0.0082], [0.009, [0.042, 0.027, 0.021], 0.0084], [-0.009, [0.039, 0.025, 0.02], 0.008], [-0.026, [0.031, 0.02, 0.017], 0.0072]];
export function makeHand(skin, side, { rings = [], nails = 0xd8a090, scale = 1 } = {}) {
  const hand = new THREE.Group(); hand.scale.setScalar(scale);
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.076, 0.088, 0.03, 4, 0.013), skin); palm.position.set(0, -0.05, 0.002); hand.add(palm);
  hand.add(mesh(SPH(24), skin, [side * 0.022, -0.035, 0.012], [0.024, 0.03, 0.014])); // thumb pad
  const nailM = new THREE.MeshPhysicalMaterial({ color: nails, roughness: 0.25, clearcoat: 1 });
  const fingers = [];
  FINGERS.forEach(([x, Ls, r], fi) => {
    let parent = new THREE.Group(); parent.position.set(side * x, fi === 3 ? -0.088 : -0.092, 0); hand.add(parent);
    const joints = [];
    Ls.forEach((L, k) => {
      const j = k === 0 ? parent : new THREE.Group();
      if (k > 0) { j.position.y = -Ls[k - 1]; parent.add(j); }
      const rr = r * (1 - k * 0.1);
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(rr, L, 6, 14), skin); c.position.y = -L / 2; c.scale.z = 0.88; j.add(c);
      if (k === 2) j.add(mesh(SPH(16), nailM, [0, -L * 0.75, -rr * 0.72], [rr * 0.75, rr * 1.1, rr * 0.35]));
      if (k === 0 && rings.includes(fi)) { const ring = new THREE.Mesh(new THREE.TorusGeometry(rr * 1.12, 0.0022, 8, 24), GOLD); ring.rotation.x = Math.PI / 2; ring.position.y = -L * 0.55; j.add(ring); if (fi === 2) j.add(mesh(SPH(12), RUBY, [0, -L * 0.55, -rr * 1.2], [0.0045, 0.0045, 0.003])); }
      joints.push(j); parent = j;
    });
    fingers.push(joints);
  });
  // thumb
  const tb = new THREE.Group(); tb.position.set(side * 0.034, -0.03, 0.01); hand.add(tb);
  const t1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0098, 0.034, 6, 14), skin); t1.position.y = -0.017; tb.add(t1);
  const tj = new THREE.Group(); tj.position.y = -0.036; tb.add(tj);
  const t2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.026, 6, 14), skin); t2.position.y = -0.013; tj.add(t2);
  tj.add(mesh(SPH(16), nailM, [0, -0.02, -0.007], [0.007, 0.009, 0.003]));
  hand.set = ({ curl = 0.15, fing = null, thumb = 0.2, spread = 0.1 } = {}) => {
    fingers.forEach((js, i) => {
      const c = fing ? fing[i] : curl;
      js[0].rotation.set(-c * 1.35, 0, side * spread * (i - 1.5) * 0.18);
      js[1].rotation.x = -c * 1.55; js[2].rotation.x = -c * 1.1;
    });
    tb.rotation.set(-0.35 - thumb * 0.7, side * (-0.5 - thumb * 0.5), side * (0.55 - thumb * 0.35));
    tj.rotation.x = -0.2 - thumb * 0.7;
  };
  hand.set();
  return shadow(hand);
}

// ---------------- props ----------------
export function goblet() {
  const prof = [[0, 0], [0.034, 0], [0.036, 0.004], [0.03, 0.008], [0.009, 0.014], [0.0065, 0.03], [0.011, 0.034], [0.0065, 0.04], [0.007, 0.052], [0.016, 0.058], [0.032, 0.07], [0.039, 0.095], [0.041, 0.122], [0.044, 0.128], [0.04, 0.128], [0.037, 0.122], [0.035, 0.095], [0.028, 0.074], [0.012, 0.064], [0, 0.063]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64); g.computeVertexNormals();
  const base = Float32Array.from(g.attributes.position.array);
  const cup = new THREE.Mesh(g, GOLD); const grp = new THREE.Group(); grp.add(cup);
  const gems = []; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; const m = mesh(SPH(16), i % 2 ? EMERALD : RUBY, [Math.sin(a) * 0.04, 0.1, Math.cos(a) * 0.04], [0.006, 0.008, 0.004]); m.lookAt(0, 0.1, 0); m.rotateY(Math.PI); gems.push(m); grp.add(m); }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.0385, 0.0025, 8, 48), GOLD_DARK); band.rotation.x = Math.PI / 2; band.position.y = 0.085; grp.add(band);
  const wineM = new THREE.MeshPhysicalMaterial({ color: 0x5a0410, roughness: 0.05, clearcoat: 1, emissive: 0x1a0002 });
  const wine = new THREE.Mesh(new THREE.CircleGeometry(0.036, 40), wineM); wine.rotation.x = -Math.PI / 2; wine.position.y = 0.112; grp.add(wine);
  const r = rng(11); const phase = Array.from({ length: 7 }, () => r() * 6.28);
  grp.crush = (k) => {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const a = Math.atan2(x, z), wt = sm(0.05, 0.09, y);
      let s = 1 - k * wt * (0.42 + 0.18 * Math.sin(a * 3 + phase[0]) + 0.12 * Math.sin(a * 7 + phase[1]) + 0.08 * Math.sin(y * 140 + phase[2]));
      const sx = 1 - k * wt * 0.25 * Math.cos(a * 2 + phase[3]);
      P.setXYZ(i, x * s * sx, y - k * wt * (0.012 + 0.012 * Math.sin(a * 5 + phase[4])), z * s);
    }
    P.needsUpdate = true; g.computeVertexNormals();
    gems.forEach((m, i) => { const a = (i / 6) * Math.PI * 2; const s = 1 - k * (0.45 + 0.15 * Math.sin(a * 3 + phase[0])); m.position.set(Math.sin(a) * 0.04 * s, 0.1 - k * 0.012, Math.cos(a) * 0.04 * s); m.visible = i !== 2 || k < 0.6; });
    band.scale.set(1 - k * 0.4, 1 - k * 0.5, 1); band.position.y = 0.085 - k * 0.012;
    wine.scale.setScalar(Math.max(0.01, 1 - k * 1.2)); wine.position.y = 0.112 - k * 0.02;
  };
  grp.wineMat = wineM;
  return shadow(grp);
}
// wine splash: instanced droplets, deterministic ballistic. update(dt)
export function splash(n = 70, mat, { speed = 1.1, up = 0.6, size = 0.006, seed = 21, gravity = -6 } = {}) {
  const g = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), mat, n); g.frustumCulled = false;
  const r = rng(seed); const D = []; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) { const a = r() * 6.28; const v = new THREE.Vector3(Math.cos(a), up + r() * 0.8, Math.sin(a)).normalize().multiplyScalar(speed * (0.3 + r() * 0.9)); D.push([v, size * (0.4 + r() * 1.2), r() * 0.08]); }
  g.update = (t) => {
    for (let i = 0; i < n; i++) {
      const [v, s, del] = D[i]; const tt = t - del;
      if (tt <= 0) { m4.makeScale(0, 0, 0); g.setMatrixAt(i, m4); continue; }
      const p = new THREE.Vector3(v.x * tt, v.y * tt + 0.5 * gravity * tt * tt, v.z * tt);
      const vel = new THREE.Vector3(v.x, v.y + gravity * tt, v.z); const st = 1 + Math.min(2.5, vel.length() * 0.6);
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vel.clone().normalize());
      m4.compose(p, q, new THREE.Vector3(s, s * st, s)); g.setMatrixAt(i, m4);
    }
    g.instanceMatrix.needsUpdate = true;
  };
  g.update(-1);
  return g;
}

// ---------------- characters ----------------
function bodyBase(skin, o) {
  const h = makeHuman('none'); const M = materials(), j = h.j;
  h.root.traverse(m => { if (m.isMesh && (m.material === M.cloth || m.material === M.skin)) m.material = skin; });
  // new head
  j.neck.children.forEach(c => { if (c.isMesh) { c.scale.set(o.neck ?? 1.18, 0.8, o.neck ?? 1.12); c.position.y = 0.0; } });
  j.head.clear();
  const head = makeHead({ ...o, skinMat: skin }); head.root.scale.setScalar(o.headScale ?? 1.1); j.head.add(head.root);
  // new hands
  const hands = {};
  for (const k of ['l', 'r']) { j[k + 'Wr'].clear(); const s = k === 'l' ? 1 : -1; const hd = makeHand(skin, s, { rings: o.rings?.[k] || [], scale: o.handScale ?? 1 }); hd.position.y = 0.01; j[k + 'Wr'].add(hd); hands[k] = hd; }
  // hide feet details are fine; neck stays skin
  h.head = head; h.hands = hands;
  return h;
}
function kada(r = 0.05, w = 0.02) { // bracelet
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.02, w, 40, 1, true), GOLD); c.material = GOLD; g.add(c);
  for (const y of [-w / 2, w / 2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.02, 0.0028, 8, 40), GOLD_DARK); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.add(mesh(SPH(10), i % 2 ? RUBY : EMERALD, [Math.sin(a) * r * 1.04, 0, Math.cos(a) * r * 1.04], [0.004, 0.004, 0.004])); }
  return g;
}
function necklace(chest, { r = 0.115, y = 0.3, z = 0.0, n = 28, gem = EMERALD, drop = 0.07, tilt = 0.5, beads = PEARL, sz = 0.0065 } = {}) {
  const g = new THREE.Group(); g.position.set(0, y, z); g.rotation.x = tilt; chest.add(g);
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI * 0.85 + (i / n) * Math.PI * 1.7; // front arc
    const yy = -drop * (1 - Math.cos(a * 0.55 / 0.85 * 0.9)) * 0;
    g.add(mesh(SPH(12), beads, [Math.sin(a) * r * 1.13, yy, Math.cos(a) * r * 0.85], [sz, sz, sz]));
  }
  return g;
}
function mukut(gem = EMERALD) {
  const g = new THREE.Group();
  const prof = [[0.098, -0.01], [0.101, 0.0], [0.101, 0.05], [0.108, 0.06], [0.1, 0.075], [0.09, 0.1], [0.075, 0.14], [0.05, 0.19], [0.022, 0.24], [0.012, 0.27], [0, 0.285]];
  const lg = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 64);
  const bro = brocade('#c89030', '#fff0b0', 9, 'lotus', [8, 1]);
  const lm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: bro.map, metalness: 1, roughness: 0.3, bumpMap: bro.metal, bumpScale: 3, clearcoat: 0.5, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(lg, lm));
  for (const y of [0.0, 0.05]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.004, 8, 64), GOLD); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; g.add(mesh(SPH(10), i % 3 ? PEARL : RUBY, [Math.sin(a) * 0.104, 0.025, Math.cos(a) * 0.104], [0.006, 0.006, 0.006])); }
  // crest (front flame)
  const sh = new THREE.Shape(); sh.moveTo(-0.05, 0); sh.bezierCurveTo(-0.06, 0.05, -0.02, 0.08, 0, 0.14); sh.bezierCurveTo(0.02, 0.08, 0.06, 0.05, 0.05, 0); sh.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0.045, 0.018, 0, Math.PI * 2, true); sh.holes.push(hole);
  const cr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 }), GOLD);
  cr.position.set(0, 0.055, 0.1); cr.rotation.x = -0.18; g.add(cr);
  g.add(mesh(SPH(24), gem, [0, 0.1, 0.108], [0.017, 0.02, 0.01]));
  // petals around
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 6.28; if (Math.abs(Math.sin(a / 2)) < 0.1) continue;
    const ps = new THREE.Shape(); ps.moveTo(-0.018, 0); ps.quadraticCurveTo(-0.016, 0.03, 0, 0.055); ps.quadraticCurveTo(0.016, 0.03, 0.018, 0); ps.closePath();
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(ps, { depth: 0.003, bevelEnabled: false }), GOLD);
    p.position.set(Math.sin(a) * 0.1, 0.055, Math.cos(a) * 0.1); p.rotation.set(0, a, 0); p.rotateX(-0.25); g.add(p);
  }
  g.add(mesh(SPH(16), gem, [0, 0.29, 0], [0.012, 0.016, 0.012]));
  return shadow(g);
}
function kundal(gem = RUBY) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 10, 32), GOLD); t.position.y = -0.018; g.add(t);
  g.add(mesh(SPH(12), gem, [0, -0.033, 0], [0.005, 0.006, 0.005]));
  return shadow(g);
}

export function makeDuryodhana() {
  const skin = skinMat(0x8e5636);
  const hair = hairMat(0x0c0806, 4);
  const h = bodyBase(skin, { hairMat: hair, beard: 'short', moustache: 'curl', jaw: 0.17, chin: 1.25, iris: 0x2a1608, lip: 0x6e3830, tilak: 0xb01010, browW: 0.0052, rings: { r: [2, 3], l: [2] }, blush: 0xff8a70 });
  const j = h.j;
  // armour breastplate
  const armor = brocadeMat('#1b0a10', '#e2b048', { motif: 'paisley', rep: [10, 6], metal: 0.95, rough: 0.42 });
  for (const m of [...j.chest.children, ...j.spine.children]) if (m.isMesh) m.visible = false;
  const up = new THREE.Mesh(torsoShell(0.0, 0.56, y => 0.012 + 0.01 * G(y, 0.36, 0.1), { ridge: 0.008 }), armor); up.geometry.translate(0, -0.2, 0); j.chest.add(up);
  const lo = new THREE.Mesh(torsoShell(-0.2, 0.22, 0.012), armor); j.spine.add(lo);
  // belt
  const belt = new THREE.Mesh(torsoShell(-0.04, 0.06, 0.03, { rows: 4 }), GOLD); j.spine.add(belt);
  j.spine.add(mesh(SPH(24), EMERALD, [0, 0.01, 0.145], [0.02, 0.024, 0.012]));
  // collar & necklaces
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 12, 48), GOLD); col.rotation.x = Math.PI / 2 + 0.25; col.scale.set(1.2, 1, 0.85); col.position.set(0, 0.335, 0.012); j.chest.add(col);
  const gor = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 0.075, 48, 1, true), armor); gor.position.set(0, 0.375, 0.0); gor.scale.z = 0.9; j.chest.add(gor);
  const gr = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.0045, 8, 48), GOLD); gr.rotation.x = Math.PI / 2; gr.position.y = 0.4125; gr.scale.y = 0.9; j.chest.add(gr);
  necklace(j.chest, { r: 0.112, y: 0.3, z: 0.012, tilt: 0.45, beads: PEARL, sz: 0.0062 });
  necklace(j.chest, { r: 0.125, y: 0.265, z: 0.018, tilt: 0.55, beads: GOLD, sz: 0.007, n: 32 });
  j.chest.add(mesh(SPH(24), EMERALD, [0, 0.215, 0.14], [0.022, 0.028, 0.012]));
  const pend = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.004, 8, 32), GOLD); pend.position.set(0, 0.215, 0.138); j.chest.add(pend);
  // pauldrons
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    for (let i = 0; i < 3; i++) {
      const pg = new THREE.SphereGeometry(0.088 + i * 0.006, 40, 10, 0, Math.PI * 2, i * 0.32, 0.55);
      const p = new THREE.Mesh(pg, i === 1 ? armor : GOLD); p.material.side = THREE.DoubleSide;
      p.position.set(s * 0.012, 0.01, 0); p.scale.set(1.35, 1.15, 1.3); p.rotation.z = -s * 0.4; j[k + 'Sh'].add(p);
    }
    j[k + 'Sh'].add(mesh(SPH(16), RUBY, [s * 0.05, 0.05, 0.06], [0.012, 0.012, 0.008]));
    // armlet + vambrace + kada
    const ab = kada(0.058, 0.022); ab.position.y = -0.17; j[k + 'Sh'].add(ab);
    const vb = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.047, 0.2, 40, 1, true), armor); vb.position.y = -0.13; j[k + 'El'].add(vb);
    const kd = kada(0.05, 0.024); kd.position.y = -0.235; j[k + 'El'].add(kd);
    const kd2 = kada(0.056, 0.018); kd2.position.y = -0.03; j[k + 'El'].add(kd2);
    // muscular upper arm
    j[k + 'Sh'].children.forEach(c => { if (c.geometry?.type === 'CapsuleGeometry') c.scale.set(1.12, 1, 1.12); });
  }
  // red silk sash across the chest
  const sashM = new THREE.MeshPhysicalMaterial({ color: 0x8a0a18, roughness: 0.42, sheen: 1, sheenColor: new THREE.Color(0xff6a70), side: THREE.DoubleSide });
  j.chest.add(strip([[0.2, 0.36, -0.02], [0.15, 0.3, 0.12], [0.03, 0.15, 0.158], [-0.1, 0.0, 0.15], [-0.19, -0.16, 0.115]], 0.085, sashM, { side: () => new THREE.Vector3(-0.7, 0.7, 0.05) }));
  const sb = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 8, 24), GOLD); sb.position.set(0.1, 0.24, 0.155); j.chest.add(sb);
  // dhoti (silk) + cape
  const dh = new THREE.MeshPhysicalMaterial({ color: 0x3a0610, roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xff6070), side: THREE.DoubleSide });
  const dl = new THREE.LatheGeometry([[0.2, 0.0], [0.21, -0.1], [0.25, -0.45], [0.27, -0.85]].map(([r, y]) => new THREE.Vector2(r, y)), 56); dl.scale(1.1, 1, 0.82);
  j.pelvis.add(new THREE.Mesh(dl, dh));
  const capeM = new THREE.MeshPhysicalMaterial({ color: 0x14050a, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color(0x802040), side: THREE.DoubleSide });
  const cg = new THREE.CylinderGeometry(0.24, 0.42, 1.45, 40, 24, true, Math.PI * 0.55, Math.PI * 0.9);
  { const P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); const d = (0.725 - y); P.setZ(i, z * 0.7 - 0.02 * Math.sin(x * 40) * d * 0.4); } cg.computeVertexNormals(); }
  const cape = new THREE.Mesh(cg, capeM); cape.position.set(0, -0.36, -0.03); j.chest.add(cape);
  // crown, hair at back, earrings
  const cr = mukut(EMERALD); cr.scale.set(0.78, 0.62, 0.8); cr.position.set(0, 0.082, -0.004); cr.rotation.x = -0.08; h.head.root.add(cr);
  for (const s of [-1, 1]) { const e = kundal(RUBY); e.position.set(s * 0.079, -0.012, -0.004); e.rotation.y = s * Math.PI / 2; h.head.root.add(e); }
  shadow(h.root);
  return h;
}

export function makeShakuni() {
  const skin = skinMat(0x8a5a3e);
  const grey = hairMat(0x8a8480, 7);
  const h = bodyBase(skin, { hairMat: grey, beardMat: grey, browMat: hairMat(0xb0aaa4, 8), beard: 'long', moustache: 'droop', jaw: 0.36, chin: 0.9, hollow: 0.6, iris: 0x4a2e10, lip: 0x7a4a42, hairline: 'turban', eyeShade: 0.4, browW: 0.0058, rings: { r: [0, 2, 3], l: [2, 3] }, handScale: 0.95, blush: 0xd08a7a });
  const j = h.j;
  const robe = brocadeMat('#2a0c3a', '#c89a4a', { motif: 'lotus', rep: [5, 4], metal: 0.6, rough: 0.6, seed: 5 });
  const robeDark = brocadeMat('#1c0826', '#8a6a3a', { motif: 'lotus', rep: [8, 6], metal: 0.4, rough: 0.7, seed: 6 });
  for (const m of [...j.chest.children, ...j.spine.children]) if (m.isMesh) m.visible = false;
  const up = new THREE.Mesh(torsoShell(0.0, 0.57, y => 0.014 + 0.006 * G(y, 0.36, 0.1)), robe); up.geometry.translate(0, -0.2, 0); j.chest.add(up);
  j.spine.add(new THREE.Mesh(torsoShell(-0.2, 0.22, 0.016), robe));
  // high collar
  const coll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.07, 40, 1, true), robeDark); coll.position.y = 0.355; coll.scale.z = 0.85; j.chest.add(coll);
  // long skirt to floor
  const sk = new THREE.LatheGeometry([[0.19, 0.06], [0.21, -0.1], [0.27, -0.5], [0.33, -0.94]].map(([r, y]) => new THREE.Vector2(r, y)), 64); sk.scale(1.1, 1, 0.85);
  j.pelvis.add(new THREE.Mesh(sk, robe));
  // sleeves covering every arm joint
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    j[k + 'Sh'].add(mesh(SPH(32), robe, [0, -0.01, 0], [0.078, 0.08, 0.078]));
    const us = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.064, 0.3, 32, 1, true), robe); us.position.y = -0.15; j[k + 'Sh'].add(us);
    j[k + 'El'].add(mesh(SPH(24), robe, [0, 0, 0], [0.064, 0.064, 0.064]));
    const fs = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.25, 32, 1, true), robe); fs.position.y = -0.125; j[k + 'El'].add(fs);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 8, 40), GOLD); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.248; j[k + 'El'].add(cuff);
  }
  // shawl over both shoulders (green with gold border)
  const shawlTex = brocade('#0f2a22', '#c8a050', 12, 'paisley', [1, 3]);
  const shawl = new THREE.MeshPhysicalMaterial({ map: shawlTex.map, metalnessMap: shawlTex.metal, metalness: 0.5, roughness: 0.65, sheen: 0.8, sheenColor: new THREE.Color(0x60a080), side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const pts = [[s * 0.06, 0.39, -0.08], [s * 0.15, 0.37, -0.02], [s * 0.17, 0.32, 0.07], [s * 0.15, 0.2, 0.135], [s * 0.13, 0.0, 0.14], [s * 0.13, -0.25, 0.14], [s * 0.135, -0.5, 0.16]];
    const st = strip(pts, 0.11, shawl, { side: u => new THREE.Vector3(1, u < 0.2 ? 0.6 : 0, u < 0.2 ? -0.3 : 0), wFn: u => 0.9 + 0.2 * u });
    j.chest.add(st);
  }
  const back = strip([[-0.15, 0.37, -0.06], [0, 0.4, -0.12], [0.15, 0.37, -0.06]], 0.1, shawl, { side: () => new THREE.Vector3(0, 0.7, -0.7) }); j.chest.add(back);
  // rudraksha + gold chain
  necklace(j.chest, { r: 0.1, y: 0.31, z: 0.02, tilt: 0.55, beads: new THREE.MeshStandardMaterial({ color: 0x4a2010, roughness: 0.6 }), sz: 0.007, n: 24 });
  // turban
  const tm = brocadeMat('#3a1050', '#d0a050', { motif: 'paisley', rep: [3, 2], metal: 0.5, rough: 0.6, seed: 8 });
  const hr = h.head.root;
  hr.add(mesh(SPH(48), tm, [0, 0.07, -0.01], [0.098, 0.085, 0.1]));
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.088 - i * 0.008, 0.024, 14, 48), tm);
    t.position.set(0, 0.085 + i * 0.024, -0.008 - i * 0.004); t.rotation.set(Math.PI / 2 + (i % 2 ? 0.22 : -0.18), (i % 2 ? 0.2 : -0.15), 0); t.scale.set(1.05, 1.1, 1); hr.add(t);
  }
  hr.add(mesh(SPH(32), tm, [0, 0.18, -0.02], [0.065, 0.04, 0.07]));
  const br = new THREE.Group(); br.position.set(0.012, 0.13, 0.1); br.rotation.x = -0.25; hr.add(br);
  br.add(mesh(SPH(24), EMERALD, [0, 0, 0], [0.016, 0.02, 0.01]));
  const brr = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 8, 32), GOLD); br.add(brr);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.28; br.add(mesh(SPH(8), PEARL, [Math.sin(a) * 0.026, Math.cos(a) * 0.026, 0], [0.0042, 0.0042, 0.0042])); }
  // feather plume (kalgi)
  const fs = new THREE.Shape(); fs.moveTo(0, 0); fs.bezierCurveTo(0.025, 0.04, 0.02, 0.12, -0.01, 0.17); fs.bezierCurveTo(0.0, 0.1, -0.012, 0.05, 0, 0);
  const fg = new THREE.ShapeGeometry(fs, 16); const fe = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.8, side: THREE.DoubleSide }));
  fe.position.set(0.0, 0.01, -0.01); fe.rotation.set(-0.2, 0.3, -0.15); br.add(fe);
  // earrings
  for (const s of [-1, 1]) { const e = kundal(EMERALD); e.position.set(s * 0.079, -0.012, -0.004); e.rotation.y = s * Math.PI / 2; hr.add(e); }
  shadow(h.root);
  return h;
}

// natural blinks (deterministic)
export function blinkAt(t, times) { for (const b of times) { const d = t - b; if (d >= 0 && d < 0.16) return Math.sin((d / 0.16) * Math.PI); } return 0; }

// ================= wider cast (same rig, same detail level) =================
const silkM = (color, sheen = 0xffffff) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, sheen: 1, sheenColor: new THREE.Color(sheen), side: THREE.DoubleSide });
// armoured royal: Pandavas, Dushasana. o: skin, hair, beard, moustache, armour [base,line,motif,metal], dhoti, sash, cape, crown ('mukut'|'band'|null), gem, scale, bulk
export function makeRoyal(o = {}) {
  const skin = skinMat(o.skin ?? 0x8a5a3a);
  const hair = hairMat(o.hair ?? 0x0c0806, o.seed ?? 4);
  const h = bodyBase(skin, { hairMat: hair, beard: o.beard ?? 'none', moustache: o.moustache ?? 'none', jaw: o.jaw ?? 0.22, chin: o.chin ?? 1.1, hollow: o.hollow ?? 0, iris: 0x2a1608, lip: o.lip ?? 0x7a4234, tilak: o.tilak ?? null, browW: o.browW ?? 0.005, rings: { r: [2], l: [2] }, blush: 0xff8a70, eyeShade: o.eyeShade });
  const j = h.j;
  const [ab, al, motif, metal] = o.armour ?? ['#1b0a10', '#e2b048', 'paisley', 0.9];
  const armor = brocadeMat(ab, al, { motif, rep: [10, 6], metal, rough: 0.42, seed: o.seed ?? 3 });
  for (const m of [...j.chest.children, ...j.spine.children]) if (m.isMesh) m.visible = false;
  const up = new THREE.Mesh(torsoShell(0.0, 0.56, y => 0.012 + 0.01 * G(y, 0.36, 0.1), { ridge: 0.008 }), armor); up.geometry.translate(0, -0.2, 0); j.chest.add(up);
  j.spine.add(new THREE.Mesh(torsoShell(-0.2, 0.22, 0.012), armor));
  j.spine.add(new THREE.Mesh(torsoShell(-0.04, 0.06, 0.03, { rows: 4 }), GOLD));
  const gem = o.gem ?? EMERALD;
  j.spine.add(mesh(SPH(24), gem, [0, 0.01, 0.145], [0.02, 0.024, 0.012]));
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 12, 48), GOLD); col.rotation.x = Math.PI / 2 + 0.25; col.scale.set(1.2, 1, 0.85); col.position.set(0, 0.335, 0.012); j.chest.add(col);
  necklace(j.chest, { r: 0.112, y: 0.3, z: 0.012, tilt: 0.45, beads: PEARL, sz: 0.0062 });
  necklace(j.chest, { r: 0.125, y: 0.265, z: 0.018, tilt: 0.55, beads: GOLD, sz: 0.007, n: 32 });
  j.chest.add(mesh(SPH(24), gem, [0, 0.215, 0.14], [0.02, 0.026, 0.012]));
  const bulk = o.bulk ?? 1;
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    for (let i = 0; i < 2; i++) {
      const pg = new THREE.SphereGeometry(0.088 + i * 0.006, 40, 10, 0, Math.PI * 2, i * 0.32, 0.55);
      const p = new THREE.Mesh(pg, i === 1 ? armor : GOLD); p.material.side = THREE.DoubleSide;
      p.position.set(s * 0.012, 0.01, 0); p.scale.set(1.3 * bulk, 1.1, 1.25 * bulk); p.rotation.z = -s * 0.4; j[k + 'Sh'].add(p);
    }
    const ab2 = kada(0.058 * bulk, 0.022); ab2.position.y = -0.17; j[k + 'Sh'].add(ab2);
    const kd = kada(0.05 * bulk, 0.024); kd.position.y = -0.235; j[k + 'El'].add(kd);
    if (o.vambrace !== false) { const vb = new THREE.Mesh(new THREE.CylinderGeometry(0.053 * bulk, 0.047 * bulk, 0.2, 40, 1, true), armor); vb.position.y = -0.13; j[k + 'El'].add(vb); }
    j[k + 'Sh'].children.forEach(c => { if (c.geometry?.type === 'CapsuleGeometry') c.scale.set(1.12 * bulk, 1, 1.12 * bulk); });
    j[k + 'El'].children.forEach(c => { if (c.geometry?.type === 'CapsuleGeometry') c.scale.set(bulk, 1, bulk); });
  }
  if (bulk > 1) { j.spine.scale.set(1.1, 1, 1.12); j.neck.scale.set(1 / 1.1, 1, 1 / 1.12); }
  if (o.sash) {
    j.chest.add(strip([[0.2, 0.36, -0.02], [0.15, 0.3, 0.12], [0.03, 0.15, 0.158], [-0.1, 0.0, 0.15], [-0.19, -0.16, 0.115]], 0.085, silkM(o.sash, 0xffc0a0), { side: () => new THREE.Vector3(-0.7, 0.7, 0.05) }));
  }
  const dl = new THREE.LatheGeometry([[0.2, 0.0], [0.21, -0.1], [0.25, -0.45], [0.27, -0.85]].map(([r, y]) => new THREE.Vector2(r, y)), 56); dl.scale(1.1, 1, 0.82);
  const dm = silkM(o.dhoti ?? 0xe8dcc0); j.pelvis.add(new THREE.Mesh(dl, dm));
  for (const k of ['l', 'r']) { // dhoti over each leg so seated poses never show bare joints
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.46, 32, 1, true), dm); th.position.y = -0.22; j[k + 'Hip'].add(th);
    j[k + 'Kn'].add(mesh(SPH(24), dm, [0, 0, 0], [0.085, 0.085, 0.085]));
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.36, 32, 1, true), dm); sh.position.y = -0.18; j[k + 'Kn'].add(sh);
    const ank = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 8, 32), GOLD); ank.rotation.x = Math.PI / 2; ank.position.y = -0.37; j[k + 'Kn'].add(ank);
  }
  if (o.cape) {
    const cg = new THREE.CylinderGeometry(0.24, 0.42, 1.45, 40, 24, true, Math.PI * 0.55, Math.PI * 0.9);
    { const P = cg.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setZ(i, z * 0.7 - 0.02 * Math.sin(x * 40) * (0.725 - y) * 0.4); } cg.computeVertexNormals(); }
    const cape = new THREE.Mesh(cg, silkM(o.cape, 0x806070)); cape.position.set(0, -0.36, -0.03); j.chest.add(cape);
  }
  const hr = h.head.root;
  if (o.crown === 'mukut') { const cr = mukut(gem); cr.scale.set(0.78, o.crownH ?? 0.62, 0.8); cr.position.set(0, 0.082, -0.004); cr.rotation.x = -0.08; hr.add(cr); }
  else if (o.crown === 'band') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.081, 0.03, 48, 1, true), GOLD); b.material = GOLD; b.position.set(0, 0.07, -0.006); b.rotation.x = -0.12; b.scale.z = 1.08; hr.add(b);
    hr.add(mesh(SPH(16), gem, [0, 0.075, 0.088], [0.012, 0.014, 0.007]));
    const knot = mesh(SPH(24), hair, [0, 0.12, -0.04], [0.045, 0.04, 0.045]); hr.add(knot);
  }
  for (const s of [-1, 1]) { const e = kundal(o.earGem ?? RUBY); e.position.set(s * 0.079, -0.012, -0.004); e.rotation.y = s * Math.PI / 2; hr.add(e); }
  if (o.scale) h.root.scale.setScalar(o.scale);
  shadow(h.root);
  return h;
}

// robed elder / schemer. o: skin, hair, beardCol, robe [base,line], shawl [base,line], head ('turban'|'crown'|'topknot')
export function makeSage(o = {}) {
  const skin = skinMat(o.skin ?? 0x8a5a3e);
  const grey = hairMat(o.hair ?? 0xd8d4cc, 7);
  const h = bodyBase(skin, { hairMat: grey, beardMat: grey, browMat: hairMat(o.brow ?? 0xe0dcd6, 8), beard: 'long', moustache: 'droop', jaw: 0.3, chin: 0.95, hollow: o.hollow ?? 0.45, iris: 0x3a2410, lip: 0x7a4a42, hairline: o.head === 'turban' ? 'turban' : 'crown', eyeShade: 0.38, browW: 0.0062, rings: { r: [2], l: [2] }, handScale: 0.95, blush: 0xd08a7a, tilak: o.tilak ?? null });
  const j = h.j;
  const [rb, rl] = o.robe ?? ['#e8e4dc', '#c8a050'];
  const robe = brocadeMat(rb, rl, { motif: 'lotus', rep: [5, 4], metal: 0.5, rough: 0.6, seed: 5 });
  for (const m of [...j.chest.children, ...j.spine.children]) if (m.isMesh) m.visible = false;
  const up = new THREE.Mesh(torsoShell(0.0, 0.57, y => 0.014 + 0.006 * G(y, 0.36, 0.1)), robe); up.geometry.translate(0, -0.2, 0); j.chest.add(up);
  j.spine.add(new THREE.Mesh(torsoShell(-0.2, 0.22, 0.016), robe));
  const coll = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 0.07, 40, 1, true), robe); coll.position.y = 0.355; coll.scale.z = 0.85; j.chest.add(coll);
  const sk = new THREE.LatheGeometry([[0.19, 0.06], [0.21, -0.1], [0.27, -0.5], [0.33, -0.94]].map(([r, y]) => new THREE.Vector2(r, y)), 64); sk.scale(1.1, 1, 0.85);
  j.pelvis.add(new THREE.Mesh(sk, robe));
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    j[k + 'Sh'].add(mesh(SPH(32), robe, [0, -0.01, 0], [0.078, 0.08, 0.078]));
    const us = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.064, 0.3, 32, 1, true), robe); us.position.y = -0.15; j[k + 'Sh'].add(us);
    j[k + 'El'].add(mesh(SPH(24), robe, [0, 0, 0], [0.064, 0.064, 0.064]));
    const fs = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.25, 32, 1, true), robe); fs.position.y = -0.125; j[k + 'El'].add(fs);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.008, 8, 40), GOLD); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.248; j[k + 'El'].add(cuff);
  }
  const [sb, sl] = o.shawl ?? ['#7a1a20', '#d8a850'];
  const shT = brocade(sb, sl, 12, 'paisley', [1, 3]);
  const shawl = new THREE.MeshPhysicalMaterial({ map: shT.map, metalnessMap: shT.metal, metalness: 0.5, roughness: 0.65, sheen: 0.8, sheenColor: new THREE.Color(0xffc0a0), side: THREE.DoubleSide });
  for (const s of [1, -1]) {
    const pts = [[s * 0.06, 0.39, -0.08], [s * 0.15, 0.37, -0.02], [s * 0.17, 0.32, 0.07], [s * 0.15, 0.2, 0.135], [s * 0.13, 0.0, 0.14], [s * 0.13, -0.25, 0.14], [s * 0.135, -0.5, 0.16]];
    j.chest.add(strip(pts, 0.11, shawl, { side: u => new THREE.Vector3(1, u < 0.2 ? 0.6 : 0, u < 0.2 ? -0.3 : 0), wFn: u => 0.9 + 0.2 * u }));
  }
  j.chest.add(strip([[-0.15, 0.37, -0.06], [0, 0.4, -0.12], [0.15, 0.37, -0.06]], 0.1, shawl, { side: () => new THREE.Vector3(0, 0.7, -0.7) }));
  necklace(j.chest, { r: 0.1, y: 0.31, z: 0.02, tilt: 0.55, beads: new THREE.MeshStandardMaterial({ color: 0x4a2010, roughness: 0.6 }), sz: 0.007, n: 24 });
  const hr = h.head.root;
  if (o.head === 'crown') { const cr = mukut(o.gem ?? PEARL); cr.scale.set(0.76, 0.5, 0.78); cr.position.set(0, 0.082, -0.004); cr.rotation.x = -0.08; hr.add(cr); }
  else if (o.head === 'topknot') { hr.add(mesh(SPH(32), grey, [0, 0.135, -0.03], [0.05, 0.05, 0.05])); const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 24), GOLD); r2.rotation.x = Math.PI / 2 - 0.3; r2.position.set(0, 0.118, -0.025); hr.add(r2); }
  for (const s of [-1, 1]) { const e = kundal(GOLD); e.position.set(s * 0.079, -0.012, -0.004); e.rotation.y = s * Math.PI / 2; hr.add(e); }
  shadow(h.root);
  return h;
}

export function makeDraupadi() {
  const skin = skinMat(0x8a5638);
  const hair = hairMat(0x080504, 9);
  const h = bodyBase(skin, { hairMat: hair, beard: 'none', moustache: 'none', jaw: 0.5, chin: 0.65, hollow: 0, iris: 0x1a0c04, lip: 0x9a2a34, browW: 0.0034, rings: { r: [2], l: [1, 2] }, blush: 0xff6a70, eyeR: 0.0148, eyeShade: 0.42, handScale: 0.88, headScale: 1.04 });
  const j = h.j;
  h.root.scale.setScalar(0.94);
  j.chest.scale.set(0.88, 1, 0.92); j.neck.scale.set(1 / 0.88, 1, 1 / 0.92);
  const red = brocadeMat('#8a0a1c', '#e8b048', { motif: 'lotus', rep: [6, 5], metal: 0.6, rough: 0.45, seed: 14 });
  const border = brocadeMat('#d8a040', '#8a0a1c', { motif: 'paisley', rep: [12, 1], metal: 0.9, rough: 0.35, seed: 15 });
  for (const m of [...j.chest.children, ...j.spine.children]) if (m.isMesh) m.visible = false;
  const up = new THREE.Mesh(torsoShell(0.0, 0.56, y => 0.01 + 0.022 * G(y, 0.22, 0.09)), red); up.geometry.translate(0, -0.2, 0); j.chest.add(up);
  j.spine.add(new THREE.Mesh(torsoShell(-0.2, 0.22, 0.012), red));
  // sari skirt to the floor, gold hem
  const sk = new THREE.LatheGeometry([[0.17, 0.08], [0.2, -0.1], [0.25, -0.5], [0.31, -0.93]].map(([r, y]) => new THREE.Vector2(r, y)), 64); sk.scale(1.1, 1, 0.85);
  j.pelvis.add(new THREE.Mesh(sk, red));
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.313, 0.316, 0.07, 64, 1, true), border); hem.scale.set(1.1, 1, 0.85); hem.position.y = -0.9; j.pelvis.add(hem);
  // pallu: from the right hip, across the chest, over the left shoulder and down the back
  const pallu = strip([[-0.17, -0.12, 0.13], [-0.06, 0.08, 0.17], [0.07, 0.25, 0.16], [0.15, 0.37, 0.06], [0.16, 0.39, -0.06], [0.15, 0.2, -0.15], [0.16, -0.2, -0.17], [0.17, -0.6, -0.2]], 0.16, red, { side: u => new THREE.Vector3(1, u < 0.5 ? -0.8 : 0, 0), seg: 60 });
  j.chest.add(pallu);
  j.chest.add(strip([[-0.12, -0.12, 0.15], [0.0, 0.08, 0.185], [0.12, 0.25, 0.17], [0.2, 0.36, 0.06]], 0.025, border, { side: () => new THREE.Vector3(1, -0.8, 0) }));
  // jewellery
  necklace(j.chest, { r: 0.105, y: 0.315, z: 0.01, tilt: 0.45, beads: GOLD, sz: 0.0075, n: 30 });
  necklace(j.chest, { r: 0.118, y: 0.28, z: 0.016, tilt: 0.6, beads: PEARL, sz: 0.0058, n: 34 });
  j.chest.add(mesh(SPH(24), RUBY, [0, 0.24, 0.13], [0.016, 0.02, 0.01]));
  for (const k of ['l', 'r']) for (let i = 0; i < 3; i++) { const b = kada(0.038, 0.008); b.position.y = -0.2 - i * 0.014; j[k + 'El'].add(b); }
  for (const k of ['l', 'r']) { j[k + 'Sh'].add(mesh(SPH(32), red, [0, -0.01, 0], [0.07, 0.072, 0.07])); const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.058, 0.12, 32, 1, true), red); sl.position.y = -0.06; j[k + 'Sh'].add(sl); const ab = kada(0.05, 0.016); ab.position.y = -0.15; j[k + 'Sh'].add(ab); }
  const hr = h.head.root;
  // hair: bun + long braid
  hr.add(mesh(SPH(40), hair, [0, 0.02, -0.105], [0.058, 0.052, 0.045]));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.006, 8, 40), GOLD); ring.position.set(0, 0.02, -0.12); hr.add(ring);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; hr.add(mesh(SPH(10), new THREE.MeshStandardMaterial({ color: 0xf8f4e8, roughness: 0.6 }), [Math.cos(a) * 0.052, 0.02 + Math.sin(a) * 0.052, -0.125], [0.009, 0.009, 0.009])); }
  // maang tikka, bindi, nose ring, jhumkas
  const tp = surf(0, 0.62, { jaw: 0.5, chin: 0.65, hollow: 0 });
  hr.add(mesh(SPH(16), GOLD, [0, tp.y, tp.z + 0.004], [0.007, 0.009, 0.004]));
  hr.add(mesh(SPH(16), RUBY, [0, tp.y - 0.012, tp.z + 0.003], [0.005, 0.006, 0.003]));
  const bp = surf(0, 0.32, { jaw: 0.5, chin: 0.65, hollow: 0 }); hr.add(mesh(SPH(12), new THREE.MeshStandardMaterial({ color: 0xa00010, roughness: 0.4 }), [0, bp.y, bp.z + 0.001], [0.0042, 0.0042, 0.002]));
  const nr = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0012, 6, 24), GOLD); const np = surf(0.1, -0.24, { jaw: 0.5, chin: 0.65, hollow: 0 }); nr.position.set(np.x + 0.004, np.y - 0.002, np.z + 0.004); nr.rotation.y = 1.2; hr.add(nr);
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.079, -0.02, -0.004); hr.add(g);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.011, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), GOLD); bell.material = GOLD; bell.position.y = -0.03; g.add(bell);
    g.add(mesh(SPH(10), GOLD, [0, -0.012, 0], [0.005, 0.005, 0.005]));
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.add(mesh(SPH(6), PEARL, [Math.cos(a) * 0.011, -0.031, Math.sin(a) * 0.011], [0.0024, 0.0024, 0.0024])); }
  }
  h.pallu = pallu;
  shadow(h.root);
  return h;
}

// ================= modern people (explainers) =================
const fabricM = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough, bumpMap: materials().cloth.bumpMap, bumpScale: 1.2 });
// o: skin, shirt, pants, shoes, hair, beard, moustache, coat (doctor)
export function makeModern(o = {}) {
  const skin = skinMat(o.skin ?? 0x9a6444);
  const hair = hairMat(o.hair ?? 0x120c08, o.seed ?? 31);
  const h = bodyBase(skin, { hairMat: hair, beard: o.beard ?? 'none', moustache: o.moustache ?? 'none', jaw: o.jaw ?? 0.24, chin: o.chin ?? 1.05, iris: 0x2a1608, lip: 0x7a4234, browW: 0.0052, blush: 0xff8a70, rings: { r: [], l: [] } });
  const j = h.j;
  const shirt = fabricM(o.shirt ?? 0x2a6ad0), pants = fabricM(o.pants ?? 0x2a3550, 0.8), shoe = new THREE.MeshPhysicalMaterial({ color: o.shoes ?? 0xf0f0f0, roughness: 0.5, clearcoat: 0.3 });
  for (const m of [...j.chest.children, ...j.spine.children]) if (m.isMesh && m.geometry.type !== 'CylinderGeometry') m.material = shirt;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 10, 40), shirt); collar.rotation.x = Math.PI / 2 + 0.2; collar.position.set(0, 0.355, 0.005); collar.scale.set(1.1, 1, 0.9); j.chest.add(collar);
  for (const k of ['l', 'r']) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.064, 0.16, 32), shirt); sl.position.y = -0.06; j[k + 'Sh'].add(sl);
    j[k + 'Sh'].add(mesh(SPH(32), shirt, [0, -0.01, 0], [0.07, 0.07, 0.07]));
    for (const jn of ['Hip', 'Kn']) j[k + jn].children.forEach(c => { if (c.isMesh) c.material = pants; });
    j[k + 'Kn'].children.forEach(c => { if (c.isMesh) c.scale.set(1.12, 1, 1.12); });
    j[k + 'Hip'].children.forEach(c => { if (c.isMesh) c.scale.set(1.1, 1, 1.1); });
    j[k + 'An'].children.forEach(c => { if (c.isMesh) { if (c.geometry.parameters?.radius < 0.012 || c.scale.x < 0.02) c.visible = false; c.material = shoe; } });
    j[k + 'An'].children.forEach(c => { if (c.isMesh && c.scale.z > 2) c.scale.set(1.15, 0.85, 2.4); });
  }
  j.pelvis.add(mesh(SPH(32), pants, [0, -0.02, 0], [0.19, 0.12, 0.13]));
  j.spine.add(new THREE.Mesh(torsoShell(-0.22, -0.02, 0.014), pants)); // waistband: pants cover the shirt below the belt
  j.spine.add(new THREE.Mesh(torsoShell(-0.04, 0.03, 0.022, { rows: 4 }), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.5 })));
  if (o.coat) { // white doctor's coat + stethoscope
    const coat = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f8, roughness: 0.7, sheen: 0.4, sheenColor: new THREE.Color(0xffffff), side: THREE.DoubleSide });
    const up = new THREE.Mesh(torsoShell(0.0, 0.56, 0.02), coat); up.geometry.translate(0, -0.2, 0); j.chest.add(up);
    j.spine.add(new THREE.Mesh(torsoShell(-0.2, 0.22, 0.024), coat));
    const sk = new THREE.LatheGeometry([[0.2, 0.08], [0.22, -0.1], [0.25, -0.4], [0.27, -0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 56, -Math.PI * 0.85, Math.PI * 1.7); sk.scale(1.1, 1, 0.8);
    j.pelvis.add(new THREE.Mesh(sk, coat));
    for (const k of ['l', 'r']) { const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.066, 0.3, 32), coat); s1.position.y = -0.15; j[k + 'Sh'].add(s1); const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.064, 0.24, 32), coat); s2.position.y = -0.12; j[k + 'El'].add(s2); }
    const lap = strip([[-0.06, 0.34, 0.08], [-0.09, 0.2, 0.15], [-0.08, 0.02, 0.165]], 0.05, coat, { side: () => new THREE.Vector3(1, 0, 0.3) }); j.chest.add(lap);
    const lap2 = strip([[0.06, 0.34, 0.08], [0.09, 0.2, 0.15], [0.08, 0.02, 0.165]], 0.05, coat, { side: () => new THREE.Vector3(1, 0, -0.3) }); j.chest.add(lap2);
    const tubeM = new THREE.MeshStandardMaterial({ color: 0x1a1a22, roughness: 0.4 });
    const st = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.09, 0.2, 0.15], [-0.08, 0.34, 0.05], [0, 0.37, -0.06], [0.08, 0.34, 0.05], [0.09, 0.2, 0.15], [0.05, 0.08, 0.17]].map(p => new THREE.Vector3(...p))), 40, 0.006, 8), tubeM); j.chest.add(st);
    j.chest.add(mesh(SPH(24), new THREE.MeshPhysicalMaterial({ color: 0xc8ccd0, metalness: 1, roughness: 0.25 }), [0.05, 0.07, 0.175], [0.022, 0.022, 0.01]));
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.004), new THREE.MeshStandardMaterial({ color: 0x2a6ad0 })); badge.position.set(-0.11, 0.24, 0.16); badge.rotation.y = -0.3; j.chest.add(badge);
  }
  if (o.glasses) {
    const fm = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });
    for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0022, 8, 32), fm); const p = surf(s * 0.34, 0.14, { jaw: 0.24, chin: 1.05, hollow: 0 }); r.position.set(p.x, p.y, p.z + 0.012); h.head.root.add(r); }
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.03, 6), fm); b.rotation.z = Math.PI / 2; const bp = surf(0, 0.16, { jaw: 0.24, chin: 1.05, hollow: 0 }); b.position.set(0, bp.y, bp.z + 0.014); h.head.root.add(b);
  }
  h.mats = { shirt, pants, skin };
  shadow(h.root);
  return h;
}
// turn a character into a see-through "x-ray" body (keeps head/hands opaque if keepHead)
export function xray(h, { color = 0x9ad0ff, opacity = 0.22, keepHead = true } = {}) {
  const glass = new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.2, depthWrite: false, side: THREE.DoubleSide });
  const skip = new Set(); if (keepHead) { h.j.head.traverse(o => skip.add(o)); h.j.lWr.traverse(o => skip.add(o)); h.j.rWr.traverse(o => skip.add(o)); h.j.neck.traverse(o => skip.add(o)); }
  h.root.traverse(o => { if (o.isMesh && !skip.has(o)) { o.material = glass; o.castShadow = false; } });
  return h;
}

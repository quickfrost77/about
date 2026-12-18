// Alternate looks: anime (cel + outlines), comic (ink, halftone, paper), paint (kuwahara brush)
import * as THREE from 'three';
export const STYLE = new URLSearchParams(location.search).get('style') || '';

function grad(steps) {
  const d = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, steps.length, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
const GR = { anime: grad([70, 165, 255]), comic: grad([60, 255]) };
const cache = new Map();
function toon(m) {
  if (cache.has(m)) return cache.get(m);
  const t = new THREE.MeshToonMaterial({
    color: m.color, map: m.map, gradientMap: GR[STYLE], emissive: m.emissive, emissiveIntensity: m.emissiveIntensity ?? 1,
    side: m.side, vertexColors: m.vertexColors, alphaMap: m.alphaMap, alphaTest: m.alphaTest, transparent: m.transparent, opacity: m.opacity,
  });
  if (m.metalness > 0.8) { t.color = m.color.clone().multiplyScalar(1.15); } // gold reads as bright flat yellow
  cache.set(m, t); return t;
}
function outlineMat(w, color) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 nn = normalize(normalMatrix * normal);
      mvPosition.xyz += nn * ${w.toFixed(5)} * -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  return m;
}
export function styleScene(scene) {
  if (!STYLE || STYLE === 'paint') return;
  const OL = outlineMat(STYLE === 'comic' ? 0.0042 : 0.0024, STYLE === 'comic' ? 0x120806 : 0x2a1410);
  const meshes = [];
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.material && !o.material.isShadowMaterial && !o.material.isShaderMaterial && !o.material.isSpriteMaterial) meshes.push(o); });
  for (const o of meshes) {
    const m = o.material;
    if (Array.isArray(m)) { o.material = m.map(x => x.isMeshStandardMaterial ? toon(x) : x); continue; }
    if (m.isMeshStandardMaterial) o.material = toon(m);
    const big = o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere);
    const skip = m.alphaMap || m.transparent || m.side === THREE.BackSide || big.radius * o.scale.x > 3 || m.isMeshBasicMaterial;
    if (!skip) {
      const ol = new THREE.Mesh(o.geometry, OL); ol.castShadow = false; ol.receiveShadow = false;
      if (o.morphTargetInfluences) ol.morphTargetInfluences = o.morphTargetInfluences;
      o.add(ol);
    }
  }
}
export const stylePass = {
  uniforms: { tDiffuse: { value: null }, uMode: { value: { anime: 1, comic: 2, paint: 3 }[STYLE] || 0 }, uRes: { value: new THREE.Vector2(1080, 1920) }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uMode, uTime; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    vec3 sat(vec3 c, float s){ float l=dot(c,vec3(.299,.587,.114)); return mix(vec3(l), c, s); }
    vec3 kuwahara(vec2 uv){
      vec2 px = 1.0/uRes; const int R = 4; vec3 m[4]; vec3 s[4];
      for(int k=0;k<4;k++){ m[k]=vec3(0.); s[k]=vec3(0.); }
      for(int j=-R;j<=0;j++) for(int i=-R;i<=0;i++){
        vec3 a=texture2D(tDiffuse, uv+vec2(i,j)*px*2.6).rgb; m[0]+=a; s[0]+=a*a;
        vec3 b=texture2D(tDiffuse, uv+vec2(-i,j)*px*2.6).rgb; m[1]+=b; s[1]+=b*b;
        vec3 c=texture2D(tDiffuse, uv+vec2(i,-j)*px*2.6).rgb; m[2]+=c; s[2]+=c*c;
        vec3 d=texture2D(tDiffuse, uv+vec2(-i,-j)*px*2.6).rgb; m[3]+=d; s[3]+=d*d; }
      float n=float((R+1)*(R+1)); float best=1e9; vec3 col=vec3(0.);
      for(int k=0;k<4;k++){ vec3 mu=m[k]/n; vec3 v=abs(s[k]/n-mu*mu); float sg=v.r+v.g+v.b; if(sg<best){best=sg; col=mu;} }
      return col; }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv); vec2 p = vUv*uRes;
      if (uMode < 0.5) { gl_FragColor = c; return; }
      if (uMode < 1.5) { // anime: punchy, slightly cooler shadows
        c.rgb = sat(c.rgb*1.18, 1.3); float l=dot(c.rgb,vec3(.3,.59,.11)); c.rgb = mix(c.rgb*vec3(0.85,0.9,1.15), c.rgb, smoothstep(0.05,0.35,l));
        gl_FragColor = c; return; }
      if (uMode < 2.5) { // comic: posterize + halftone + paper
        vec3 col = sat(pow(c.rgb*1.3, vec3(0.85)), 1.35);
        col = floor(col*5.0+0.5)/5.0;
        float l = dot(col, vec3(.3,.59,.11));
        mat2 r = mat2(.707,-.707,.707,.707); vec2 q = r*p/9.0; vec2 f = fract(q)-0.5;
        float rad = clamp((0.55-l)*1.1, 0.0, 0.7);
        float dotm = smoothstep(rad, rad-0.08, length(f));
        col *= 1.0 - 0.55*dotm*step(l,0.55);
        vec3 paper = vec3(0.98,0.94,0.84) * (0.93 + 0.07*vn(p*0.05)) * (0.97+0.03*h(p));
        col = col*paper*1.08;
        gl_FragColor = vec4(col,1.); return; }
      // paint
      vec3 col = kuwahara(vUv);
      float canvas = 0.92 + 0.08*vn(p*vec2(0.45,0.9)) * vn(p*vec2(0.9,0.45));
      col = sat(col*1.08, 1.2) * canvas * vec3(1.03,1.0,0.95);
      gl_FragColor = vec4(col,1.);
    }`,
};

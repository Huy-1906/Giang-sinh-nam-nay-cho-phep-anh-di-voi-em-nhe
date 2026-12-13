// Small modelling kit shared by the detailed models (cathedral, alley house).
// - Merger: bakes many parts into one geometry per material, so detail costs few draw calls.
// - Canvas textures: brick, roof tile, stained glass, clock face.
// - Arch shapes for windows and portals.
// - LED collector: line segments that light up along the outlines.
import * as THREE from "../vendor/three.module.min.js";

export const rand = (a, b) => a + Math.random() * (b - a);

// World-scaled UVs from the face normal, so one repeating texture fits every box size.
export function planarUV(geo, size = 2) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else if (ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv.setXY(i, u / size, v / size);
  }
  uv.needsUpdate = true;
  return geo;
}

export class Merger {
  constructor() { this.parts = []; }
  // Add a geometry placed by position / rotation (radians) / scale. uvSize: world-planar UVs.
  add(geo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s, uvSize = 0 } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (uvSize) planarUV(g, uvSize);
    this.parts.push(g);
    return this;
  }
  box(w, h, d, x, y, z, o = {}) { return this.add(new THREE.BoxGeometry(w, h, d), { x, y: y + h / 2, z, ...o }); }
  build() {
    let n = 0;
    for (const g of this.parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (const g of this.parts) {
      pos.set(g.attributes.position.array, k * 3);
      nor.set(g.attributes.normal.array, k * 3);
      uv.set(g.attributes.uv.array, k * 2);
      k += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    out.computeBoundingSphere();
    return out;
  }
  mesh(mat) { return new THREE.Mesh(this.build(), mat); }
}

// ---------- shapes ----------
// Round-arched opening: width w, total height h (springing at h - w/2), base at y = 0, centred on x = 0.
export function archShape(w, h, pointed = false) {
  const s = new THREE.Shape();
  const r = w / 2, spring = h - (pointed ? w * 0.8 : r);
  s.moveTo(-r, 0);
  s.lineTo(-r, spring);
  if (pointed) {
    s.quadraticCurveTo(-r, h - w * 0.25, 0, h);
    s.quadraticCurveTo(r, h - w * 0.25, r, spring);
  } else s.absarc(0, spring, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.lineTo(-r, 0);
  return s;
}
// A frame around an arch: outer arch minus inner arch, extruded.
export function archFrame(w, h, t, depth, pointed = false) {
  const outer = archShape(w + 2 * t, h + t, pointed);
  const inner = archShape(w, h, pointed);
  outer.holes.push(new THREE.Path(inner.getPoints(24)));
  return new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 18 });
}
export function archPanel(w, h, pointed = false) {
  return new THREE.ShapeGeometry(archShape(w, h, pointed), 18);
}
export function ring(r0, r1, depth, seg = 40) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, r0, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: seg });
}
export function prism(w, h, depth) { // triangular gable, base on y = 0
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

// ---------- textures ----------
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// 2 m × 2 m of brick in 8 courses (stylised, so it still reads from far).
export function brickTexture(base = [176, 78, 56]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#c8957a";
    g.fillRect(0, 0, w, h);
    const rows = 16, bh = h / rows, bw = w / 6;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) {
      const k = rand(0.82, 1.1);
      g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
      g.fillRect(c * bw + (r % 2) * bw / 2 + 1.5, r * bh + 1.5, bw - 3, bh - 3);
    }
  });
}
export function stoneTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#8f8a84";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(${rand(60, 200) | 0},${rand(60, 190) | 0},${rand(60, 180) | 0},.12)`;
      g.fillRect(rand(0, w), rand(0, h), 2, 2);
    }
    g.strokeStyle = "rgba(40,36,34,.5)";
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  });
}
// Southern Vietnamese yin-yang clay roof tiles: vertical channels, course lines.
export function tileTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    for (let x = 0; x < w; x += 16) {
      const gr = g.createLinearGradient(x, 0, x + 16, 0);
      gr.addColorStop(0, "#6e2a1a"); gr.addColorStop(0.5, "#b4583a"); gr.addColorStop(1, "#6e2a1a");
      g.fillStyle = gr;
      g.fillRect(x, 0, 16, h);
    }
    g.fillStyle = "rgba(30,10,6,.45)";
    for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 2);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(40,50,30,${rand(0.05, 0.2)})`; g.fillRect(rand(0, w), rand(0, h), rand(4, 14), rand(3, 8)); }
  });
}
export function slateTexture() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = "#3b414d";
    g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) {
      g.fillStyle = `rgba(${rand(70, 100) | 0},${rand(78, 108) | 0},${rand(92, 122) | 0},.9)`;
      const x = c * 16 + (r % 2) * 8, y = r * 8;
      g.beginPath();
      g.moveTo(x + 1, y); g.lineTo(x + 15, y); g.lineTo(x + 15, y + 5); g.quadraticCurveTo(x + 8, y + 9, x + 1, y + 5);
      g.fill();
    }
  });
}
export function stainedGlass() {
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2;
    g.fillStyle = "#1a0d08";
    g.fillRect(0, 0, w, w);
    const cols = ["#e8a63a", "#c23b3b", "#3a68c9", "#f2d07a", "#7a3fa8", "#3f9a6a"];
    for (let ringI = 0; ringI < 3; ringI++) {
      const r0 = [40, 110, 175][ringI], r1 = [100, 170, 240][ringI], n = [8, 16, 24][ringI];
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + 0.02, a1 = ((i + 1) / n) * Math.PI * 2 - 0.02;
        g.fillStyle = cols[(i + ringI) % cols.length];
        g.beginPath();
        g.arc(c, c, r1, a0, a1);
        g.arc(c, c, r0, a1, a0, true);
        g.fill();
      }
    }
    g.fillStyle = "#f4d58a";
    g.beginPath(); g.arc(c, c, 34, 0, Math.PI * 2); g.fill();
    // lead lines (tracery)
    g.strokeStyle = "#140805";
    g.lineWidth = 7;
    for (const r of [36, 104, 172, 244]) { g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, r0 = i % 3 ? 172 : 36;
      g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * 244, c + Math.sin(a) * 244); g.stroke();
    }
    // petals (quatrefoil lobes) on the outer ring
    g.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath(); g.arc(c + Math.cos(a) * 205, c + Math.sin(a) * 205, 30, 0, Math.PI * 2); g.stroke();
    }
  }, false);
}
export function clockFace() {
  return canvasTex(256, 256, (g, w) => {
    const c = w / 2;
    g.fillStyle = "#f3ead6";
    g.beginPath(); g.arc(c, c, 124, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#1d1a18"; g.lineWidth = 6;
    g.beginPath(); g.arc(c, c, 118, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#1d1a18";
    g.font = "600 26px Georgia, serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    const R = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    R.forEach((t, i) => { const a = (i / 12) * Math.PI * 2 - Math.PI / 2; g.fillText(t, c + Math.cos(a) * 92, c + Math.sin(a) * 92); });
    // 19:00 — the time of the dinner
    const hand = (a, len, wd) => { g.lineWidth = wd; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * len, c + Math.sin(a) * len); g.stroke(); };
    hand((7 / 12) * Math.PI * 2 - Math.PI / 2, 52, 8);
    hand(-Math.PI / 2, 80, 5);
    g.beginPath(); g.arc(c, c, 8, 0, Math.PI * 2); g.fill();
  }, false);
}

// ---------- LED outlines ----------
export class Leds {
  constructor() { this.segs = []; }
  line(a, b) { this.segs.push([...a, ...b]); return this; }
  path(pts, closed = false) {
    for (let i = 0; i < pts.length - 1; i++) this.line(pts[i], pts[i + 1]);
    if (closed) this.line(pts[pts.length - 1], pts[0]);
    return this;
  }
  // Arch outline in the xy-plane at depth z, offset by (x, y).
  arch(w, h, x, y, z, pointed = false) {
    const pts = archShape(w, h, pointed).getPoints(14).map((p) => [x + p.x, y + p.y, z]);
    return this.path(pts.slice(0, -1));
  }
  circle(r, x, y, z, n = 32) {
    const pts = [];
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r, z]); }
    return this.path(pts, true);
  }
}

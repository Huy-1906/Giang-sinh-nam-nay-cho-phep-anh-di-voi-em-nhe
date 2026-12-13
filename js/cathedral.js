// Nhà thờ Đức Bà as it stands at Christmas 2026: red-brick body under restoration, the two
// towers wrapped in scaffold and LED nets (blue / green / white stripes), striped LED nets on
// the Marseille-tile roofs, a sparse dot curtain on the brick walls, neon crosses, a hoarding
// fence with printed panels, and the statue of Đức Mẹ Hòa Bình in the square in front.
// Sources: OSM way 801950766 (footprint, axis), Wikipedia vi (93 × 35 m, towers 57 m, crosses
// 3.5 m, clock ~15 m), the owner's photos and news reports of the 8/12/2026 switch-on.
//
// Local frame: +z points out of the facade (SE in the world), x to the right when facing the
// facade from the square... seen from the square looking at the facade, +x is on the left.
import * as THREE from "../vendor/three.module.min.js";
import { Merger, brickTexture, stoneTexture, slateTexture, stainedGlass, clockFace, archPanel, archFrame, ring, prism, rand } from "./kit.js";

// Switch-on order (news, 8/12/2026): crosses -> roof ridge -> towers -> roof sides -> choir roofs -> sanctuary.
export const LED_GROUPS = ["crosses", "ridge", "towers", "roofs", "choir", "sanctuary"];

const BLUE = new THREE.Color(0x3d63ff), BLUE2 = new THREE.Color(0x2a46e8), CYAN = new THREE.Color(0x35c6ff);
const GREEN = new THREE.Color(0x2bea6a), WHITE = new THREE.Color(0xe4ecff), YELLOW = new THREE.Color(0xffd85a);
const PURPLE = new THREE.Color(0xb14dff), ORANGE = new THREE.Color(0xff8a34), PINK = new THREE.Color(0xff5fb8);
const TOWER_STRIPES = [BLUE, BLUE2, GREEN, WHITE, BLUE, GREEN, CYAN, BLUE2, GREEN, WHITE, BLUE, YELLOW];
const ROOF_STRIPES = [PURPLE, BLUE, GREEN, YELLOW, ORANGE, WHITE, PURPLE, GREEN, PINK, BLUE];
const WALL_DOTS = [BLUE, GREEN, WHITE, CYAN, GREEN];

// ---------- LED point cloud (one shader, per-point group, order and twinkle phase) ----------
class LedCloud {
  constructor() { this.p = []; this.c = []; this.g = []; this.o = []; this.ph = []; }
  add(pos, col, grp, ord) {
    this.p.push(pos.x, pos.y, pos.z);
    this.c.push(col.r, col.g, col.b);
    this.g.push(grp);
    this.o.push(ord);
    this.ph.push(Math.random() * 6.283);
  }
  // Quad from corner o along u (width) and v (height), spacing d. colorAt(a, b) gets metres.
  quad(o, u, v, d, grp, colorAt, ordAt, normal) {
    const lu = u.length(), lv = v.length(), nu = Math.max(1, Math.round(lu / d)), nv = Math.max(1, Math.round(lv / d));
    const uu = u.clone().normalize(), vv = v.clone().normalize();
    const off = normal ? normal.clone().multiplyScalar(0.12) : new THREE.Vector3();
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const a = (i / nu) * lu, b = (j / nv) * lv;
      const col = colorAt(a, b);
      if (!col) continue;
      const pos = o.clone().addScaledVector(uu, a).addScaledVector(vv, b).add(off);
      this.add(pos, col, grp, ordAt(pos, a, b));
    }
  }
  // Triangle a-b-c (b-c the base), filled on a grid.
  tri(a, b, c, d, grp, colorAt, ordAt) {
    const ab = b.clone().sub(a), ac = c.clone().sub(a);
    const n = Math.max(2, Math.round(Math.max(ab.length(), ac.length()) / d));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const s = i / n, t = j / n;
      const pos = a.clone().addScaledVector(ab, s).addScaledVector(ac, t);
      const col = colorAt(pos, s, t);
      if (col) this.add(pos, col, grp, ordAt(pos));
    }
  }
  build(glow) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    geo.setAttribute("grp", new THREE.Float32BufferAttribute(this.g, 1));
    geo.setAttribute("ord", new THREE.Float32BufferAttribute(this.o, 1));
    geo.setAttribute("phase", new THREE.Float32BufferAttribute(this.ph, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { map: { value: glow }, time: { value: 0 }, size: { value: 0.55 }, scale: { value: 800 }, rev: { value: [0, 0, 0, 0, 0, 0] } },
      vertexShader: `
        attribute vec3 color; attribute float grp; attribute float ord; attribute float phase;
        uniform float time, size, scale; uniform float rev[6];
        varying vec3 vC; varying float vA;
        void main(){
          int g = int(grp + 0.5);
          float r = rev[0];
          if (g == 1) r = rev[1]; else if (g == 2) r = rev[2]; else if (g == 3) r = rev[3]; else if (g == 4) r = rev[4]; else if (g == 5) r = rev[5];
          vA = smoothstep(ord - 0.04, ord, r * 1.04);
          float tw = 0.62 + 0.38 * sin(time * 2.4 + phase);
          vC = color * tw;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = vA < 0.01 ? 0.0 : clamp(size * scale / -mv.z, 1.0, 24.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec3 vC; varying float vA;
        void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC * t.a * 1.6, t.a * vA); }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }
}

function hoardingTexture() {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#7a4a36"; g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 8; i++) {
    const x = i * 128 + 8;
    g.fillStyle = "#d8d2c6"; g.fillRect(x, 10, 112, 100);
    const gr = g.createLinearGradient(x, 14, x + 104, 104);
    gr.addColorStop(0, i % 2 ? "#8b8478" : "#a59a86"); gr.addColorStop(1, i % 3 ? "#5d574e" : "#c9b48f");
    g.fillStyle = gr; g.fillRect(x + 4, 14, 104, 92);
    g.strokeStyle = "rgba(40,30,20,.5)";
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + 10 + k * 25, 100); g.lineTo(x + 30 + k * 22, 30 + k * 8); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------- the statue of Đức Mẹ Hòa Bình (white Carrara marble, 4.6 m, 1959) ----------
export function buildStatue() {
  const g = new THREE.Group();
  const marble = new THREE.MeshLambertMaterial({ color: 0xf1ede6, emissive: 0x3a3835 });
  const granite = new THREE.MeshLambertMaterial({ color: 0x5a2a22 });
  const gilt = new THREE.MeshPhongMaterial({ color: 0xc89b45, emissive: 0x3a2608, shininess: 60 });
  // pedestal: round dark red-brown column with a gilded band and a flared cap (owner's photo)
  const ped = new Merger();
  ped.add(new THREE.CylinderGeometry(1.55, 1.7, 0.5, 32), { y: 0.25 });
  ped.add(new THREE.CylinderGeometry(1.25, 1.35, 0.35, 32), { y: 0.67 });
  ped.add(new THREE.CylinderGeometry(0.9, 0.95, 3.0, 32), { y: 2.35 });
  ped.add(new THREE.CylinderGeometry(1.15, 0.92, 0.45, 32), { y: 4.25 });
  ped.add(new THREE.CylinderGeometry(1.2, 1.2, 0.18, 32), { y: 4.56 });
  g.add(ped.mesh(granite));
  const band = new Merger();
  band.add(new THREE.CylinderGeometry(0.97, 0.97, 0.32, 32), { y: 3.55 });
  band.add(new THREE.BoxGeometry(0.9, 0.55, 0.06), { y: 2.3, z: 0.93 }); // bronze plaque REGINA PACIS
  g.add(band.mesh(gilt));
  // figure, standing on a low plinth at y = 4.65
  const fig = new THREE.Group();
  fig.position.y = 4.65;
  const H = 4.6;
  // robe + mantle: a lathe profile (radius by height), slightly flattened front-to-back, with folds
  const prof = [[0, 0], [0.5, 0], [0.56, 0.12], [0.55, 0.5], [0.5, 1.2], [0.45, 1.9], [0.43, 2.5], [0.42, 2.9], [0.4, 3.25], [0.34, 3.5], [0.2, 3.62], [0.11, 3.7]];
  const robeG = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y * (H / 4.6))), 48);
  const p = robeG.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x), rr = Math.hypot(x, z);
    const fold = 1 + (0.06 * Math.sin(a * 13) + 0.03 * Math.sin(a * 29 + 1)) * Math.max(0, 1 - y / 3.3);
    p.setXYZ(i, x * fold, y, z * fold * 0.78);
    if (rr < 1e-4) p.setXYZ(i, 0, y, 0);
  }
  robeG.computeVertexNormals();
  fig.add(new THREE.Mesh(robeG, marble));
  // veil: an open shell over the head falling to the shoulders, open at the front
  const veilProf = [[0.05, 4.18], [0.2, 4.12], [0.26, 3.95], [0.27, 3.75], [0.33, 3.55], [0.42, 3.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const veil = new THREE.Mesh(new THREE.LatheGeometry(veilProf, 32, Math.PI * 0.62, Math.PI * 1.76), new THREE.MeshLambertMaterial({ color: 0xf1ede6, emissive: 0x3a3835, side: THREE.DoubleSide }));
  veil.scale.z = 0.9;
  fig.add(veil);
  // head, face lifted slightly upward
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 18), marble);
  head.scale.set(0.95, 1.18, 1);
  head.position.set(0, 3.93, 0.04);
  head.rotation.x = -0.18;
  fig.add(head);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.08, 6), marble);
  nose.position.set(0, 3.93, 0.235); nose.rotation.x = Math.PI / 2 - 0.2;
  fig.add(nose);
  // forearms in sleeves, meeting at the chest; hands cradle a small globe with a cross
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.42, 4, 10), marble);
    arm.position.set(s * 0.2, 3.0, 0.22);
    arm.rotation.set(-1.0, 0, s * 0.95);
    fig.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), marble);
    hand.position.set(s * 0.06, 3.16, 0.37);
    fig.add(hand);
    // sleeve drapery hanging under the forearm
    const sleeve = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 12, 1, true), marble);
    sleeve.position.set(s * 0.3, 2.72, 0.16);
    sleeve.rotation.z = s * 0.25;
    fig.add(sleeve);
  }
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), marble);
  globe.position.set(0, 3.22, 0.42);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.025), marble);
  crossV.position.set(0, 3.39, 0.42);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.025), marble);
  crossH.position.set(0, 3.41, 0.42);
  fig.add(globe, crossV, crossH);
  // serpent under her right foot
  const snake = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.05, 8, 24, Math.PI * 1.3), marble);
  snake.rotation.x = Math.PI / 2;
  snake.position.set(0.05, 0.05, 0.25);
  const snakeHead = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), marble);
  snakeHead.scale.set(1, 0.6, 1.5);
  snakeHead.position.set(0.32, 0.06, 0.45);
  fig.add(snake, snakeHead);
  g.add(fig);
  // round garden island with an iron fence, flowers, and four lamp posts
  const isl = new Merger();
  isl.add(new THREE.CylinderGeometry(6.5, 6.6, 0.3, 48), { y: 0.15 });
  g.add(isl.mesh(new THREE.MeshLambertMaterial({ color: 0x24301f })));
  const fence = new Merger();
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    fence.add(new THREE.BoxGeometry(0.04, 0.9, 0.04), { x: Math.cos(a) * 6.4, y: 0.75, z: Math.sin(a) * 6.4 });
  }
  fence.add(new THREE.TorusGeometry(6.4, 0.03, 4, 90), { y: 1.18, rx: Math.PI / 2 });
  g.add(fence.mesh(new THREE.MeshLambertMaterial({ color: 0x1a1d22 })));
  const flowers = new Merger();
  for (let i = 0; i < 70; i++) {
    const a = rand(0, Math.PI * 2), r = rand(2.2, 6);
    flowers.add(new THREE.IcosahedronGeometry(rand(0.18, 0.32), 0), { x: Math.cos(a) * r, y: 0.4, z: Math.sin(a) * r });
  }
  g.add(flowers.mesh(new THREE.MeshLambertMaterial({ color: 0x3e6a2e, emissive: 0x0a1a08, flatShading: true })));
  const spot = new THREE.SpotLight(0xfff2de, 80, 30, 0.42, 0.5, 1.2);
  spot.position.set(0, 2, 9);
  spot.target.position.set(0, 7, 0);
  g.add(spot, spot.target);
  return g;
}

// ---------- the cathedral ----------
export function buildCathedral({ glow, length = 89 }) {
  const root = new THREE.Group();
  const L2 = length / 2; // facade front at +L2, apse tip at -L2
  const FZ = L2;
  const brickMat = new THREE.MeshLambertMaterial({ map: brickTexture(), color: 0xd29a86, emissive: 0x2a0d08 });
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTexture(), color: 0xb8b0a6 });
  const roofMat = new THREE.MeshLambertMaterial({ map: slateTexture(), color: 0x8a6a62, side: THREE.DoubleSide });
  const shellMat = new THREE.MeshLambertMaterial({ color: 0x0e1626, emissive: 0x071830 }); // scaffold under the nets
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x241a26 });
  const warmGlass = new THREE.MeshBasicMaterial({ color: 0x6a4424 });
  const brick = new Merger(), stone = new Merger(), roofs = new Merger(), shell = new Merger(), glass = new Merger(), warm = new Merger();
  const leds = new LedCloud();
  const G = Object.fromEntries(LED_GROUPS.map((n, i) => [n, i]));
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const stripe = (pal, w) => (a) => pal[Math.floor(a / w) % pal.length];
  const sparse = () => (Math.random() < 0.55 ? WALL_DOTS[Math.floor(Math.random() * WALL_DOTS.length)] : null);

  // dimensions (m)
  const TW = 8.5, TX = 9.75;           // brick towers 8.5 m square, centred at x = ±9.75
  const NAVE_W = 6, AISLE_W = 13, TR_W = 17.5;
  const NAVE_H = 21, AISLE_H = 11, RIDGE = 28;
  const TR_Z0 = 3, TR_Z1 = -11;        // transept between these z
  const APSE_Z = -30, APSE_R = 6, AMB_R = L2 + APSE_Z; // apse centre and the ambulatory radius to the tip
  const BODY_FRONT = FZ - TW;          // nave starts behind the towers

  // --- walls with windows: helper for a wall along z at x = wx (facing ±x) ---
  function sideWall(wx, z0, z1, y0, y1, face) {
    brick.box(0.8, y1 - y0, Math.abs(z1 - z0), wx, y0, (z0 + z1) / 2, { uvSize: 2 });
    const bays = Math.floor(Math.abs(z1 - z0) / 5.2);
    for (let b = 0; b < bays; b++) {
      const z = Math.max(z0, z1) - 2.6 - b * 5.2;
      const ox = wx + face * 0.42;
      if (y1 - y0 > 8) { // aisle wall: a pair of round-arched windows
        for (const dz of [-0.75, 0.75]) {
          glass.add(archPanel(1.0, 3.6), { x: ox, y: y0 + 2.6, z: z + dz, ry: face * Math.PI / 2 });
          stone.add(archFrame(1.0, 3.6, 0.14, 0.18), { x: ox - face * 0.05, y: y0 + 2.6, z: z + dz, ry: face * Math.PI / 2 });
        }
        brick.box(0.9, y1 - y0 - 0.5, 0.9, wx + face * 0.5, y0, z - 2.6, { uvSize: 2 }); // buttress between bays
      } else { // clerestory: a round window over a small arched pair
        warm.add(new THREE.CircleGeometry(0.95, 24), { x: ox, y: y0 + 5.6, z, ry: face * Math.PI / 2 });
        stone.add(ring(0.95, 1.2, 0.2), { x: ox - face * 0.05, y: y0 + 5.6, z, ry: face * Math.PI / 2 });
        for (const dz of [-0.6, 0.6]) glass.add(archPanel(0.8, 2.2), { x: ox, y: y0 + 1.6, z: z + dz, ry: face * Math.PI / 2 });
      }
      // sparse LED curtain on the brick (lets the windows read, like the photos)
    }
    leds.quad(V(wx + face * 0.42, y0 + 0.5, z0), V(0, 0, z1 - z0), V(0, y1 - y0 - 0.5, 0), 1.0, G.sanctuary, sparse, (p) => 0.2 + 0.8 * Math.random(), V(face, 0, 0));
  }
  // --- pitched roof along z between x = -hw..hw, eaves at ye, ridge at yr ---
  function roofZ(hw, z0, z1, ye, yr, grp, ridgeGrp) {
    for (const s of [-1, 1]) {
      const ang = Math.atan2(yr - ye, hw);
      roofs.add(slopeGeo(hw, z0, z1, ye, yr, s), {});
      // LED stripes running down the slope (perpendicular to the ridge)
      const o = V(s * hw * 1.02, ye + 0.15, z0), u = V(0, 0, z1 - z0), v = V(-s * hw, yr - ye, 0);
      leds.quad(o, u, v, 0.55, grp, stripe(ROOF_STRIPES, 1.4), (p) => 0.15 + 0.85 * Math.random(), V(s * Math.sin(ang), Math.cos(ang), 0));
    }
    leds.quad(V(0, yr + 0.2, z0), V(0, 0, z1 - z0), V(0, 0.01, 0), 0.45, ridgeGrp, () => WHITE, (p) => (p.z - Math.min(z0, z1)) / Math.abs(z1 - z0) * 0.9);
  }
  function slopeGeo(hw, z0, z1, ye, yr, s) {
    const g = new THREE.BufferGeometry();
    const a = [s * hw, ye, z0], b = [s * hw, ye, z1], c = [0, yr, z1], d = [0, yr, z0];
    g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1].map((v, i) => v * (i % 2 ? hw / 2 : Math.abs(z1 - z0) / 2)), 2));
    g.computeVertexNormals();
    return g;
  }

  // ---------- nave, aisles, choir ----------
  const zA = BODY_FRONT, zB = TR_Z0, zC = TR_Z1, zD = APSE_Z;
  for (const s of [-1, 1]) {
    sideWall(s * AISLE_W, zA, zB, 0, AISLE_H, s);
    sideWall(s * AISLE_W, zC, zD, 0, AISLE_H, s);
    sideWall(s * NAVE_W, zA, zB, AISLE_H, NAVE_H, s);
    sideWall(s * NAVE_W, zC, zD, AISLE_H, NAVE_H, s);
    // aisle lean-to roofs
    for (const [z0, z1] of [[zA, zB], [zC, zD]]) {
      const g = new THREE.BufferGeometry();
      const a = [s * AISLE_W, AISLE_H, z0], b = [s * AISLE_W, AISLE_H, z1], c = [s * NAVE_W, AISLE_H + 3.2, z1], d = [s * NAVE_W, AISLE_H + 3.2, z0];
      g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1].map((v) => v * 6), 2));
      g.computeVertexNormals();
      roofs.add(g, {});
      leds.quad(V(s * AISLE_W, AISLE_H + 0.15, z0), V(0, 0, z1 - z0), V(-s * (AISLE_W - NAVE_W), 3.2, 0), 0.6, z0 > 0 ? G.roofs : G.choir, stripe(ROOF_STRIPES, 1.6), () => Math.random(), V(s * 0.4, 0.9, 0));
    }
  }
  roofZ(NAVE_W, zA, zB, NAVE_H, RIDGE, G.roofs, G.ridge);
  roofZ(NAVE_W, zC, zD, NAVE_H, RIDGE, G.choir, G.ridge);
  // transept: walls, end gables with a rose window, a portal and an arcade (owner's side photo)
  for (const s of [-1, 1]) {
    brick.box(TR_W - AISLE_W, NAVE_H, 0.8, s * (AISLE_W + TR_W) / 2, 0, TR_Z0, { uvSize: 2 });
    brick.box(TR_W - AISLE_W, NAVE_H, 0.8, s * (AISLE_W + TR_W) / 2, 0, TR_Z1, { uvSize: 2 });
    brick.box(0.8, NAVE_H, TR_Z0 - TR_Z1, s * TR_W, 0, (TR_Z0 + TR_Z1) / 2, { uvSize: 2 });
    brick.add(prism(TR_Z0 - TR_Z1, RIDGE - NAVE_H, 0.8), { x: s * TR_W - 0.4 * s, y: NAVE_H, z: (TR_Z0 + TR_Z1) / 2, ry: Math.PI / 2 });
    const fx = s * (TR_W + 0.45), rz = Math.PI / 2 * s, cz = (TR_Z0 + TR_Z1) / 2;
    glass.add(new THREE.CircleGeometry(2.6, 32), { x: fx, y: 15, z: cz, ry: rz });
    stone.add(ring(2.6, 3.0, 0.25), { x: fx - s * 0.1, y: 15, z: cz, ry: rz });
    for (let k = -2; k <= 2; k++) glass.add(archPanel(0.9, 2.6), { x: fx, y: 8.4, z: cz + k * 1.4, ry: rz });
    glass.add(archPanel(3.0, 5.2), { x: fx, y: 0, z: cz, ry: rz });
    stone.add(archFrame(3.0, 5.2, 0.5, 0.4), { x: fx - s * 0.15, y: 0, z: cz, ry: rz });
    leds.quad(V(fx + s * 0.1, 0.5, TR_Z0), V(0, 0, TR_Z1 - TR_Z0), V(0, NAVE_H - 0.5, 0), 1.0, G.sanctuary, sparse, () => Math.random(), V(s, 0, 0));
    // transept roof (ridge along x)
    for (const t of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const ze = t > 0 ? TR_Z0 : TR_Z1, zr = cz;
      const a = [s * NAVE_W, NAVE_H, ze], b = [s * TR_W, NAVE_H, ze], c = [s * TR_W, RIDGE, zr], d = [s * NAVE_W, RIDGE, zr];
      g.setAttribute("position", new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1].map((v) => v * 5), 2));
      g.computeVertexNormals();
      roofs.add(g, {});
      leds.quad(V(s * NAVE_W, NAVE_H + 0.15, ze), V(s * (TR_W - NAVE_W), 0, 0), V(0, RIDGE - NAVE_H, zr - ze), 0.55, G.roofs, stripe(ROOF_STRIPES, 1.4), () => Math.random(), V(0, 0.8, t * 0.6));
    }
    leds.quad(V(s * NAVE_W, RIDGE + 0.2, cz), V(s * (TR_W - NAVE_W), 0, 0), V(0, 0.01, 0), 0.45, G.ridge, () => WHITE, (p) => 0.3 + Math.abs(p.x) / TR_W * 0.6);
  }
  // apse: half polygon of nave height with a half-cone roof, inside a lower ambulatory ring
  {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI + (i / n) * Math.PI, a1 = Math.PI + ((i + 1) / n) * Math.PI;
      for (const [r, h, y0, grp] of [[APSE_R, NAVE_H - AISLE_H, AISLE_H, G.sanctuary], [AMB_R, AISLE_H, 0, G.sanctuary]]) {
        const x0 = Math.cos(a0) * r, z0 = APSE_Z + Math.sin(a0) * r, x1 = Math.cos(a1) * r, z1 = APSE_Z + Math.sin(a1) * r;
        const w = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ang = Math.atan2(x1 - x0, z1 - z0);
        brick.box(w, h, 0.8, mx, y0, mz, { ry: ang - Math.PI / 2, uvSize: 2 });
        const nx = Math.cos((a0 + a1) / 2), nz = Math.sin((a0 + a1) / 2);
        glass.add(archPanel(r > 8 ? 1.4 : 1.0, r > 8 ? 4 : 4.6), { x: mx + nx * 0.45, y: y0 + 2.2, z: mz + nz * 0.45, ry: Math.atan2(nx, nz) });
        leds.quad(V(x0 + nx * 0.5, y0 + 0.4, z0 + nz * 0.5), V(x1 - x0, 0, z1 - z0), V(0, h - 0.4, 0), 1.0, grp, sparse, () => Math.random(), V(nx, 0, nz));
      }
    }
    // roofs: radial "tent" of stripes, as in the aerial photo
    const cone = (r0, r1, y0, y1, grp) => {
      const geo = new THREE.CylinderGeometry(r0, r1, y1 - y0, n * 2, 1, true, Math.PI / 2, Math.PI);
      roofs.add(geo, { x: 0, y: (y0 + y1) / 2, z: APSE_Z });
      const steps = Math.round((r1 - r0) / 0.55);
      for (let k = 0; k <= steps; k++) {
        const r = r0 + (k / steps) * (r1 - r0), y = y1 + (y0 - y1) * (k / steps);
        const arcN = Math.max(4, Math.round((Math.PI * r) / 0.55));
        for (let j = 0; j <= arcN; j++) {
          const a = Math.PI + (j / arcN) * Math.PI;
          const col = ROOF_STRIPES[Math.floor((j / arcN) * 14) % ROOF_STRIPES.length];
          leds.add(V(Math.cos(a) * r * 1.02, y + 0.15, APSE_Z + Math.sin(a) * r * 1.02), col, grp, 0.1 + 0.9 * (k / steps));
        }
      }
    };
    cone(0.2, APSE_R, NAVE_H, RIDGE, G.sanctuary);
    cone(APSE_R, AMB_R, AISLE_H, AISLE_H + 3.2, G.sanctuary);
  }

  // ---------- facade (brick, visible low down) ----------
  const cz = FZ - 1; // central front plane
  brick.box(2 * (TX - TW / 2), 27, 3, 0, 0, cz - 1.5, { uvSize: 2 });
  brick.add(prism(2 * (TX - TW / 2), 7, 3), { y: 27, z: cz - 3 });
  // main portal: stepped round arch on columns, wooden doors
  glass.add(archPanel(3.4, 7.2), { y: 0, z: cz + 0.02 });
  for (let k = 0; k < 3; k++) stone.add(archFrame(3.4 + k * 0.7, 7.2 + k * 0.35, 0.3, 0.4 - k * 0.1), { y: 0, z: cz - 0.05 + k * 0.12 });
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) stone.add(new THREE.CylinderGeometry(0.16, 0.16, 5.4, 10), { x: s * (1.95 + k * 0.38), y: 2.7, z: cz + 0.2 });
  // arcade gallery and the rose window, the clock above (Swiss, 1887, ~15 m up)
  for (let k = -3; k <= 3; k++) { glass.add(archPanel(0.8, 2.2), { x: k * 1.25, y: 8.6, z: cz + 0.02 }); stone.add(archFrame(0.8, 2.2, 0.12, 0.2), { x: k * 1.25, y: 8.6, z: cz - 0.02 }); }
  const rose = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ map: stainedGlass(), color: 0x9a8a7a }));
  rose.position.set(0, 12.6, cz + 0.03);
  root.add(rose);
  stone.add(ring(2.6, 3.05, 0.35), { y: 12.6, z: cz - 0.1 });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.MeshBasicMaterial({ map: clockFace(), color: 0xd8d0c0 }));
  clock.position.set(0, 18.2, cz + 0.05);
  root.add(clock);
  stone.add(ring(1.25, 1.5, 0.3), { y: 18.2, z: cz - 0.1 });
  stone.box(2 * (TX - TW / 2) + 0.6, 0.4, 3.3, 0, 21.6, cz - 1.5);
  stone.box(2 * (TX + TW / 2) + 1, 1.2, TW + 1, 0, 0, FZ - TW / 2); // granite plinth
  // central facade nets: dense above ~18 m (gable netted, as in photo 3), sparse below
  leds.quad(V(-(TX - TW / 2), 0.6, cz + 0.4), V(2 * (TX - TW / 2), 0, 0), V(0, 18, 0), 0.9, G.towers, sparse, (p) => 0.05 + p.y / 60);
  leds.quad(V(-(TX - TW / 2), 18, cz + 0.6), V(2 * (TX - TW / 2), 0, 0), V(0, 9, 0), 0.5, G.towers, stripe(TOWER_STRIPES, 1.1), (p) => p.y / 60, V(0, 0, 1));
  leds.tri(V(0, 34.5, cz + 0.6), V(-(TX - TW / 2), 27, cz + 0.6), V(TX - TW / 2, 27, cz + 0.6), 0.5, G.towers, (p) => TOWER_STRIPES[Math.floor((p.x + 20) / 1.1) % TOWER_STRIPES.length], (p) => p.y / 60);

  // ---------- towers in scaffold + LED nets ----------
  const SW = 11, S_TOP = 40, CAP_W = 5, CAP0 = 49, CAP1 = 54, TIP = 55.6;
  const crossLines = [];
  for (const s of [-1, 1]) {
    const tx = s * TX, tz = FZ - TW / 2;
    brick.box(TW, 4, TW, tx, 0, tz, { uvSize: 2 }); // the brick foot, visible behind the hoarding
    shell.box(SW, S_TOP, SW, tx, 0, tz);
    shell.add(new THREE.CylinderGeometry(CAP_W / Math.SQRT2, SW / Math.SQRT2, CAP0 - S_TOP, 4, 1), { x: tx, y: (S_TOP + CAP0) / 2, z: tz, ry: Math.PI / 4 });
    shell.box(CAP_W, CAP1 - CAP0, CAP_W, tx, CAP0, tz);
    shell.add(new THREE.CylinderGeometry(0.4, CAP_W / Math.SQRT2, TIP - CAP1, 4, 1), { x: tx, y: (CAP1 + TIP) / 2, z: tz, ry: Math.PI / 4 });
    // four faces: shaft, sloped shoulder, top box. Stripes are vertical, with faint bands at scaffold levels.
    const faces = [[V(1, 0, 0), V(0, 0, -1)], [V(-1, 0, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0)], [V(0, 0, -1), V(-1, 0, 0)]];
    faces.forEach(([n, u], fi) => {
      const col = (a, b) => {
        const base = TOWER_STRIPES[(Math.floor(a / 1.05) + fi * 3) % TOWER_STRIPES.length];
        return b % 2.2 < 0.35 ? base.clone().multiplyScalar(0.55) : base;
      };
      const o = V(tx, 0, tz).addScaledVector(n, SW / 2 + 0.05).addScaledVector(u, -SW / 2);
      leds.quad(o.clone().setY(3), u.clone().multiplyScalar(SW), V(0, S_TOP - 3, 0), 0.42, G.towers, col, (p) => (p.y - 3) / (TIP - 3), n);
      // sloped shoulder as a trapezoid from S_TOP (width SW) to CAP0 (width CAP_W)
      const steps = Math.round((CAP0 - S_TOP) / 0.42);
      for (let k = 0; k <= steps; k++) {
        const f = k / steps, w = SW + (CAP_W - SW) * f, y = S_TOP + (CAP0 - S_TOP) * f, off = SW / 2 + (CAP_W / 2 - SW / 2) * f;
        const nu = Math.round(w / 0.42);
        for (let j = 0; j <= nu; j++) {
          const a = (j / nu) * w;
          const pos = V(tx, y, tz).addScaledVector(n, off + 0.12).addScaledVector(u, -w / 2 + a);
          leds.add(pos, col(a + (SW - w) / 2, y), G.towers, (y - 3) / (TIP - 3));
        }
      }
      const o2 = V(tx, CAP0, tz).addScaledVector(n, CAP_W / 2 + 0.1).addScaledVector(u, -CAP_W / 2);
      leds.quad(o2, u.clone().multiplyScalar(CAP_W), V(0, CAP1 - CAP0, 0), 0.42, G.towers, col, (p) => (p.y - 3) / (TIP - 3), n);
    });
    // neon cross on top (3.5 × 2 m)
    const cy = TIP + 0.2;
    crossLines.push([tx, cy, tz, tx, cy + 3.5, tz], [tx - 1, cy + 2.4, tz, tx + 1, cy + 2.4, tz]);
    for (let k = 0; k <= 14; k++) leds.add(V(tx, cy + (k / 14) * 3.5, tz + 0.1), WHITE, G.crosses, k / 14 * 0.5);
    for (let k = 0; k <= 8; k++) leds.add(V(tx - 1 + (k / 8) * 2, cy + 2.4, tz + 0.1), CYAN, G.crosses, 0.5 + k / 16);
    // bare scaffold frames standing out beside each tower (grey grid in photo 3)
  }
  // crosses as bright lines
  const cl = new THREE.BufferGeometry();
  cl.setAttribute("position", new THREE.Float32BufferAttribute(crossLines.flat(), 3));
  const crossMesh = new THREE.LineSegments(cl, new THREE.LineBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0 }));
  root.add(crossMesh);
  // scaffold grids beside the towers
  const sc = [];
  for (const s of [-1, 1]) {
    const x0 = s * (TX + SW / 2), x1 = s * (TX + SW / 2 + 2.4), tz0 = FZ - TW / 2 - SW / 2, tz1 = FZ - TW / 2 + SW / 2;
    for (let y = 0; y <= 34; y += 2.2) { sc.push([x1, y, tz0, x1, y, tz1], [x0, y, tz1, x1, y, tz1], [x0, y, tz0, x1, y, tz0]); }
    for (let z = tz0; z <= tz1 + 0.01; z += 2.75) sc.push([x1, 0, z, x1, 34, z]);
    sc.push([x0, 0, tz1, x0, 34, tz1], [x1, 0, tz1, x1, 34, tz1]);
  }
  const scg = new THREE.BufferGeometry();
  scg.setAttribute("position", new THREE.Float32BufferAttribute(sc.flat(), 3));
  root.add(new THREE.LineSegments(scg, new THREE.LineBasicMaterial({ color: 0x8a96b8, transparent: true, opacity: 0.55 })));

  // ---------- hoarding fence with printed panels and a warm strip on top ----------
  {
    const hm = new THREE.MeshLambertMaterial({ map: hoardingTexture(), emissive: 0x2a1a12 });
    const strip = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    const hw = TR_W + 3, z0 = -L2 - 3, z1 = FZ + 3.5, H = 2.8;
    const hf = new Merger(), hs = new Merger();
    const seg = (x0, za, x1, zb) => {
      const len = Math.hypot(x1 - x0, zb - za), ang = Math.atan2(x1 - x0, zb - za);
      const g = new THREE.BoxGeometry(0.15, H, len);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 16);
      hf.add(g, { x: (x0 + x1) / 2, y: H / 2, z: (za + zb) / 2, ry: ang });
      hs.add(new THREE.BoxGeometry(0.2, 0.12, len), { x: (x0 + x1) / 2, y: H + 0.06, z: (za + zb) / 2, ry: ang });
    };
    seg(-hw, z0, -hw, z1); seg(hw, z0, hw, z1); seg(-hw, z0, hw, z0);
    seg(-hw, z1, -3, z1); seg(3, z1, hw, z1);
    const t = hm.map; t.repeat.set(1, 1);
    root.add(hf.mesh(hm), hs.mesh(strip));
  }
  // green-lit gift-box pavilion in the square, front right (photo 3)
  {
    const px = 24, pz = FZ + 14;
    root.add(Object.assign(new Merger().box(8, 4.5, 8, px, 0, pz).mesh(new THREE.MeshLambertMaterial({ color: 0x0c2414, emissive: 0x05200c })), {}));
    for (const [n, u] of [[V(1, 0, 0), V(0, 0, -1)], [V(-1, 0, 0), V(0, 0, 1)], [V(0, 0, 1), V(1, 0, 0)], [V(0, 0, -1), V(-1, 0, 0)]]) {
      const o = V(px, 0.3, pz).addScaledVector(n, 4.1).addScaledVector(u, -4);
      leds.quad(o, u.clone().multiplyScalar(8), V(0, 4.2, 0), 0.4, G.sanctuary, (a, b) => (Math.abs(a - 4) < 0.25 || Math.abs(b - 2.2) < 0.2 ? YELLOW : GREEN), () => Math.random(), n);
    }
    leds.tri(V(px, 7, pz), V(px - 4, 4.5, pz + 4.1), V(px + 4, 4.5, pz + 4.1), 0.4, G.sanctuary, () => GREEN, () => Math.random());
  }

  root.add(brick.mesh(brickMat), stone.mesh(stoneMat), roofs.mesh(roofMat), shell.mesh(shellMat), glass.mesh(glassMat), warm.mesh(warmGlass));
  const cloud = leds.build(glow);
  root.add(cloud);
  // coloured wash on the ground and walls from the nets
  const wash = [];
  for (const [col, x, y, z] of [[0x3d63ff, -10, 30, FZ + 10], [0x2bea6a, 10, 30, FZ + 10], [0x8a5cff, 0, 30, -10], [0x2bea6a, 0, 22, -35]]) {
    const l = new THREE.PointLight(col, 0, 70, 1.3);
    l.position.set(x, y, z);
    root.add(l);
    wash.push(l);
  }
  return {
    group: root,
    count: leds.p.length / 3,
    // p[i] in 0..1 for each LED group, in LED_GROUPS order
    setReveal(p) {
      cloud.material.uniforms.rev.value = p;
      crossMesh.material.opacity = Math.min(1, p[0] * 1.5);
      const lit = (p[2] + p[3] + p[5]) / 3;
      wash.forEach((l) => (l.intensity = 900 * lit));
    },
    update(t, pxScale) {
      cloud.material.uniforms.time.value = t;
      cloud.material.uniforms.scale.value = pxScale;
    },
  };
}

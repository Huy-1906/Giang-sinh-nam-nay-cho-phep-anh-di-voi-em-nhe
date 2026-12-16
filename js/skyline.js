// Saigon at city scale for the opening aerial: the river, Cầu Ba Son, the signature towers
// (Landmark 81, Bitexco, Vietcombank), Vinhomes Central Park and a sea of lit blocks around District 1.
import * as THREE from "../vendor/three.module.min.js";
import { Merger, rand } from "./kit.js";
import { windowTexture, WARM, COOL } from "./city.js";
import { toLocal } from "../data/q1.js";
import * as S from "../data/saigon.js";

const towerMat = (cols, rows, lit, pal, color = 0x1c2638, rx = 1, ry = 1) => {
  const t = windowTexture(cols, rows, lit, pal);
  t.repeat.set(rx, ry);
  return new THREE.MeshLambertMaterial({ color, emissive: 0xffffff, emissiveMap: t });
};
const edgeLines = (geo, color, opacity = 0.9) =>
  new THREE.LineSegments(new THREE.EdgesGeometry(geo, 20), new THREE.LineBasicMaterial({ color, transparent: true, opacity }));

// Landmark 81: nine square tubes bundled 3×3, stepping up to the tallest in the middle, a lit crown.
function landmark81(h) {
  const g = new THREE.Group();
  const mat = towerMat(8, 60, 0.6, COOL, 0x1a2a40, 1, 1);
  const s = 17; // each tube ~17 m square
  const hs = [[0.70, 0.82, 0.74], [0.86, 0.955, 0.90], [0.66, 0.78, 0.72]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const th = h * hs[i][j];
    const geo = new THREE.BoxGeometry(s - 0.6, th, s - 0.6).translate((i - 1) * s, th / 2, (j - 1) * s);
    g.add(new THREE.Mesh(geo, mat));
    g.add(edgeLines(geo, 0xcfe8ff, 0.85)); // the vertical LED edges that outline it at night
  }
  // crown: lit glass top of the middle tube and the mast
  const top = h * 0.955;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(s - 0.4, 16, s - 0.4), new THREE.MeshBasicMaterial({ color: 0xbfe6ff }));
  crown.position.y = top - 8;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, h - top, 8), new THREE.MeshBasicMaterial({ color: 0xe8f4ff }));
  mast.position.y = top + (h - top) / 2;
  const beacon = new THREE.PointLight(0x9fd8ff, 0, 0);
  g.add(crown, mast, beacon);
  return g;
}

// Bitexco: the lotus bud, widest low down, tapering to a cut top, the helipad cantilevered at floor 52.
function bitexco(h) {
  const g = new THREE.Group();
  const prof = [[14, 0], [17, 70], [16.5, 150], [13, 205], [8, 245], [3, 262]].map(([r, y]) => new THREE.Vector2(r, (y / 262) * h));
  const geo = new THREE.LatheGeometry(prof, 28);
  geo.scale(1, 1, 0.62);
  const mat = towerMat(16, 64, 0.55, COOL, 0x1c2a3c, 3, 1);
  g.add(new THREE.Mesh(geo, mat));
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(12, 11, 2.5, 28), new THREE.MeshBasicMaterial({ color: 0x8fd4ff }));
  pad.position.set(18, (191 / 262) * h, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(12.2, 0.5, 6, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(pad.position).y += 1.3;
  g.add(pad, ring);
  return g;
}

// Vietcombank Tower: a slim glass shaft, a stepped top and a spire.
function vietcombank(h) {
  const g = new THREE.Group();
  const mat = towerMat(10, 50, 0.6, ["#cfe6ff", "#e8f2ff", "#ffe2b0"], 0x223a55);
  const a = new THREE.BoxGeometry(36, h * 0.86, 30).translate(0, h * 0.43, 0);
  const b = new THREE.BoxGeometry(26, h * 0.07, 22).translate(0, h * 0.895, 0);
  g.add(new THREE.Mesh(a, mat), new THREE.Mesh(b, mat), edgeLines(a, 0x9fd0ff, 0.5));
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.6, h * 0.07, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
  spire.position.y = h * 0.965;
  g.add(spire);
  return g;
}

export function buildSkyline({ glow }) {
  const root = new THREE.Group();

  // ---------- the river ----------
  const pts = S.RIVER.pts.map(toLocal);
  const water = new Merger();
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
    water.add(new THREE.PlaneGeometry(S.RIVER.w, len), { x: (x0 + x1) / 2, y: 0.08, z: (z0 + z1) / 2, rx: -Math.PI / 2, rz: ang });
    water.add(new THREE.CircleGeometry(S.RIVER.w / 2, 24), { x: x1, y: 0.08, z: z1, rx: -Math.PI / 2 });
  }
  root.add(water.mesh(new THREE.MeshPhongMaterial({ color: 0x0d1c3a, emissive: 0x060d22, shininess: 60, specular: 0x334466 })));
  // reflections of the bank lights, scattered on the water near both banks
  const refl = [], reflC = [];
  const cw = new THREE.Color(0xffc27a), cb = new THREE.Color(0x8fcbff);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
    for (let d = 0; d < len; d += 9) for (const side of [-1, 1]) {
      const off = side * (S.RIVER.w / 2 - rand(4, 40));
      refl.push(x0 + ((x1 - x0) * d) / len + nx * off, 0.3, z0 + ((z1 - z0) * d) / len + nz * off);
      const c = Math.random() < 0.7 ? cw : cb;
      reflC.push(c.r, c.g, c.b);
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.Float32BufferAttribute(refl, 3));
  rg.setAttribute("color", new THREE.Float32BufferAttribute(reflC, 3));
  root.add(new THREE.Points(rg, new THREE.PointsMaterial({ size: 9, map: glow, vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })));

  // ---------- Cầu Ba Son: deck, one pylon, fanned cables ----------
  {
    const [ax, az] = toLocal(S.BRIDGE.a), [bx, bz] = toLocal(S.BRIDGE.b);
    const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 2, len + 60), new THREE.MeshLambertMaterial({ color: 0x2a2c34 }));
    deck.position.set((ax + bx) / 2, 12, (az + bz) / 2);
    deck.rotation.y = ang;
    root.add(deck);
    const px = ax + (bx - ax) * 0.62, pz = az + (bz - az) * 0.62, H = S.BRIDGE.pylonH;
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(5, H, 7), new THREE.MeshLambertMaterial({ color: 0xd8dde6, emissive: 0x30384a }));
    pylon.position.set(px, H / 2, pz);
    pylon.rotation.y = ang;
    root.add(pylon);
    const cab = [], lightsP = [];
    const dx = (bx - ax) / len, dz = (bz - az) / len;
    for (let k = -10; k <= 10; k++) {
      if (!k) continue;
      const d = k * 13;
      for (const s of [-1, 1]) cab.push(px, H * 0.92, pz, px + dx * d + dz * s * 9, 13, pz + dz * d - dx * s * 9);
    }
    for (let d = -30; d <= len + 30; d += 6) for (const s of [-1, 1]) lightsP.push(ax + dx * d + dz * s * 11, 14, az + dz * d - dx * s * 11);
    const cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.Float32BufferAttribute(cab, 3));
    root.add(new THREE.LineSegments(cg, new THREE.LineBasicMaterial({ color: 0xe8f0ff, transparent: true, opacity: 0.7 })));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lightsP, 3));
    root.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffd49a, size: 7, map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  }

  // ---------- signature towers ----------
  const makers = { landmark81, bitexco, vietcombank };
  for (const t of S.TOWERS) {
    const [x, z] = toLocal(t.at);
    const m = makers[t.kind](t.h);
    m.position.set(x, 0, z);
    m.rotation.y = Math.PI / 4;
    root.add(m);
  }
  // aircraft warning light on top of Landmark 81, blinking
  const [lx, lz] = toLocal(S.TOWERS[0].at);
  const blink = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xff4040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  blink.scale.set(30, 30, 1);
  blink.position.set(lx, S.TOWERS[0].h + 4, lz);
  root.add(blink);

  // ---------- Vinhomes Central Park and the far city ----------
  const tallMat = towerMat(10, 10, 0.5, COOL, 0x1e2436);
  const lowMat = towerMat(8, 6, 0.35, WARM, 0x2a2630);
  const tall = new Merger(), low = new Merger();
  {
    const [vx, vz] = toLocal(S.VINHOMES.at);
    let n = 0, guard = 0;
    while (n < S.VINHOMES.n && guard++ < 2000) {
      const a = rand(0, Math.PI * 2), r = rand(60, S.VINHOMES.r), x = vx + Math.cos(a) * r, z = vz + Math.sin(a) * r;
      if (S.onRiver(x, z, 40)) continue;
      const h = rand(...S.VINHOMES.h);
      tall.add(new THREE.BoxGeometry(30, h, 24), { x, y: h / 2, z, ry: rand(0, Math.PI), uvSize: 30 });
      n++;
    }
  }
  let k = 0, guard = 0;
  while (k < 2600 && guard++ < 20000) {
    const r = 1250 + Math.pow(Math.random(), 0.8) * 2600, a = rand(0, Math.PI * 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (S.onRiver(x, z, 25) || S.nearAlley(x, z, 20)) continue;
    const isTall = Math.random() < (r < 2200 ? 0.12 : 0.05);
    const h = isTall ? rand(50, 140) : rand(8, 30);
    (isTall ? tall : low).add(new THREE.BoxGeometry(rand(12, 30), h, rand(12, 26)), { x, y: h / 2, z, ry: Math.PI / 4, uvSize: isTall ? 30 : 24 });
    k++;
  }
  root.add(tall.mesh(tallMat), low.mesh(lowMat));
  // street-level glow: the city's warm carpet of lights
  const cp = [], cc = [];
  const warm = [0xffc27a, 0xffe2a8, 0xff9a5a].map((h) => new THREE.Color(h));
  for (let i = 0; i < 5000; i++) {
    const r = Math.sqrt(Math.random()) * 3800, a = rand(0, Math.PI * 2), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (S.onRiver(x, z, 10) || S.nearAlley(x, z)) continue;
    cp.push(x, 3, z);
    const c = warm[i % 3];
    cc.push(c.r, c.g, c.b);
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute("position", new THREE.Float32BufferAttribute(cp, 3));
  cg.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3));
  root.add(new THREE.Points(cg, new THREE.PointsMaterial({ size: 10, map: glow, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));

  return {
    group: root,
    update(t) { blink.material.opacity = Math.sin(t * 3) > 0.3 ? 1 : 0.15; },
  };
}

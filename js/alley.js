// Hoàng Hoa Thám (Bình Thạnh) at night, the hẻm off it, and em's mini apartment block in the hẻm.
// Generic on purpose: no real house number or location goes into this public page.
// Local frame: Hoàng Hoa Thám runs along x (WNW–ESE), the hẻm leaves it northward (-z) at x = HX.
import * as THREE from "../vendor/three.module.min.js";
import { Merger, rand } from "./kit.js";
import { windowTexture, WARM } from "./city.js";

export const HX = 40;          // the hẻm leaves the street here
export const HOUSE_Z = -60;    // em's building, west side of the hẻm (front yard open to the hẻm)
const HW = 4.2;                // hẻm width

// A tube-house facade: floors with windows and balconies, a roll-up shutter or a lit shop below.
function facadeTexture(seed) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const g = c.getContext("2d");
  const walls = ["#d9c9a8", "#c7d6c9", "#e2c3a6", "#b9c4d4", "#e6dcc3", "#d4b8b8"];
  g.fillStyle = walls[seed % walls.length];
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = "rgba(0,0,0,.18)";
  for (let i = 0; i < 40; i++) g.fillRect(rand(0, 128), rand(0, 256), rand(2, 10), rand(6, 30)); // grime streaks
  const floors = 4;
  for (let f = 1; f < floors; f++) {
    const y = 256 - f * 60 - 50;
    const lit = Math.random() < 0.65;
    g.fillStyle = lit ? ["#ffd9a0", "#fff0d0", "#cfe6ff"][seed % 3] : "#2a2a33";
    g.fillRect(28, y, 72, 34);
    g.fillStyle = "rgba(40,30,20,.8)";
    g.fillRect(62, y, 4, 34);
    g.fillStyle = "#3a3a40"; // balcony rail
    g.fillRect(16, y + 36, 96, 4);
    for (let k = 16; k < 112; k += 8) g.fillRect(k, y + 36, 2, 14);
    if (Math.random() < 0.6) { g.fillStyle = "#3e7a3a"; for (let k = 0; k < 5; k++) g.fillRect(rand(18, 100), y + 26, 10, 12); }
  }
  // ground floor
  if (seed % 3 === 0) {
    g.fillStyle = "#ffe2b0"; g.fillRect(8, 200, 112, 56);
    g.fillStyle = ["#c0392b", "#1e6fb8", "#2e8b57"][seed % 3]; g.fillRect(4, 186, 120, 14); // sign board
  } else {
    g.fillStyle = "#6d7178"; g.fillRect(8, 200, 112, 56);
    g.fillStyle = "rgba(0,0,0,.25)"; for (let y = 202; y < 256; y += 5) g.fillRect(8, y, 112, 2); // roll-up shutter
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildAlley({ glow }) {
  const root = new THREE.Group();
  const facadeMats = Array.from({ length: 6 }, (_, i) => new THREE.MeshLambertMaterial({ map: facadeTexture(i), emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }));
  facadeMats.forEach((m) => { m.emissiveMap = m.map; m.emissiveIntensity = 0.55; });
  const facades = facadeMats.map(() => new Merger());
  const bodies = new Merger(), roofs = new Merger();

  // roads, raised a little over the city's ground plane (seen from the air, no z-fighting)
  const road = new Merger();
  road.add(new THREE.PlaneGeometry(400, 16), { y: 0.1, rx: -Math.PI / 2 });
  road.add(new THREE.PlaneGeometry(HW, 90), { x: HX, y: 0.11, z: -45 - 8, rx: -Math.PI / 2 });
  root.add(road.mesh(new THREE.MeshLambertMaterial({ color: 0x25252c })));
  const marks = new Merger();
  for (let x = -195; x < 200; x += 6) marks.add(new THREE.PlaneGeometry(2.4, 0.15), { x, y: 0.15, rx: -Math.PI / 2 });
  root.add(marks.mesh(new THREE.MeshBasicMaterial({ color: 0x8a7a4a })));

  // Real 3D tube houses (nhà ống) for the stretch the camera passes: balconies that stick out,
  // rails, recessed windows, awnings, shop signs, air-con units, roof tanks.
  const T = {
    walls: ["#e3d3b2", "#cfe0d2", "#ecc9a8", "#c2cede", "#efe5cc", "#dcc0c0", "#f1efe8"].map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.16) })),
    slab: new THREE.MeshLambertMaterial({ color: 0xb9b6ae, emissive: 0x1b1a18 }),
    rail: new THREE.MeshLambertMaterial({ color: 0x2b2d33 }),
    winLit: [0xffd9a0, 0xfff0d0, 0xcfe6ff, 0xffc58a].map((c) => new THREE.MeshBasicMaterial({ color: c })),
    winDark: new THREE.MeshLambertMaterial({ color: 0x1d2330, emissive: 0x0a0d14 }),
    shutter: new THREE.MeshLambertMaterial({ color: 0x80858d, emissive: 0x15171b }),
    shop: new THREE.MeshBasicMaterial({ color: 0xffe2b0 }),
    awning: [0xb8352c, 0x2d6fb5, 0x2f8a55, 0xd99a2b].map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.25) })),
    sign: [0xd8402f, 0x1f5fbf, 0x1f9a5a, 0xf0b429, 0xffffff].map((c) => new THREE.MeshBasicMaterial({ color: c })),
    plant: new THREE.MeshLambertMaterial({ color: 0x3f7f3a, flatShading: true }),
    ac: new THREE.MeshLambertMaterial({ color: 0xdedfe2, emissive: 0x1a1a1c }),
    tank: new THREE.MeshPhongMaterial({ color: 0xcfd6de, shininess: 80, emissive: 0x111317 }),
  };
  const M = {};
  const mg = (mat) => (M[mat.uuid] ||= { mat, m: new Merger() }).m;
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1.8, 12).rotateZ(Math.PI / 2);
  // O = facade centre at ground, N = outward normal (toward the street). Local: u along the
  // facade, y up, n outward (the body is at n < 0).
  function tubeHouse(O, N, w, h, d, narrow = false) {
    const ry = Math.atan2(N.x, N.z), cs = Math.cos(ry), sn = Math.sin(ry);
    const at = (u, n) => ({ x: O.x + u * cs + n * sn, z: O.z - u * sn + n * cs });
    const B = (mat, bw, bh, bd, u, y, n, o = {}) => { const p = at(u, n); mg(mat).box(bw, bh, bd, p.x, y, p.z, { ry, ...o }); };
    const P = (mat, pw, ph, u, y, n) => { const p = at(u, n); mg(mat).add(new THREE.PlaneGeometry(pw, ph), { x: p.x, y, z: p.z, ry }); };
    const wall = T.walls[Math.floor(rand(0, T.walls.length))];
    const G = 3.6, FL = 3.2, floors = Math.max(2, Math.floor((h - G) / FL) + 1), top = G + (floors - 1) * FL;
    B(wall, w - 0.08, top, d, 0, 0, -d / 2);
    // ground floor: two piers and a beam frame a recessed shop or a roll-up shutter
    B(wall, 0.35, G, 0.35, -w / 2 + 0.2, 0, 0.12);
    B(wall, 0.35, G, 0.35, w / 2 - 0.2, 0, 0.12);
    B(wall, w - 0.08, 0.45, 0.4, 0, G - 0.45, 0.1);
    const shop = Math.random() < 0.45;
    P(shop ? T.shop : T.shutter, w - 0.8, G - 0.5, 0, (G - 0.5) / 2, -0.25);
    if (shop) {
      B(T.sign[Math.floor(rand(0, 5))], w - 0.5, 0.75, 0.1, 0, G - 0.4, 0.38); // shop sign over the door
      if (!narrow && Math.random() < 0.5) B(T.awning[Math.floor(rand(0, 4))], w - 0.3, 0.06, 1.4, 0, G - 0.95, 0.95, { rx: 0.28 });
      if (!narrow && Math.random() < 0.35) B(T.sign[Math.floor(rand(0, 5))], 0.1, 1.8, 0.7, w / 2 - 0.35, G + 0.3, 0.6); // vertical sign
    } else if (!narrow && Math.random() < 0.4) B(T.awning[Math.floor(rand(0, 4))], w - 0.3, 0.06, 1.2, 0, G - 0.8, 0.8, { rx: 0.28 });
    // upper floors
    for (let f = 1; f < floors; f++) {
      const y = G + (f - 1) * FL;
      const winW = w * rand(0.5, 0.7);
      P(Math.random() < 0.62 ? T.winLit[Math.floor(rand(0, 4))] : T.winDark, winW, 2.2, rand(-0.2, 0.2), y + 1.35, -0.15);
      B(wall, winW + 0.3, 0.18, 0.35, 0, y + 2.5, 0.12); // lintel shadow line
      if (f < floors - 1 || Math.random() < 0.5) {
        B(T.slab, w - 0.3, 0.16, 1.1, 0, y, 0.55); // balcony slab
        B(T.rail, w - 0.3, 0.06, 0.06, 0, y + 1.05, 1.07); // rail
        for (let k = 0; k <= 4; k++) B(T.rail, 0.05, 1.0, 0.05, -w / 2 + 0.15 + k * ((w - 0.3) / 4), y + 0.12, 1.07);
        for (const s of [-1, 1]) B(T.rail, 0.05, 0.06, 1.1, s * (w / 2 - 0.15), y + 1.05, 0.55);
        if (Math.random() < 0.6) for (let k = 0; k < 1 + Math.floor(rand(0, 3)); k++) B(T.plant, 0.4, rand(0.4, 0.8), 0.4, rand(-w / 2 + 0.5, w / 2 - 0.5), y + 0.16, rand(0.3, 0.9));
      }
      if (Math.random() < 0.5) B(T.ac, 0.8, 0.55, 0.3, (Math.random() < 0.5 ? -1 : 1) * (w / 2 - 0.55), y + 2.0, 0.16);
    }
    // roof: parapet, sometimes a stair hut, a stainless water tank
    B(wall, w - 0.08, 0.8, 0.15, 0, top, -0.08);
    if (Math.random() < 0.5) B(wall, w * 0.5, 2.4, 3, rand(-0.5, 0.5), top, -d * 0.55);
    if (Math.random() < 0.6) { const p = at(rand(-w / 3, w / 3), -rand(2, d - 2)); mg(T.tank).add(cyl, { x: p.x, y: top + 0.6, z: p.z, ry }); }
  }

  // A row of houses along x. facing = +1: the facade faces +z (south); -1: faces -z (north).
  // The body extends away from the street behind the facade. Near the camera path: full 3D houses.
  function row(x0, x1, zFront, facing, skip) {
    let x = x0;
    while (x < x1) {
      const w = rand(3.8, 5.2), h = rand(10, 17), d = 14;
      if (!skip || !skip(x, x + w)) {
        const cx = x + w / 2, cz = zFront - facing * d / 2;
        if (cx > -135 && cx < HX + 60) tubeHouse(new THREE.Vector3(cx, 0, zFront), new THREE.Vector3(0, 0, facing), w, h, d);
        else {
          bodies.box(w - 0.1, h, d, cx, 0, cz);
          roofs.box(w, 0.5, d, cx, h, cz);
          const v = Math.floor(rand(0, 6));
          facades[v].add(new THREE.PlaneGeometry(w - 0.2, h), { x: cx, y: h / 2, z: zFront + facing * 0.02, ry: facing > 0 ? 0 : Math.PI });
        }
      }
      x += w;
    }
  }
  // along Hoàng Hoa Thám: south side faces north (+z is south here), north side faces south
  row(-190, 190, 9, -1, null);
  row(-190, 190, -9, 1, (a, b) => b > HX - HW / 2 - 0.5 && a < HX + HW / 2 + 0.5);
  // along the hẻm (rotated rows): west side faces east, east side faces west
  function hemRow(side) {
    let z = -9.5;
    while (z > -100) {
      const w = rand(3.8, 5), h = rand(8, 14), d = 12;
      const onLot = side < 0 && z > HOUSE_Z - 8 && z - w < HOUSE_Z + 8; // em's lot stays open
      if (!onLot) {
        const cz = z - w / 2, xFront = HX + side * HW / 2;
        tubeHouse(new THREE.Vector3(xFront, 0, cz), new THREE.Vector3(-side, 0, 0), w, h, d, true);
        z -= w;
      } else z -= 0.5;
    }
  }
  hemRow(-1);
  hemRow(1);

  // The neighbourhood around the street: dense low blocks with lit windows out to ~380 m, so from
  // the air Hoàng Hoa Thám sits inside Bình Thạnh rather than on an island.
  {
    const t = windowTexture(6, 5, 0.42, WARM);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshLambertMaterial({ color: 0x2a2630, emissive: 0xffffff, emissiveMap: t });
    const blocks = new Merger(), glowP = [], glowC = [];
    const warm = [0xffc27a, 0xffe2a8, 0xff9a5a].map((h) => new THREE.Color(h));
    const taken = (x, z, p) => (Math.abs(x) < 200 + p && Math.abs(z) < 25 + p) || (Math.abs(x - HX) < 22 + p && z < 0 && z > -112 - p);
    for (let x = -520; x < 520; x += 13) for (let z = -520; z < 520; z += 13) {
      const r = Math.hypot(x, z); // thins out toward the edge, no hard circle
      if (r > 520 || Math.random() < 0.18 + Math.max(0, (r - 240) / 280)) continue;
      const cx = x + rand(-2, 2), cz = z + rand(-2, 2), w = rand(8, 12), d = rand(8, 12);
      if (taken(cx, cz, 8)) continue;
      const h = Math.random() < 0.08 ? rand(24, 45) : rand(7, 20);
      blocks.add(new THREE.BoxGeometry(w, h, d), { x: cx, y: h / 2, z: cz, uvSize: 22 });
      if (Math.random() < 0.5) { glowP.push(cx + rand(-6, 6), 2.5, cz + rand(-6, 6)); const c = warm[(Math.random() * 3) | 0]; glowC.push(c.r, c.g, c.b); }
    }
    root.add(blocks.mesh(mat));
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.Float32BufferAttribute(glowP, 3));
    gg.setAttribute("color", new THREE.Float32BufferAttribute(glowC, 3));
    root.add(new THREE.Points(gg, new THREE.PointsMaterial({ size: 9, map: glow, vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })));
  }
  root.add(bodies.mesh(new THREE.MeshLambertMaterial({ color: 0x2a2830 })));
  root.add(roofs.mesh(new THREE.MeshLambertMaterial({ color: 0x1c1b22 })));
  facades.forEach((m, i) => { if (m.parts.length) root.add(m.mesh(facadeMats[i])); });
  for (const { mat, m } of Object.values(M)) root.add(m.mesh(mat));


  // street lamps along Hoàng Hoa Thám
  const lampP = [];
  for (let x = -190; x < 200; x += 22) for (const s of [-1, 1]) lampP.push(x, 7, s * 7.5);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.Float32BufferAttribute(lampP, 3));
  root.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffc27a, size: 5, map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.75 })));

  // power lines in the hẻm: concrete poles with sagging, tangled bundles
  const wires = [];
  const poles = new Merger();
  const poleZ = [];
  for (let z = -12; z > -98; z -= 14) poleZ.push(z);
  for (const z of poleZ) poles.add(new THREE.CylinderGeometry(0.12, 0.16, 8, 6), { x: HX + HW / 2 - 0.3, y: 4, z });
  for (let i = 0; i < poleZ.length - 1; i++) for (let k = 0; k < 7; k++) {
    const y0 = rand(5.6, 7.6), sag = rand(0.4, 1.4), ox = rand(-0.2, 0.2);
    const a = new THREE.Vector3(HX + HW / 2 - 0.3 + ox, y0, poleZ[i]), b = new THREE.Vector3(HX + HW / 2 - 0.3 + ox, y0 + rand(-0.3, 0.3), poleZ[i + 1]);
    const pts = [];
    for (let t = 0; t <= 10; t++) { const p = a.clone().lerp(b, t / 10); p.y -= Math.sin((t / 10) * Math.PI) * sag; pts.push(p); }
    for (let t = 0; t < 10; t++) wires.push(...pts[t].toArray(), ...pts[t + 1].toArray());
  }
  for (const z of poleZ) for (let k = 0; k < 3; k++) { // drops to the houses across the hẻm
    const a = new THREE.Vector3(HX + HW / 2 - 0.3, rand(5.5, 7), z), b = new THREE.Vector3(HX - HW / 2 - 0.2, rand(4, 6), z + rand(-4, 4));
    for (let t = 0; t < 8; t++) { const p = a.clone().lerp(b, t / 8), q = a.clone().lerp(b, (t + 1) / 8); p.y -= Math.sin((t / 8) * Math.PI) * 0.5; q.y -= Math.sin(((t + 1) / 8) * Math.PI) * 0.5; wires.push(...p.toArray(), ...q.toArray()); }
  }
  root.add(poles.mesh(new THREE.MeshLambertMaterial({ color: 0x6a6a6e })));
  const wg = new THREE.BufferGeometry();
  wg.setAttribute("position", new THREE.Float32BufferAttribute(wires, 3));
  root.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x07070a })));

  // ---------- em's building: a 6-storey mini apartment block, an open front yard, no gate ----------
  const house = new THREE.Group();
  const hx = HX - HW / 2; // property line on the west side of the hẻm
  {
    const W = 12, D = 14, YARD = 5.5, FL = 3.3, N = 6; // width along the hẻm, depth, yard, storey, storeys
    const zc = HOUSE_Z, fx = hx - YARD, X0 = fx - D; // facade plane x = fx, faces east (+x) onto the yard
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xe9e2d4, emissive: 0x1a1612 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0x9aa3ad });
    const glassOff = new THREE.MeshLambertMaterial({ color: 0x1c2430, emissive: 0x0a0e16 });
    // the yard: tiled, open to the hẻm
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(YARD, W), new THREE.MeshLambertMaterial({ color: 0x6f625a }));
    yard.rotation.x = -Math.PI / 2;
    yard.rotation.z = 0;
    yard.position.set(hx - YARD / 2, 0.14, zc);
    house.add(yard);
    // body
    const body = new Merger();
    body.box(D, FL * N + 0.4, W, X0 + D / 2, 0, zc);
    house.add(body.mesh(wallMat));
    // ground floor: glass lobby (lights up when she comes down) and a motorbike bay
    const lit = new Merger();
    lit.add(new THREE.PlaneGeometry(3.2, 2.6), { x: fx + 0.03, y: 1.3, z: zc + 2.2, ry: Math.PI / 2 });
    const doorMat = new THREE.MeshBasicMaterial({ color: 0x6a3a18 });
    house.add(lit.mesh(doorMat));
    const frame = new Merger();
    frame.box(0.08, 0.1, 3.3, fx + 0.05, 2.6, zc + 2.2);
    for (const dz of [-1.6, 0, 1.6]) frame.box(0.08, 2.6, 0.08, fx + 0.05, 0, zc + 2.2 + dz);
    // floors 2–6: balconies with rails and a window wall behind
    const win = Array.from({ length: 4 }, () => new Merger());
    for (let f = 1; f < N; f++) {
      const y = f * FL;
      frame.box(1.2, 0.14, W - 0.6, fx + 0.6, y, zc); // balcony slab
      frame.box(0.05, 0.05, W - 0.6, fx + 1.18, y + 1.05, zc); // rail
      for (let k = 0; k <= 22; k++) frame.box(0.03, 1.0, 0.03, fx + 1.18, y + 0.1, zc - (W - 0.6) / 2 + k * ((W - 0.6) / 22));
      for (const dz of [-3, 0.2, 3.2]) win[Math.floor(rand(0, 4))].add(new THREE.PlaneGeometry(2.4, 2.0), { x: fx + 0.03, y: y + 1.35, z: zc + dz, ry: Math.PI / 2 });
    }
    house.add(frame.mesh(trimMat));
    const winMats = [glassOff, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), new THREE.MeshBasicMaterial({ color: 0xfff0d0 }), new THREE.MeshBasicMaterial({ color: 0xcfe6ff })];
    win.forEach((m, i) => { if (m.parts.length) house.add(m.mesh(winMats[i])); });
    // roof: parapet and the stainless water tank every mini building has
    const roof = new Merger();
    roof.box(D, 0.9, 0.2, X0 + D / 2, FL * N + 0.4, zc - W / 2 + 0.1);
    roof.box(D, 0.9, 0.2, X0 + D / 2, FL * N + 0.4, zc + W / 2 - 0.1);
    roof.box(0.2, 0.9, W, fx - 0.1, FL * N + 0.4, zc);
    house.add(roof.mesh(wallMat));
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.2, 14), new THREE.MeshPhongMaterial({ color: 0xcfd6de, shininess: 80 }));
    tank.rotation.z = Math.PI / 2;
    tank.position.set(X0 + 3, FL * N + 1.4, zc - 3);
    house.add(tank);
    // the yard: parked motorbikes and potted plants
    const bikes = new Merger();
    for (let k = 0; k < 4; k++) bikes.box(0.5, 0.9, 1.6, hx - YARD + 1.4, 0, zc - 4.6 + k * 0.9, { ry: 0.25 });
    house.add(bikes.mesh(new THREE.MeshLambertMaterial({ color: 0x3a3f4a, flatShading: true })));
    const pots = new Merger(), leaves = new Merger();
    for (const dz of [-5.4, 5.4]) {
      pots.add(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 10), { x: hx - 0.6, y: 0.3, z: zc + dz });
      leaves.add(new THREE.IcosahedronGeometry(0.7, 0), { x: hx - 0.6, y: 1.1, z: zc + dz });
    }
    house.add(pots.mesh(new THREE.MeshLambertMaterial({ color: 0x8a4a2a })), leaves.mesh(new THREE.MeshLambertMaterial({ color: 0x2f6a3a, flatShading: true })));
    // Christmas lights along the first balcony, a lamp over the yard
    const bulbs = [];
    for (let k = 0; k <= 40; k++) bulbs.push(fx + 1.22, FL + 0.95 - Math.sin((k / 40) * Math.PI * 6) * 0.1, zc - (W - 0.6) / 2 + ((W - 0.6) * k) / 40);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bulbs, 3));
    const cols4 = [0xff5a5a, 0x7dff8a, 0xffd36b, 0x7fc8ff].map((h) => new THREE.Color(h));
    const bc = [];
    for (let k = 0; k <= 40; k++) bc.push(cols4[k % 4].r, cols4[k % 4].g, cols4[k % 4].b);
    bg.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
    const eaveLights = new THREE.Points(bg, new THREE.PointsMaterial({ size: 0.6, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    house.add(eaveLights);
    const lamp = new THREE.PointLight(0xffb36b, 25, 18, 1.6);
    lamp.position.set(hx - 1.5, 3.0, zc + 2);
    house.add(lamp);
    house.userData = { doorMat, lamp, eaveLights };
  }
  root.add(house);

  // ---------- traffic on Hoàng Hoa Thám ----------
  const n = 220;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.13, 0.22), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
  const cars = [];
  for (let i = 0; i < n; i++) {
    const east = i % 2 === 0; // driving on the right: eastbound on the south half (+z)
    cars.push({ x: rand(-190, 190), z: east ? rand(1.2, 7) : -rand(1.2, 7), v: (east ? 1 : -1) * rand(6, 12), y: rand(0.5, 0.9) });
    im.setColorAt(i, new THREE.Color(east ? 0xff3b2f : (Math.random() < 0.8 ? 0xfff3d6 : 0xffe08a)));
  }
  im.frustumCulled = false;
  root.add(im);
  const m4 = new THREE.Matrix4();
  function update(dt, t) {
    for (let i = 0; i < n; i++) {
      const c = cars[i];
      c.x += c.v * dt;
      if (c.x > 190) c.x -= 380;
      if (c.x < -190) c.x += 380;
      m4.makeTranslation(c.x, c.y, c.z);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
    house.userData.eaveLights.material.opacity = 0.7 + 0.3 * Math.sin(t * 3);
  }

  // anh's scooter (with anh on it); model faces -z
  const scooter = new THREE.Group();
  {
    const red = new THREE.MeshLambertMaterial({ color: 0xb8322a, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1b1d24 });
    const m = new Merger();
    m.box(0.55, 0.55, 1.6, 0, 0.38, 0);
    m.box(0.5, 0.9, 0.3, 0, 0.55, -0.75);
    const body = m.mesh(red);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.8), dark); seat.position.set(0, 0.98, 0.2);
    const wheelG = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14).rotateZ(Math.PI / 2);
    const w1 = new THREE.Mesh(wheelG, dark); w1.position.set(0, 0.3, -0.72);
    const w2 = new THREE.Mesh(wheelG, dark); w2.position.set(0, 0.3, 0.7);
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 4, 10), new THREE.MeshLambertMaterial({ color: 0x2c3e66 }));
    rider.position.set(0, 1.55, 0.15);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshLambertMaterial({ color: 0xf2efe8 }));
    helmet.position.set(0, 2.12, 0.05);
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xfff1c8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    head.scale.set(2.2, 2.2, 1);
    head.position.set(0, 1.15, -0.95);
    const beam = new THREE.PointLight(0xfff0d0, 14, 14, 1.5);
    beam.position.set(0, 1.1, -2);
    scooter.add(body, seat, w1, w2, rider, helmet, head, beam);
  }
  root.add(scooter);

  return { group: root, update, scooter, house };
}

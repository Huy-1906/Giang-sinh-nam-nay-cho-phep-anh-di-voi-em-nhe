// Hoàng Hoa Thám (Bình Thạnh) at night, the hẻm off it, and em's old house (nhà cổ) in the hẻm.
// Generic on purpose: no real house number or location goes into this public page.
// Local frame: Hoàng Hoa Thám runs along x (WNW–ESE), the hẻm leaves it northward (-z) at x = HX.
import * as THREE from "../vendor/three.module.min.js";
import { Merger, tileTexture, rand } from "./kit.js";

export const HX = 40;          // the hẻm leaves the street here
export const HOUSE_Z = -60;    // the old house's gate, west side of the hẻm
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
function streetSign() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#1f4fa8"; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = "#fff"; g.font = "700 56px 'Be Vietnam Pro', Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("HOÀNG HOA THÁM", 256, 66);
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

  // ground and roads
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshLambertMaterial({ color: 0x17161d }));
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);
  const road = new Merger();
  road.add(new THREE.PlaneGeometry(400, 16), { y: 0.02, rx: -Math.PI / 2 });
  road.add(new THREE.PlaneGeometry(HW, 90), { x: HX, y: 0.025, z: -45 - 8, rx: -Math.PI / 2 });
  root.add(road.mesh(new THREE.MeshLambertMaterial({ color: 0x25252c })));
  const marks = new Merger();
  for (let x = -195; x < 200; x += 6) marks.add(new THREE.PlaneGeometry(2.4, 0.15), { x, y: 0.04, rx: -Math.PI / 2 });
  root.add(marks.mesh(new THREE.MeshBasicMaterial({ color: 0x8a7a4a })));

  // A row of tube houses along x. facing = +1: the facade faces +z (south); -1: faces -z (north).
  // The body extends away from the street behind the facade.
  function row(x0, x1, zFront, facing, skip) {
    let x = x0;
    while (x < x1) {
      const w = rand(3.8, 5.2), h = rand(10, 17), d = 14;
      if (!skip || !skip(x, x + w)) {
        const cx = x + w / 2, cz = zFront - facing * d / 2;
        bodies.box(w - 0.1, h, d, cx, 0, cz);
        roofs.box(w, 0.5, d, cx, h, cz);
        const v = Math.floor(rand(0, 6));
        facades[v].add(new THREE.PlaneGeometry(w - 0.2, h), { x: cx, y: h / 2, z: zFront + facing * 0.02, ry: facing > 0 ? 0 : Math.PI });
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
      const onLot = side < 0 && z > HOUSE_Z - 8 && z - w < HOUSE_Z + 8; // the old house's lot stays open
      if (!onLot) {
        const cz = z - w / 2, xFront = HX + side * HW / 2, cx = xFront + side * d / 2;
        bodies.box(d, h, w - 0.1, cx, 0, cz);
        roofs.box(d, 0.5, w, cx, h, cz);
        const v = Math.floor(rand(0, 6));
        facades[v].add(new THREE.PlaneGeometry(w - 0.2, h), { x: xFront - side * 0.02, y: h / 2, z: cz, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 });
        z -= w;
      } else z -= 0.5;
    }
  }
  hemRow(-1);
  hemRow(1);
  root.add(bodies.mesh(new THREE.MeshLambertMaterial({ color: 0x2a2830 })));
  root.add(roofs.mesh(new THREE.MeshLambertMaterial({ color: 0x1c1b22 })));
  facades.forEach((m, i) => { if (m.parts.length) root.add(m.mesh(facadeMats[i])); });

  // street sign at the corner
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: streetSign() }));
  sign.position.set(HX + HW / 2 + 0.6, 3.2, -8.6);
  sign.rotation.y = Math.PI / 2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6), new THREE.MeshLambertMaterial({ color: 0x55585f }));
  pole.position.set(HX + HW / 2 + 0.6, 1.8, -9.3);
  root.add(sign, pole);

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

  // ---------- the nhà cổ ----------
  const house = new THREE.Group();
  const hx = HX - HW / 2; // property line on the west side of the hẻm
  {
    const ochre = new THREE.MeshLambertMaterial({ color: 0xd9a756, emissive: 0x2a1a06 });
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a2e18 });
    const green = new THREE.MeshLambertMaterial({ color: 0x2f6a4e });
    const tile = tileTexture(); tile.repeat.set(4, 2);
    const tileMat = new THREE.MeshLambertMaterial({ map: tile, side: THREE.DoubleSide });
    const W = 13, D = 10, X0 = hx - 4.5 - D, Wall = 4.2; // house body set back 4.5 m behind the gate
    const zc = HOUSE_Z;
    // garden wall with the iron gate
    const gw = new Merger();
    gw.box(0.3, 1.8, (W - 3.2) / 2, hx - 0.15, 0, zc + 1.6 + (W - 3.2) / 4);
    gw.box(0.3, 1.8, (W - 3.2) / 2, hx - 0.15, 0, zc - 1.6 - (W - 3.2) / 4);
    for (const s of [-1, 1]) gw.box(0.45, 2.4, 0.45, hx - 0.15, 0, zc + s * 1.6);
    house.add(gw.mesh(ochre));
    const gate = new Merger();
    for (let k = 0; k < 15; k++) gate.box(0.04, 2.0, 0.04, hx - 0.1, 0.05, zc - 1.4 + k * 0.2);
    gate.box(0.06, 0.06, 2.9, hx - 0.1, 1.0, zc);
    gate.box(0.06, 0.06, 2.9, hx - 0.1, 1.95, zc);
    house.add(gate.mesh(new THREE.MeshLambertMaterial({ color: 0x1f4a3a })));
    // bougainvillea spilling over the wall
    const bou = new Merger();
    for (let i = 0; i < 26; i++) bou.add(new THREE.IcosahedronGeometry(rand(0.3, 0.6), 0), { x: hx - rand(0, 1.2), y: rand(1.7, 3.0), z: zc + 1.8 + rand(0, 4) });
    house.add(bou.mesh(new THREE.MeshLambertMaterial({ color: 0xc23a7a, emissive: 0x2a0818, flatShading: true })));
    // body
    const body = new Merger();
    body.box(D, Wall, W, X0 + D / 2, 0.4, zc);
    body.box(D + 3.2, 0.4, W + 0.6, X0 + D / 2 + 1.4, 0, zc); // raised floor / veranda platform
    house.add(body.mesh(ochre));
    // veranda: wooden columns under the deep eave
    const cols = new Merger();
    for (let k = 0; k < 5; k++) cols.add(new THREE.CylinderGeometry(0.13, 0.15, Wall, 10), { x: X0 + D + 2.4, y: 0.4 + Wall / 2, z: zc - W / 2 + 0.6 + k * ((W - 1.2) / 4) });
    house.add(cols.mesh(wood));
    // facade: wooden double doors and green louvred shutters
    const front = new Merger(), shut = new Merger(), lit = new Merger();
    const fx = X0 + D + 0.02;
    front.box(0.08, 2.9, 2.2, fx, 0.4, zc);
    lit.add(new THREE.PlaneGeometry(1.0, 2.7), { x: fx + 0.06, y: 0.4 + 1.35, z: zc, ry: Math.PI / 2 }); // the open door: warm light
    for (const s of [-1, 1]) {
      lit.add(new THREE.PlaneGeometry(1.2, 1.5), { x: fx + 0.05, y: 2.4, z: zc + s * 3.8, ry: Math.PI / 2 });
      for (const t of [-1, 1]) for (let k = 0; k < 9; k++) shut.box(0.06, 0.08, 0.62, fx + 0.12, 1.7 + k * 0.17, zc + s * 3.8 + t * 0.95);
    }
    house.add(front.mesh(wood), shut.mesh(green));
    const doorMat = new THREE.MeshBasicMaterial({ color: 0x6a3a18 });
    house.add(lit.mesh(doorMat));
    // yin-yang tile roof: hip roof with a deep front eave over the veranda
    const roof = new THREE.Group();
    const r0 = 0.4 + Wall, ridgeY = r0 + 3.4;
    const slope = (pts, uvScale = 1) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
      const uv = [];
      for (const p of pts) uv.push(p[2] * 0.25 * uvScale, (p[1] - r0) * 0.6);
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    };
    const xb = X0 - 0.8, xf = X0 + D + 3.2, xr = X0 + D / 2 + 0.8, zl = zc - W / 2 - 0.8, zr = zc + W / 2 + 0.8;
    const P = { bl: [xb, r0, zl], br: [xb, r0, zr], fl: [xf, r0 - 0.9, zl], fr: [xf, r0 - 0.9, zr], rl: [xr, ridgeY, zc - W / 2 + 2.5], rr: [xr, ridgeY, zc + W / 2 - 2.5] };
    roof.add(new THREE.Mesh(slope([P.fl, P.fr, P.rr, P.fl, P.rr, P.rl]), tileMat));
    roof.add(new THREE.Mesh(slope([P.br, P.bl, P.rl, P.br, P.rl, P.rr]), tileMat));
    roof.add(new THREE.Mesh(slope([P.bl, P.fl, P.rl], 0.5), tileMat));
    roof.add(new THREE.Mesh(slope([P.fr, P.br, P.rr], 0.5), tileMat));
    const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, P.rr[2] - P.rl[2], 8), new THREE.MeshLambertMaterial({ color: 0x8a3a22 }));
    ridge.rotation.x = Math.PI / 2;
    ridge.position.set(xr, ridgeY + 0.1, zc);
    roof.add(ridge);
    for (const p of [P.rl, P.rr]) { // upturned ridge ends
      const e = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 6), new THREE.MeshLambertMaterial({ color: 0x8a3a22 }));
      e.position.set(p[0], p[1] + 0.35, p[2]);
      roof.add(e);
    }
    house.add(roof);
    // Christmas lights along the front eave, a red lantern at the door
    const bulbs = [];
    for (let k = 0; k <= 40; k++) bulbs.push(xf - 0.1, r0 - 1.0 + Math.sin((k / 40) * Math.PI * 6) * 0.08 - 0.15, zl + ((zr - zl) * k) / 40);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bulbs, 3));
    const cols4 = [0xff5a5a, 0x7dff8a, 0xffd36b, 0x7fc8ff].map((h) => new THREE.Color(h));
    const bc = [];
    for (let k = 0; k <= 40; k++) bc.push(cols4[k % 4].r, cols4[k % 4].g, cols4[k % 4].b);
    bg.setAttribute("color", new THREE.Float32BufferAttribute(bc, 3));
    const eaveLights = new THREE.Points(bg, new THREE.PointsMaterial({ size: 0.6, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    house.add(eaveLights);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3b2a }));
    lantern.scale.y = 1.3;
    lantern.position.set(xf - 1.2, r0 - 1.4, zc + 1.6);
    house.add(lantern);
    const lamp = new THREE.PointLight(0xffb36b, 25, 18, 1.6);
    lamp.position.set(xf + 0.5, 2.6, zc);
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

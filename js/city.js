// District 1 around the cathedral, built from real OpenStreetMap data (data/q1.js):
// footprints extruded to their heights, road ribbons, traffic that follows the real roads,
// the Duy Tân roundabout, Diamond Plaza with its lit floor 5, and the towers to the SSE.
import * as THREE from "../vendor/three.module.min.js";
import { Merger, rand } from "./kit.js";
import * as Q from "../data/q1.js";
import { onRiver } from "../data/saigon.js";

export function windowTexture(cols, rows, lit, palette, frame = "#000") {
  const c = document.createElement("canvas");
  c.width = cols * 8; c.height = rows * 12;
  const g = c.getContext("2d");
  g.fillStyle = frame; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (Math.random() > lit) continue;
    g.fillStyle = palette[Math.floor(Math.random() * palette.length)];
    g.globalAlpha = rand(0.45, 1);
    g.fillRect(x * 8 + 2, y * 12 + 3, 4, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}
export const WARM = ["#ffd59a", "#ffc070", "#fff1cf"], COOL = ["#bfe3ff", "#ffe2b0", "#9fd0ff"];

// Extrude a footprint (array of [x, z]) to height h; side UVs in metres so windows repeat per storey.
function extrude(pts, h, y0 = 0) {
  const shape = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  // planar UVs on walls: u along the wall, v = height
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ny = Math.abs(n.getY(i));
    if (ny > 0.5) { uv.setXY(i, 0, 0); continue; }
    const u = Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? p.getZ(i) : p.getX(i);
    uv.setXY(i, u / 8, (p.getY(i) - y0) / 3.6);
  }
  return g;
}

export function buildCity({ glow }) {
  const root = new THREE.Group();
  const L = (ll) => Q.toLocal(ll);
  // ground, grass of the squares and the parks
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshLambertMaterial({ color: 0x15141c }));
  ground.rotation.x = -Math.PI / 2;
  root.add(ground);

  // ---------- roads ----------
  const roadM = new Merger(), lineM = new Merger();
  const polylines = [];
  for (const r of Q.ROADS) {
    const pts = r.pts.map(L);
    polylines.push({ pts, w: r.w, name: r.name });
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(x1 - x0, z1 - z0);
      roadM.add(new THREE.PlaneGeometry(r.w, len + r.w * 0.5), { x: (x0 + x1) / 2, y: 0.03, z: (z0 + z1) / 2, rx: -Math.PI / 2, rz: ang });
      // pavement kerbs
      for (const s of [-1, 1]) lineM.add(new THREE.BoxGeometry(0.25, 0.15, len), { x: (x0 + x1) / 2 + Math.cos(ang) * s * r.w / 2, y: 0.07, z: (z0 + z1) / 2 - Math.sin(ang) * s * r.w / 2, ry: ang });
    }
  }
  const [rx, rz] = L(Q.ROUNDABOUT.at);
  roadM.add(new THREE.CircleGeometry(Q.ROUNDABOUT.r + 8, 32), { x: rx, y: 0.035, z: rz, rx: -Math.PI / 2 });
  root.add(roadM.mesh(new THREE.MeshLambertMaterial({ color: 0x24242c })));
  root.add(lineM.mesh(new THREE.MeshLambertMaterial({ color: 0x55525a })));
  // the roundabout's little garden
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(Q.ROUNDABOUT.r - 2, Q.ROUNDABOUT.r - 2, 0.4, 28), new THREE.MeshLambertMaterial({ color: 0x1f3520 }));
  isl.position.set(rx, 0.2, rz);
  root.add(isl);

  // ---------- buildings with real footprints ----------
  const mats = {
    low: new THREE.MeshLambertMaterial({ color: 0x2a2630, emissive: 0xffffff, emissiveMap: windowTexture(8, 6, 0.35, WARM) }),
    tower: new THREE.MeshLambertMaterial({ color: 0x1e2436, emissive: 0xffffff, emissiveMap: windowTexture(10, 10, 0.5, COOL) }),
    dpPodium: new THREE.MeshLambertMaterial({ color: 0x3a3a44, emissive: 0xffffff, emissiveMap: windowTexture(12, 4, 0.8, ["#e8f2ff", "#fff0d0"]) }),
    dpBlock: new THREE.MeshLambertMaterial({ color: 0x24324a, emissive: 0xffffff, emissiveMap: windowTexture(10, 10, 0.55, COOL) }),
    dpTower: new THREE.MeshLambertMaterial({ color: 0x223349, emissive: 0xffffff, emissiveMap: windowTexture(10, 10, 0.6, ["#9fd0ff", "#d9ecff", "#ffe2b0"]) }),
    postOffice: new THREE.MeshLambertMaterial({ color: 0xe8cf9a, emissive: 0x6a4a20 }),
  };
  const merged = Object.fromEntries(Object.keys(mats).map((k) => [k, new Merger()]));
  const roofM = new Merger();
  for (const b of Q.BUILDINGS) {
    const pts = b.pts.map(L);
    const g = extrude(pts, b.h);
    merged[b.kind].parts.push(g.index ? g.toNonIndexed() : g);
  }
  for (const [lat, lon, h] of Q.SMALL) {
    const [x, z] = L([lat, lon]);
    merged.low.add(new THREE.BoxGeometry(12, h, 9), { x, y: h / 2, z, ry: Math.PI / 4, uvSize: 0 });
    roofM.box(12.4, 0.4, 9.4, x, h, z, { ry: Math.PI / 4 });
  }
  for (const [k, m] of Object.entries(merged)) if (m.parts.length) root.add(m.mesh(mats[k]));
  root.add(roofM.mesh(new THREE.MeshLambertMaterial({ color: 0x1a1820 })));
  // Diamond Plaza: warm band on floor 5 (the restaurants) and the sign
  const dpBlock = Q.BUILDINGS[1].pts.map(L);
  // the restaurant floor reads as a warm glass front: panes, dark mullions, pendant lights inside
  const glass = (() => {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 64; // one tile = 8 m × 3.6 m (extrude() UVs)
    const g = c.getContext("2d");
    g.fillStyle = "#1c120c"; g.fillRect(0, 0, 128, 64);
    for (let k = 0; k < 4; k++) {
      const x = k * 32 + 2, gr = g.createLinearGradient(0, 10, 0, 60);
      gr.addColorStop(0, "#ffe7bf"); gr.addColorStop(0.55, "#f3b66e"); gr.addColorStop(1, "#b9692e");
      g.fillStyle = gr; g.fillRect(x, 10, 28, 50);
      g.fillStyle = "#fff6dc"; g.beginPath(); g.arc(x + 14, 17, 2.2, 0, 7); g.fill(); // pendant lamp
      g.fillStyle = "rgba(60,30,15,.55)"; g.fillRect(x + 4, 44, 20, 16); // tables and chairs inside, in silhouette
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  })();
  const floor5Mat = new THREE.MeshBasicMaterial({ color: 0xf0d2aa, map: glass });
  const band = new THREE.Mesh(extrude(dpBlock.map(([x, z]) => [x, z]), 3.2, 20.2), floor5Mat);
  { // grow 2% about the block's centre so the band sits just proud of the walls
    const cx = dpBlock.reduce((a, q) => a + q[0], 0) / dpBlock.length, cz = dpBlock.reduce((a, q) => a + q[1], 0) / dpBlock.length;
    band.scale.set(1.02, 1, 1.02);
    band.position.set(cx * -0.02, 0, cz * -0.02);
  }
  root.add(band);
  // the post office's arched facade glow
  const po = new THREE.PointLight(0xffc98a, 120, 40, 1.4);
  const [pox, poz] = L([10.7799812, 106.7000211]);
  po.position.set(pox - 6, 8, poz + 6);
  root.add(po);

  // ---------- landmarks to the SSE (seen through the restaurant window) ----------
  for (const lm of Q.LANDMARKS) {
    const [x, z] = L(lm.at);
    if (lm.kind === "bitexco") continue; // built in skyline.js
    if (lm.kind === "bitexco_old") {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(9, 16, lm.h, 18), new THREE.MeshLambertMaterial({ color: 0x1c2a3c, emissive: 0xffffff, emissiveMap: windowTexture(14, 40, 0.55, COOL) }));
      body.position.set(x, lm.h / 2, z);
      body.scale.z = 0.7;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(14, 12, 3, 24), new THREE.MeshBasicMaterial({ color: 0x7fd0ff }));
      deck.position.set(x + 6, lm.h * 0.68, z);
      root.add(body, deck);
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(30, lm.h, 26), mats.tower);
      m.position.set(x, lm.h / 2, z);
      m.rotation.y = Math.PI / 4;
      root.add(m);
    }
  }
  // the rest of the city: procedural blocks on the 45° grid, outside the mapped area
  const fill = new Merger();
  const fillMats = [mats.low, mats.tower];
  const fills = [new Merger(), new Merger()];
  let k = 0;
  while (k < 900) {
    const r = rand(190, 1300), a = rand(0, Math.PI * 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // keep the Lê Duẩn corridor and Công viên 30/4 (SW of the cathedral) open
    const along = (x + z) / Math.SQRT2, across = (x - z) / Math.SQRT2;
    if (onRiver(x, z) || Math.abs(across) < 22 || (along < -60 && along > -420 && Math.abs(across) < 90)) continue;
    const tall = Math.random() < 0.18 && r > 300;
    const h = tall ? rand(45, 120) : rand(9, 32);
    fills[tall ? 1 : 0].add(new THREE.BoxGeometry(rand(10, 26), h, rand(10, 24)), { x, y: h / 2, z, ry: Math.PI / 4 });
    k++;
  }
  fills.forEach((m, i) => root.add(m.mesh(fillMats[i])));
  void fill;
  // trees: the squares and Công viên 30/4
  const trees = new Merger(), trunks = new Merger();
  const tree = (x, z, s = 1) => {
    trunks.add(new THREE.CylinderGeometry(0.25 * s, 0.35 * s, 5 * s, 6), { x, y: 2.5 * s, z });
    trees.add(new THREE.IcosahedronGeometry(rand(3, 4.5) * s, 0), { x, y: 6.5 * s, z, sy: 0.8 });
  };
  for (let i = 0; i < 140; i++) {
    const along = rand(-420, -70), across = rand(-80, 80);
    tree((along + across) / Math.SQRT2, (along - across) / Math.SQRT2, rand(0.9, 1.4));
  }
  for (const [lat, lon] of [[10.7790, 106.69935], [10.7792, 106.6999], [10.77885, 106.6996], [10.7795, 106.6983], [10.7806, 106.6990]]) {
    const [x, z] = L([lat, lon]);
    tree(x, z, 1.3);
  }
  root.add(trunks.mesh(new THREE.MeshLambertMaterial({ color: 0x2a1d14 })));
  root.add(trees.mesh(new THREE.MeshLambertMaterial({ color: 0x1b3320, emissive: 0x04100a, flatShading: true })));

  // ---------- street lamps ----------
  const lamps = [];
  for (const pl of polylines) for (let i = 0; i < pl.pts.length - 1; i++) {
    const [x0, z0] = pl.pts[i], [x1, z1] = pl.pts[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / len, nz = (x1 - x0) / len;
    for (let d = 8; d < len; d += 26) for (const s of [-1, 1]) {
      lamps.push(x0 + ((x1 - x0) * d) / len + nx * s * (pl.w / 2 + 1), z0 + ((z1 - z0) * d) / len + nz * s * (pl.w / 2 + 1));
    }
  }
  const lp = new Float32Array((lamps.length / 2) * 3);
  for (let i = 0; i < lamps.length / 2; i++) lp.set([lamps[i * 2], 7, lamps[i * 2 + 1]], i * 3);
  const lg = new THREE.BufferGeometry();
  lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  root.add(new THREE.Points(lg, new THREE.PointsMaterial({ color: 0xffc27a, size: 5, map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 })));

  // ---------- traffic on the real roads ----------
  const lanes = [];
  for (const pl of polylines) {
    if (pl.w < 9) continue;
    let total = 0;
    const segs = [];
    for (let i = 0; i < pl.pts.length - 1; i++) {
      const [x0, z0] = pl.pts[i], [x1, z1] = pl.pts[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0);
      segs.push({ x0, z0, dx: (x1 - x0) / len, dz: (z1 - z0) / len, len, at: total });
      total += len;
    }
    const n = Math.round(total / 6);
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1;
      lanes.push({ segs, total, s: rand(0, total), v: dir * rand(5, 10), off: dir * rand(1.2, pl.w / 2 - 1.2) });
    }
  }
  const N = lanes.length;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.14, 2.6), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  const col = new THREE.Color();
  lanes.forEach((l, i) => im.setColorAt(i, col.set(l.v > 0 ? (Math.random() < 0.8 ? 0xfff3d6 : 0xffe08a) : 0xff3b2f)));
  im.frustumCulled = false;
  root.add(im);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1), pos = new THREE.Vector3(), yAxis = new THREE.Vector3(0, 1, 0);
  function update(dt) {
    for (let i = 0; i < N; i++) {
      const l = lanes[i];
      l.s = (l.s + l.v * dt + l.total) % l.total;
      let sg = l.segs[0];
      for (const s of l.segs) if (l.s >= s.at) sg = s;
      const d = l.s - sg.at;
      pos.set(sg.x0 + sg.dx * d - sg.dz * l.off, 0.6, sg.z0 + sg.dz * d + sg.dx * l.off);
      q.setFromAxisAngle(yAxis, Math.atan2(sg.dx, sg.dz));
      m4.compose(pos, q, sc);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  return { group: root, update, floor5Mat, L };
}

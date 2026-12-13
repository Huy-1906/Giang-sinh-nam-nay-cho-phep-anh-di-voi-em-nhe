// The 3D world of the invitation: one Three.js scene with four stages laid out far apart.
//   A/B  the city and the street to em's house (18:00)
//   P    Diamond Plaza, floor 5 (19:00)
//   R    the restaurant table by the window, looking out at
//   C    Nhà thờ Đức Bà lit with LED lines
// GSAP drives the camera and a few values; one render loop draws.
import * as THREE from "../vendor/three.module.min.js";

const rand = (a, b) => a + Math.random() * (b - a);

// ---------- textures drawn on canvas ----------
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,.6)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function windowTexture(cols, rows, lit, palette) {
  const c = document.createElement("canvas");
  c.width = cols * 8;
  c.height = rows * 12;
  const g = c.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    if (Math.random() > lit) continue;
    g.fillStyle = palette[Math.floor(Math.random() * palette.length)];
    g.globalAlpha = rand(0.45, 1);
    g.fillRect(x * 8 + 2, y * 12 + 3, 4, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
function signTexture(text, color) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(0,0,0,0)";
  g.fillRect(0, 0, 1024, 128);
  g.font = "600 82px 'Be Vietnam Pro', sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 18;
  g.fillText(text, 512, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createWorld(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0f24);
  scene.fog = new THREE.FogExp2(0x191329, 0.0042); // darker than the sky's horizon: tone mapping lifts it
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 2500);
  const target = new THREE.Vector3(0, 0, -120);
  camera.position.set(0, 150, 170);
  const glow = glowTexture();

  // ---------- light ----------
  scene.add(new THREE.HemisphereLight(0x5866a8, 0x2a1a14, 1.1));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.9);
  moon.position.set(-80, 160, 60);
  scene.add(moon);

  // ---------- sky ----------
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1800, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x050819) }, mid: { value: new THREE.Color(0x1b1745) }, low: { value: new THREE.Color(0x2a1d3e) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform vec3 top,mid,low; varying vec3 vP; void main(){ float h=vP.y; vec3 c = mix(low,mid,smoothstep(-.02,.32,h)); c = mix(c,top,smoothstep(.32,.85,h)); gl_FragColor=vec4(c,1.); }",
    })
  );
  scene.add(sky);
  {
    const n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = rand(0.12, 1.45);
      p.set([Math.cos(th) * Math.cos(ph) * 1600, Math.sin(ph) * 1600, Math.sin(th) * Math.cos(ph) * 1600], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 })));
  }

  // ---------- shared pieces ----------
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x141729 });
  const winPalettes = [
    ["#ffd59a", "#ffc070", "#fff1cf"],
    ["#bfe3ff", "#ffe2b0", "#9fd0ff"],
    ["#ffcf8a", "#ff9e6b", "#ffe7b8"],
  ];
  const buildingMats = winPalettes.map((pal) => {
    const side = new THREE.MeshLambertMaterial({ color: 0x1d2136, emissive: 0xffffff, emissiveMap: windowTexture(8, 20, 0.42, pal), emissiveIntensity: 0.85 });
    return [side, side, roofMat, roofMat, side, side];
  });
  function sprite(color, size, opacity = 1) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(size, size, 1);
    return s;
  }
  // A district of instanced buildings, skipping a clear corridor.
  function district(x0, x1, z0, z1, count, hMin, hMax, avoid) {
    const per = Math.ceil(count / buildingMats.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    buildingMats.forEach((mat) => {
      const im = new THREE.InstancedMesh(box, mat, per);
      let k = 0, guard = 0;
      while (k < per && guard++ < per * 20) {
        const x = rand(x0, x1), z = rand(z0, z1);
        if (avoid && avoid(x, z)) continue;
        const w = rand(6, 16), d = rand(6, 16), h = rand(hMin, hMax) * (Math.random() < 0.12 ? 2.2 : 1);
        m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(w, h, d));
        im.setMatrixAt(k++, m4);
      }
      im.count = k;
      scene.add(im);
    });
  }

  // ---------- stage A/B: the city and em's street (road along -z at x = 0) ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ color: 0x0d1020 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 420), new THREE.MeshLambertMaterial({ color: 0x1a1c27 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, -150);
  scene.add(road);
  {
    const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, 2.2), new THREE.MeshBasicMaterial({ color: 0x8a7a4a }), 80);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 80; i++) {
      m4.makeRotationX(-Math.PI / 2).setPosition(0, 0.04, 40 - i * 5.2);
      dash.setMatrixAt(i, m4);
    }
    scene.add(dash);
    for (const sx of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(3, 0.25, 420), new THREE.MeshLambertMaterial({ color: 0x2a2c38 }));
      curb.position.set(sx * 8.5, 0.12, -150);
      scene.add(curb);
    }
  }
  district(-260, 260, -420, 80, 420, 8, 34, (x, z) => Math.abs(x) < 16 && z > -360);
  // street-side rows, closer and lower, so the street feels lived in
  district(-30, -16, -330, 40, 60, 6, 16);
  district(16, 30, -330, 40, 60, 6, 18);

  // Street lamps with warm glows.
  {
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x3a3d4a });
    for (let z = 30; z > -330; z -= 18) for (const sx of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), poleMat);
      pole.position.set(sx * 8, 3, z);
      scene.add(pole);
      const g = sprite(0xffc27a, 5, 0.75);
      g.position.set(sx * 7.2, 6.1, z);
      scene.add(g);
    }
  }

  // Traffic: Saigon on Christmas night, motorbikes and cars as streaks of light.
  const traffic = (() => {
    const n = 260;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.12, 3.2), new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    const lanes = [];
    for (let i = 0; i < n; i++) {
      const toward = i % 2 === 0; // toward the camera: white heads on the left lanes
      lanes.push({
        x: toward ? rand(-6.3, -1.2) : rand(1.2, 6.3),
        z: rand(-330, 40),
        v: (toward ? 1 : -1) * rand(7, 13),
        y: rand(0.5, 0.9),
      });
      im.setColorAt(i, new THREE.Color(toward ? (Math.random() < 0.8 ? 0xfff3d6 : 0xffe08a) : 0xff3b2f));
    }
    scene.add(im);
    const m4 = new THREE.Matrix4();
    return {
      update(dt) {
        for (let i = 0; i < n; i++) {
          const l = lanes[i];
          l.z += l.v * dt;
          if (l.z > 40) l.z -= 370;
          if (l.z < -330) l.z += 370;
          m4.makeTranslation(l.x, l.y, l.z);
          im.setMatrixAt(i, m4);
        }
        im.instanceMatrix.needsUpdate = true;
      },
    };
  })();

  // em's house, left side of the street.
  const HOUSE = new THREE.Vector3(-13, 0, -120);
  const house = new THREE.Group();
  const doorMat = new THREE.MeshBasicMaterial({ color: 0xffb867 });
  {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 7, 8), new THREE.MeshLambertMaterial({ color: 0xe8d6b8 }));
    wall.position.y = 3.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 3.6, 4), new THREE.MeshLambertMaterial({ color: 0x8a3a2a, flatShading: true }));
    roof.position.y = 8.8;
    roof.rotation.y = Math.PI / 4;
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), doorMat);
    door.position.set(4.01, 1.3, 0);
    door.rotation.y = Math.PI / 2;
    house.add(wall, roof, door);
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffcf8a });
    for (const [y, z] of [[4.8, -2.3], [4.8, 2.3], [1.8, 2.4]]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), winMat);
      w.position.set(4.01, y, z);
      w.rotation.y = Math.PI / 2;
      house.add(w);
    }
    const g = sprite(0xffb46a, 12, 0.6);
    g.position.set(5.5, 2.5, 0);
    house.add(g);
    // a string of Christmas lights along the roof edge
    const lights = new THREE.Group();
    const cols = [0xff5a5a, 0x7dff8a, 0xffd36b, 0x7fc8ff];
    for (let i = 0; i < 14; i++) {
      const s = sprite(cols[i % 4], 0.9, 0.95);
      s.position.set(4.3, 7.05, -4 + i * (8 / 13));
      lights.add(s);
    }
    house.add(lights);
    house.userData.lights = lights;
  }
  house.position.copy(HOUSE);
  scene.add(house);
  const houseLamp = new THREE.PointLight(0xffb36b, 30, 22, 1.6);
  houseLamp.position.set(HOUSE.x + 6, 3, HOUSE.z);
  scene.add(houseLamp);

  // anh's scooter (with anh on it).
  const scooter = new THREE.Group();
  {
    const red = new THREE.MeshLambertMaterial({ color: 0xb8322a, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1b1d24 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 1.6), red);
    body.position.y = 0.65;
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.3), red);
    front.position.set(0, 1.0, -0.75);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.8), dark);
    seat.position.set(0, 0.98, 0.2);
    const wheelG = new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14).rotateZ(Math.PI / 2);
    const w1 = new THREE.Mesh(wheelG, dark); w1.position.set(0, 0.3, -0.72);
    const w2 = new THREE.Mesh(wheelG, dark); w2.position.set(0, 0.3, 0.7);
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.55, 4, 10), new THREE.MeshLambertMaterial({ color: 0x2c3e66 }));
    rider.position.set(0, 1.55, 0.15);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshLambertMaterial({ color: 0xf2efe8 }));
    helmet.position.set(0, 2.12, 0.05);
    const head = sprite(0xfff1c8, 2.4, 0.95);
    head.position.set(0, 1.15, -0.95);
    scooter.add(body, front, seat, w1, w2, rider, helmet, head);
    const beam = new THREE.PointLight(0xfff0d0, 12, 14, 1.5);
    beam.position.set(0, 1.1, -2);
    scooter.add(beam);
  }
  scooter.position.set(3, 0, 30);
  scene.add(scooter);

  // ---------- stage P: Diamond Plaza (x = 400, z = -80), clear of the first city ----------
  const P = new THREE.Vector3(400, 0, -80);
  const floor5Mat = new THREE.MeshBasicMaterial({ color: 0xe0904a });
  {
    const stone = new THREE.MeshLambertMaterial({ color: 0xbab3a6 });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x1c2a3a, emissive: 0xffffff, emissiveMap: windowTexture(24, 6, 0.75, ["#cfe8ff", "#fff0d0"]), emissiveIntensity: 0.9 });
    const podium = new THREE.Mesh(box, [glassMat, glassMat, stone, stone, glassMat, glassMat]);
    podium.scale.set(56, 24, 36);
    podium.position.copy(P);
    const towerMat = new THREE.MeshLambertMaterial({ color: 0x223349, emissive: 0xffffff, emissiveMap: windowTexture(10, 40, 0.55, ["#9fd0ff", "#d9ecff", "#ffe2b0"]), emissiveIntensity: 0.85 });
    const tower = new THREE.Mesh(box, [towerMat, towerMat, roofMat, roofMat, towerMat, towerMat]);
    tower.scale.set(24, 74, 24);
    tower.position.set(P.x, 24, P.z - 4);
    // floor 5: the restaurant band, glowing warm
    const band = new THREE.Mesh(box, floor5Mat);
    band.scale.set(58, 2.6, 38);
    band.position.set(P.x, 16.6, P.z);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(30, 3.75), new THREE.MeshBasicMaterial({ map: signTexture("DIAMOND PLAZA", "#f6e6c4"), transparent: true }));
    sign.position.set(P.x, 21.5, P.z + 18.3);
    scene.add(podium, tower, band, sign);
    district(P.x - 120, P.x + 120, P.z - 160, P.z + 40, 90, 10, 40, (x, z) => Math.abs(x - P.x) < 40 && Math.abs(z - P.z) < 40 || (z > P.z + 22 && Math.abs(x - P.x) < 70));
    for (let i = 0; i < 9; i++) {
      const g = sprite(0xffc27a, 6, 0.7);
      g.position.set(P.x - 32 + i * 8, 6, P.z + 26);
      scene.add(g);
    }
  }

  // ---------- stage R (room, floor 5 at y = 17) and C (cathedral) ----------
  const R = new THREE.Vector3(620, 17, 0);
  const C = new THREE.Vector3(620, 0, -150);
  const candle = { light: null, flame: null, glow: null };
  {
    const room = new THREE.Group();
    room.position.copy(R);
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a3a26 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), wood);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -1;
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x15161c });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x3a2a22 });
    // window wall at z = -6 with a large opening (x -5..5, y 0.4..3.6)
    const parts = [
      [14, 0.4, 0.2, 0, 0], [14, 1.0, 0.2, 0, 3.6], [2, 3.2, 0.2, -6, 0.4], [2, 3.2, 0.2, 6, 0.4],
    ];
    for (const [w, h, d, x, y] of parts) {
      const m = new THREE.Mesh(box, wallMat);
      m.scale.set(w, h, d);
      m.position.set(x, y, -6);
      room.add(m);
    }
    for (const x of [-5, -1.67, 1.67, 5]) {
      const m = new THREE.Mesh(box, frameMat);
      m.scale.set(0.1, 3.2, 0.12);
      m.position.set(x, 0.4, -5.95);
      room.add(m);
    }
    room.add(floor);
    // round table, white cloth
    const cloth = new THREE.MeshLambertMaterial({ color: 0xf1ece2 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 0.06, 28), cloth);
    top.position.set(0, 0.76, -3.2);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.74, 28, 1, true), cloth);
    skirt.position.set(0, 0.38, -3.2);
    room.add(top, skirt);
    // candle
    const cbody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10), new THREE.MeshLambertMaterial({ color: 0xf3e9d2 }));
    cbody.position.set(0, 0.9, -3.25);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
    flame.position.set(0, 1.06, -3.25);
    const fg = sprite(0xffb35c, 0.9, 0.9);
    fg.position.set(0, 1.06, -3.25);
    const cl = new THREE.PointLight(0xffa350, 4, 7, 1.6);
    cl.position.set(0, 1.15, -3.25);
    room.add(cbody, flame, fg, cl);
    Object.assign(candle, { light: cl, flame, glow: fg });
    // wine glasses
    const prof = [[0, 0], [0.09, 0], [0.012, 0.015], [0.012, 0.16], [0.07, 0.2], [0.085, 0.3], [0.07, 0.36]].map(([x, y]) => new THREE.Vector2(x, y));
    const glassMat = new THREE.MeshPhongMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.45, shininess: 90, side: THREE.DoubleSide });
    const wine = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.07, 14), new THREE.MeshLambertMaterial({ color: 0x6a0f1e }));
    for (const [x, z] of [[-0.35, -3.6], [0.4, -2.85]]) {
      const g = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), glassMat);
      g.position.set(x, 0.79, z);
      const w = wine.clone();
      w.position.set(x, 0.79 + 0.23, z);
      room.add(g, w);
    }
    // plates with steak
    const plateMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const steakMat = new THREE.MeshLambertMaterial({ color: 0x8a4a2a, flatShading: true });
    const greens = new THREE.MeshLambertMaterial({ color: 0x4c8a3c, flatShading: true });
    for (const [x, z] of [[0.15, -2.55], [-0.1, -3.85]]) {
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.03, 24), plateMat);
      plate.position.set(x, 0.8, z);
      const steak = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), steakMat);
      steak.scale.set(1.5, 0.45, 1);
      steak.position.set(x - 0.03, 0.85, z);
      const herb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 0), greens);
      herb.position.set(x + 0.13, 0.84, z + 0.05);
      room.add(plate, steak, herb);
    }
    // two chairs
    const chairMat = new THREE.MeshLambertMaterial({ color: 0x2a1c16 });
    for (const z of [-1.8, -4.6]) {
      const seat = new THREE.Mesh(box, chairMat);
      seat.scale.set(0.6, 0.06, 0.6);
      seat.position.set(0, 0.46, z);
      const back = new THREE.Mesh(box, chairMat);
      back.scale.set(0.6, 0.6, 0.06);
      back.position.set(0, 0.5, z + (z > -3 ? 0.3 : -0.3));
      room.add(seat, back);
    }
    const warm = new THREE.PointLight(0xffb070, 14, 12, 1.6);
    warm.position.set(-2.5, 3, -2);
    room.add(warm);
    scene.add(room);
  }

  // Nhà thờ Đức Bà: red brick, two square towers with slate spires, rose window.
  const led = { p: 0 };
  let ledLines, ledBulbs, bulbBase, bulbCol, bulbPhase;
  {
    const ch = new THREE.Group();
    ch.position.copy(C);
    const brick = new THREE.MeshLambertMaterial({ color: 0xb05a40, emissive: 0x3a120a, flatShading: true });
    const slate = new THREE.MeshLambertMaterial({ color: 0x3c4250, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x1a1210 });
    const parts = [];
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.updateMatrix(); ch.add(m); parts.push(m); return m; };
    // nave and its roof
    add(new THREE.BoxGeometry(18, 16, 52), brick, 0, 8, -30);
    const tri = new THREE.Shape([new THREE.Vector2(-9.6, 0), new THREE.Vector2(9.6, 0), new THREE.Vector2(0, 7)]);
    add(new THREE.ExtrudeGeometry(tri, { depth: 52, bevelEnabled: false }), slate, 0, 16, -56);
    // facade block and gable
    add(new THREE.BoxGeometry(15, 21, 6), brick, 0, 10.5, -1);
    const gable = new THREE.Shape([new THREE.Vector2(-7.5, 0), new THREE.Vector2(7.5, 0), new THREE.Vector2(0, 6)]);
    add(new THREE.ExtrudeGeometry(gable, { depth: 6, bevelEnabled: false }), brick, 0, 21, -4);
    // towers, belfries and spires
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(8, 30, 8), brick, sx * 11, 15, 0);
      add(new THREE.BoxGeometry(7, 8, 7), brick, sx * 11, 34, 0);
      add(new THREE.ConeGeometry(5.3, 20, 4), slate, sx * 11, 48, 0, Math.PI / 4);
      const cv = add(new THREE.BoxGeometry(0.3, 2.4, 0.3), dark, sx * 11, 59.2, 0);
      cv.material = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
      add(new THREE.BoxGeometry(1.4, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), sx * 11, 59.6, 0);
      // belfry openings
      const op = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4), dark);
      op.position.set(sx * 11, 34.5, 3.51);
      ch.add(op);
    }
    // portals and rose window
    for (const x of [-4.5, 0, 4.5]) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(2.4, x === 0 ? 5.2 : 4.2), dark);
      d.position.set(x, x === 0 ? 2.6 : 2.1, 2.01);
      ch.add(d);
    }
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ color: 0xffc46b }));
    rose.position.set(0, 15.5, 2.02);
    ch.add(rose);
    const rg = sprite(0xffb050, 10, 0.55);
    rg.position.set(0, 15.5, 2.5);
    ch.add(rg);
    // square in front, Virgin Mary statue
    const sq = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshLambertMaterial({ color: 0x2a2626 }));
    sq.rotation.x = -Math.PI / 2;
    sq.position.set(0, 0.03, 30);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 3, 8), new THREE.MeshLambertMaterial({ color: 0x8d8a84 }));
    ped.position.set(0, 1.5, 32);
    const statue = new THREE.Mesh(new THREE.CapsuleGeometry(0.6, 2, 4, 10), new THREE.MeshLambertMaterial({ color: 0xf0ede6, emissive: 0x302c28 }));
    statue.position.set(0, 4.6, 32);
    ch.add(sq, ped, statue);
    scene.add(ch);
    const flood = new THREE.PointLight(0xffb27a, 300, 120, 1.4);
    flood.position.set(C.x, 14, C.z + 40);
    scene.add(flood);
    district(C.x - 160, C.x + 160, C.z - 160, C.z + 140, 140, 8, 30, (x, z) => (Math.abs(x - C.x) < 40 && z > C.z - 70 && z < C.z + 140));

    // LED outlines: all edges of the towers, spires, facade and gable, revealed bottom to top.
    const segs = [];
    const ledParts = parts.filter((m) => m.material !== slate || m.geometry.type === "ConeGeometry");
    for (const m of ledParts) {
      const e = new THREE.EdgesGeometry(m.geometry, 20);
      e.applyMatrix4(m.matrix);
      const a = e.attributes.position.array;
      for (let i = 0; i < a.length; i += 6) segs.push([a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]]);
    }
    segs.sort((s, t) => Math.min(s[1], s[4]) - Math.min(t[1], t[4]));
    const lp = new Float32Array(segs.length * 6);
    segs.forEach((s, i) => lp.set(s, i * 6));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
    lg.setDrawRange(0, 0);
    ledLines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffe3b0 }));
    ledLines.position.copy(C);
    scene.add(ledLines);
    // bulbs along the lines
    const pts = [];
    for (const s of segs) {
      const L = Math.hypot(s[3] - s[0], s[4] - s[1], s[5] - s[2]);
      const k = Math.max(1, Math.round(L / 1.1));
      for (let j = 0; j <= k; j++) {
        const t = j / k;
        pts.push([s[0] + (s[3] - s[0]) * t, s[1] + (s[4] - s[1]) * t, s[2] + (s[5] - s[2]) * t]);
      }
    }
    pts.sort((a, b) => a[1] - b[1]);
    const bp = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => bp.set(p, i * 3));
    bulbBase = [];
    bulbCol = new Float32Array(pts.length * 3);
    bulbPhase = new Float32Array(pts.length);
    const palette = [new THREE.Color(0xffe6b8), new THREE.Color(0xffd27a), new THREE.Color(0xfff4dc), new THREE.Color(0xffb36b)];
    for (let i = 0; i < pts.length; i++) {
      const c = palette[i % 4];
      bulbBase.push(c);
      bulbCol.set([c.r, c.g, c.b], i * 3);
      bulbPhase[i] = Math.random() * 6.28;
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.BufferAttribute(bp, 3));
    bg.setAttribute("color", new THREE.BufferAttribute(bulbCol, 3));
    bg.setDrawRange(0, 0);
    ledBulbs = new THREE.Points(bg, new THREE.PointsMaterial({ size: 1.5, map: glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    ledBulbs.position.copy(C);
    scene.add(ledBulbs);
  }

  // ---------- bokeh near the camera ----------
  const bokeh = (() => {
    const n = 34, p = new Float32Array(n * 3), c = new Float32Array(n * 3), seed = [];
    const cols = [0xffc27a, 0xff6b6b, 0xffe2a8, 0x9fd6ff, 0x8affb0].map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) {
      seed.push({ x: rand(-1, 1), y: rand(-1, 1), z: rand(-9, -4), s: rand(0.02, 0.06), ph: rand(0, 6.28) });
      const col = cols[i % cols.length];
      c.set([col.r, col.g, col.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.55, map: glow, vertexColors: true, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pts.frustumCulled = false;
    camera.add(pts);
    scene.add(camera);
    return {
      pts,
      update(t) {
        const a = g.attributes.position.array;
        const asp = camera.aspect;
        seed.forEach((s, i) => {
          const y = ((s.y + 1 + t * s.s) % 2) - 1;
          a[i * 3] = (s.x + Math.sin(t * 0.3 + s.ph) * 0.05) * -s.z * 0.5 * asp;
          a[i * 3 + 1] = y * -s.z * 0.45;
          a[i * 3 + 2] = s.z;
        });
        g.attributes.position.needsUpdate = true;
      },
    };
  })();

  // ---------- loop ----------
  const state = { orbit: 0, orbitOn: false, shake: 0.06 };
  let last = performance.now(), t0 = last;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // narrow phones: widen the view so the scenes still fit
    camera.fov = camera.aspect < 0.7 ? 64 : 52;
    camera.updateProjectionMatrix();
  }
  addEventListener("resize", resize);
  resize();
  const frameTimes = [];
  // Handheld feel: a tiny drift added for the render only, so tweens never see it.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const drift = new THREE.Vector3();
  const loop = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    traffic.update(dt);
    bokeh.update(t);
    // candle flicker
    const f = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3 + 1);
    candle.light.intensity = 4 * f;
    candle.glow.scale.setScalar(0.9 * f);
    candle.flame.scale.y = 0.9 + 0.2 * f;
    // LED reveal and twinkle
    const nL = ledLines.geometry.attributes.position.count / 2;
    ledLines.geometry.setDrawRange(0, Math.floor(led.p * nL) * 2);
    const nB = ledBulbs.geometry.attributes.position.count;
    ledBulbs.geometry.setDrawRange(0, Math.floor(led.p * nB));
    if (led.p > 0) {
      for (let i = 0; i < nB; i++) {
        const k = 0.55 + 0.45 * Math.sin(t * 2.2 + bulbPhase[i]);
        const c = bulbBase[i];
        bulbCol[i * 3] = c.r * k; bulbCol[i * 3 + 1] = c.g * k; bulbCol[i * 3 + 2] = c.b * k;
      }
      ledBulbs.geometry.attributes.color.needsUpdate = true;
    }
    // house lights blink in turn
    house.userData.lights.children.forEach((s, i) => (s.material.opacity = 0.5 + 0.5 * Math.sin(t * 3 + i * 0.9)));
    // slow orbit around the cathedral at the end
    if (state.orbitOn) {
      state.orbit += dt * 0.06;
      const r = 92;
      camera.position.set(C.x + Math.sin(state.orbit) * r, 30 + Math.sin(state.orbit * 0.7) * 4, C.z + Math.cos(state.orbit) * r);
      target.set(C.x, 26, C.z);
    }
    const amp = reduced ? 0 : state.shake * Math.min(1, cp.distanceTo(target) / 20);
    drift.set(Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.25, Math.sin(t * 1.3 + 1) * 0.4, Math.sin(t * 0.7 + 2) * 0.3).multiplyScalar(amp);
    camera.position.add(drift);
    camera.lookAt(target);
    renderer.render(scene, camera);
    camera.position.sub(drift);
    frameTimes.push(performance.now() - now);
    if (frameTimes.length > 120) frameTimes.shift();
  };
  renderer.setAnimationLoop(loop);
  document.addEventListener("visibilitychange", () => {
    renderer.setAnimationLoop(document.hidden ? null : loop);
    last = performance.now();
  });

  // ---------- the film: one ~19 s timeline, like a short animated movie ----------
  // Every camera move is a fromTo, so seeking (?t=) and replays land on the same frames.
  // `say(id)` is called at each caption cue; `fade` is the black cut card (a DOM style).
  const cp = camera.position;
  const V = (x, y, z) => ({ x, y, z });
  function move(tl, at, dur, from, to, look0, look1, ease = "power2.inOut") {
    tl.fromTo(cp, from, { ...to, duration: dur, ease, immediateRender: false }, at);
    tl.fromTo(target, look0, { ...look1, duration: dur, ease, immediateRender: false }, at);
  }
  function cut(tl, at, fade) {
    tl.to(fade, { opacity: 1, duration: 0.3, ease: "power2.in" }, at - 0.3)
      .to(fade, { opacity: 0, duration: 0.5, ease: "power2.out" }, at);
  }
  function film(fade, say) {
    const tl = gsap.timeline({ paused: true });
    const cue = (at, id) => tl.call(say, [id], at);
    const reset = () => {
      state.orbitOn = false;
      led.p = 0;
      scooter.position.set(3, 0, 30);
      scooter.rotation.y = 0;
      doorMat.color.set(0xffb867);
      houseLamp.intensity = 30;
    };
    tl.call(reset, null, 0);

    // 0.0 Title over the city at night
    move(tl, 0, 3.4, V(0, 150, 175), V(0, 95, 115), V(0, 0, -120), V(0, 0, -110), "sine.inOut");
    cue(0.5, "title");
    // 3.2 Swoop down behind the scooter
    move(tl, 3.2, 1.6, V(0, 95, 115), V(9, 6, 46), V(0, 0, -110), V(0, 1.5, 20), "expo.inOut");
    cue(3.7, "t18");
    // 4.6 The ride to em's house through Christmas traffic
    tl.fromTo(scooter.position, { x: 3, z: 30 }, { z: -112, duration: 3.2, ease: "power1.inOut", immediateRender: false }, 4.6);
    move(tl, 4.6, 3.2, V(9, 6, 46), V(7, 5, -92), V(0, 1.5, 20), V(-6, 2.4, -114), "power1.inOut");
    cue(5.0, "road");
    tl.to(scooter.position, { x: -3.2, duration: 0.9, ease: "power2.inOut" }, 7.2)
      .to(scooter.rotation, { y: 0.5, duration: 0.45, yoyo: true, repeat: 1, ease: "sine.inOut" }, 7.2)
      .to(doorMat.color, { r: 1, g: 0.93, b: 0.75, duration: 0.8, ease: "power2.out" }, 7.7)
      .to(houseLamp, { intensity: 70, duration: 0.8, ease: "power2.out" }, 7.7);

    // 8.8 Diamond Plaza: rise up the facade to floor 5
    cut(tl, 8.8, fade);
    move(tl, 8.8, 2.4, V(P.x + 10, 3, P.z + 150), V(P.x, 19, P.z + 96), V(P.x, 12, P.z), V(P.x, 22, P.z));
    tl.fromTo(floor5Mat.color, { r: 0.88, g: 0.56, b: 0.29 }, { r: 1, g: 0.8, b: 0.5, duration: 0.6, yoyo: true, repeat: 1, immediateRender: false }, 10.6);
    cue(9.1, "t19");
    // 11.6 Our table by the window
    cut(tl, 11.6, fade);
    move(tl, 11.6, 2.0, V(R.x + 0.2, R.y + 1.9, R.z + 1.2), V(R.x + 0.9, R.y + 1.55, R.z - 0.6), V(R.x, R.y + 0.85, R.z - 3.2), V(R.x, R.y + 0.85, R.z - 3.2), "power2.out");
    cue(11.9, "table");
    // 13.6 Look out of the window: Nhà thờ Đức Bà lights up
    move(tl, 13.6, 2.2, V(R.x + 0.9, R.y + 1.55, R.z - 0.6), V(R.x, R.y + 1.6, R.z - 5.2), V(R.x, R.y + 0.85, R.z - 3.2), V(C.x, 22, C.z));
    tl.fromTo(led, { p: 0 }, { p: 1, duration: 2.6, ease: "power1.inOut", immediateRender: false }, 14.6);
    cue(14.2, "window");
    // 17.2 Then… a slow orbit under the lights
    cut(tl, 17.2, fade);
    tl.call(() => {
      led.p = 1;
      state.orbit = 0.35;
      state.orbitOn = true;
    }, null, 17.2);
    cue(17.5, "after");
    tl.addLabel("end", 20.5);
    tl.to({}, { duration: 0.01 }, 20.5);
    return tl;
  }

  return {
    film,
    stats: () => {
      const a = frameTimes.slice().sort((x, y) => x - y);
      return { median: a[a.length >> 1], p90: a[Math.floor(a.length * 0.9)] };
    },
  };
}

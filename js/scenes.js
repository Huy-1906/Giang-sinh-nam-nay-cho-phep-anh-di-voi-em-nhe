// The 3D world of the invitation. One Three.js scene, real places where they matter:
//   - Hoàng Hoa Thám, the hẻm and em's mini apartment block (generic, far away at A)
//   - District 1 from OpenStreetMap: Nhà thờ Đức Bà (2026 LED nets), Diamond Plaza, the roads
//   - Steak Love: the open-air terrace on floor 5 of Diamond Plaza, facing the cathedral (true bearing)
// GSAP drives the camera and a few values; one render loop draws.
import * as THREE from "../vendor/three.module.min.js";
import { rand, Merger } from "./kit.js";
import { buildCity } from "./city.js";
import { buildCathedral, buildStatue } from "./cathedral.js";
import { buildAlley, HX, HOUSE_Z } from "./alley.js";
import { buildSkyline } from "./skyline.js";
import * as Q from "../data/q1.js";
import * as SG from "../data/saigon.js";
import { buildGift, GIFT } from "./gift3d.js";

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
  scene.background = new THREE.Color(0x070a1c);
  scene.fog = new THREE.FogExp2(0x15122a, 0.0016);
  const camera = new THREE.PerspectiveCamera(52, 1, 0.5, 9000);
  // the gift view is ~20 km out: a long camera range until the box has opened
  const NEAR_GIFT = 4, FAR_GIFT = 42000, NEAR_CITY = 0.5, FAR_CITY = 9000;
  const setClip = (n, f) => { camera.near = n; camera.far = f; camera.updateProjectionMatrix(); };
  const target = new THREE.Vector3();
  const glow = glowTexture();

  scene.add(new THREE.HemisphereLight(0x5866a8, 0x2a1a14, 1.0));
  const moon = new THREE.DirectionalLight(0x9fb4ff, 0.7);
  moon.position.set(-80, 160, 60);
  scene.add(moon);

  // sky dome and stars follow the camera (stages are kilometres apart)
  const sky = new THREE.Group();
  sky.add(new THREE.Mesh(
    new THREE.SphereGeometry(1800, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x040616) }, mid: { value: new THREE.Color(0x15133a) }, low: { value: new THREE.Color(0x2a1d3e) } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "uniform vec3 top,mid,low; varying vec3 vP; void main(){ float h=vP.y; vec3 c = mix(low,mid,smoothstep(-.02,.32,h)); c = mix(c,top,smoothstep(.32,.85,h)); gl_FragColor=vec4(c,1.); }",
    })
  ));
  {
    const n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2, ph = rand(0.15, 1.45);
      p.set([Math.cos(th) * Math.cos(ph) * 1600, Math.sin(ph) * 1600, Math.sin(th) * Math.cos(ph) * 1600], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    sky.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe6ff, size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.75 })));
  }
  sky.children.forEach((o) => (o.renderOrder = -1)); // drawn first: the far gift view lies beyond the dome
  scene.add(sky);
  // everything on the ground lives in one group; before the gift opens it turns slowly
  const world = new THREE.Group();
  scene.add(world);

  // ---------- District 1 (real map) ----------
  const city = buildCity({ glow });
  world.add(city.group);
  const L = city.L;
  const front = L(Q.CATHEDRAL_FRONT), apse = L(Q.CATHEDRAL_APSE);
  const axis = new THREE.Vector2(front[0] - apse[0], front[1] - apse[1]); // toward the facade (SE)
  const length = axis.length();
  const theta = Math.atan2(axis.x, axis.y); // local +z -> facade direction
  const cath = buildCathedral({ glow, length });
  const C = new THREE.Vector3((front[0] + apse[0]) / 2, 0, (front[1] + apse[1]) / 2);
  cath.group.position.copy(C);
  cath.group.rotation.y = theta;
  world.add(cath.group);
  const statue = buildStatue();
  const [sx, sz] = L(Q.STATUE);
  const S = new THREE.Vector3(sx, 0, sz);
  statue.position.copy(S);
  statue.rotation.y = theta; // she faces the square, away from the cathedral
  world.add(statue);
  const axisDir = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta)); // world, toward SE
  const perpDir = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta)); // world, the cathedral's local +x

  // ---------- Saigon at city scale (opening aerial) ----------
  const skyline = buildSkyline({ glow });
  world.add(skyline.group);

  // ---------- Steak Love, floor 5 of Diamond Plaza: the open-air terrace on the podium roof ----------
  // Only a hint of the place (string lights, a rail, plants); the dinner itself stays a surprise.
  const [wx, wz] = L(Q.RESTAURANT);
  const W = new THREE.Vector3(wx, 20.2, wz);
  const lookAt = C.clone().setY(0);
  const toC = lookAt.clone().sub(W.clone().setY(0)).normalize();
  const room = new THREE.Group();
  room.rotation.y = Math.atan2(-toC.x, -toC.z); // local -z -> toward the cathedral
  room.position.copy(W); // local z = 0 is the building face; the terrace runs out to z = -8
  {
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(18, 8.5), new THREE.MeshLambertMaterial({ color: 0x4a3426, emissive: 0x120a06 }));
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0.04, -4.1);
    room.add(deck);
    const railMat = new THREE.MeshLambertMaterial({ color: 0x1c1d22 });
    const rail = new Merger();
    rail.box(18, 0.06, 0.08, 0, 1.08, -8.2);
    for (let x = -9; x <= 9; x += 1.5) rail.box(0.06, 1.1, 0.06, x, 0, -8.2);
    for (const x of [-9, 9]) rail.box(0.08, 0.06, 8.2, x, 1.08, -4.1);
    room.add(rail.mesh(railMat));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.0), new THREE.MeshPhongMaterial({ color: 0x9fb6d6, transparent: true, opacity: 0.12, shininess: 90, side: THREE.DoubleSide, depthWrite: false }));
    glass.position.set(0, 0.55, -8.2);
    room.add(glass);
    // planters along the rail
    const pots = new Merger(), leaves = new Merger();
    for (const x of [-8, -4.5, 4.5, 8]) {
      pots.box(0.9, 0.6, 0.9, x, 0, -7.4);
      leaves.add(new THREE.IcosahedronGeometry(0.75, 0), { x, y: 1.1, z: -7.4 });
    }
    room.add(pots.mesh(new THREE.MeshLambertMaterial({ color: 0x3a3430 })), leaves.mesh(new THREE.MeshLambertMaterial({ color: 0x2f6a3a, flatShading: true })));
    // warm string lights: strands from the building face out to the rail
    const bulbs = [];
    for (let s = 0; s < 6; s++) {
      const x0 = -8 + s * 3.2, x1 = x0 + (s % 2 ? 1.2 : -1.2);
      for (let k = 0; k <= 22; k++) {
        const t = k / 22;
        bulbs.push(x0 + (x1 - x0) * t, 4.3 - 1.3 * t - Math.sin(t * Math.PI) * 0.55, -0.3 - 7.6 * t);
      }
    }
    for (let k = 0; k <= 40; k++) bulbs.push(-9 + (18 * k) / 40, 2.4 - Math.sin(((k % 8) / 8) * Math.PI) * 0.3, -8.25); // along the rail posts
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute(bulbs, 3));
    room.add(new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xffd08a, size: 0.2, map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    const warm = new THREE.PointLight(0xffb070, 30, 16, 1.6);
    warm.position.set(0, 3, -4);
    room.add(warm);
  }
  world.add(room);
  room.updateMatrixWorld(true);
  const roomM = room.matrixWorld.clone(); // taken while the world group is unrotated
  const R = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(roomM);

  // ---------- Hoàng Hoa Thám and the hẻm, at their real place in Bình Thạnh ----------
  const alley = buildAlley({ glow });
  alley.group.position.set(SG.HHT_XZ[0], 0, SG.HHT_XZ[1]);
  alley.group.rotation.y = SG.HHT.ry; // the street runs WNW–ESE
  world.add(alley.group);
  alley.group.updateMatrixWorld(true);
  const alleyM = alley.group.matrixWorld.clone();
  const scooter = alley.scooter;

  // ---------- the present the city comes in ----------
  const gift = buildGift();
  world.add(gift.group);

  // ---------- bokeh near the lens ----------
  const bokeh = (() => {
    const n = 30, p = new Float32Array(n * 3), c = new Float32Array(n * 3), seed = [];
    const cols = [0xffc27a, 0xff6b6b, 0xffe2a8, 0x9fd6ff, 0x8affb0].map((h) => new THREE.Color(h));
    for (let i = 0; i < n; i++) {
      seed.push({ x: rand(-1, 1), y: rand(-1, 1), z: rand(-9, -4), s: rand(0.02, 0.06), ph: rand(0, 6.28) });
      const col = cols[i % cols.length];
      c.set([col.r, col.g, col.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.55, map: glow, vertexColors: true, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pts.frustumCulled = false;
    camera.add(pts);
    scene.add(camera);
    return {
      update(t) {
        const a = g.attributes.position.array;
        seed.forEach((s, i) => {
          const y = ((s.y + 1 + t * s.s) % 2) - 1;
          a[i * 3] = (s.x + Math.sin(t * 0.3 + s.ph) * 0.05) * -s.z * 0.5 * camera.aspect;
          a[i * 3 + 1] = y * -s.z * 0.45;
          a[i * 3 + 2] = s.z;
        });
        g.attributes.position.needsUpdate = true;
      },
    };
  })();

  // ---------- render loop ----------
  const lens = { zoom: 1 };
  const state = { shake: 0.05, endDrift: false, drift: 0, orbitR: 26, orbitP: -7, lookP: 0, lookY: 29, idle: false };
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let last = performance.now(), pxScale = 800;
  const t0 = last;
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep at least ~60° horizontal view on portrait phones, so the subject is not cropped.
    const hfov = 60 * (Math.PI / 180);
    const v = camera.aspect < 1 ? 2 * Math.atan(Math.tan(hfov / 2) / camera.aspect) * (180 / Math.PI) : 50;
    camera.fov = Math.min(80, Math.max(50, v));
    camera.updateProjectionMatrix();
    pxScale = (h * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360));
  }
  addEventListener("resize", resize);
  resize();
  const cp = camera.position;
  const drift = new THREE.Vector3();
  const frameTimes = [];
  const loop = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    city.update(dt);
    skyline.update(t);
    alley.update(dt, t);
    cath.update(t, pxScale * camera.zoom);
    bokeh.update(t);
    if (state.idle) world.rotation.y += dt * 0.12; // the wrapped present turns slowly until she taps
    if (state.endDrift) { // after the film: keep circling the statue slowly (starts exactly on the last frame)
      state.drift += dt * 0.025;
      const a = state.drift;
      cp.copy(S).addScaledVector(axisDir, state.orbitR * Math.cos(a)).addScaledVector(perpDir, state.orbitR * Math.sin(a) + state.orbitP).setY(1.7 + 0.5 * Math.sin(a * 0.7));
      target.copy(S).addScaledVector(axisDir, -30).addScaledVector(perpDir, state.lookP).setY(state.lookY);
    }
    if (camera.zoom !== lens.zoom) { camera.zoom = lens.zoom; camera.updateProjectionMatrix(); }
    sky.position.copy(cp);
    const amp = reduced ? 0 : state.shake * Math.min(1, cp.distanceTo(target) / 20);
    drift.set(Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3) * 0.25, Math.sin(t * 1.3 + 1) * 0.4, Math.sin(t * 0.7 + 2) * 0.3).multiplyScalar(amp);
    cp.add(drift);
    camera.lookAt(target);
    renderer.render(scene, camera);
    cp.sub(drift);
    frameTimes.push(performance.now() - now);
    if (frameTimes.length > 120) frameTimes.shift();
  };
  renderer.setAnimationLoop(loop);
  document.addEventListener("visibilitychange", () => {
    renderer.setAnimationLoop(document.hidden ? null : loop);
    last = performance.now();
  });

  // ---------- the film: one camera, no cuts ----------
  // ~30 s on the song from its first second. Every scene is joined by a camera flight through
  // the one world: gift -> dive into the city -> Bình Thạnh street -> hẻm -> over the city to
  // District 1 -> the terrace -> around the cathedral to the square.
  const V = (v) => ({ x: v.x, y: v.y, z: v.z });
  const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const a = (x, y, z) => v3(x, y, z).applyMatrix4(alleyM); // a spot in the Bình Thạnh street frame
  function move(tl, at, dur, from, to, look0, look1, ease = "power2.inOut") {
    tl.fromTo(cp, V(from), { ...V(to), duration: dur, ease, immediateRender: false }, at);
    tl.fromTo(target, V(look0), { ...V(look1), duration: dur, ease, immediateRender: false }, at);
  }
  // A flight through keyframes [time, camera, lookAt, ease of the segment arriving there].
  // Catmull-Rom through the points, each segment timed to its keys.
  function flight(tl, keys) {
    const P = new THREE.CatmullRomCurve3(keys.map((k) => k[1]), false, "centripetal");
    const T = new THREE.CatmullRomCurve3(keys.map((k) => k[2]), false, "centripetal");
    const n = keys.length - 1, times = keys.map((k) => k[0]), eases = keys.map((k) => gsap.parseEase(k[3] || "none"));
    const t0 = times[0], t1 = times[n], o = { t: t0 };
    const apply = () => {
      let i = 0;
      while (i < n - 1 && o.t > times[i + 1]) i++;
      const s = eases[i + 1](Math.min(1, Math.max(0, (o.t - times[i]) / (times[i + 1] - times[i]))));
      P.getPoint((i + s) / n, cp);
      T.getPoint((i + s) / n, target);
    };
    tl.fromTo(o, { t: t0 }, { t: t1, duration: t1 - t0, ease: "none", immediateRender: false, onUpdate: apply }, t0);
  }

  // before the tap: far above a wrapped present on the night sky
  const P0 = v3(0, 10070, 16110), LOOK0 = v3(0, 1500, 0);
  cp.copy(P0);
  target.copy(LOOK0);
  scene.fog.density = 0;
  setClip(NEAR_GIFT, FAR_GIFT);
  const rev = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 };
  const applyRev = () => cath.setReveal([rev.a, rev.b, rev.c, rev.d, rev.e, rev.f]);
  // camera spots, worked out from the real geometry
  const dpPodium = L([10.78076, 106.6984]);
  const DP = new THREE.Vector3(dpPodium[0], 0, dpPodium[1]);
  const C26 = C.clone().setY(30);
  const dpView = DP.clone().add(C.clone().sub(DP).setY(0).normalize().multiplyScalar(85)); // across the roundabout
  const D1 = v3(-300, 0, -700); // between Bình Thạnh and the cathedral, for looking ahead in flight

  function film(fade, say) {
    const tl = gsap.timeline({ paused: true });
    const wide = camera.aspect >= 1; // landscape screens frame wider, portrait phones zoom in more
    const cue = (at, id) => tl.call(say, [id], at);
    const TWO_PI = Math.PI * 2;
    tl.call(() => {
      state.endDrift = false;
      Object.assign(rev, { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 });
      applyRev();
      scooter.position.set(-82, 0, 3); // the scooter lives inside the alley group (local coords)
      scooter.rotation.y = -Math.PI / 2;
      lens.zoom = 1;
      alley.house.userData.doorMat.color.set(0x6a3a18);
      alley.house.userData.lamp.intensity = 25;
      setClip(NEAR_GIFT, FAR_GIFT);
    }, null, 0);

    // 0.0–5.0 The gift opens: the lid lifts away, we look down into the box at the lit city,
    // the sides unfold outward, and the dive levels out over District 1.
    tl.to(world.rotation, { y: () => Math.round(world.rotation.y / TWO_PI) * TWO_PI, duration: 2.6, ease: "power2.out" }, 0);
    tl.fromTo(gift.lid.position, { y: GIFT.h }, { y: GIFT.h + 3600, duration: 2.0, ease: "power2.in", immediateRender: false }, 0.2)
      .fromTo(gift.lid.rotation, { x: 0, z: 0 }, { x: -0.5, z: 0.3, duration: 2.0, ease: "power1.in", immediateRender: false }, 0.2)
      .fromTo(gift, { lidOpacity: 1 }, { lidOpacity: 0, duration: 0.8, ease: "none", immediateRender: false }, 1.4);
    for (const h of gift.hinges) tl.fromTo(h.rotation, { x: 0 }, { x: Math.PI / 2, duration: 1.5, ease: "power2.in", immediateRender: false }, 2.2);
    tl.fromTo(gift, { wallsOpacity: 1 }, { wallsOpacity: 0, duration: 0.9, ease: "none", immediateRender: false }, 2.9);
    tl.fromTo(scene.fog, { density: 0 }, { density: 0.00016, duration: 1.6, ease: "none", immediateRender: false }, 2.4);
    tl.call(() => setClip(NEAR_CITY, FAR_CITY), null, 3.9);
    cue(3.0, "title");

    // 0.0–14.2 one flight: the dive, west over the city to Bình Thạnh, down onto Hoàng Hoa Thám
    // behind the scooter, the ride, the turn into the hẻm, and her building.
    flight(tl, [
      [0.0, P0, LOOK0],
      [1.4, v3(0, 14500, 8500), v3(0, 300, 0), "sine.in"],
      [2.6, v3(0, 11000, 600), v3(0, 0, 0)],
      [3.9, v3(300, 2600, 1200), v3(-150, 0, -600)],
      [5.0, v3(200, 450, 300), v3(-1000, 40, -2200)],
      [6.4, v3(-900, 300, -2100), a(-60, 0, 0)],
      // come in along the street from its west end, over the road, so no house is crossed
      [7.3, a(-380, 95, 3), a(-60, 0, 0)],
      [8.0, a(-175, 22, 3), a(-60, 1, 0)],
      [8.8, a(-93, 2.8, 5), a(-70, 1.4, 3), "power2.out"],
      // pinned to the scooter (power1.inOut, x -82 -> HX-2.5): the camera rides 11 m behind it
      [9.6, a(-72, 2.9, 5), a(-50, 1.4, 2.6), "sine.in"],
      [10.4, a(-13, 2.95, 5.1), a(9, 1.4, 2), "none"],
      [11.5, a(HX - 13, 3.0, 5.2), a(HX + 8, 1.4, 1), "sine.out"],
      [12.3, a(HX + 1.4, 2.8, 6), a(HX, 1.6, -14), "power2.inOut"],
      [14.2, a(HX + 1.8, 1.8, HOUSE_Z + 13), a(HX - 9, 7.5, HOUSE_Z - 1), "power2.out"],
    ]);
    tl.fromTo(scene.fog, { density: 0.00016 }, { density: 0.0016, duration: 2.0, ease: "power1.in", immediateRender: false }, 6.6);
    cue(7.0, "clear");
    cue(9.0, "t18");
    // the ride east, traffic all around, then left into the hẻm
    tl.fromTo(scooter.position, { x: -82, y: 0, z: 3 }, { x: HX - 2.5, y: 0, z: 3, duration: 2.7, ease: "power1.inOut", immediateRender: false }, 8.8);
    cue(10.2, "road");
    tl.to(scooter.rotation, { y: 0, duration: 0.7, ease: "power2.inOut" }, 11.5)
      .to(scooter.position, { x: HX + 0.6, y: 0, z: -9, duration: 0.8, ease: "power1.in" }, 11.5);
    cue(12.2, "hem");
    tl.to(scooter.position, { x: HX + 0.7, y: 0, z: HOUSE_Z + 1, duration: 1.3, ease: "power2.out" }, 12.3);
    tl.to(alley.house.userData.doorMat.color, { r: 1, g: 0.85, b: 0.55, duration: 0.6 }, 13.4)
      .to(alley.house.userData.lamp, { intensity: 70, duration: 0.6 }, 13.4);

    // 14.8–22.0 Up her building, over the rooftops, across the city to District 1, down past
    // Diamond Plaza and up onto the floor-5 terrace, turning to face the cathedral.
    flight(tl, [
      [14.8, a(HX + 1.8, 1.8, HOUSE_Z + 13), a(HX - 9, 7.5, HOUSE_Z - 1)],
      [15.6, a(HX + 3, 17, HOUSE_Z + 11), a(HX - 9, 19, HOUSE_Z - 1), "sine.in"],
      [16.5, a(HX + 30, 110, HOUSE_Z + 40), D1],
      [17.7, v3(-650, 190, -1450), DP.clone().setY(20)],
      [18.8, dpView.clone().setY(70), DP.clone().setY(20)],
      [19.9, R(0, 9, -17), R(0, 1, -4)],
      [21.0, R(-3, 3, -6), R(5, 2, -8)],
      [22.0, R(-1.5, 1.65, -3.5), R(0, 2.2, -12), "sine.out"],
    ]);
    tl.fromTo(scene.fog, { density: 0.0016 }, { density: 0.0005, duration: 1.0, ease: "sine.inOut", immediateRender: false }, 15.6)
      .fromTo(scene.fog, { density: 0.0005 }, { density: 0.0016, duration: 1.2, ease: "sine.inOut", immediateRender: false }, 18.0);
    tl.fromTo(city.floor5Mat.color, { r: 0.94, g: 0.82, b: 0.67 }, { r: 1, g: 1, b: 1, duration: 0.5, yoyo: true, repeat: 1, immediateRender: false }, 18.6);
    cue(17.2, "t19");
    cue(20.4, "place");

    // 22.0 To the rail: across the roundabout the cathedral switches on, in the real order
    move(tl, 22.0, 2.4, R(-1.5, 1.65, -3.5), R(-0.4, 1.6, -6.6), R(0, 2.2, -12), C26);
    tl.fromTo(lens, { zoom: 1 }, { zoom: wide ? 1.6 : 2.5, duration: 2.6, ease: "power2.inOut", immediateRender: false }, 22.2); // a longer lens, as in the photo from floor 5
    tl.to(rev, { a: 1, duration: 0.6, onUpdate: applyRev }, 22.6)
      .to(rev, { b: 1, duration: 0.8, onUpdate: applyRev }, 23.0)
      .to(rev, { c: 1, duration: 1.4, ease: "power1.inOut", onUpdate: applyRev }, 23.5)
      .to(rev, { d: 1, duration: 1.0, onUpdate: applyRev }, 24.1)
      .to(rev, { e: 1, duration: 0.9, onUpdate: applyRev }, 24.5)
      .to(rev, { f: 1, duration: 0.9, onUpdate: applyRev }, 24.8);
    move(tl, 24.4, 1.4, R(-0.4, 1.6, -6.6), R(-0.2, 1.55, -7.3), C26, C26, "sine.inOut");

    // 25.8–29.6 Off the terrace, over the roundabout, around the side of the cathedral to the
    // square in front: Đức Mẹ Hòa Bình, the netted towers behind
    const p0 = S.clone().addScaledVector(axisDir, wide ? 44 : 30).addScaledVector(perpDir, wide ? -16 : -10).setY(1.5);
    const p1 = S.clone().addScaledVector(axisDir, wide ? 40 : 26).addScaledVector(perpDir, wide ? -13 : -7).setY(1.7);
    const look1 = S.clone().addScaledVector(axisDir, -30).addScaledVector(perpDir, wide ? -9 : 0).setY(wide ? 24 : 29);
    tl.fromTo(lens, { zoom: wide ? 1.6 : 2.5 }, { zoom: 1, duration: 1.3, ease: "sine.inOut", immediateRender: false }, 25.8);
    flight(tl, [
      [25.8, R(-0.2, 1.55, -7.3), C26],
      [26.9, R(0, 12, -40), C26, "sine.in"],
      [27.9, C.clone().addScaledVector(perpDir, -78).setY(34), C.clone().setY(36)],
      [28.8, p0.clone().setY(6), S.clone().setY(14).addScaledVector(axisDir, -20)],
      [29.6, p1, look1, "sine.out"],
    ]);
    cue(27.2, "after");
    tl.call(() => {
      Object.assign(state, { drift: 0, orbitR: wide ? 40 : 26, orbitP: wide ? -13 : -7, lookP: wide ? -9 : 0, lookY: wide ? 24 : 29, endDrift: true });
    }, null, 29.6);
    tl.to({}, { duration: 0.01 }, 30.0);
    return tl;
  }

  return {
    film,
    idle(on) { state.idle = on; },
    stats: () => {
      const s = frameTimes.slice().sort((x, y) => x - y);
      return { median: s[s.length >> 1], p90: s[Math.floor(s.length * 0.9)], leds: cath.count };
    },
  };
}

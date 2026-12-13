// The 3D world of the invitation. One Three.js scene, real places where they matter:
//   - Hoàng Hoa Thám, the hẻm and em's mini apartment block (generic, far away at A)
//   - District 1 from OpenStreetMap: Nhà thờ Đức Bà (2026 LED nets), Diamond Plaza, the roads
//   - Steak Love on floor 5 of Diamond Plaza, its window turned to the cathedral (true bearing)
// GSAP drives the camera and a few values; one render loop draws.
import * as THREE from "../vendor/three.module.min.js";
import { rand } from "./kit.js";
import { buildCity } from "./city.js";
import { buildCathedral, buildStatue } from "./cathedral.js";
import { buildAlley, HX, HOUSE_Z } from "./alley.js";
import { buildSkyline } from "./skyline.js";
import * as Q from "../data/q1.js";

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
  scene.add(sky);

  // ---------- District 1 (real map) ----------
  const city = buildCity({ glow });
  scene.add(city.group);
  const L = city.L;
  const front = L(Q.CATHEDRAL_FRONT), apse = L(Q.CATHEDRAL_APSE);
  const axis = new THREE.Vector2(front[0] - apse[0], front[1] - apse[1]); // toward the facade (SE)
  const length = axis.length();
  const theta = Math.atan2(axis.x, axis.y); // local +z -> facade direction
  const cath = buildCathedral({ glow, length });
  const C = new THREE.Vector3((front[0] + apse[0]) / 2, 0, (front[1] + apse[1]) / 2);
  cath.group.position.copy(C);
  cath.group.rotation.y = theta;
  scene.add(cath.group);
  const statue = buildStatue();
  const [sx, sz] = L(Q.STATUE);
  const S = new THREE.Vector3(sx, 0, sz);
  statue.position.copy(S);
  statue.rotation.y = theta; // she faces the square, away from the cathedral
  scene.add(statue);
  const axisDir = new THREE.Vector3(Math.sin(theta), 0, Math.cos(theta)); // world, toward SE
  const perpDir = new THREE.Vector3(Math.cos(theta), 0, -Math.sin(theta)); // world, the cathedral's local +x

  // ---------- Saigon at city scale (opening aerial) ----------
  const skyline = buildSkyline({ glow });
  scene.add(skyline.group);

  // ---------- Steak Love, floor 5 of Diamond Plaza, window turned to the cathedral ----------
  const [wx, wz] = L(Q.RESTAURANT);
  const W = new THREE.Vector3(wx, 20.2, wz);
  const lookAt = C.clone().setY(0);
  const toC = lookAt.clone().sub(W.clone().setY(0)).normalize();
  const room = new THREE.Group();
  room.rotation.y = Math.atan2(-toC.x, -toC.z); // local -z -> toward the cathedral
  room.position.copy(W).addScaledVector(toC, -6.4); // window wall (local z = -6) sits on the facade
  const candle = {};
  {
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a3a26 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), wood);
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -1;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshLambertMaterial({ color: 0x1a1210 }));
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, 4.6, -1);
    const frameMat = new THREE.MeshLambertMaterial({ color: 0x15161c });
    const wallMat = new THREE.MeshLambertMaterial({ color: 0x3a2a22 });
    for (const [w, h, d, x, y] of [[14, 0.4, 0.2, 0, 0], [14, 1.0, 0.2, 0, 3.6], [2, 3.2, 0.2, -6, 0.4], [2, 3.2, 0.2, 6, 0.4]]) {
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
    room.add(floor, ceil);
    const cloth = new THREE.MeshLambertMaterial({ color: 0xf1ece2 });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.1, 0.06, 28), cloth);
    top.position.set(0, 0.76, -3.2);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.74, 28, 1, true), cloth);
    skirt.position.set(0, 0.38, -3.2);
    room.add(top, skirt);
    const cbody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 10), new THREE.MeshLambertMaterial({ color: 0xf3e9d2 }));
    cbody.position.set(0, 0.9, -3.25);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 8), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
    flame.position.set(0, 1.06, -3.25);
    const fg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffb35c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    fg.scale.set(0.9, 0.9, 1);
    fg.position.set(0, 1.06, -3.25);
    const cl = new THREE.PointLight(0xffa350, 4, 7, 1.6);
    cl.position.set(0, 1.15, -3.25);
    room.add(cbody, flame, fg, cl);
    Object.assign(candle, { light: cl, flame, glow: fg });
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
  }
  scene.add(room);
  room.updateMatrixWorld(true);
  const R = (x, y, z) => room.localToWorld(new THREE.Vector3(x, y, z));

  // ---------- Hoàng Hoa Thám and the hẻm, far from District 1 ----------
  const A = new THREE.Vector3(14000, 0, 14000); // far outside the city, never in the aerial shot
  const alley = buildAlley({ glow });
  alley.group.position.copy(A);
  scene.add(alley.group);
  const scooter = alley.scooter;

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
  const state = { shake: 0.05, endDrift: false, drift: 0, orbitR: 26 };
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
    const f = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 7.3 + 1);
    candle.light.intensity = 4 * f;
    candle.glow.scale.setScalar(0.9 * f);
    candle.flame.scale.y = 0.9 + 0.2 * f;
    if (state.endDrift) { // after the film: keep circling the statue slowly
      state.drift += dt * 0.025;
      const a = state.drift;
      cp.copy(S).addScaledVector(axisDir, state.orbitR * Math.cos(a)).addScaledVector(perpDir, state.orbitR * Math.sin(a) - 7).setY(1.7 + 0.5 * Math.sin(a * 0.7));
      target.copy(S).addScaledVector(axisDir, -30).setY(29);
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

  // ---------- the film ----------
  // Cut to the song: music starts at 69.9 s, the chorus downbeat lands at film 4.0 s; bars ≈ 3.76 s.
  const V = (v) => ({ x: v.x, y: v.y, z: v.z });
  const a = (x, y, z) => A.clone().add(new THREE.Vector3(x, y, z));
  function move(tl, at, dur, from, to, look0, look1, ease = "power2.inOut") {
    tl.fromTo(cp, V(from), { ...V(to), duration: dur, ease, immediateRender: false }, at);
    tl.fromTo(target, V(look0), { ...V(look1), duration: dur, ease, immediateRender: false }, at);
  }
  function cut(tl, at, fade) {
    tl.to(fade, { opacity: 1, duration: 0.25, ease: "power2.in" }, at - 0.25)
      .to(fade, { opacity: 0, duration: 0.45, ease: "power2.out" }, at);
  }
  // opening aerial: from SW of District 1, high, looking NE along the river to Landmark 81
  // passes left of Bitexco (and above it), Vietcombank and the river bend ahead, Landmark 81 on the horizon
  const AERIAL = [new THREE.Vector3(200, 340, 1500), new THREE.Vector3(700, 300, 450), new THREE.Vector3(1500, 170, -800), new THREE.Vector3(2400, 230, -1600)];
  cp.copy(AERIAL[0]);
  target.copy(AERIAL[2]);
  scene.fog.density = 0.00016;
  const rev = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 };
  const applyRev = () => cath.setReveal([rev.a, rev.b, rev.c, rev.d, rev.e, rev.f]);
  // camera spots, worked out from the real geometry
  const dpPodium = L([10.78076, 106.6984]);
  const DP = new THREE.Vector3(dpPodium[0], 0, dpPodium[1]);
  const C26 = C.clone().setY(30);
  const dpView = DP.clone().add(C.clone().sub(DP).setY(0).normalize().multiplyScalar(85)); // across the roundabout

  function film(fade, say) {
    const tl = gsap.timeline({ paused: true });
    const wide = camera.aspect >= 1; // landscape screens frame wider, portrait phones zoom in more
    const cue = (at, id) => tl.call(say, [id], at);
    tl.call(() => {
      state.endDrift = false;
      Object.assign(rev, { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0 });
      applyRev();
      scooter.position.set(-82, 0, 3); // the scooter lives inside the alley group (local coords)
      lens.zoom = 1;
      scooter.rotation.y = -Math.PI / 2;
      alley.house.userData.doorMat.color.set(0x6a3a18);
      alley.house.userData.lamp.intensity = 25;
    }, null, 0);

    // 0.0 Title: Saigon from the air at night, over District 1 toward the river and Landmark 81
    tl.set(scene.fog, { density: 0.00016 }, 0);
    move(tl, 0, 3.6, AERIAL[0], AERIAL[1], AERIAL[2], AERIAL[3], "sine.inOut");
    cue(0.5, "title");
    cue(3.3, "clear");
    // 3.5 Cut down to the street: behind the scooter on Hoàng Hoa Thám (lands on the chorus at 4.0)
    cut(tl, 3.5, fade);
    tl.set(scene.fog, { density: 0.0016 }, 3.5);
    move(tl, 3.5, 0.9, a(-112, 9, 14), a(-93, 3.0, 7), a(-60, 0, 0), a(-70, 1.4, 3), "expo.out");
    cue(4.1, "t18");
    // 4.4 The ride east, traffic all around
    tl.fromTo(scooter.position, { x: -82, y: 0, z: 3 }, { x: HX - 2.5, y: 0, z: 3, duration: 2.7, ease: "power1.inOut", immediateRender: false }, 4.4);
    move(tl, 4.4, 2.7, a(-93, 3.0, 7), a(HX - 13, 3.2, 7.5), a(-70, 1.4, 3), a(HX + 8, 1.4, 1), "power1.inOut");
    cue(5.3, "road");
    // 7.1 Turn left into the hẻm
    tl.to(scooter.rotation, { y: 0, duration: 0.7, ease: "power2.inOut" }, 7.1)
      .to(scooter.position, { x: HX + 0.6, y: 0, z: -9, duration: 0.8, ease: "power1.in" }, 7.1);
    move(tl, 7.1, 0.8, a(HX - 13, 3.2, 7.5), a(HX + 1.4, 2.8, 6), a(HX + 8, 1.4, 1), a(HX, 1.6, -14));
    cue(7.8, "hem");
    // 7.9 Down the hẻm under the wires, stop at the gate; the door opens, warm light
    tl.to(scooter.position, { x: HX + 0.7, y: 0, z: HOUSE_Z + 1, duration: 1.3, ease: "power2.out" }, 7.9);
    move(tl, 7.9, 1.7, a(HX + 1.4, 2.8, 6), a(HX + 1.8, 1.8, HOUSE_Z + 13), a(HX, 1.6, -14), a(HX - 9, 7.5, HOUSE_Z - 1), "power2.out");
    tl.to(alley.house.userData.doorMat.color, { r: 1, g: 0.85, b: 0.55, duration: 0.6 }, 8.9)
      .to(alley.house.userData.lamp, { intensity: 70, duration: 0.6 }, 8.9);

    // 9.8 Diamond Plaza: from the Duy Tân roundabout, rise to floor 5
    cut(tl, 9.8, fade);
    move(tl, 9.8, 1.8, dpView.clone().setY(3), dpView.clone().lerp(DP, 0.3).setY(16), DP.clone().setY(12), DP.clone().setY(24), "power2.out");
    tl.fromTo(city.floor5Mat.color, { r: 0.85, g: 0.54, b: 0.28 }, { r: 1, g: 0.82, b: 0.55, duration: 0.5, yoyo: true, repeat: 1, immediateRender: false }, 11.0);
    cue(10.0, "t19");
    // 11.6 Our table by the window
    cut(tl, 11.6, fade);
    move(tl, 11.6, 1.8, R(0.2, 1.9, 1.2), R(0.9, 1.55, -0.6), R(0, 0.85, -3.2), R(0, 0.85, -3.2), "power2.out");
    cue(11.9, "table");
    // 13.4 Look out of the window: the cathedral switches on, in the real order
    move(tl, 13.4, 2.4, R(0.9, 1.55, -0.6), R(0, 1.6, -5.2), R(0, 0.85, -3.2), C26);
    tl.to(lens, { zoom: wide ? 1.6 : 2.5, duration: 2.6, ease: "power2.inOut" }, 13.6); // a longer lens, as in the photo from the window
    tl.to(rev, { a: 1, duration: 0.6, onUpdate: applyRev }, 14.0)
      .to(rev, { b: 1, duration: 0.8, onUpdate: applyRev }, 14.4)
      .to(rev, { c: 1, duration: 1.4, ease: "power1.inOut", onUpdate: applyRev }, 14.9)
      .to(rev, { d: 1, duration: 1.0, onUpdate: applyRev }, 15.5)
      .to(rev, { e: 1, duration: 0.9, onUpdate: applyRev }, 15.9)
      .to(rev, { f: 1, duration: 0.9, onUpdate: applyRev }, 16.2);
    move(tl, 15.8, 1.4, R(0, 1.6, -5.2), R(0, 1.5, -5.6), C26, C26, "sine.inOut");
    cue(14.0, "window");
    // 17.2 The square in front: Đức Mẹ Hòa Bình, the netted towers behind
    cut(tl, 17.2, fade);
    tl.call(() => { Object.assign(rev, { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 }); applyRev(); lens.zoom = 1; }, null, 17.2);
    // low by the statue, looking up: she stands right of centre, the netted towers rise behind her
    const p0 = S.clone().addScaledVector(axisDir, wide ? 34 : 30).addScaledVector(perpDir, wide ? -16 : -10).setY(1.5);
    const p1 = S.clone().addScaledVector(axisDir, wide ? 30 : 26).addScaledVector(perpDir, wide ? -13 : -7).setY(1.7);
    move(tl, 17.2, 3.3, p0, p1, S.clone().setY(14).addScaledVector(axisDir, -20), S.clone().addScaledVector(axisDir, -30).addScaledVector(perpDir, wide ? -9 : 0).setY(wide ? 28 : 29), "sine.out");
    cue(17.5, "after");
    tl.call(() => { state.drift = 0; state.orbitR = wide ? 30 : 26; state.endDrift = true; }, null, 20.5);
    tl.to({}, { duration: 0.01 }, 20.5);
    return tl;
  }

  return {
    film,
    stats: () => {
      const s = frameTimes.slice().sort((x, y) => x - y);
      return { median: s[s.length >> 1], p90: s[Math.floor(s.length * 0.9)], leds: cath.count };
    },
  };
}

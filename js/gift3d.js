// The present the whole city comes in: a giant red gift box with a green ribbon and bow, built around
// the city at the origin. The film opens it: the lid lifts away, we look down into the box at the
// lit city, the four sides unfold outward and fade, and we are flying over Saigon.
import * as THREE from "../vendor/three.module.min.js";
import { Merger } from "./kit.js";

export const GIFT = { half: 4700, h: 3000, lidH: 380 };

// red paper with a green ribbon band down the middle (u across), a soft sheen, gold edges
function paperTexture(cross) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, "#e2223f");
  bg.addColorStop(1, "#9b0d24");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);
  g.globalAlpha = 0.08;
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 40; i++) g.fillRect(((i * 97) % 512), 0, 3, 512); // faint paper stripes
  g.globalAlpha = 1;
  const band = (x, w) => {
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, "#156c2e");
    gr.addColorStop(0.5, "#2fa652");
    gr.addColorStop(1, "#156c2e");
    g.fillStyle = gr;
    g.fillRect(x, 0, w, 512);
  };
  band(216, 80);
  if (cross) {
    g.save();
    g.translate(512, 0);
    g.rotate(Math.PI / 2);
    band(216, 80);
    g.restore();
  }
  g.strokeStyle = "#ffcf86";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 506, 506);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildGift() {
  const { half, h, lidH } = GIFT;
  const root = new THREE.Group();
  const side = paperTexture(false), top = paperTexture(true);
  const mat = (map) => new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.55, side: THREE.DoubleSide, transparent: true, opacity: 1 });
  const wallMat = mat(side);

  // four sides, each on a hinge at its bottom edge so it can fall outward
  const hinges = [];
  for (let k = 0; k < 4; k++) {
    const turn = new THREE.Group();
    turn.rotation.y = (k * Math.PI) / 2;
    const hinge = new THREE.Group();
    hinge.position.z = half;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, h), wallMat);
    wall.position.y = h / 2;
    hinge.add(wall);
    turn.add(hinge);
    root.add(turn);
    hinges.push(hinge);
  }

  // the lid: a slightly wider box, ribbon across the top, and the bow
  const lid = new THREE.Group();
  lid.position.y = h;
  const lidSide = mat(side), lidTop = mat(top);
  const lidBox = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 160, lidH, half * 2 + 160), [lidSide, lidSide, lidTop, lidSide, lidSide, lidSide]);
  lidBox.position.y = lidH / 2;
  lid.add(lidBox);
  const bowMat = new THREE.MeshLambertMaterial({ color: 0x22994a, emissive: 0x0c4a1e, transparent: true, opacity: 1 });
  const bow = new Merger();
  const loop = new THREE.TorusGeometry(820, 190, 14, 40);
  for (const [ry, sx] of [[0, 1], [0, -1], [Math.PI / 2, 1], [Math.PI / 2, -1]]) {
    // each loop stands on the lid, leaning out from the knot
    const m = new THREE.Matrix4().makeRotationY(ry).multiply(new THREE.Matrix4().makeTranslation(sx * 760, 900, 0)).multiply(new THREE.Matrix4().makeRotationZ(sx * -0.55)).multiply(new THREE.Matrix4().makeScale(1, 1.15, 0.55));
    const g = loop.clone().applyMatrix4(m);
    bow.add(g);
  }
  for (const sx of [-1, 1]) bow.add(new THREE.BoxGeometry(380, 60, 1500), { x: sx * 420, y: 40, z: sx * 900, ry: sx * 0.35 }); // ribbon tails
  bow.add(new THREE.SphereGeometry(330, 20, 14), { y: 250, sy: 0.8 });
  const bowMesh = bow.mesh(bowMat);
  bowMesh.position.y = lidH;
  lid.add(bowMesh);
  root.add(lid);

  const fadeMats = [wallMat];
  const lidMats = [lidSide, lidTop, bowMat];
  return {
    group: root,
    lid,
    hinges,
    set wallsOpacity(v) { fadeMats.forEach((m) => (m.opacity = v)); root.visible = v > 0.001 || lid.visible; },
    get wallsOpacity() { return wallMat.opacity; },
    set lidOpacity(v) { lidMats.forEach((m) => (m.opacity = v)); lid.visible = v > 0.001; },
    get lidOpacity() { return lidSide.opacity; },
  };
}

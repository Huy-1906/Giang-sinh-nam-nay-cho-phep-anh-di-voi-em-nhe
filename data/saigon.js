// Saigon at city scale, for the opening aerial. [lat, lon]; converted with toLocal() from q1.js.
// Positions of the signature towers from their Wikipedia coordinates; heights from Wikipedia.
import { toLocal } from "./q1.js";

export const TOWERS = [
  { name: "Landmark 81", at: [10.7950, 106.7218], h: 461, kind: "landmark81" },
  { name: "Bitexco Financial Tower", at: [10.7716, 106.7044], h: 262, kind: "bitexco" },
  { name: "Vietcombank Tower", at: [10.7766, 106.7052], h: 206, kind: "vietcombank" },
];
// Vinhomes Central Park, the towers around Landmark 81 on the river bend.
export const VINHOMES = { at: [10.7945, 106.7195], r: 260, n: 36, h: [110, 180] };

// Sông Sài Gòn, from Thanh Đa down past Landmark 81, Ba Son, Bạch Đằng wharf, around Thủ Thiêm.
export const RIVER = {
  w: 280,
  pts: [[10.8150, 106.7200], [10.8050, 106.7240], [10.7960, 106.7250], [10.7900, 106.7220], [10.7860, 106.7140],
    [10.7800, 106.7095], [10.7745, 106.7075], [10.7690, 106.7085], [10.7640, 106.7140], [10.7580, 106.7210], [10.7540, 106.7320]],
};
// Cầu Ba Son (Thủ Thiêm 2): one pylon, cable-stayed, from Tôn Đức Thắng to Thủ Thiêm.
export const BRIDGE = { a: [10.7868, 106.7082], b: [10.7832, 106.7158], pylonH: 113 };

const riverXZ = RIVER.pts.map(toLocal);
// Distance from (x, z) to the river centreline, in metres.
export function riverDist(x, z) {
  let best = Infinity;
  for (let i = 0; i < riverXZ.length - 1; i++) {
    const [x0, z0] = riverXZ[i], [x1, z1] = riverXZ[i + 1];
    const dx = x1 - x0, dz = z1 - z0, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / l2));
    best = Math.min(best, Math.hypot(x - x0 - dx * t, z - z0 - dz * t));
  }
  return best;
}
export const onRiver = (x, z, pad = 30) => riverDist(x, z) < RIVER.w / 2 + pad;

// Download OpenStreetMap data (buildings, roads, parks) for the film's two places.
// Run once: node tools/osm-fetch.js   -> writes tools/osm/q1.json and tools/osm/hht.json
// Data © OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright
const fs = require("fs"), path = require("path");
const AREAS = {
  // Nhà thờ Đức Bà, Bưu điện, Diamond Plaza (Q1)
  q1: [10.7765, 106.6955, 10.7835, 106.7030],
  // a stretch of Hoàng Hoa Thám, Bình Thạnh (generic, not the house)
  hht: [10.8005, 106.6935, 10.8065, 106.7000],
};
const out = path.join(__dirname, "osm");
fs.mkdirSync(out, { recursive: true });
(async () => {
  for (const [name, [s, w, n, e]] of Object.entries(AREAS)) {
    const bb = `${s},${w},${n},${e}`;
    const q = `[out:json][timeout:90];(way["building"](${bb});way["highway"](${bb});way["leisure"="park"](${bb});way["landuse"="grass"](${bb}););out geom tags;`;
    const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: new URLSearchParams({ data: q }) });
    if (!r.ok) { console.log(name, "HTTP", r.status); continue; }
    const j = await r.json();
    fs.writeFileSync(path.join(out, name + ".json"), JSON.stringify(j));
    console.log(name, j.elements.length, "elements");
  }
})();

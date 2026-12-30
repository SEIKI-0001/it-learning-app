// node scripts/explain3d/build-network.mjs — 教材用の機器。寸法はmm、正面は +Z。
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import sharp from "sharp";
import { writeModel } from "./write-model.mjs";

const finishes = {
  Shell: ["#ffffff", 0.46, 0.38],
  Panel: ["#ffffff", 0.21, 0.43],
  Plastic: ["#dce1e6", 0.05, 0.4],
  Trim: ["#455466", 0.65, 0.33],
  Rubber: ["#202835", 0.04, 0.52],
  Slots: ["#0a111c", 0.08, 0.71],
  Shield: ["#c3cbd0", 0.78, 0.28],
  Socket: ["#151923", 0.07, 0.58],
  Pins: ["#ffc564", 0.82, 0.24],
  Signal: ["#3efcab", 0.04, 0.2],
  DarkLens: ["#14423e", 0.16, 0.22],
  Antenna: ["#fafafa", 0.08, 0.38],
  Accent: ["#25c9ca", 0.29, 0.3],
};
for (const ap of [false, true]) {
  const groups = new Map();
  function put(name, g, x, y, z) {
    if (g.index) g = g.toNonIndexed();
    g.translate(x, y, z);
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(g);
  }
  function box(name, x, y, z, w, h, d, r = 0) {
    put(name, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), x, y, z);
  }
  function pin(name, x, y, z, r, h, front = false) {
    const g = new T.CylinderGeometry(r, r, h, 20);
    put(name, front ? g.rotateX(Math.PI / 2) : g, x, y, z);
  }
  const w = ap ? 120 : 160,
    d = ap ? 62 : 88,
    f = d / 2;
  const ports = ap ? [33] : Array.from({ length: 8 }, (_, i) => -53 + i * 17);
  const ink = ap ? "#355165" : "#dbe5ee";
  const art = [];
  function label(x, z, size, str, color = ink) {
    art.push(
      `<text text-anchor="middle" x="${x}" y="${z}" font-size="${size}" fill="${color}" font-family="sans-serif" font-weight="bold">${str}</text>`,
    );
  }
  // The front face occupies the strip below the top in the same atlas.
  art.push(`<rect width="${w}" height="${d}" fill="${ap ? "#f2f5f8" : "#304358"}"/><rect y="${d}" width="${w}" height="32" fill="#192739"/>`);
  box("Shell", 0, 0, -4, w, 28, d - 8, ap ? 5 : 1.4);
  box(ap ? "Plastic" : "Trim", 0, 11.9, f - 5, w - 0.4, 4.2, 10, 0.9);
  box(ap ? "Plastic" : "Trim", 0, -12, f - 5, w - 0.4, 4, 10, 0.9);
  box("Panel", 0, 0, f - 6, w - 1, 20, 5, 1);
  box("Rubber", 0, -10.2, -3, w + 0.08, 0.7, d - 10, 0.2);
  for (const side of [-1, 1]) {
    for (const z of [-f + 12, f - 12]) pin("Rubber", side * (w / 2 - 13), -15, z, 5, 2.2);
    for (let i = 0; i < 14; i++) box("Slots", (side * w) / 2, 1, -22 + i * 2.55, 0.18, 10, 1.35, 0.08);
    if (ap) {
      const x = side * 49;
      pin("Trim", x, 15, -20, 5, 5);
      pin("Shield", x, 18, -20, 4.4, 2);
      pin("Antenna", x, 24, -20, 4.2, 11);
      box("Antenna", x, 51, -20, 9, 52, 6.5, 2.9);
      box("Accent", x, 31, -20, 9.1, 1, 6.6, 0.48);
    } else {
      for (const z of [-31, 22]) {
        pin("Trim", side * 71, 14, z, 2.1, 0.22);
        for (const a of [0, 1]) box("Slots", side * 71, 14.13, z, a ? 2.4 : 0.5, 0.08, a ? 0.5 : 2.4);
      }
    }
  }
  label(w / 2, d * 0.46, ap ? 5 : 6, ap ? "Wi-Fi  6" : "GIGABIT   /   08");
  label(w / 2, d * 0.46 + 6, 2.6, ap ? "WIRELESS   ACCESS   POINT" : "ETHERNET   SWITCH", ap ? "#428493" : "#76dfd5");
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < (ap ? 23 : 40); i++) box("Slots", (i - (ap ? 11 : 19.5)) * 3, 14, -f + 6 + j * 3, 1.6, 0.12, 1.35);
  const status = ap ? [-45, -25, -5] : [-71];
  status.forEach((x, i) => {
    pin("Trim", x, 1, f - 3.45, 1.85, 0.5, true);
    pin(i === 2 ? "DarkLens" : "Signal", x, 1, f - 3.1, 1.25, 0.52, true);
    label(x + w / 2, d + 20, 2.3, ["PWR", "WLAN", "LAN"][i], "#c3d6e3");
  });
  ports.forEach((x, i) => {
    label(x + w / 2, d + 10.1, 2.6, ap ? "LAN" : String(i + 1), "white");
    // Open jack, sprung contacts, recessed latch and two status lenses.
    box("Socket", x, -1.8, f - 3.35, 15.8, 13, 0.5);
    for (const s of [-1, 1]) {
      box("Shield", x + s * 7.5, -1.8, f - 1.5, 1, 13, 4, 0.16);
      box("Socket", x + s * 5, -6.35, f - 1.5, 5, 3.5, 3.8);
      box("Shield", x + s * 5, -6.8, f + 0.36, 4.9, 2.65, 0.36, 0.12);
      box("Trim",x+s*5,-6.8,f+.55,2.3,.39,.13);
      box("DarkLens", x + s * 5.55, 3.65, f + 0.6, 2.55, 1.5, 0.55, 0.18);
    }
    box("Shield", x, 4, f - 1.45, 15.6, 1.4, 4, 0.15);
    box("Shield", x, -8, f - 1.45, 15.6, 0.8, 4, 0.12);
    for (let k = 0; k < 8; k++) put("Pins", new RoundedBoxGeometry(0.46, 3.9, 0.49, 1, 0.09).rotateX(0.54), x + (k - 3.5) * 1.05, 1.72, f - 1.35);
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 12}" height="${(d + 32) * 12}" viewBox="0 0 ${w} ${d + 32}">${art.join("")}</svg>`;
  const png = await sharp(Buffer.from(svg)).png({ palette: true }).toBuffer();
  writeModel("public/models/" + (ap ? "wifi-access-point" : "lan-switch") + ".glb", groups, finishes, png, (name, g) => {
    if (name !== "Panel" && name !== "Shell") return false;
    const { uv, position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const front = name === "Panel";
      const printed = front ? n.getZ(i) > 0.9 : n.getY(i) > 0.9;
      uv.setXY(
        i,
        printed ? p.getX(i) / w + 0.5 : 0.02,
        ((front ? d + 16 : 0) + (printed ? (front ? -p.getY(i) : p.getZ(i) + f) : 2)) / (d + 32),
      );
    }
    return true;
  });
}

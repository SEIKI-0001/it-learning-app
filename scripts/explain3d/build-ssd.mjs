// node scripts/explain3d/build-ssd.mjs — 無銘 M.2 2280 の教材用模型。設計は mm、GLB は m。
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

// 基板の銅箔パターン・シルク・部品下の接触影。個別の線やビアを描画コールにしない。
const chips = [
  ["Controller", -18, 13, 13, "CTRL", "PCIe   NVMe"],
  ["NAND", 2, 15, 17, "NAND", "FLASH    A"],
  ["NAND", 20, 15, 17, "NAND", "FLASH    B"],
];
const art = ['<rect x="-40" y="-11" width="80" height="22" fill="#0a524a"/>'];
function rect(x, z, w, h, color, r = 0) {
  art.push(`<rect x="${x - w / 2}" y="${z - h / 2}" width="${w}" height="${h}" rx="${r}" fill="${color}"/>`);
}
function ink(x, z, size, str, color = "#dde5da") {
  art.push(`<text x="${x}" y="${z}" fill="${color}" font-size="${size}" font-family="monospace" font-weight="bold">${str}</text>`);
}
for (let i = 0; i < 52; i++) {
  const y = i * 0.38 - 9.69,
    dy = (i % 13) * 0.11 - 1.4;
  art.push(
    `<path fill="none" stroke="${i % 4 ? "#176757" : "#083f3c"}" stroke-width=".12" d="M-36 ${y} h${8 + dy} l3 ${-y * 0.35} H-15 l3 ${y * 0.35} h${3 + dy} l1 1 H15 l2 -1 H32"/>`,
  );
}
for (const sign of [-1, 1]) {
  rect(0, sign * 10.77, 79, 0.09, "#81a899");
  for (let i = 0; i < 49; i++) {
    const x = -34 + i * 1.43,
      z = sign * (i % 3 ? 9.04 : 9.37);
    art.push(`<circle cx="${x}" cy="${z}" r=".19" fill="#ac9158"/><circle cx="${x}" cy="${z}" r=".108" fill="#072e29"/>`);
  }
}
// Multiple translucent rings approximate the soft occlusion around tiny packages.
function contact(x, z, w, d, radius) {
  for (let i = 6; i > 0; i--) {
    const r = (radius * i) / 6;
    art.push(
      `<rect x="${x - w / 2 - r}" y="${z - d / 2 - r}" width="${w + 2 * r}" height="${d + 2 * r}" rx="${r}" fill="#01070c" opacity="${0.18 - i * 0.021}"/>`,
    );
  }
}
for (const [, x, w, h, label, sub] of chips) {
  contact(x, 0, w, h, 1.1);
  rect(x, 0, w + 0.8, h + 0.8, "#baceb6", 0.3);
  rect(x, 0, w + 0.53, h + 0.53, "#042625", 0.22);
  rect(x, 0, w, h, "#232730", 0.16);
  ink(x - w * 0.38, -0.65, 3.1, label, "#c0c6c8");
  ink(x - w * 0.38, 1.2, 1.04, sub, "#9ba1a4");
  ink(x - w * 0.38, h * 0.35, 0.81, "M2  08   362A", "#848b94");
  art.push(`<circle cx="${x - w / 2 + 0.95}" cy="${-h / 2 + 1}" r=".32" fill="#101419"/>`);
}
ink(-24, 8.15, 0.97, "M.2    2280    /    NVMe");
ink(-34, -8, 0.85, "J1");
ink(29, -7, 0.83, "REV  1.0");
for (let i = 0; i < 28; i++) rect(32.1, 4 + i * 0.17, 4, i % 3 ? 0.065 : 0.14, "#dbddd4");
for (let i = 0; i < 6; i++) ink(-33 + i * 3.6, -9.81, 0.64, "C" + (32 + i));
// 定材質ごとに頂点を共有し、選択対象だけを独立したメッシュにする。
const groups = new Map();
function add(name, g, x, y, z) {
  if (g.index) g = g.toNonIndexed();
  g.translate(x, y, z);
  if (!groups.has(name)) groups.set(name, []);
  groups.get(name).push(g);
}
function box(name, x, y, z, w, h, d, r = 0) {
  add(name, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), x, y, z);
}
const outline = new T.Shape();
outline.moveTo(-40, -10.6);
for (const [x, y] of [
  [-39.6, -11],
  [39.6, -11],
  [40, -10.6],
  [40, -1.8],
])
  outline.lineTo(x, y);
outline.absarc(40, 0, 1.8, -Math.PI / 2, -Math.PI * 1.5, true);
for (const [x, y] of [
  [40, 10.6],
  [39.6, 11],
  [-39.6, 11],
  [-40, 10.6],
  [-40, 7],
  [-36, 7],
  [-36, 5.8],
  [-40, 5.8],
])
  outline.lineTo(x, y);
outline.closePath();
const board = new T.ExtrudeGeometry(outline, { depth: 0.74, bevelSegments: 1, bevelThickness: 0.03, bevelSize: 0.03 });
add("Board", board.rotateX(-Math.PI / 2), 0, -0.37, 0);
for (const [type, x, w, h] of chips) {
  box("Substrate", x, 0.56, 0, w - 0.12, 0.18, h - 0.12);
  box(type, x, 1.19, 0, w, 1.09, h, 0.16);
}
for (let i = 0; i < 39; i++) {
  const z = -9.75 + i * 0.5;
  if (z >= -7 && z <= -5.8) continue;
  for (const sign of [-1, 1]) box("Gold", -38, sign * 0.422, z, 3.86, 0.047, 0.34);
}
for (const x of [-33, -30.7, -28.4, -8.45, 30, 32.5]) {
  for (let i = 0; i < 8; i++) {
    const z = -5.95 + i * 1.7;
    if (x > 29 && z > 3) continue;
    contact(x, z, 1.55, 0.76, 0.36);
    box(i % 3 ? "Ceramic" : "Resistor", x, 0.74, z, 1.05, 0.61, 0.7);
    for (const sign of [-1, 1]) box("Tin", x + 0.633 * sign, 0.74, z, 0.27, 0.66, 0.74);
  }
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 16; i++) {
    const x = -7.7 + i * 2.32,
      z = 9.93 * side;
    contact(x, z, 1.22, 0.54, 0.24);
    box("Resistor", x, 0.62, z, 0.76, 0.39, 0.51);
    for (const sign of [-1, 1]) box("Tin", x + 0.48 * sign, 0.62, z, 0.22, 0.42, 0.53);
  }
}
for (let i = 0; i < 6; i++) add("Gold", new T.CylinderGeometry(0.44, 0.44, 0.05, 16), 34.8, 0.425, -5 + i * 2);
add("Gold", new T.RingGeometry(1.79, 3.35, 48, 1, Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), 40, 0.414, 0);
const head = [
  [0, 0.42],
  [2.17, 0.42],
  [2.28, 0.54],
  [2.28, 0.88],
  [2.13, 1.12],
  [1.86, 1.25],
  [1.75, 1.25],
  [0, 1.25],
];
add(
  "Steel",
  new T.LatheGeometry(
    head.map(([r, y]) => new T.Vector2(r, y)),
    48,
  ),
  40,
  0,
  0,
);
for (let i = 0; i < 2; i++) box("Resistor", 40, 1.26, 0, i ? 0.47 : 2.63, 0.026, i ? 2.63 : 0.47);
const finishes = {
  Board: ["#ffffff", 0.37, 0.36],
  Controller: ["#ffffff", 0.09, 0.44],
  NAND: ["#ffffff", 0.09, 0.47],
  Substrate: ["#101c22", 0.27, 0.55],
  Tin: ["#c3c6c5", 0.8, 0.28],
  Steel: ["#b1b6be", 0.85, 0.32],
  Ceramic: ["#a3784c", 0.16, 0.49],
  Resistor: ["#171a20", 0.05, 0.57],
  Gold: ["#ffc053", 0.83, 0.26],
};

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="704" viewBox="-40 -11 80 22">' + art.join("") + "</svg>";
const png = await sharp(Buffer.from(svg)).png({ palette: true, colours: 128 }).toBuffer();

// Single embedded atlas, shared by all marked surfaces. glTF 2.0 binary layout.
const doc = {
  asset: { version: "2.0" },
  scene: 0,
  scenes: [{ nodes: [] }],
  nodes: [],
  meshes: [],
  materials: [],
  accessors: [],
  bufferViews: [],
  textures: [{ source: 0 }],
};
const chunks = [];
let length = 0;
function append(bytes) {
  const index = doc.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length }) - 1;
  const padding = (4 - (bytes.length % 4)) % 4;
  chunks.push(bytes, Buffer.alloc(padding));
  length += bytes.length + padding;
  return index;
}
function accessor(attr, type, extra = {}) {
  const bufferView = append(Buffer.from(attr.array.buffer, attr.array.byteOffset, attr.array.byteLength));
  return doc.accessors.push({ bufferView, componentType: type === "SCALAR" ? 5123 : 5126, count: attr.count, type, ...extra }) - 1;
}
doc.images = [{ bufferView: append(png), mimeType: "image/png" }];
for (const [name, items] of groups) {
  const [color, metallicFactor, roughnessFactor] = finishes[name];
  const mat = { baseColorFactor: [...new T.Color(color).toArray(), 1], metallicFactor, roughnessFactor };
  const g = mergeGeometries(items);
  const { position, uv, normal } = g.attributes;
  if (color === "#ffffff") {
    mat.baseColorTexture = { index: 0 };
    for (let i = 0; i < position.count; i++) {
      const top = normal.getY(i) > 0.45;
      uv.setXY(i, top ? (position.getX(i) + 40) / 80 : 0.01, top ? (position.getZ(i) + 11) / 22 : 0.01);
      if (!top && name !== "Board") uv.setXY(i, 0.28, 0.31);
    }
  } else g.deleteAttribute("uv");
  const mesh = mergeVertices(g, 0.00001);
  mesh.scale(0.001, 0.001, 0.001);
  mesh.computeBoundingBox();
  const bounds = mesh.boundingBox;
  const attrs = {
    POSITION: accessor(mesh.attributes.position, "VEC3", { min: bounds.min.toArray(), max: bounds.max.toArray() }),
    NORMAL: accessor(mesh.attributes.normal, "VEC3"),
  };
  if (mesh.attributes.uv) attrs.TEXCOORD_0 = accessor(mesh.attributes.uv, "VEC2");
  if (!(mesh.index.array instanceof Uint16Array)) throw Error(name);
  const material = doc.materials.push({ name, pbrMetallicRoughness: mat }) - 1;
  const id = doc.nodes.length;
  doc.meshes.push({ name, primitives: [{ material, attributes: attrs, indices: accessor(mesh.index, "SCALAR") }] });
  doc.nodes.push({ name, mesh: id });
  doc.scenes[0].nodes.push(id);
}
doc.buffers = [{ byteLength: length }];
const json = Buffer.from(JSON.stringify(doc));
const padded = Buffer.alloc((json.length + 3) & ~3, 32);
json.copy(padded);
const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
writeFileSync(
  "public/models/m2-2280.glb",
  Buffer.concat([words(0x46546c67, 2, 28 + padded.length + length, padded.length, 0x4e4f534a), padded, words(length, 0x004e4942), ...chunks]),
);

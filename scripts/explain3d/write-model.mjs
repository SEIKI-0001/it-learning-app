import { writeFileSync } from "node:fs";

import * as T from "three";

import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";

export function writeModel(file, groups, finishes, png, mapUV) {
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
    if (mapUV(name, g)) mat.baseColorTexture = { index: 0 };
    else g.deleteAttribute("uv");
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
    file,
    Buffer.concat([words(0x46546c67, 2, 28 + padded.length + length, padded.length, 0x4e4f534a), padded, words(length, 0x004e4942), ...chunks]),
  );
}

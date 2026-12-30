// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it.each([
  ["lan-switch", 8, 160],
  ["wifi-access-point", 1, 120],
] as const)("%s は教材のポート数・接点数と部品選択に必要な形状を保つ", (file, ports, width) => {
  const bytes = readFileSync(`public/models/${file}.glb`);
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString("utf8", 20, end));
  expect(doc.buffers[0].byteLength).toBe(bytes.length - end - 8);
  const names = doc.nodes.map((n: { name: string }) => n.name);
  expect(names).toEqual(expect.arrayContaining(["Shield", "Socket", "Pins", "Signal", "DarkLens"]));
  expect(names.includes("Antenna")).toBe(file === "wifi-access-point");
  expect(doc.meshes.length).toBeLessThanOrEqual(14);
  const positions = (name: string) => {
    const mesh = doc.meshes[doc.nodes[names.indexOf(name)].mesh];
    return doc.accessors[mesh.primitives[0].attributes.POSITION];
  };
  const shell = positions("Shell");
  expect((shell.max[0] - shell.min[0]) * 1000).toBeCloseTo(width);
  const pins = positions("Pins");
  const start = end + 8 + doc.bufferViews[pins.bufferView].byteOffset;
  const xs = Array.from({ length: pins.count }, (_, i) => bytes.readFloatLE(start + i * 12) * 1000).sort((a, b) => a - b);
  // 接点の間隔は約1mm、ポート間は約10mm。頂点数が変わっても数えられる。
  expect(xs.filter((x, i) => !i || x - xs[i - 1] > 0.5)).toHaveLength(ports * 8);
  expect(xs.filter((x, i) => !i || x - xs[i - 1] > 4)).toHaveLength(ports);
});

it.each(["office", "cafe"])("%s の家具は外部取得不要で画像を内包する", (room) => {
  const bytes = readFileSync(`public/models/${room}-props.glb`);
  const end = 20 + bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.toString("utf8", 20, end));
  expect(bytes.readUInt32LE(8)).toBe(bytes.length);
  expect(doc.asset.copyright).toContain("Poly Haven");
  expect(doc.buffers).toHaveLength(1);
  expect(doc.buffers[0].uri).toBeUndefined();
  expect(doc.buffers[0].byteLength).toBe(bytes.length - end - 8);
  expect(doc.images.length).toBeGreaterThan(0);
  for (const image of doc.images) {
    expect(image.uri).toBeUndefined();
    const view = doc.bufferViews[image.bufferView];
    expect(view.byteOffset + view.byteLength).toBeLessThanOrEqual(doc.buffers[0].byteLength);
    expect(bytes.readUInt16BE(end + 8 + view.byteOffset)).toBe(image.mimeType === "image/png" ? 0x8950 : 0xffd8);
  }
});

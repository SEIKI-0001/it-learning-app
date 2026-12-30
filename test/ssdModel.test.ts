// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("教材のM.2 2280は実寸で、拡大時に両種のチップを選択できる", () => {
  const file = readFileSync("public/models/m2-2280.glb");
  expect(file.toString("ascii", 0, 4)).toBe("glTF");
  expect(file.readUInt32LE(8)).toBe(file.length);
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.toString("utf8", 20, end));
  expect(doc.buffers[0].byteLength).toBe(file.length - end - 8);
  const names = doc.nodes.map((node: { name: string }) => node.name);
  expect(names).toEqual(expect.arrayContaining(["Board", "Controller", "NAND", "Gold"]));
  expect(doc.meshes.length).toBeLessThanOrEqual(10);
  const board = doc.meshes[doc.nodes[names.indexOf("Board")].mesh];
  const { min, max } = doc.accessors[board.primitives[0].attributes.POSITION];
  expect(max[0] - min[0]).toBeCloseTo(0.08, 3);
  expect(max[2] - min[2]).toBeCloseTo(0.022, 3);
  expect(doc.images[0].bufferView).toBeDefined();
});

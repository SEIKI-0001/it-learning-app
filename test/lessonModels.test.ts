// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

type Node = { name: string; mesh: number; translation: number[] };
type Primitive = { material: number; attributes: Record<string, number> };

it.each([
  ["iot-home", "Part_Louver", [-0.5, 0.1075, -0.142], "LED_Sensor", "Scr_Phone"],
  ["mobile-street", "Part_Tower", [-0.22, 0.3861, -0.26776], "LED_Tower", "Scr_Laptop"],
  ["cyber-office", "Part_Web", [0.3, 0.14217, -0.33813], "LED_DB", "Scr_User"],
  ["ebiz-town", "Part_Truck", [-0.695, 0.036, -0.1589], "Part_Car", "Scr_SignA"],
] as const)("%s は可動部の原点と人物のテクスチャ座標を維持する", (file, part, pivot, signal, screen) => {
  const data = readFileSync(`public/models/${file}.glb`);
  const end = 20 + data.readUInt32LE(12);
  const doc = JSON.parse(data.toString("utf8", 20, end));
  expect(doc.buffers[0].byteLength).toBe(data.length - end - 8);
  const nodes = new Map<string, Node>(doc.nodes.map((n: Node) => [n.name, n]));
  expect(nodes.has(signal)).toBe(true);
  expect(nodes.has(screen)).toBe(true);
  pivot.forEach((v, i) => expect(nodes.get(part)?.translation[i]).toBeCloseTo(v, 4));
  const surfaces: Primitive[] = doc.meshes[nodes.get("Static")!.mesh].primitives;
  for (const id of [4, 5, 6, 11]) {
    const surface = surfaces.find((p) => doc.materials[p.material].name === `StudioSurface${id}`);
    expect(surface?.attributes).toMatchObject({ TEXCOORD_0: expect.any(Number), COLOR_0: expect.any(Number) });
  }
});

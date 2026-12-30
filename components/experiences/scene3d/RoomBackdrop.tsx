import * as THREE from "three";

// 画角を変えても模型の外側にだけ映る、上方の窓光と床のグラデーション。
function studioLight() {
  const width = 160;
  const height = 96;
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const v = y / height;
      const daylight = Math.exp(-3 * (u - 0.28) ** 2 - 6 * (v - 1) ** 2);
      const light = daylight * 0.7 + v * 0.3;
      data.set([18 + 54 * light, 30 + 66 * light, 44 + 72 * light, 255], 4 * (y * width + x));
    }
  }
  return data;
}

const pixels = studioLight();

export function RoomBackdrop() {
  return (
    <dataTexture
      attach="background"
      args={[pixels, 160, 96]}
      colorSpace={THREE.SRGBColorSpace}
      minFilter={THREE.LinearFilter}
      magFilter={THREE.LinearFilter}
      needsUpdate
    />
  );
}

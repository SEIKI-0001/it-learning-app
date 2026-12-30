"use client";
import * as THREE from "three";
import { cloneDevice, DeviceInspector, type DeviceViews } from "./DeviceInspector";

const jack = ["Pins", "Shield", "Socket"];
export const devices = {
  switch: {
    url: "/models/lan-switch.glb",
    button: "スイッチ",
    name: "L2スイッチ",
    category: "有線LAN　/　8ポート",
    views: {
      overview: {
        label: "全体",
        x: 0,
        width: 213,
        y: -6,
        height: 104,
        elevation: 0.32,
        angle: 0.24,
        text: "同じLAN内の機器をつなぎます。宛先のMACアドレスを学習済みなら、対応するポートだけに転送します。",
      },
      jack: {
        label: "LANポート",
        parts: jack,
        x: -36,
        y: -1,
        z: 43,
        width: 44,
        height: 28,
        elevation: 0.13,
        angle: -0.12,
        text: "1つの差し込み口が1ポートです。LANケーブルを挿すと、奥の金色の接点がプラグの端子に触れます。",
      },
      lens: {
        label: "ランプ",
        parts: ["DarkLens", "Signal"],
        x: -55,
        y: 2,
        z: 43,
        width: 54,
        height: 28,
        elevation: 0.08,
        angle: -0.16,
        text: "PWRは電源、各ポートの小さなランプは接続や通信の状態を示します。この模型はケーブルを抜いているので、PWRだけが点灯しています。",
      },
    },
  },
  ap: {
    url: "/models/wifi-access-point.glb",
    button: "AP",
    name: "アクセスポイント",
    category: "無線LAN　/　Wi-Fi",
    views: {
      overview: {
        label: "全体",
        x: 0,
        y: 22,
        width: 157,
        height: 130,
        elevation: 0.31,
        angle: -0.28,
        text: "アクセスポイント（AP）は、スマホなどの無線端末と有線LANの間でデータを中継します。",
      },
      Antenna: {
        label: "アンテナ",
        parts: ["Accent"],
        x: -49,
        y: 42,
        z: -20,
        width: 66,
        height: 87,
        elevation: 0.15,
        angle: -0.36,
        text: "アンテナで端末と電波をやり取りします。端末は電波で届くネットワーク名（SSID）を一覧に表示します。",
      },
      jack: {
        label: "LANポート",
        parts: jack,
        x: 33,
        y: 0,
        z: 30,
        width: 43,
        height: 28,
        elevation: 0.13,
        angle: 0.15,
        text: "ここからLANケーブルでスイッチなどにつなぎます。無線端末から届いたデータは、この先の有線LANへ進みます。",
      },
    },
  },
} satisfies Record<string, { url: string; button: string; name: string; category: string; views: DeviceViews }>;

// 既存の机・棚と同じ縮尺にして、点灯制御を新しいランプに引き継ぐ。
export function installDevice(scene: THREE.Group, nodes: Record<string, THREE.Object3D>, part: "AP" | "Switch") {
  const old = nodes["Part_" + part];
  const device = cloneDevice(scene);
  const scale = part === "AP" ? 0.5 : 0.6;
  device.scale.setScalar(scale);
  new THREE.Box3().setFromObject(old).getCenter(device.position);
  if (part === "AP") device.position.y = 0.17;
  old.parent!.add(device);
  old.removeFromParent();
  nodes["LED_" + part].removeFromParent();
  nodes["Part_" + part] = device;
  nodes["LED_" + part] = device.getObjectByName("Signal")!;
  const mats: THREE.MeshStandardMaterial[] = [];
  for (const mesh of device.children) if (mesh instanceof THREE.Mesh && mesh.name !== "Signal") mats.push(mesh.material);
  return mats;
}

export function NetworkInspector({ kind, onInspect }: { kind: keyof typeof devices; onInspect?: (active: boolean) => void }) {
  return <DeviceInspector {...devices[kind]} onInspect={onInspect} />;
}

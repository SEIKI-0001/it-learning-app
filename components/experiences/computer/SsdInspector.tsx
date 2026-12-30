"use client";
import { DeviceInspector, type DeviceViews } from "../scene3d/DeviceInspector";

export const SSD_URL = "/models/m2-2280.glb";
const views: DeviceViews = {
  overview: { label: "全体", x: 0, width: 97, text: "基板の端にある金色の端子を通して、パソコンとデータをやり取りします。" },
  Controller: {
    label: "コントローラー",
    x: -18,
    width: 32,
    text: "「CTRL」のチップが、パソコンからの指示を受け取り、データの読み書きを管理します。",
  },
  NAND: { label: "NAND", x: 11, width: 46, text: "「NAND」のチップがデータの保存先です。電源を切っても、保存した文書はここに残ります。" },
};

export function SsdInspector({ onInspect }: { onInspect?: (active: boolean) => void }) {
  return <DeviceInspector url={SSD_URL} name="M.2 SSD" button="SSD" category="ストレージ　/　補助記憶装置" views={views} onInspect={onInspect} />;
}

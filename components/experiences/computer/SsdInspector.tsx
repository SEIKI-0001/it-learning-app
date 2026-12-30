"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import styles from "./computer3d.module.css";

export const SSD_URL = "/models/m2-2280.glb";

export const ENV_URL = "/models/desk-pc-env.webp";

/** 部屋のパノラマを映り込み（scene.environment）に使う */
export function RoomEnvironment() {
  const env = useTexture(ENV_URL, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
  });
  return <primitive object={env} attach="environment" />;
}

const views = {
  overview: { label: "全体", x: 0, width: 97, text: "基板の端にある金色の端子を通して、パソコンとデータをやり取りします。" },
  Controller: {
    label: "コントローラー",
    x: -18,
    width: 32,
    text: "「CTRL」のチップが、パソコンからの指示を受け取り、データの読み書きを管理します。",
  },
  NAND: { label: "NAND", x: 11, width: 46, text: "「NAND」のチップがデータの保存先です。電源を切っても、保存した文書はここに残ります。" },
};
type View = keyof typeof views;

// 通常表示と拡大表示で形状とテクスチャを共有。発光は各表示に閉じ込める。
export function cloneSsd(scene: THREE.Group) {
  const copy = scene.clone(true);
  copy.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.material = object.material.clone();
      if (object.material.map) object.material.map.anisotropy = 8;
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return copy;
}

function Detail({ view, revision, select }: { view: View; revision: number; select: (v: View) => void }) {
  const { scene } = useGLTF(SSD_URL);

  const model = useMemo(() => cloneSsd(scene), [scene]);
  useEffect(
    () => () => {
      for (const child of model.children) if (child instanceof THREE.Mesh) child.material.dispose();
    },
    [model],
  );
  const { camera, size, invalidate } = useThree();
  const { x, width } = views[view];
  const target = x / 1000;
  const distance = Math.max((width * size.height) / size.width, view === "overview" ? 43 : 29) / (2000 * Math.tan(THREE.MathUtils.degToRad(17)));
  useLayoutEffect(() => {
    camera.position.set(target - distance * 0.125, distance * 0.75, distance * 0.645);
    camera.lookAt(target, 0, 0);
    for (const child of model.children) {
      if (child instanceof THREE.Mesh) child.material.emissive.set(child.name === view ? "#032634" : "#000000");
    }
    invalidate();
  }, [revision, camera, distance, invalidate, model, target, view]);

  return (
    <>
      <RoomEnvironment />
      <primitive
        object={model}
        onClick={(e: { object: THREE.Object3D; delta: number }) => {
          if (e.delta < 4 && (e.object.name === "Controller" || e.object.name === "NAND")) select(e.object.name);
        }}
      />
      <OrbitControls
        key={revision}
        target={[target, 0, 0]}
        enablePan={false}
        minDistance={0.023}
        maxDistance={distance * 1.45}
        minPolarAngle={0.01}
        maxPolarAngle={1.49}
      />
    </>
  );
}

export function SsdInspector({ onInspect }: { onInspect?: (active: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [{ view, revision }, setView] = useState<{ view: View; revision: number }>({ view: "overview", revision: 0 });
  function select(view: View) {
    setView((previous) => ({ view, revision: previous.revision + 1 }));
  }
  return (
    <>
      <button
        type="button"
        className={styles.inspect}
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          select("overview");
          setOpen(true);
          onInspect?.(true);
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path d="m15 15 6 6M6 10h8m-4-4v8" />
        </svg>
        SSDを拡大
      </button>
      <dialog
        ref={dialog}
        onKeyDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => event.stopPropagation()}
        className={styles.viewer}
        aria-label="M.2 SSDの構造"
        onClose={() => {
          setOpen(false);
          onInspect?.(false);
        }}
      >
        <div className={styles.viewerHead}>
          <div>
            <small>ストレージ　/　補助記憶装置</small>
            <h3>M.2 SSD</h3>
          </div>
          <button type="button" onClick={() => dialog.current?.close()}>
            閉じる
          </button>
        </div>
        <div className={styles.viewport}>
          {open && (
            <Canvas
              frameloop="demand"
              dpr={[1, 2]}
              camera={{ fov: 34, near: 0.001, far: 2 }}
              gl={{ antialias: true, alpha: true }}
              shadows="basic"
              onCreated={({ gl, scene }) => {
                scene.environmentIntensity = 0.64;
                gl.toneMapping = THREE.NeutralToneMapping;
              }}
            >
              <hemisphereLight args={["#e2f4ff", "#59616b", 0.8]} />
              <directionalLight
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-camera-left={-0.053}
                shadow-camera-right={0.053}
                shadow-camera-bottom={-0.05}
                shadow-camera-top={0.05}
                shadow-camera-near={0.01}
                shadow-camera-far={1}
                shadow-bias={-0.00002}
                shadow-normalBias={0.000045}
                position={[-0.24, 0.31, 0.15]}
                intensity={2.05}
                color="#fff4df"
              />
              <directionalLight position={[2, 3, -3]} intensity={1.5} color="#d5ebff" />
              <Detail revision={revision} view={view} select={select} />
            </Canvas>
          )}
        </div>
        <p className={styles.hint}>ドラッグで回転 ・ ピンチやホイールで拡大</p>
        <div className={styles.choices}>
          {(Object.keys(views) as View[]).map((k) => (
            <button type="button" key={k} aria-pressed={view === k} onClick={() => select(k)}>
              {views[k].label}
            </button>
          ))}
        </div>
        <p className={styles.description} aria-live="polite">
          {views[view].text}
        </p>
      </dialog>
    </>
  );
}

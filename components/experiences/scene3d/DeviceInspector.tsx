"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF, useTexture } from "@react-three/drei";
import * as THREE from "three";
import styles from "./inspector.module.css";

export const ENV_URL = "/models/desk-pc-env.webp";

/** 部屋のパノラマを映り込み（scene.environment）に使う */
export function RoomEnvironment() {
  const env = useTexture(ENV_URL, (t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
  });
  return <primitive object={env} attach="environment" />;
}

export type DeviceViews = Record<
  string,
  {
    label: string;
    text: string;
    x: number;
    y?: number;
    z?: number;
    width: number;
    height?: number;
    elevation?: number;
    angle?: number;
    parts?: string[];
  }
>;
type View = string;
type DeviceProps = { url: string; views: DeviceViews };
// 通常表示と拡大表示で形状とテクスチャを共有。発光は各表示に閉じ込める。
export function cloneDevice(scene: THREE.Group) {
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

function Detail({ url, views, view, revision, select }: DeviceProps & { view: View; revision: number; select: (v: View) => void }) {
  const { scene } = useGLTF(url);

  const model = useMemo(() => cloneDevice(scene), [scene]);
  useEffect(
    () => () => {
      for (const child of model.children) if (child instanceof THREE.Mesh) child.material.dispose();
    },
    [model],
  );
  const { camera, size, invalidate } = useThree();
  const { x, y = 0, z = 0, width, height, elevation = 0.75, angle = -0.125, parts } = views[view];
  const target = useMemo(() => new THREE.Vector3(x, y, z).multiplyScalar(0.001), [x, y, z]);
  const distance =
    Math.max((width * size.height) / size.width, height ?? (view === "overview" ? 43 : 29)) / (2000 * Math.tan(THREE.MathUtils.degToRad(17)));
  useLayoutEffect(() => {
    camera.position
      .set(angle, elevation, Math.sqrt(1 - angle ** 2 - elevation ** 2))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    for (const child of model.children) {
      if (child instanceof THREE.Mesh)
        child.material.emissive.set(
          child.name === "Signal" ? "#16ab78" : child.name === view || parts?.includes(child.name) ? "#032634" : "#000000",
        );
    }
    invalidate();
  }, [revision, elevation, angle, parts, camera, distance, invalidate, model, target, view]);

  return (
    <>
      <RoomEnvironment />
      <primitive
        object={model}
        onClick={(e: { object: THREE.Object3D; delta: number }) => {
          if (e.delta >= 4) return;
          const hit = Object.keys(views).find((k) => k === e.object.name || views[k].parts?.includes(e.object.name));
          if (hit) select(hit);
        }}
      />
      <OrbitControls
        key={revision}
        target={target}
        enablePan={false}
        minDistance={Math.max(.023, distance*.32)}
        maxDistance={distance * 1.45}
        minPolarAngle={0.01}
        maxPolarAngle={1.49}
      />
    </>
  );
}

export function DeviceInspector({
  url,
  views,
  category,
  button,
  name,
  onInspect,
}: DeviceProps & { category: string; button: string; name: string; onInspect?: (active: boolean) => void }) {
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
        {button}を拡大
      </button>
      <dialog
        ref={dialog}
        onKeyDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => event.stopPropagation()}
        className={styles.viewer}
        aria-label={name + "の構造"}
        onClose={() => {
          setOpen(false);
          onInspect?.(false);
        }}
      >
        <div className={styles.viewerHead}>
          <div>
            <small>{category}</small>
            <h3>{name}</h3>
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
                shadow-camera-left={-0.11}
                shadow-camera-right={0.11}
                shadow-camera-bottom={-0.11}
                shadow-camera-top={0.11}
                shadow-camera-near={0.01}
                shadow-camera-far={1}
                shadow-bias={-0.00002}
                shadow-normalBias={0.000045}
                position={[-0.24, 0.31, 0.15]}
                intensity={2.05}
                color="#fff4df"
              />
              <directionalLight position={[2, 3, -3]} intensity={1.5} color="#d5ebff" />
              <directionalLight position={[1, 0.25, 3]} intensity={1.25} color="#eef7ff" />
              <Detail url={url} views={views} revision={revision} view={view} select={select} />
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

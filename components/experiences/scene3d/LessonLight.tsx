import { RoomBackdrop } from "./RoomBackdrop";

export function LessonLight({ outside = false }: { outside?: boolean }) {
  return (
    <>
      <RoomBackdrop />
      <hemisphereLight args={["#c4e3ff", "#925b44", 0.7]} />
      <directionalLight
        position={outside ? [-2, 2.4, 1.2] : [-1.45, 2.7, 1.05]}
        intensity={outside ? 2.86 : 2.48}
        color="#ffe1bf"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-1}
        shadow-camera-right={1}
        shadow-camera-top={1}
        shadow-camera-bottom={-1}
        shadow-radius={5.5}
        shadow-bias={-0.000004}
        shadow-normalBias={0.00042}
      />
      <directionalLight position={[1.4, 1.2, -1.4]} intensity={1.22} color="#bddfff" />
    </>
  );
}

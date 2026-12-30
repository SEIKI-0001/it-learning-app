import { useTexture } from "@react-three/drei";
import * as THREE from "three";

// 色テクスチャは sRGB。凹凸、粗さ、散乱のマスクは線形で扱う。
const surfaces = [
  "/models/grain.webp",
  "/models/weave.webp",
  "/models/portrait.webp",
  "/models/strand.webp",
  "/models/twill.webp",
  "/models/stucco.webp",
  "/models/skin-detail.webp",
];

export function useRoomFinishes() {
  return useTexture(surfaces, (textures) => {
    textures.forEach((texture, i) => {
      if (i === 2 || i === 3) texture.colorSpace = THREE.SRGBColorSpace;
      else texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      if (i === 6) texture.repeat.set(2, 2);
      texture.anisotropy = 8;
      texture.flipY = false;
      texture.needsUpdate = true;
    });
  });
}

// 肌を不透明のまま保ち、斜光で赤い波長が広く回り込む効果を近似する。
// 顔と手のマップは赤に微細な凹凸、緑に粗さ、青に散乱の強さを格納。
function skinLighting(material: THREE.MeshStandardMaterial) {
  material.onBeforeCompile = (shader) => {
    const marker = "#include <opaque_fragment>";
    shader.fragmentShader = shader.fragmentShader.replace(
      marker,
      `
      float skinMask = 1.0;
      #ifdef USE_ROUGHNESSMAP
        skinMask = 0.5 + texture2D(roughnessMap, vRoughnessMapUv).b;
        float fuzz = pow(1.0 - saturate(dot(normal,normalize(vViewPosition))), 3.0);
        outgoingLight += 0.086 * fuzz * sqrt(max(diffuseColor.rgb,vec3(0.0)));
      #endif
      vec3 viewDirSkin = normalize(vViewPosition);
      vec3 scatter = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
        for (int k = 0; k < NUM_DIR_LIGHTS; ++k) {
          vec3 L = directionalLights[k].direction;
          float nDotL = dot(normal, L);
          vec3 wrap = vec3(0.54, 0.30, 0.18);
          vec3 diffuseWrap = max((nDotL + wrap) / (1.0 + wrap), vec3(0.0));
          float rim = pow(max(0.0, dot(-L, viewDirSkin)), 3.0)
                    * pow(1.0 - saturate(dot(normal, viewDirSkin)), 2.0);
          scatter += directionalLights[k].color * (
            (diffuseWrap - max(nDotL,0.0)) * 0.26 +
            vec3(0.36,0.072,0.026) * rim
          );
        }
      #endif
      outgoingLight += skinMask * diffuseColor.rgb * scatter;
      #include <opaque_fragment>
      `,
    );
  };
}

// 角膜の曲率と視点に合わせ、窓の反射を虹彩の上で移動させる。
function corneaLighting(material: THREE.MeshStandardMaterial) {
  material.roughness = 0.23;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 reflectedView = reflect(-normalize(vViewPosition), normal);
      vec3 windowDir = normalize(mat3(viewMatrix) * vec3(0.82, 0.34, -0.62));
      vec3 softBoxDir = normalize(vec3(-0.37, 0.33, 1.0));
      float windowSpec = pow(saturate(dot(reflectedView, windowDir)), 88.0);
      float softSpec = pow(saturate(dot(reflectedView, softBoxDir)), 146.0);
      float irisRadius = length((vMapUv - vec2(0.67625, 0.5745)) / 0.029);
      float limbus = 1.0 - smoothstep(0.02, 0.17, abs(irisRadius - 0.98));
      // 上まぶたの下と目尻で白目に落ちる影を近似する。
      float upperLid = smoothstep(0.573, 0.596, vMapUv.y);
      float sclera = smoothstep(0.87, 1.56, irisRadius);
      outgoingLight *= (1.0 - limbus * 0.36) * (1.0 - 0.33 * upperLid - 0.25 * sclera);
      outgoingLight += vec3(0.014,0.006,0.002) * smoothstep(0.24,0.51,irisRadius)
        * (1.0 - smoothstep(0.74,0.98,irisRadius)) * (1.0 - normal.y);
      outgoingLight += vec3(1.0, 0.96, 0.91) * (0.5 * windowSpec + 0.59 * softSpec);
      #include <opaque_fragment>
      `,
    );
  };
}

export function applyFinish(mesh: THREE.Mesh, textures: THREE.Texture[]) {
  const material = mesh.material;
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  const match = /^StudioSurface([2-9]|1[01])$/.exec(material.name);
  if (!match) return;
  const index = Number(match[1]) - 2;
  const finish = material.clone();
  if (index === 7) {
    finish.map = textures[2];
    corneaLighting(finish);
    mesh.material = finish;
    return;
  }
  if (index === 8) {
    finish.side = THREE.DoubleSide;
    finish.roughness = 0.72;
    mesh.castShadow = false;
    mesh.material = finish;
    return;
  }
  if (index === 2 || index === 9) {
    finish.map = textures[2];
    finish.bumpMap = finish.roughnessMap = textures[6];
    finish.bumpScale = 0.000012;
    finish.roughness = index === 2 ? 0.69 : 0.78;
    skinLighting(finish);
    mesh.material = finish;
    return;
  }
  if (index < 6) finish.map = textures[index];
  finish.roughness = [0.46, 0.89, 0.47, 0.53, 0.87, 0.78, 0.56][index];
  if (index === 3) {
    // 毛束の方向に反射を伸ばし、半透明の輪郭は MSAA の被覆率で表す。
    const hair = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(hair, finish);
    hair.defines = { STANDARD: "", PHYSICAL: "" };
    hair.side = THREE.DoubleSide;
    hair.alphaTest = 0.19;
    // 毛束のテクスチャを画素の広がりに合わせて平均し、細い毛にも被覆率を残す。
    hair.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        vec2 dx = dFdx(vMapUv) * 1.85;
        vec2 dy = dFdy(vMapUv) * 1.85;
        vec4 strand = textureGrad(map, vMapUv, dx, dy);
        diffuseColor.rgb *= mix(strand.rgb, vec3(0.019, 0.011, 0.007), 0.34);
        diffuseColor.a *= strand.a;
        `,
      ).replace(
        "#include <alphatest_fragment>",
        `
        #ifdef ALPHA_TO_COVERAGE
          float edge = clamp(fwidth(diffuseColor.a), 0.16, 0.42);
          diffuseColor.a = smoothstep(alphaTest - 0.09, alphaTest + edge, diffuseColor.a);
          if (diffuseColor.a <= 0.0) discard;
        #else
          if (diffuseColor.a < alphaTest) discard;
        #endif
        `,
      );
    };
    hair.alphaToCoverage = true;
    // MSAA で選ばれたサンプルの色だけ置き換え、背景の不透明度は維持する。
    // 毛束のアルファ値がページの白地と再度合成されるのを防ぐ。
    hair.blending = THREE.CustomBlending;
    hair.blendSrc = THREE.OneFactor;
    hair.blendDst = THREE.ZeroFactor;
    hair.blendSrcAlpha = THREE.ZeroFactor;
    hair.blendDstAlpha = THREE.OneFactor;
    hair.color.multiplyScalar(5.2);
    hair.anisotropy = 0.38;
    hair.anisotropyRotation = Math.PI / 2;
    hair.specularIntensity = 0.19;
    hair.roughness = 0.73;
    mesh.material = hair;
    return;
  } else if (index === 6) {
    skinLighting(finish);
  } else {
    finish.bumpMap = finish.map;
    finish.bumpScale = index === 4 ? 0.000095 : 0.00016;
  }
  if (index === 4) {
    // 繊維の輪郭でだけ光る起毛を、金属反射と分けて描く。
    const cloth = new THREE.MeshPhysicalMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(cloth, finish);
    cloth.defines = { STANDARD: "", PHYSICAL: "" };
    cloth.sheen = 0.38;
    cloth.sheenRoughness = 0.72;
    cloth.sheenColor.set("#d2bba8");
    mesh.material = cloth;
  } else {
    mesh.material = finish;
  }
}

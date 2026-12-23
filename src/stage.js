// 무대: 렌더러, 조명, 환경맵, 바닥 그림자, 후처리
import * as THREE from 'three';
import { createAtmosphere } from './atmosphere.js';
import { SETTLED } from './entrance.js';
import {
  BloomEffect, EffectComposer, EffectPass, RenderPass,
  SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect,
} from 'postprocessing';

const TIERS = {
  high: { pixelRatio: 2, shadowSize: 2048, dust: 130, extras: true },
  low: { pixelRatio: 1.5, shadowSize: 1024, dust: 50, extras: false },
};

/**
 * 금속에 비칠 스튜디오. 어두운 방에 길쭉한 조명판을 세워 밝고 어두운 띠가 비치게 한다.
 * (three 의 RoomEnvironment 는 사방이 밝아 금속이 회색으로 뭉개진다)
 */
function createStudio() {
  const studio = new THREE.Scene();
  const add = (geometry, color, intensity, position) => {
    const material = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    material.color.multiplyScalar(intensity);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };

  add(new THREE.SphereGeometry(20, 32, 16), 0x8d97ab, 0.09, [0, 0, 0]); // 방 전체의 은은한 빛
  add(new THREE.PlaneGeometry(3.5, 11), 0xfff0dc, 7, [7, 2.5, 5]); // 오른쪽 앞 큰 조명판
  add(new THREE.PlaneGeometry(1.6, 10), 0xb9d0ff, 7, [-8, 2, 2.5]); // 왼쪽 차가운 띠
  add(new THREE.PlaneGeometry(1.2, 7), 0xffffff, 3, [-2.2, 2, 9]); // 정면 가는 띠
  add(new THREE.PlaneGeometry(7, 4), 0xffffff, 5, [0, 9, 1]); // 천장
  add(new THREE.PlaneGeometry(3, 8), 0x9dbdff, 6, [-5, 3, -8]); // 뒤쪽

  return {
    scene: studio,
    dispose: () => studio.traverse((node) => {
      node.geometry?.dispose();
      node.material?.dispose();
    }),
  };
}

/** 가운데가 밝고 가장자리로 사라지는 원 (바닥에 고인 빛) */
function createPoolTexture() {
  const size = 256;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (let i = 0; i <= 10; i += 1) {
    const alpha = Math.cos((i / 10) * (Math.PI / 2)) ** 2;
    gradient.addColorStop(i / 10, `rgba(255, 255, 255, ${alpha})`);
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {'high' | 'low'} tier
 */
export function createStage(canvas, tier) {
  const quality = TIERS[tier];

  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: false, // 계단 현상은 후처리(SMAA)가 없앤다
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NoToneMapping; // 톤 매핑은 후처리의 마지막에 한다
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  // 환경맵: 금속에 비칠 스튜디오를 코드로 만든다
  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = createStudio();
  const environment = pmrem.fromScene(studio.scene, 0.02);
  studio.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.7;

  // 주 조명: 오른쪽 위 앞
  const key = new THREE.DirectionalLight(0xfff1de, 1.6);
  key.position.set(2.6, 5.2, 3.4);
  key.target.position.set(0, 0.8, 0);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(quality.shadowSize);
  key.shadow.radius = 14;
  key.shadow.blurSamples = 24;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 14 });

  // 테두리 조명: 반대편 뒤쪽에서 차갑게 윤곽을 살린다
  const rim = new THREE.DirectionalLight(0x86adff, 6);
  rim.position.set(-3.4, 3, -3.6);
  rim.target.position.set(0, 1, 0);

  // 오른쪽 뒤의 따뜻한 테두리 조명: 푸른빛과 대비시켜 양쪽 윤곽을 모두 살린다
  const warmRim = new THREE.DirectionalLight(0xffc98a, 3);
  warmRim.position.set(3.8, 2.6, -3);
  warmRim.target.position.set(0, 1, 0);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.ShadowMaterial({ opacity: 0.5 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;

  // 바닥에 고인 빛: 어두운 배경에서도 그림자가 읽히게 한다
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 5),
    new THREE.MeshBasicMaterial({
      map: createPoolTexture(), color: 0x6f7889, transparent: true, opacity: 0.34, depthWrite: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = -0.002;
  pool.renderOrder = -1; // 그림자보다 먼저 그린다

  // 모델과 조명은 움직이지 않고 카메라만 돌기 때문에, 그림자는 모델을 바꿀 때 한 번만 만든다
  renderer.shadowMap.autoUpdate = false;

  const atmosphere = createAtmosphere(quality.dust);

  scene.add(atmosphere.group, key, key.target, rim, rim.target, warmRim, warmRim.target, pool, floor);

  // 후처리
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));
  const effects = [new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })];
  if (quality.extras) {
    effects.unshift(
      new BloomEffect({ intensity: 0.45, luminanceThreshold: 0.85, luminanceSmoothing: 0.2, mipmapBlur: true, radius: 0.6 }),
    );
    effects.push(new VignetteEffect({ offset: 0.3, darkness: 0.6 }));
  }
  composer.addPass(new EffectPass(camera, ...effects));
  composer.addPass(new EffectPass(camera, new SMAAEffect()));

  let current = null;

  // 조명마다 평소 밝기에 연출 단계의 비율을 곱한다
  const full = {
    environment: scene.environmentIntensity,
    key: key.intensity,
    rim: rim.intensity,
    warmRim: warmRim.intensity,
    pool: pool.material.opacity,
    shadow: floor.material.opacity,
  };
  let lights = SETTLED;
  let boost = 1; // 어두운 모델을 더 밝게 비추는 배율
  let resolution = 1; // 느린 기기에서 낮추는 해상도 배율
  let inset = 0;
  function applyLights({ edge, main, beam }) {
    rim.intensity = full.rim * edge;
    warmRim.intensity = full.warmRim * edge;
    key.intensity = full.key * main * boost;
    scene.environmentIntensity = full.environment * (0.03 * edge + 0.97 * main) * boost;
    pool.material.opacity = full.pool * beam;
    floor.material.opacity = full.shadow * main;
    atmosphere.setLevel(beam);
  }

  return {
    scene,
    camera,

    /** 화면의 모델을 바꾼다. 이전 모델의 메모리 해제는 부르는 쪽이 한다 */
    setModel(group) {
      if (current) scene.remove(current);
      current = group;
      if (!group) return;
      group.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      scene.add(group);
      renderer.shadowMap.needsUpdate = true;
    },

    /** 배경은 그대로 두고 모델에 닿는 빛만 바꾼다. 검은 모델이 배경에 묻히지 않게 할 때 쓴다 */
    setLight(value) {
      boost = value;
      applyLights(lights);
    },

    /** 화면 해상도를 배율만큼 낮춘다 (1 이 원래 화질) */
    setResolution(scale) {
      resolution = scale;
      this.resize(inset);
    },

    setExposure(value) {
      renderer.toneMappingExposure = value;
    },

    /** config 의 material 값으로 재질을 덮어쓴다 */
    applyMaterialOverride(group, { metalness, roughness, envIntensity } = {}) {
      group.traverse((node) => {
        for (const material of [node.material ?? []].flat()) {
          if (!material.isMeshStandardMaterial) continue;
          // 텍스처 값은 계수에 곱해지므로, 강제로 지정하려면 텍스처를 떼어야 한다
          if (Number.isFinite(metalness)) {
            material.metalnessMap?.dispose();
            material.metalnessMap = null;
            material.metalness = metalness;
          }
          if (Number.isFinite(roughness)) {
            material.roughnessMap?.dispose();
            material.roughnessMap = null;
            material.roughness = roughness;
          }
          // envMapIntensity 는 재질에 직접 단 환경맵에만 적용된다
          if (Number.isFinite(envIntensity)) {
            material.envMap = environment.texture;
            material.envMapIntensity = envIntensity;
          }
          material.needsUpdate = true;
        }
      });
    },

    /** @param {number} [newInset] 설명이 차지해 모델이 비켜야 하는 오른쪽 폭 */
    resize(newInset = 0) {
      inset = newInset;
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio) * resolution);
      composer.setSize(width, height, false);
      camera.aspect = width / height;
      // 남은 공간의 가운데에 모델이 오도록 화면을 옆으로 민다
      camera.setViewOffset(width, height, inset / 2, 0, width, height);
      camera.updateProjectionMatrix();
    },

    /** 등장 연출의 한 순간에 맞춰 조명을 조절한다 */
    setLights(levels) {
      lights = levels;
      applyLights(lights);
    },

    /** 배경과 조명 효과를 뺀 모델만 투명한 바탕에 그린다 (목록용 사진) */
    snapshot(width, height) {
      const extras = [atmosphere.group, pool, floor];
      for (const item of extras) item.visible = false;
      applyLights(SETTLED); // 등장 중에 찍어도 어둡지 않게 한다
      renderer.setPixelRatio(1);
      composer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      composer.render(0);
      for (const item of extras) item.visible = true;
      applyLights(lights);

      const picture = Object.assign(document.createElement('canvas'), { width, height });
      picture.getContext('2d').drawImage(canvas, 0, 0, width, height);
      return picture;
    },

    /** 빛기둥과 바닥에 고인 빛을 모델의 강조색 쪽으로 물들인다 */
    setAccent(color) {
      const accent = new THREE.Color(color);
      atmosphere.setColor(new THREE.Color(0xc4d4f2).lerp(accent, 0.28));
      pool.material.color.set(0x6f7889).lerp(accent, 0.1);
    },

    render(dt) {
      atmosphere.update(dt);
      composer.render(dt);
    },

    dispose() {
      composer.dispose();
      environment.dispose();
      atmosphere.dispose();
      pool.geometry.dispose();
      pool.material.map.dispose();
      pool.material.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      renderer.dispose();
    },
  };
}

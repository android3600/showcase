// 조작: 회전·확대 제한과 유휴 시 자동 왕복
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TARGET_SIZE } from './placement.js';
import { swayAngle } from './sway.js';

const DEG = Math.PI / 180;
const IDLE_SECONDS = 3; // 입력이 없을 때 왕복을 시작하기까지
const BLEND_SECONDS = 4; // 현재 각도에서 왕복으로 이어 들어가는 시간
const MIN_POLAR = 70 * DEG;
const MAX_POLAR = 110 * DEG;
const POLAR = 86 * DEG; // 기본 구도의 높이
const FLOOR_MARGIN = 0.08; // 카메라가 바닥보다 이만큼은 위에 있게 한다

/**
 * 모델이 화면에 다 들어오는 거리. 세로 70%, 가로 85% 중 더 먼 쪽을 쓴다.
 * @param {number} fov 세로 시야각(도)
 * @param {number} aspect 가로 ÷ 세로
 * @param {number} width 모델을 돌렸을 때 차지하는 최대 폭
 */
export function fitDistance(fov, aspect, width) {
  const half = Math.tan((fov * DEG) / 2);
  const byHeight = TARGET_SIZE / 0.7 / (2 * half);
  const byWidth = width / 0.85 / (2 * half * aspect);
  return Math.max(byHeight, byWidth);
}

/** 카메라가 바닥 아래로 내려가지 않는 최대 극각 */
export function maxPolarFor(targetY, distance) {
  const room = Math.min(1, Math.max(0, (targetY - FLOOR_MARGIN) / distance));
  return Math.min(MAX_POLAR, Math.PI / 2 + Math.asin(room));
}

/**
 * @param {THREE.PerspectiveCamera} camera
 * @param {HTMLElement} domElement
 * @param {() => number} [getAspect] 모델이 쓸 수 있는 공간의 가로 ÷ 세로
 */
export function createShowcaseControls(camera, domElement, getAspect = () => camera.aspect) {
  const orbit = new OrbitControls(camera, domElement);
  orbit.enablePan = false;
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.08;
  orbit.target.set(0, TARGET_SIZE / 2, 0);

  const offset = new THREE.Vector3();
  const spherical = new THREE.Spherical();

  let width = TARGET_SIZE;
  let distance = 1;
  let free = false;
  let touching = false;
  let idle = 0;
  let guided = false; // 등장 연출이 카메라를 움직이는 중인지. 사용자가 만지면 바로 넘겨준다
  let sway = null; // { from: 시작 각도, time: 지난 시간 }

  orbit.addEventListener('start', () => {
    touching = true;
    guided = false;
    idle = 0;
    sway = null;
  });
  orbit.addEventListener('end', () => {
    touching = false;
  });

  function applyLimits() {
    orbit.minAzimuthAngle = free ? -Infinity : -Math.PI / 2;
    orbit.maxAzimuthAngle = free ? Infinity : Math.PI / 2;
    orbit.minPolarAngle = free ? 0 : MIN_POLAR;
    orbit.maxPolarAngle = free ? Math.PI : maxPolarFor(orbit.target.y, orbit.getDistance());
    orbit.minDistance = distance * 0.6;
    orbit.maxDistance = distance * 2.5;
  }

  /** 카메라를 목표점 기준 각도와 거리로 옮긴다 */
  function place(azimuth, polar, radius) {
    spherical.set(radius, polar, azimuth);
    camera.position.copy(orbit.target).add(offset.setFromSpherical(spherical));
  }

  return {
    update(dt) {
      if (!free && !touching) {
        idle += dt;
        if (idle >= IDLE_SECONDS) {
          sway ??= { from: orbit.getAzimuthalAngle(), time: 0 };
          sway.time += dt;
          const blend = THREE.MathUtils.smoothstep(sway.time, 0, BLEND_SECONDS);
          const azimuth = THREE.MathUtils.lerp(sway.from, swayAngle(sway.time), blend);
          place(azimuth, orbit.getPolarAngle(), orbit.getDistance());
        }
      }
      applyLimits();
      orbit.update(dt);
    },

    /**
     * 정면 기본 구도로 되돌린다
     * @param {THREE.Box3} [bounds] 배치된 모델의 경계 상자
     */
    reset(bounds) {
      if (bounds) {
        width = 2 * Math.max(
          Math.hypot(bounds.min.x, bounds.min.z), Math.hypot(bounds.max.x, bounds.max.z),
        );
        orbit.target.y = (bounds.min.y + bounds.max.y) / 2;
      }
      idle = 0;
      sway = null;
      guided = !touching;
      distance = fitDistance(camera.fov, getAspect(), width);
      place(0, POLAR, distance);
      applyLimits();
      orbit.update();
    },

    /**
     * 등장 연출 중의 구도를 잡는다
     * @param {number} azimuth 정면에서 벗어난 각도
     * @param {number} zoom 기본 거리에 곱할 배율
     */
    guide(azimuth, zoom) {
      if (!guided || free) return;
      idle = 0;
      place(azimuth, POLAR, distance * zoom);
    },

    /** 화면 비율이 바뀌면 보던 각도와 확대 비율을 유지한 채 거리만 다시 맞춘다 */
    refit() {
      const zoom = orbit.getDistance() / distance;
      distance = fitDistance(camera.fov, getAspect(), width);
      place(orbit.getAzimuthalAngle(), orbit.getPolarAngle(), distance * zoom);
      applyLimits();
      orbit.update();
    },

    /** 보정 화면용: 각도 제한과 자동 왕복을 끈다 */
    setFree(value) {
      free = value;
      idle = 0;
      sway = null;
      applyLimits();
    },

    getAngles() {
      return { azimuth: orbit.getAzimuthalAngle(), polar: orbit.getPolarAngle() };
    },
  };
}

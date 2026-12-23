// 보정 화면 (개발 모드 전용): C 키로 켜고 끈다
// 모델의 정면과 높이를 눈으로 맞춘 뒤, 나온 값을 models/config.json 에 붙여 넣는다

import * as THREE from 'three';
import { fitDistance } from './controls.js';

const FIELDS = [
  { key: 'x', label: '회전 X', min: -180, max: 180, step: 1 },
  { key: 'y', label: '회전 Y', min: -180, max: 180, step: 1 },
  { key: 'z', label: '회전 Z', min: -180, max: 180, step: 1 },
  { key: 'float', label: '띄움', min: 0, max: 1, step: 0.01 },
  { key: 'exposure', label: '노출', min: 0.2, max: 3, step: 0.05 },
  { key: 'light', label: '조명', min: 0.5, max: 4, step: 0.1 },
];

const CSS = `
  position: fixed; top: 16px; left: 16px; width: 300px; padding: 14px;
  font-size: 13px; color: #d5dae3; background: rgb(16 18 23 / 88%);
  border: 1px solid rgb(255 255 255 / 14%); border-radius: 10px;
`;

/** 투명한 가장자리를 잘라 모델이 칸에 꽉 차게 한다 */
function trim(picture) {
  const { width, height } = picture;
  const { data } = picture.getContext('2d').getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] < 40) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const [w, h] = [right - left + 1, bottom - top + 1];
  const result = Object.assign(document.createElement('canvas'), { width: w, height: h });
  result.getContext('2d').drawImage(picture, left, top, w, h, 0, 0, w, h);
  return result;
}

/** 정해진 각도에서 배경이 투명한 목록용 사진을 찍어 주소로 돌려준다 */
function takeThumbnail(stage, group) {
  const [width, height] = [1100, 1100];
  const { camera } = stage;
  const position = camera.position.clone();
  const rotation = camera.quaternion.clone();

  const box = new THREE.Box3().setFromObject(group);
  const center = box.getCenter(new THREE.Vector3());
  const distance = fitDistance(camera.fov, width / height, box.max.x - box.min.x) * 0.82;
  const direction = new THREE.Vector3().setFromSphericalCoords(distance, 1.47, -0.3);
  camera.position.copy(center).add(direction);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const url = trim(stage.snapshot(width, height)).toDataURL('image/webp', 0.9);

  camera.position.copy(position);
  camera.quaternion.copy(rotation);
  return url;
}

/**
 * @param {{ stage: object, controls: object,
 *   getCurrent: () => ({ entry: object } | null), replace: (entry: object) => void }} options
 */
export function startCalibration({ stage, controls, getCurrent, replace }) {
  const panel = document.createElement('section');
  panel.id = 'calibrate';
  panel.hidden = true;
  panel.style.cssText = CSS;

  const inputs = {};
  const outputs = {};
  for (const { key, label, min, max, step } of FIELDS) {
    const row = document.createElement('label');
    row.style.cssText = 'display: grid; grid-template-columns: 56px 1fr 44px; gap: 8px; align-items: center; margin-bottom: 6px;';
    const input = Object.assign(document.createElement('input'), { type: 'range', min, max, step });
    input.style.width = '100%';
    const output = document.createElement('output');
    output.style.textAlign = 'right';
    input.addEventListener('input', apply);
    row.append(label, input, output);
    panel.append(row);
    inputs[key] = input;
    outputs[key] = output;
  }

  const snippet = document.createElement('pre');
  snippet.style.cssText = 'margin: 10px 0 0; padding: 10px; white-space: pre-wrap; word-break: break-all; user-select: all; background: #0b0c0f; border-radius: 6px;';
  panel.append(snippet);

  const photoButton = document.createElement('button');
  photoButton.type = 'button';
  photoButton.textContent = '목록 사진 저장';
  photoButton.style.cssText = 'margin-top: 10px; width: 100%; height: 36px; font: inherit;';
  photoButton.addEventListener('click', async () => {
    const current = getCurrent();
    if (!current) return;
    const link = document.createElement('a');
    link.href = takeThumbnail(stage, current.group);
    link.download = `${current.entry.id}.webp`;
    link.click();
    window.dispatchEvent(new Event('resize')); // 화면 크기를 되돌린다
  });
  panel.append(photoButton);
  document.body.append(panel);

  /** config.json 에 붙여 넣을 조각. 재질 보정 값과 설명이 있으면 그대로 남긴다 */
  function showSnippet(entry) {
    for (const { key } of FIELDS) outputs[key].textContent = inputs[key].value;
    const { id, name, rotation, float, exposure, light, material, info, category, accent } = entry;
    const value = { name, rotation, float, exposure, accent };
    if (light !== 1) value.light = light;
    if (Object.keys(material).length > 0) value.material = material;
    if (info?.game) value.game = info.game;
    if (category) value.category = category;
    if (info) {
      if (info.description) value.description = info.description;
      if (info.specs.length > 0) value.specs = Object.fromEntries(info.specs);
    }
    snippet.textContent = `${JSON.stringify(id)}: ${JSON.stringify(value)}`;
  }

  /** 현재 모델의 값을 슬라이더에 옮긴다 */
  function refresh() {
    const current = getCurrent();
    if (!current) return;
    const { entry } = current;
    [inputs.x.value, inputs.y.value, inputs.z.value] = entry.rotation;
    inputs.float.value = entry.float;
    inputs.exposure.value = entry.exposure;
    inputs.light.value = entry.light;
    showSnippet(entry);
  }

  /** 슬라이더 값을 모델에 반영한다 */
  function apply() {
    const current = getCurrent();
    if (!current) return;
    const entry = {
      ...current.entry,
      rotation: [inputs.x, inputs.y, inputs.z].map((input) => Number(input.value)),
      float: Number(inputs.float.value),
      exposure: Number(inputs.exposure.value),
      light: Number(inputs.light.value),
    };
    replace(entry);
    showSnippet(entry);
  }

  window.addEventListener('keydown', (event) => {
    // 한글 입력 상태에서도 되도록 글자가 아니라 자판 위치로 판단한다
    if (event.code !== 'KeyC' || event.ctrlKey || event.metaKey || event.altKey) return;
    panel.hidden = !panel.hidden;
    controls.setFree(!panel.hidden);
    refresh();
  });

  return { refresh };
}

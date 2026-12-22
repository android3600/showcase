// 보정 화면 (개발 모드 전용): C 키로 켜고 끈다
// 모델의 정면과 높이를 눈으로 맞춘 뒤, 나온 값을 models/config.json 에 붙여 넣는다

const FIELDS = [
  { key: 'x', label: '회전 X', min: -180, max: 180, step: 1 },
  { key: 'y', label: '회전 Y', min: -180, max: 180, step: 1 },
  { key: 'z', label: '회전 Z', min: -180, max: 180, step: 1 },
  { key: 'float', label: '띄움', min: 0, max: 1, step: 0.01 },
  { key: 'exposure', label: '노출', min: 0.2, max: 3, step: 0.05 },
];

const CSS = `
  position: fixed; top: 16px; left: 16px; width: 300px; padding: 14px;
  font-size: 13px; color: #d5dae3; background: rgb(16 18 23 / 88%);
  border: 1px solid rgb(255 255 255 / 14%); border-radius: 10px;
`;

/**
 * @param {{ stage: object, controls: object,
 *   getCurrent: () => ({ entry: object } | null), replace: (entry: object) => void }} options
 */
export function startCalibration({ controls, getCurrent, replace }) {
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
  document.body.append(panel);

  /** config.json 에 붙여 넣을 조각. 재질 보정 값과 설명이 있으면 그대로 남긴다 */
  function showSnippet(entry) {
    for (const { key } of FIELDS) outputs[key].textContent = inputs[key].value;
    const { id, name, rotation, float, exposure, material, info } = entry;
    const value = { name, rotation, float, exposure };
    if (Object.keys(material).length > 0) value.material = material;
    if (info) {
      if (info.subtitle) value.subtitle = info.subtitle;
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

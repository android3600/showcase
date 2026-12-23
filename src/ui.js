// 3D 화면의 요소: 설명, 로딩, 안내 문구

const loading = document.getElementById('loading');
const message = document.getElementById('message');
const info = document.getElementById('info');
const backdrop = document.getElementById('backdrop');
const infoToggle = info.querySelector('button');

/** 좁은 화면에서 설명을 펴고 접는다 */
function openInfo(open) {
  info.classList.toggle('open', open);
  infoToggle.setAttribute('aria-expanded', String(open));
  infoToggle.textContent = open ? '설명 접기' : '설명 보기';
}
infoToggle.addEventListener('click', () => openInfo(!info.classList.contains('open')));

/** @param {number | null} ratio 0~1. null 이면 숨긴다 */
export function showLoading(ratio) {
  loading.hidden = ratio === null;
  if (ratio !== null) {
    loading.textContent = ratio > 0 ? `불러오는 중 ${Math.round(ratio * 100)}%` : '불러오는 중';
  }
}

/** @param {string | null} text null 이면 숨긴다 */
export function showMessage(text) {
  message.hidden = text === null;
  message.textContent = text ?? '';
}

/** 모델 설명을 보여 준다. 설명이 없는 모델이거나 null 이면 숨긴다 */
export function showInfo(entry) {
  info.hidden = !entry?.info;
  if (!entry?.info) return;
  const { game, description, specs } = entry.info;
  openInfo(false);
  info.scrollTop = 0;
  infoToggle.hidden = !description && specs.length === 0;
  // 'M-10AF' 같은 이름이 붙임표에서 갈라지지 않게 줄 바꿈을 막는 문자를 붙인다
  info.querySelector('h2').textContent = entry.name.replaceAll('-', '-\u2060');

  const fill = (selector, text) => {
    const element = info.querySelector(selector);
    element.textContent = text;
    element.hidden = !text;
  };
  fill('.game', game);
  fill('.description', description);

  const list = info.querySelector('dl');
  list.hidden = specs.length === 0;
  list.replaceChildren(...specs.flatMap(([label, value]) => {
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = label;
    detail.textContent = value;
    return [term, detail];
  }));
}

/** 설명이 옆에 떠 있을 때 모델이 비켜야 하는 오른쪽 폭 */
export function infoInset() {
  if (info.hidden || window.matchMedia('(max-width: 899px)').matches) return 0;
  return window.innerWidth - info.getBoundingClientRect().left;
}

/** 무기 뒤에 깔리는 큰 이름. '제조사 이름' 순서가 많으므로 긴 이름은 마지막 낱말만 크게 보여 준다 */
export function showBackdrop(entry) {
  const name = entry?.name ?? '';
  backdrop.textContent = name.length > 6 ? name.split(' ').at(-1) : name;
  fitBackdrop();
}

/** 남은 공간의 폭에 꽉 차게 글자 크기를 맞춘다 */
export function fitBackdrop() {
  const width = window.innerWidth - infoInset();
  backdrop.style.width = 'max-content';
  backdrop.style.fontSize = '100px';
  const size = Math.min((width * 96) / Math.max(1, backdrop.offsetWidth), window.innerHeight * 0.62);
  backdrop.style.fontSize = `${size}px`;
  backdrop.style.width = `${width}px`;
}

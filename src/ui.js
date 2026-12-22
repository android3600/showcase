// 화면 요소: 버튼 줄, 로딩, 안내 문구

const loading = document.getElementById('loading');
const message = document.getElementById('message');
const info = document.getElementById('info');
const infoToggle = info.querySelector('button');

/** 좁은 화면에서 설명을 펴고 접는다 */
function openInfo(open) {
  info.classList.toggle('open', open);
  infoToggle.setAttribute('aria-expanded', String(open));
  infoToggle.textContent = open ? '설명 접기' : '설명 보기';
}
infoToggle.addEventListener('click', () => openInfo(!info.classList.contains('open')));

/**
 * @param {HTMLElement} container
 * @param {{ id: string, name: string }[]} entries
 * @param {(entry: object) => void} onSelect
 */
export function createShelf(container, entries, onSelect) {
  const buttons = new Map();
  for (const entry of entries) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = entry.name;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => onSelect(entry));
    buttons.set(entry.id, button);
    container.append(button);
  }

  return {
    setActive(id) {
      for (const [key, button] of buttons) {
        button.setAttribute('aria-pressed', String(key === id));
      }
      buttons.get(id)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    },
  };
}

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

/** 모델 설명을 보여 준다. 설명이 없는 모델이면 숨긴다 */
export function showInfo(entry) {
  info.hidden = !entry.info;
  if (!entry.info) return;
  const { subtitle, description, specs } = entry.info;
  openInfo(false);
  info.scrollTop = 0;
  infoToggle.hidden = !description && specs.length === 0;
  info.querySelector('h1').textContent = entry.name;

  const fill = (selector, text) => {
    const element = info.querySelector(selector);
    element.textContent = text;
    element.hidden = !text;
  };
  fill('.subtitle', subtitle);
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

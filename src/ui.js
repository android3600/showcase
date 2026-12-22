// 화면 요소: 버튼 줄, 로딩, 안내 문구

const loading = document.getElementById('loading');
const message = document.getElementById('message');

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

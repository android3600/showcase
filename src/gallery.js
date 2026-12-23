// 첫 화면: 조명 켜진 유리 선반, 검색, 게임별 보기
import { filterEntries, listGames } from './catalog.js';

/** 선반 한 칸: 조명, 무기, 이름표 */
function createSlot(entry, order) {
  const item = document.createElement('li');
  item.style.setProperty('--accent', entry.accent);
  item.style.setProperty('--order', Math.min(order, 9)); // 불이 차례로 켜지는 순서
  const link = document.createElement('a');
  link.href = `#${encodeURIComponent(entry.id)}`;

  const niche = document.createElement('div');
  niche.className = 'niche';
  if (entry.thumbnail) {
    const image = document.createElement('img');
    image.loading = 'lazy'; // 화면에 보일 때만 불러와 목록이 길어도 가볍다
    image.decoding = 'async';
    image.alt = '';
    image.src = entry.thumbnail;
    niche.append(image);
  }

  const plate = document.createElement('div');
  plate.className = 'plate';
  const name = document.createElement('strong');
  name.textContent = entry.name;
  plate.append(name);
  if (entry.info?.game) {
    const game = document.createElement('small');
    game.textContent = entry.info.game;
    plate.append(game);
  }
  link.append(niche, plate);
  item.append(link);
  return item;
}

/**
 * @param {HTMLElement} container
 * @param {object[]} entries
 */
export function createGallery(container, entries) {
  const search = container.querySelector('input');
  const games = container.querySelector('.games');
  const shelves = container.querySelector('.shelves');
  const empty = container.querySelector('.empty');
  const items = new Map(entries.map((entry, order) => [entry, createSlot(entry, order)]));
  shelves.append(...items.values());

  let game = null;
  let visible = entries;

  function refresh() {
    visible = filterEntries(entries, { query: search.value, game });
    for (const [entry, item] of items) item.hidden = !visible.includes(entry);
    shelves.classList.toggle('few', visible.length <= 3); // 몇 개 없으면 크게 보여 준다
    empty.hidden = visible.length > 0;
    empty.textContent = entries.length === 0
      ? '아직 진열된 모델이 없습니다. models 폴더에 GLB 파일을 넣어 주세요.'
      : '찾는 모델이 없습니다. 다른 이름으로 찾아보세요.';
  }

  // 게임이 하나뿐이면 나눌 필요가 없으므로 버튼을 두지 않는다
  const list = listGames(entries);
  if (list.length > 1) {
    for (const option of [{ game: null, count: entries.length }, ...list]) {
      const button = document.createElement('button');
      const count = document.createElement('span');
      count.textContent = option.count;
      button.type = 'button';
      button.append(option.game ?? '전체', count);
      button.setAttribute('aria-pressed', String(option.game === null));
      button.addEventListener('click', () => {
        game = option.game;
        for (const other of games.children) other.setAttribute('aria-pressed', String(other === button));
        refresh();
      });
      games.append(button);
    }
  }
  search.addEventListener('input', refresh);
  search.hidden = entries.length === 0;
  refresh();

  return {
    /** 지금 검색어와 게임으로 걸러진 모델들 */
    visibleEntries: () => visible,

    setOpen(open) {
      container.inert = !open;
    },
  };
}

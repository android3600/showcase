// 첫 화면: 조명 켜진 유리 선반, 검색, 게임별·계열별 보기
import { filterEntries, groupBySeries, listGames, REST } from './catalog.js';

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

/** 계열 하나의 선반. 첫 칸에는 무기 대신 계열 이름을 세운다 */
function createShelf({ series, entries }, slots) {
  const shelf = document.createElement('ul');
  shelf.className = 'shelf';
  const label = document.createElement('li');
  label.className = 'label';
  label.style.setProperty('--order', slots.get(entries[0]).style.getPropertyValue('--order'));
  const title = document.createElement('h2');
  title.textContent = series === REST ? REST : `${series} 계열`;
  const count = document.createElement('p');
  label.append(title, count);
  shelf.append(label, ...entries.map((entry) => slots.get(entry)));
  return { series, entries, shelf, count };
}

/** 하나만 고르는 버튼 줄 */
function fillTabs(container, options, onSelect) {
  container.replaceChildren(...options.map(({ value, label, count }) => {
    const button = document.createElement('button');
    const number = document.createElement('span');
    number.textContent = count;
    button.type = 'button';
    button.append(label, number);
    button.setAttribute('aria-pressed', String(value === null));
    button.addEventListener('click', () => {
      for (const other of container.children) other.setAttribute('aria-pressed', String(other === button));
      onSelect(value);
    });
    return button;
  }));
}

/**
 * @param {HTMLElement} container
 * @param {object[]} catalog
 */
export function createGallery(container, catalog) {
  const search = container.querySelector('input');
  const gameTabs = container.querySelector('.games');
  const seriesTabs = container.querySelector('.series');
  const shelves = container.querySelector('.shelves');
  const empty = container.querySelector('.empty');

  const groups = groupBySeries(catalog);
  const entries = groups.flatMap((group) => group.entries); // 선반에 놓인 순서
  const slots = new Map(entries.map((entry, order) => [entry, createSlot(entry, order)]));
  const rows = groups.map((group) => createShelf(group, slots));
  shelves.append(...rows.map((row) => row.shelf));

  let game = null;
  let series = null;
  let visible = entries;

  function refresh() {
    const found = new Set(filterEntries(entries, { query: search.value, game }));
    visible = [];
    for (const row of rows) {
      const members = series === null || series === row.series
        ? row.entries.filter((entry) => found.has(entry))
        : [];
      for (const entry of row.entries) slots.get(entry).hidden = !members.includes(entry);
      row.shelf.hidden = members.length === 0;
      row.count.textContent = `${members.length}점`;
      visible.push(...members);
    }
    // 선반 하나에 몇 개뿐이면 크게 보여 준다
    const opened = rows.filter((row) => !row.shelf.hidden).length;
    shelves.classList.toggle('few', opened === 1 && visible.length <= 3);
    empty.hidden = visible.length > 0;
    empty.textContent = entries.length === 0
      ? '아직 진열된 모델이 없습니다. models 폴더에 GLB 파일을 넣어 주세요.'
      : '찾는 모델이 없습니다. 다른 이름으로 찾아보세요.';
  }

  /** 고른 게임에 있는 계열만 버튼으로 보여 준다 */
  function showSeriesTabs() {
    series = null;
    const inGame = filterEntries(entries, { game });
    const options = rows
      .map((row) => ({
        value: row.series,
        label: row.series,
        count: row.entries.filter((entry) => inGame.includes(entry)).length,
      }))
      .filter(({ count }) => count > 0);
    seriesTabs.hidden = options.length < 2;
    fillTabs(seriesTabs, [{ value: null, label: '모든 계열', count: inGame.length }, ...options], (value) => {
      series = value;
      refresh();
    });
  }

  // 게임이 하나뿐이면 나눌 필요가 없으므로 버튼을 두지 않는다
  const games = listGames(entries).map(({ game: name, count }) => ({ value: name, label: name, count }));
  gameTabs.hidden = games.length < 2;
  if (games.length > 1) {
    fillTabs(gameTabs, [{ value: null, label: '전체', count: entries.length }, ...games], (value) => {
      game = value;
      showSeriesTabs();
      refresh();
    });
  }
  showSeriesTabs();
  search.addEventListener('input', refresh);
  search.hidden = entries.length === 0;
  refresh();

  return {
    /** 지금 검색어와 게임, 계열로 걸러진 모델들. 선반에 놓인 순서 */
    visibleEntries: () => visible,

    setOpen(open) {
      container.inert = !open;
    },
  };
}

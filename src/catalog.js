// 모델 목록 만들기: 빌드 시점에 훑은 GLB 파일들과 config.json 을 합친다

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** 경로에서 확장자를 뺀 파일명을 얻는다 */
function idFromPath(path) {
  const file = path.split('/').pop();
  return file.replace(/\.(glb|webp)$/i, '');
}

/** 색을 정하지 않은 모델의 강조색 */
const DEFAULT_ACCENT = '#8fb0ea';

const isText = (v) => typeof v === 'string' && v.trim() !== '';

const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** 옆에 보여 줄 설명을 읽는다. 적힌 내용이 하나도 없으면 null */
function readInfo(c) {
  const game = isText(c.game) ? c.game : '';
  const description = isText(c.description) ? c.description : '';
  const specs = isPlainObject(c.specs)
    ? Object.entries(c.specs)
      .filter(([, value]) => isText(value) || isNumber(value))
      .map(([label, value]) => [label, String(value)])
    : [];
  return game || description || specs.length > 0 ? { game, description, specs } : null;
}

/**
 * @param {Record<string, string>} globResult 경로 → 실제 주소
 * @param {object} config 모델별 보정 (id → 설정)
 * @param {Record<string, string>} [thumbnails] 경로 → 목록에 쓸 사진 주소
 * @returns {Entry[]}
 */
export function buildCatalog(globResult, config, thumbnails = {}) {
  const cfg = isPlainObject(config) ? config : {};
  const photos = new Map(Object.entries(thumbnails).map(([path, url]) => [idFromPath(path), url]));

  return Object.entries(globResult)
    .map(([path, url]) => {
      const id = idFromPath(path);
      const c = isPlainObject(cfg[id]) ? cfg[id] : {};
      const rotationOk =
        Array.isArray(c.rotation) && c.rotation.length === 3 && c.rotation.every(isNumber);

      return {
        id,
        name: typeof c.name === 'string' && c.name.trim() ? c.name : id,
        url,
        rotation: rotationOk ? [...c.rotation] : [0, 0, 0],
        float: isNumber(c.float) ? c.float : 0,
        exposure: isNumber(c.exposure) && c.exposure > 0 ? c.exposure : 1,
        light: isNumber(c.light) && c.light > 0 ? c.light : 1,
        material: isPlainObject(c.material) ? { ...c.material } : {},
        info: readInfo(c),
        category: isText(c.category) ? c.category : '',
        accent: /^#[0-9a-f]{6}$/i.test(c.accent) ? c.accent : DEFAULT_ACCENT,
        thumbnail: photos.get(id) ?? null,
      };
    })
    // 이름순. 환경에 따라 순서가 달라지지 않도록 단순 문자 순서로 정렬한다
    .sort((a, b) => compare(a.name, b.name) || compare(a.id, b.id));
}

/**
 * 주소의 해시로 모델을 찾는다. 해시가 없거나 맞는 모델이 없으면 null (목록 화면).
 */
export function findEntry(entries, hash) {
  let id = '';
  try {
    id = decodeURIComponent(String(hash || '').replace(/^#/, ''));
  } catch {
    // 잘못 인코딩된 해시는 무시한다
  }
  return entries.find((e) => e.id === id) ?? null;
}

/** 이름마다 개수를 센다. 많은 순서로, 같으면 이름순. 빈 이름은 뺀다 */
function countNames(names) {
  const counts = new Map();
  for (const name of names) {
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || compare(a.name, b.name));
}

/** 게임 이름과 모델 수 */
export const listGames = (entries) => countNames(entries.map(({ info }) => info?.game));

/** 분류(총기, 근접무기, 이동수단)와 모델 수 */
export const listCategories = (entries) => countNames(entries.map(({ category }) => category));

/** 검색에서 띄어쓰기와 대소문자를 구분하지 않게 한다 */
const normalize = (text) => text.toLowerCase().replace(/\s+/g, '');

/**
 * 이름, 게임, 분류, 항목 값에서 검색어를 찾는다
 * @param {{ query?: string, game?: string | null, category?: string | null }} filter
 */
export function filterEntries(entries, { query = '', game = null, category = null }) {
  const word = normalize(query);
  return entries.filter(({ name, info, category: own }) => {
    if (game && info?.game !== game) return false;
    if (category && own !== category) return false;
    const texts = [name, info?.game ?? '', own, ...(info?.specs ?? []).map(([, value]) => value)];
    return texts.some((text) => normalize(text).includes(word));
  });
}

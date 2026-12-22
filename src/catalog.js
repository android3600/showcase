// 모델 목록 만들기: 빌드 시점에 훑은 GLB 파일들과 config.json 을 합친다

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** 경로에서 확장자를 뺀 파일명을 얻는다 */
function idFromPath(path) {
  const file = path.split('/').pop();
  return file.replace(/\.glb$/i, '');
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';

/** 옆에 보여 줄 설명을 읽는다. 적힌 내용이 하나도 없으면 null */
function readInfo(c) {
  const subtitle = isText(c.subtitle) ? c.subtitle : '';
  const description = isText(c.description) ? c.description : '';
  const specs = isPlainObject(c.specs)
    ? Object.entries(c.specs)
      .filter(([, value]) => isText(value) || isNumber(value))
      .map(([label, value]) => [label, String(value)])
    : [];
  return subtitle || description || specs.length > 0 ? { subtitle, description, specs } : null;
}

/**
 * @param {Record<string, string>} globResult 경로 → 실제 주소
 * @param {object} config 모델별 보정 (id → 설정)
 * @returns {Entry[]}
 */
export function buildCatalog(globResult, config) {
  const cfg = isPlainObject(config) ? config : {};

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
        material: isPlainObject(c.material) ? { ...c.material } : {},
        info: readInfo(c),
      };
    })
    // 환경에 따라 순서가 달라지지 않도록 단순 문자 순서로 정렬한다
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * 주소의 해시로 모델을 찾는다. 없으면 첫 모델, 목록이 비면 null.
 */
export function findEntry(entries, hash) {
  if (entries.length === 0) return null;
  let id = '';
  try {
    id = decodeURIComponent(String(hash || '').replace(/^#/, ''));
  } catch {
    // 잘못 인코딩된 해시는 무시한다
  }
  return entries.find((e) => e.id === id) ?? entries[0];
}

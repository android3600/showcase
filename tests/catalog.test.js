import { describe, it, expect } from 'vitest';
import { buildCatalog, filterEntries, findEntry, groupBySeries, listGames } from '../src/catalog.js';

describe('buildCatalog', () => {
  it('파일명에서 id 를 따고 이름순으로 정렬하며 기본값을 채운다', () => {
    const list = buildCatalog({ '../models/b.glb': '/b.glb', '../models/a.glb': '/a.glb' }, {});
    expect(list.map((e) => e.id)).toEqual(['a', 'b']);
    expect(list[0]).toEqual({
      id: 'a', name: 'a', url: '/a.glb',
      rotation: [0, 0, 0], float: 0, exposure: 1, light: 1, material: {}, series: null, info: null, accent: '#8fb0ea', thumbnail: null,
    });
  });

  it('config 값을 반영한다', () => {
    const [e] = buildCatalog(
      { '../models/a.glb': '/a.glb' },
      { a: { name: '단검', rotation: [0, 0, 12], float: 0.25, exposure: 1.2, light: 2, material: { roughness: 0.4 } } },
    );
    expect(e.name).toBe('단검');
    expect(e.rotation).toEqual([0, 0, 12]);
    expect(e.float).toBe(0.25);
    expect(e.exposure).toBe(1.2);
    expect(e.light).toBe(2);
    expect(e.material).toEqual({ roughness: 0.4 });
  });

  it('설명을 읽고, 형식이 틀린 항목은 뺀다', () => {
    const glob = { '../models/a.glb': '/a.glb' };
    const [e] = buildCatalog(glob, {
      a: { game: '한 줄', description: 3, specs: { 재질: '강철', 무게: 2, 길이: null }, accent: '빨강' },
    });
    expect(e.info).toEqual({ game: '한 줄', description: '', specs: [['재질', '강철'], ['무게', '2']] });
    expect(e.accent).toBe('#8fb0ea');
    expect(buildCatalog(glob, { a: { description: ' ', specs: [] } })[0].info).toBeNull();
  });

  it('같은 이름의 사진을 짝짓고, 표시 이름순으로 정렬한다', () => {
    const list = buildCatalog(
      { '../models/a.glb': '/a.glb', '../models/b.glb': '/b.glb' },
      { a: { name: '하' }, b: { name: '가' } },
      { '../models/a.webp': '/a.webp' },
    );
    expect(list.map((e) => [e.name, e.thumbnail])).toEqual([['가', null], ['하', '/a.webp']]);
  });

  it('없는 파일에 대한 config 항목은 무시한다', () => {
    const list = buildCatalog({ '../models/a.glb': '/a.glb' }, { zzz: { name: '유령' } });
    expect(list.map((e) => e.id)).toEqual(['a']);
  });

  it('형식이 틀린 값은 기본값으로 대체한다', () => {
    const [e] = buildCatalog(
      { '../models/a.glb': '/a.glb' },
      { a: { name: 3, rotation: 'x', float: '높이', exposure: null, light: -1, material: 'm' } },
    );
    expect(e.name).toBe('a');
    expect(e.rotation).toEqual([0, 0, 0]);
    expect(e.float).toBe(0);
    expect(e.exposure).toBe(1);
    expect(e.light).toBe(1);
    expect(e.material).toEqual({});
  });

  it('rotation 배열 길이나 원소가 틀리면 기본값', () => {
    const [e] = buildCatalog({ '../models/a.glb': '/a.glb' }, { a: { rotation: [1, 'y'] } });
    expect(e.rotation).toEqual([0, 0, 0]);
  });

  it('config 가 객체가 아니어도 동작한다', () => {
    expect(buildCatalog({ '../models/a.glb': '/a.glb' }, null)).toHaveLength(1);
  });

  it('빈 목록', () => {
    expect(buildCatalog({}, {})).toEqual([]);
  });

  it('한글과 공백이 있는 파일명', () => {
    const [e] = buildCatalog({ '../models/긴 검.glb': '/x.glb' }, {});
    expect(e.id).toBe('긴 검');
  });
});

describe('findEntry', () => {
  const entries = buildCatalog({ '../models/a.glb': '/a', '../models/긴 검.glb': '/b' }, {});

  it('인코딩된 해시로 찾는다', () => {
    expect(findEntry(entries, '#' + encodeURIComponent('긴 검')).id).toBe('긴 검');
  });
  it('없는 이름이면 목록 화면(null)', () => {
    expect(findEntry(entries, '#없음')).toBeNull();
  });
  it('빈 해시면 목록 화면(null)', () => {
    expect(findEntry(entries, '')).toBeNull();
  });
  it('잘못 인코딩된 해시도 예외 없이 null', () => {
    expect(findEntry(entries, '#%E0%A4%A')).toBeNull();
  });
  it('목록이 비면 null', () => {
    expect(findEntry([], '#a')).toBeNull();
  });
});

describe('목록 거르기', () => {
  const entries = buildCatalog(
    { '../models/a.glb': '/a', '../models/b.glb': '/b', '../models/c.glb': '/c' },
    {
      a: { name: '버짓 암즈', game: '게임 하나', specs: { 종류: '핸드건' } },
      b: { name: 'Long Sword', game: '게임 둘' },
      c: { name: '활', game: '게임 하나' },
    },
  );
  const names = (filter) => filterEntries(entries, filter).map((e) => e.id).sort();

  it('게임별 개수를 센다', () => {
    expect(listGames(entries)).toEqual([{ game: '게임 하나', count: 2 }, { game: '게임 둘', count: 1 }]);
  });

  it('띄어쓰기와 대소문자를 무시하고 이름, 게임, 항목에서 찾는다', () => {
    expect(names({ query: '버짓암즈' })).toEqual(['a']);
    expect(names({ query: 'longsword' })).toEqual(['b']);
    expect(names({ query: '핸드건' })).toEqual(['a']);
    expect(names({ query: '게임 하나' })).toEqual(['a', 'c']);
    expect(names({})).toEqual(['a', 'b', 'c']);
  });

  it('게임과 검색어를 함께 적용한다', () => {
    expect(names({ game: '게임 하나', query: '활' })).toEqual(['c']);
    expect(names({ game: '게임 둘', query: '활' })).toEqual([]);
  });
});

describe('계열로 묶기', () => {
  const entries = buildCatalog(
    Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => [`../models/${id}.glb`, `/${id}`])),
    {
      a: { series: '나' }, b: { series: '나' }, c: { series: '가' }, d: { series: '가' }, e: { series: '가' },
      f: { series: '혼자' }, g: { series: 3 },
    },
  );

  it('많은 계열부터 놓고, 하나뿐이거나 계열이 없는 모델은 마지막에 모은다', () => {
    expect(groupBySeries(entries).map((g) => [g.series, g.entries.map((e) => e.id).join('')]))
      .toEqual([['가', 'cde'], ['나', 'ab'], ['그 외', 'fg']]);
    expect(groupBySeries([])).toEqual([]);
  });

  it('계열 이름으로도 찾는다', () => {
    expect(filterEntries(entries, { query: '혼자' }).map((e) => e.id)).toEqual(['f']);
  });
});

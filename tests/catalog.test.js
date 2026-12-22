import { describe, it, expect } from 'vitest';
import { buildCatalog, findEntry } from '../src/catalog.js';

describe('buildCatalog', () => {
  it('파일명에서 id 를 따고 이름순으로 정렬하며 기본값을 채운다', () => {
    const list = buildCatalog({ '../models/b.glb': '/b.glb', '../models/a.glb': '/a.glb' }, {});
    expect(list.map((e) => e.id)).toEqual(['a', 'b']);
    expect(list[0]).toEqual({
      id: 'a', name: 'a', url: '/a.glb',
      rotation: [0, 0, 0], float: 0, exposure: 1, material: {}, info: null,
    });
  });

  it('config 값을 반영한다', () => {
    const [e] = buildCatalog(
      { '../models/a.glb': '/a.glb' },
      { a: { name: '단검', rotation: [0, 0, 12], float: 0.25, exposure: 1.2, material: { roughness: 0.4 } } },
    );
    expect(e.name).toBe('단검');
    expect(e.rotation).toEqual([0, 0, 12]);
    expect(e.float).toBe(0.25);
    expect(e.exposure).toBe(1.2);
    expect(e.material).toEqual({ roughness: 0.4 });
  });

  it('설명을 읽고, 형식이 틀린 항목은 뺀다', () => {
    const glob = { '../models/a.glb': '/a.glb' };
    const [e] = buildCatalog(glob, {
      a: { subtitle: '한 줄', description: 3, specs: { 재질: '강철', 무게: 2, 길이: null } },
    });
    expect(e.info).toEqual({ subtitle: '한 줄', description: '', specs: [['재질', '강철'], ['무게', '2']] });
    expect(buildCatalog(glob, { a: { description: ' ', specs: [] } })[0].info).toBeNull();
  });

  it('없는 파일에 대한 config 항목은 무시한다', () => {
    const list = buildCatalog({ '../models/a.glb': '/a.glb' }, { zzz: { name: '유령' } });
    expect(list.map((e) => e.id)).toEqual(['a']);
  });

  it('형식이 틀린 값은 기본값으로 대체한다', () => {
    const [e] = buildCatalog(
      { '../models/a.glb': '/a.glb' },
      { a: { name: 3, rotation: 'x', float: '높이', exposure: null, material: 'm' } },
    );
    expect(e.name).toBe('a');
    expect(e.rotation).toEqual([0, 0, 0]);
    expect(e.float).toBe(0);
    expect(e.exposure).toBe(1);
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
  it('없는 이름이면 첫 항목', () => {
    expect(findEntry(entries, '#없음').id).toBe('a');
  });
  it('빈 해시면 첫 항목', () => {
    expect(findEntry(entries, '').id).toBe('a');
  });
  it('잘못 인코딩된 해시도 예외 없이 첫 항목', () => {
    expect(findEntry(entries, '#%E0%A4%A').id).toBe('a');
  });
  it('목록이 비면 null', () => {
    expect(findEntry([], '#a')).toBeNull();
  });
});

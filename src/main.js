// 조립: 목록 화면 ↔ 3D 화면
import * as THREE from 'three';
import config from '../models/config.json';
import { buildCatalog, findEntry } from './catalog.js';
import { createShowcaseControls } from './controls.js';
import { DURATION, entranceAt, LAMP_ON, SETTLED } from './entrance.js';
import { createGallery } from './gallery.js';
import { disposeModel, loadModel } from './loader.js';
import { placeModel } from './placement.js';
import { createResolutionGuard, pickQualityTier } from './quality.js';
import { createStage } from './stage.js';
import { fitBackdrop, infoInset, showBackdrop, showInfo, showLoading, showMessage } from './ui.js';

const files = import.meta.glob('../models/*.glb', { eager: true, query: '?url', import: 'default' });
const photos = import.meta.glob('../models/*.webp', { eager: true, query: '?url', import: 'default' });
const entries = buildCatalog(files, config, photos);
const gallery = createGallery(document.getElementById('gallery'), entries);
const viewerNav = document.getElementById('viewer-nav');
const siteTitle = document.title;

function openStage() {
  const canvas = document.getElementById('stage');
  const tier = pickQualityTier({
    width: window.innerWidth,
    coarsePointer: window.matchMedia('(pointer: coarse)').matches,
  });
  try {
    return { canvas, stage: createStage(canvas, tier) };
  } catch (error) {
    console.warn(error);
    return null;
  }
}

function start({ canvas, stage }) {
  const controls = createShowcaseControls(
    stage.camera,
    canvas,
    () => (window.innerWidth - infoInset()) / window.innerHeight,
  );

  let selected; // 고른 항목 (불러오는 중일 수 있다). null 은 목록 화면
  let shown = null; // 화면에 있는 모델 { entry, object, group }
  let calibration = null;
  let entrance = null; // 등장 연출 { time, pace }
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** 배치와 노출을 적용해 화면에 올린다 */
  function present(object, entry) {
    const group = placeModel(object, entry);
    stage.setModel(group);
    stage.setExposure(entry.exposure);
    stage.setLight(entry.light);
    shown = { entry, object, group };
  }

  function clear() {
    if (!shown) return;
    stage.setModel(null);
    disposeModel(shown.object);
    shown = null;
  }

  /** 모델이 올 때까지 무대를 어둡게 하고 글을 숨긴다 */
  function dim() {
    entrance = null;
    if (calm.matches) return;
    stage.setLights(entranceAt(0));
    document.body.classList.add('waiting');
  }

  /** 등장 연출을 시작한다 */
  function enter(pace) {
    document.documentElement.style.setProperty('--pace', String(1 / pace));
    if (!calm.matches) entrance = { time: 0, pace };
  }

  /** 연출 없이 평소 상태로 둔다 */
  function settle() {
    entrance = null;
    stage.setLights(SETTLED);
    document.body.classList.remove('waiting');
  }

  function playEntrance(dt) {
    // 첫 화면을 준비하느라 멈칫해도 연출을 건너뛰지 않게 한 번에 흐르는 시간을 묶는다
    entrance.time += Math.min(dt, 0.1) * entrance.pace;
    const now = entranceAt(entrance.time);
    stage.setLights(now);
    controls.guide(now.turn, now.zoom);
    // 숨겨 둔 글은 조명이 켜질 때부터 CSS 가 차례로 띄운다
    if (entrance.time >= LAMP_ON) document.body.classList.remove('waiting');
    if (entrance.time >= DURATION) entrance = null;
  }

  /**
   * 모델을 고른다. null 이면 목록 화면으로 돌아간다
   * @param {number} [pace] 등장 연출의 빠르기
   */
  async function select(entry, pace = 1) {
    if (selected === entry) return;
    selected = entry;
    clear();
    gallery.setOpen(!entry);
    viewerNav.hidden = !entry;
    document.title = entry ? `${entry.name} - ${siteTitle}` : siteTitle;
    showInfo(entry);
    showBackdrop(entry);
    showMessage(null);
    showLoading(entry ? 0 : null);
    if (!entry) {
      settle();
      return;
    }
    dim();
    document.documentElement.style.setProperty('--accent', entry.accent);
    stage.setAccent(entry.accent);
    stage.resize(infoInset());
    labelSteps();

    let object = null;
    try {
      object = await loadModel(entry.url, (ratio) => {
        if (selected === entry) showLoading(ratio);
      });
      // 기다리는 동안 다른 모델을 골랐으면 버린다
      if (selected !== entry) {
        disposeModel(object);
        return;
      }
      stage.applyMaterialOverride(object, entry.material);
      present(object, entry);
      controls.reset(new THREE.Box3().setFromObject(shown.group));
      calibration?.refresh();
      enter(pace);
    } catch (error) {
      if (object) disposeModel(object);
      if (selected !== entry) return;
      console.warn(error);
      settle();
      showMessage(`모델을 불러오지 못했습니다: ${entry.name}`);
    }
    showLoading(null);
  }

  /** 지금 걸러 보고 있는 목록 안에서 앞뒤 모델로 옮긴다 */
  function neighbor(step) {
    const list = gallery.visibleEntries();
    const items = list.includes(selected) ? list : entries;
    return items[(items.indexOf(selected) + step + items.length) % items.length];
  }

  /** 앞뒤 버튼에 어떤 모델로 가는지 적는다 */
  function labelSteps() {
    for (const button of viewerNav.querySelectorAll('button')) {
      const { name } = neighbor(Number(button.dataset.step));
      button.querySelector('span').textContent = name;
      button.setAttribute('aria-label', `${button.dataset.step < 0 ? '이전' : '다음'}: ${name}`);
    }
  }

  function move(step) {
    const next = neighbor(step);
    // 여러 개를 넘겨 봐도 뒤로 가기 한 번이면 목록으로 돌아가게 주소만 바꾼다
    history.replaceState(null, '', `#${encodeURIComponent(next.id)}`);
    select(next, 1.6); // 넘겨 볼 때는 기다리지 않게 짧게 보여 준다
  }

  window.addEventListener('resize', () => {
    stage.resize(infoInset());
    controls.refit();
    fitBackdrop();
  });
  stage.resize();
  controls.reset();
  // 글꼴이 늦게 도착하면 글자 폭이 달라지므로 큰 이름의 크기를 다시 맞춘다
  document.fonts.load("700 100px 'Heir of Light'").then(fitBackdrop, () => {});

  window.addEventListener('hashchange', () => select(findEntry(entries, location.hash)));
  window.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step && selected && !(event.target instanceof HTMLInputElement)) move(step);
    if (event.key === 'Escape' && selected) location.hash = '';
  });
  for (const button of viewerNav.querySelectorAll('button')) {
    button.hidden = entries.length < 2;
    button.addEventListener('click', () => move(Number(button.dataset.step)));
  }
  select(findEntry(entries, location.hash));

  const guardResolution = createResolutionGuard((scale) => stage.setResolution(scale));
  const timer = new THREE.Timer();
  timer.connect(document); // 탭이 가려져 있던 시간은 건너뛴다
  function frame(time) {
    requestAnimationFrame(frame);
    timer.update(time);
    if (!selected) return; // 목록을 보는 동안에는 그리지 않는다
    const dt = timer.getDelta();
    if (entrance) playEntrance(dt);
    controls.update(dt);
    stage.render(dt);
    if (shown) guardResolution(dt);
  }
  requestAnimationFrame(frame);

  // 보정 화면은 개발 모드에만 있고 배포본에는 들어가지 않는다
  if (import.meta.env.DEV) {
    import('./calibrate.js').then(({ startCalibration }) => {
      calibration = startCalibration({
        stage,
        controls,
        getCurrent: () => shown,
        replace: (entry) => present(shown.object, entry),
      });
    });
  }
}

const opened = openStage();
if (opened) start(opened);
else {
  gallery.setOpen(false);
  showMessage('이 브라우저에서는 3D 화면을 표시할 수 없습니다.');
}

// 조립: 목록 → 화면 → 선택 처리
import * as THREE from 'three';
import config from '../models/config.json';
import { buildCatalog, findEntry } from './catalog.js';
import { createShowcaseControls } from './controls.js';
import { disposeModel, loadModel } from './loader.js';
import { placeModel } from './placement.js';
import { pickQualityTier } from './quality.js';
import { createStage } from './stage.js';
import { createShelf, infoInset, showInfo, showLoading, showMessage } from './ui.js';

const files = import.meta.glob('../models/*.glb', { eager: true, query: '?url', import: 'default' });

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
  const entries = buildCatalog(files, config);
  const controls = createShowcaseControls(
    stage.camera,
    canvas,
    () => (window.innerWidth - infoInset()) / window.innerHeight,
  );

  let selected = null; // 고른 항목 (불러오는 중일 수 있다)
  let shown = null; // 화면에 있는 모델 { entry, object, group }
  let calibration = null;

  /** 배치와 노출을 적용해 화면에 올린다 */
  function present(object, entry) {
    const group = placeModel(object, entry);
    stage.setModel(group);
    stage.setExposure(entry.exposure);
    shown = { entry, object, group };
  }

  function clear() {
    if (!shown) return;
    stage.setModel(null);
    disposeModel(shown.object);
    shown = null;
  }

  async function select(entry) {
    if (selected === entry) return;
    selected = entry;
    shelf.setActive(entry.id);
    clear();
    showInfo(entry);
    stage.resize(infoInset());
    showMessage(null);
    showLoading(0);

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
    } catch (error) {
      if (object) disposeModel(object);
      if (selected !== entry) return;
      console.warn(error);
      showMessage(`모델을 불러오지 못했습니다: ${entry.name}`);
    }
    showLoading(null);
  }

  /** 주소를 바꾸면 hashchange 가 실제 전환을 맡는다 */
  function choose(entry) {
    const hash = `#${encodeURIComponent(entry.id)}`;
    if (location.hash === hash) select(entry);
    else location.hash = hash;
  }

  const shelf = createShelf(document.getElementById('shelf'), entries, choose);

  window.addEventListener('resize', () => {
    stage.resize(infoInset());
    controls.refit();
  });
  stage.resize();
  controls.reset();

  if (entries.length === 0) {
    showMessage('아직 진열된 모델이 없습니다. models 폴더에 GLB 파일을 넣어 주세요.');
  } else {
    window.addEventListener('hashchange', () => select(findEntry(entries, location.hash)));
    window.addEventListener('keydown', (event) => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
      if (!step || event.target instanceof HTMLInputElement) return;
      const index = entries.indexOf(selected);
      choose(entries[(index + step + entries.length) % entries.length]);
    });
    select(findEntry(entries, location.hash));
  }

  const timer = new THREE.Timer();
  timer.connect(document); // 탭이 가려져 있던 시간은 건너뛴다
  function frame(time) {
    requestAnimationFrame(frame);
    timer.update(time);
    const dt = timer.getDelta();
    controls.update(dt);
    stage.render(dt);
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
else showMessage('이 브라우저에서는 3D 화면을 표시할 수 없습니다.');

// 품질 단계 판정: 기준은 데스크톱이고, 폰에서는 부드럽게 돌아가는 것을 우선한다

/**
 * @param {{ width: number, coarsePointer: boolean }} device
 * @returns {'high' | 'low'}
 */
export function pickQualityTier({ width, coarsePointer }) {
  return coarsePointer || width < 768 ? 'low' : 'high';
}

const SLOW_FRAME = 1 / 40; // 한 장면에 이보다 오래 걸리면 느린 것으로 본다
const SAMPLES = 60;
const STEPS = [1, 0.8, 0.65];

/**
 * 화면이 끊기면 해상도를 한 단계씩 낮춘다.
 * 낮춰도 빨라지지 않으면 (절전 모드가 30장으로 묶은 경우 등) 되돌리고 그만둔다.
 * @param {(scale: number) => void} setResolution
 * @returns {(dt: number) => void} 장면을 그릴 때마다 걸린 시간(초)을 넣는다
 */
export function createResolutionGuard(setResolution) {
  let step = 0;
  let before = null; // 해상도를 낮추기 전에 걸리던 시간
  let done = false;
  let times = [];

  return (dt) => {
    if (done) return;
    times.push(dt);
    if (times.length < SAMPLES) return;
    // 모델을 불러올 때 한 번씩 멈칫하는 것에 흔들리지 않게 가운데 값을 쓴다
    const usual = times.sort((a, b) => a - b)[SAMPLES / 2];
    times = [];

    if (before !== null && usual > before * 0.9) {
      step -= 1;
      done = true;
      setResolution(STEPS[step]);
      return;
    }
    before = null;
    if (usual <= SLOW_FRAME) return;
    if (step === STEPS.length - 1) {
      done = true;
      return;
    }
    before = usual;
    step += 1;
    setResolution(STEPS[step]);
  };
}

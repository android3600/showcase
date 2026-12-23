// 컷오매틱 X-MOD2 의 표면 질감: 초록 몸체, 붉은 손잡이와 톱 덮개, 끝에서 번져 오는 불꽃 무늬
import { buildSawTextures, GRIME } from './cut-o-matic-textures.mjs';

/** 불꽃 한 가닥: 가운데 줄을 따라 [화소 x, 화소 y, 굵기] 를 잇는다. 굵기가 자리마다 달라 붓으로 그은 듯하다 */
function lick(points) {
  const left = [];
  const right = [];
  points.forEach(([x, y, w], i) => {
    const [a, b] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, ny] = [(-(b[1] - a[1]) / length) * (w / 2), ((b[0] - a[0]) / length) * (w / 2)];
    left.push([x + nx, y + ny]);
    right.push([x - nx, y - ny]);
  });
  const outline = [...left, ...right.reverse()];
  const middle = (i) => [0, 1].map((c) => ((outline[i][c] + outline[(i + 1) % outline.length][c]) / 2).toFixed(2)).join(' ');
  // 점 사이의 가운데를 지나는 곡선으로 이어 모서리를 없앤다
  return `M${middle(outline.length - 1)}${outline.map(([x, y], i) => `Q${x.toFixed(2)} ${y.toFixed(2)} ${middle(i)}`).join('')}Z`;
}

const LICKS = [
  [[263, 75, 0.3], [268, 76.4, 1.4], [273, 79, 2], [277, 83, 2.5], [279, 87, 2.8], [281, 90.4, 2.8], [286, 91.8, 2], [291, 91.6, 2.4], [293, 89, 3], [292.4, 85, 2.9], [290, 81, 2.6], [286, 78.8, 2], [281, 79, 1.6], [277, 77.6, 1.2], [273, 74, 0.3]],
  [[280.4, 66.4, 0.3], [282.6, 69.4, 1.4], [286, 72, 2], [293, 72.6, 2.2], [298.6, 73, 2.6], [302.4, 77, 2.8], [304.6, 82, 3], [306.4, 87, 3], [309, 90.6, 2.6], [314, 91.6, 1.9], [320, 91.4, 2.4], [322.6, 88, 3.6], [321.6, 83, 3.8], [318.6, 79.4, 3.3], [313, 77.4, 2.8], [307, 75.4, 2.7], [302.6, 72, 2.8], [299.4, 67.6, 2.8], [296, 61, 2.6]],
  [[313, 58, 3], [316, 66, 3.2], [319.4, 71.6, 3.2], [323, 75.6, 3], [329, 76.8, 2.7], [335, 76.4, 3], [337.4, 73, 3], [335, 70.6, 2.5], [332.4, 69, 2.2], [331.6, 65, 2], [332, 58, 2]],
  [[337, 58, 2], [341, 64.4, 2.2], [345.4, 66.6, 2.6], [349, 70, 3], [354, 76, 3.4]],
  [[263.2, 88.6, 0.3], [263.4, 91, 0.8], [263.4, 94, 0.3]], [[274.4, 89, 0.3], [274.4, 92, 0.8], [274.6, 95, 0.3]], [[302.6, 86, 0.3], [302.2, 90, 1], [302.4, 93.4, 0.3]],
].map(lick).join('');

/** 톱 끝을 덮은 주황 칠과 불꽃 */
const FLAMES = `<defs><linearGradient id="heat" gradientUnits="userSpaceOnUse" x1="262" y1="0" x2="352" y2="0">
    <stop offset="0" stop-color="#b9a02e"/><stop offset="0.45" stop-color="#c99a22"/><stop offset="1" stop-color="#cf7a14"/></linearGradient></defs>
  <path d="M345.6 66C348 70 346 75 337 77.6C341.4 79.4 341.6 84 339.6 88C338 91 335.6 92.6 333 93.4V140H372V60H352Z" fill="#b85e0e"/>
  <path d="M337 77.6C341.4 79.4 341.6 84 339.6 88C338 91 335.6 92.6 333 93.4" fill="none" stroke="#d39a24" stroke-width="1.2"/>
  <path d="${LICKS}" fill="url(#heat)"/>`;

const [GREEN, RED, DARK] = ['#1c4a2f', '#651c14', '#2b2d26'];

export const buildCutOMaticXmod2Textures = () => buildSawTextures({
  base: GREEN,
  paint: `<path d="M56 40H113V95H64L58 91L56.6 84Z" fill="${RED}"/>
    <path d="M170 40H384V80L240 84L235 87.4H176L170 84Z" fill="${RED}"/><path d="M235 87.4L240 82L340 78V96H235Z" fill="${DARK}"/>
    <path d="M181 74.6L334 71L336 78L240 80.6L181 82Z" fill="${DARK}"/>${GRIME}
    <path d="M142 95H167.5V104H146L142 110Z" fill="#667a6c"/>${FLAMES}`,
  over: FLAMES,
  seed: 731,
});

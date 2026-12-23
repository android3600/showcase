// 프레쥬디스의 표면 질감: 주황 칠을 한 덮개, 검은 뼈대, 붉은 탄창, 스티커
import { buildCommonTextures, DECALS as BASE, drawDecals, FONT, markings } from './masamune-textures.mjs';
import { matte } from './nue-textures.mjs';
import { satin } from './tamayura-textures.mjs';

/** 각인과 스티커의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = {
  ...BASE, size: 1536, tag: [512, 240, 640, 460], club: [0, 720, 480, 480], skull: [500, 720, 480, 480], label: [1000, 720, 512, 170],
};

/** 흰 테를 두른 글자 */
const outlined = (text, size, attributes, fill = '#f6f4ee', line = '#17181a') =>
  `<text ${FONT} font-size="${size}" text-anchor="middle" fill="${fill}" stroke="${line}" stroke-width="16" stroke-linejoin="round" paint-order="stroke" ${attributes}>${text}</text>`;

/** 눈을 부릅뜬 토끼와 휘갈긴 글씨 */
const TAG = `<g transform="translate(512 240)">
    <path d="M70 190C20 120 10 40 46 24C80 14 104 70 118 118C140 112 160 112 178 118C186 60 210 6 246 20C280 40 262 120 218 178C240 230 220 280 150 284C80 284 50 240 70 190Z" fill="#f6f4ee" stroke="#17181a" stroke-width="14"/>
    <path d="M56 50C66 60 84 90 94 124M232 50C220 66 208 96 202 124" stroke="#6fb06a" stroke-width="14" fill="none" stroke-linecap="round"/>
    <path d="M94 172L136 196L98 214ZM200 172L160 196L196 214Z" fill="#17181a"/><path d="M112 244L128 232L146 248L164 232L182 246" stroke="#17181a" stroke-width="10" fill="none"/>
    <g transform="rotate(-7 380 330) skewX(-10)">
      <path d="M150 262H628L600 316L640 352L590 428H168L190 372L140 330Z" fill="#fdfcf8"/>
      <text ${FONT} font-size="132" transform="translate(186 392) scale(0.88 1)" fill="#c22a20">REBEL</text>
    </g>
  </g>`;

/** 날개 달린 방패와 체크무늬 띠 */
const checks = Array.from({ length: 12 }, (_, i) =>
  `<rect x="${24 + i * 36}" y="${236 + (i % 2) * 24}" width="36" height="24" fill="#17181a"/>`).join('');
const CLUB = `<g transform="translate(0 720)">
    <path d="M240 60C200 14 90 6 24 34C60 52 70 66 72 84C96 84 108 96 112 114C140 112 156 124 162 142L240 226L318 142C324 124 340 112 368 114C372 96 384 84 408 84C410 66 420 52 456 34C390 6 280 14 240 60Z" fill="#dfe6e2" stroke="#17181a" stroke-width="12" stroke-linejoin="round"/>
    <path d="M196 74H284V130C284 164 262 184 240 196C218 184 196 164 196 130Z" fill="#38455a"/><path d="M240 88L250 116H280L256 133L265 162L240 144L215 162L224 133L200 116H230Z" fill="#f2cf4a"/>
    <rect x="16" y="228" width="448" height="64" rx="8" fill="#e8c93c"/>${checks}
    ${outlined('GB', 190, 'transform="translate(240 446) scale(1.4 1)"')}
  </g>`;

/** 심지에 불이 붙은 해골 폭탄 */
const SKULL = `<g transform="translate(500 720) rotate(-32 240 240)">
    <ellipse cx="226" cy="262" rx="212" ry="138" fill="#cfd8d2" stroke="#17181a" stroke-width="12"/>
    <path d="M226 142C140 142 88 194 88 258C88 296 106 320 134 332V376H318V332C346 320 364 296 364 258C364 194 312 142 226 142Z" fill="#f4f3ec" stroke="#17181a" stroke-width="10"/>
    <ellipse cx="172" cy="262" rx="36" ry="42" fill="#17181a"/><ellipse cx="280" cy="262" rx="36" ry="42" fill="#17181a"/><path d="M226 292L208 326H244Z" fill="#17181a"/>
    <path d="M168 376V346M206 376V346M246 376V346M284 376V346" stroke="#17181a" stroke-width="10"/><circle cx="172" cy="262" r="11" fill="#5fc08a"/><circle cx="280" cy="262" r="11" fill="#5fc08a"/>
    <circle cx="414" cy="238" r="58" fill="#5d6f86" stroke="#17181a" stroke-width="12"/><path d="M392 214L436 262M436 214L392 262" stroke="#f2cf4a" stroke-width="13"/>
  </g>`;

/** 보랏빛 상표 */
const LABEL = `<g transform="translate(1000 720)">
    <rect x="6" y="6" width="500" height="158" rx="26" fill="#7d4fc4"/><circle cx="78" cy="85" r="44" fill="#f3e9ff"/><path d="M78 52L92 96H64Z" fill="#7d4fc4"/>
    <text ${FONT} font-size="66" fill="#f3e9ff" transform="translate(140 84) scale(1.1 1)">NO BIAS</text><path d="M142 104H470V116H142ZM142 128H390V138H142Z" fill="#f3e9ff"/>
  </g>`;

export async function buildPrejudiceTextures() {
  const [common, orange, frame, base, decal] = await Promise.all([
    buildCommonTextures(),
    satin([0.5, 0.093, 0.022], 0.2, 0.4, 321),
    matte([0.026, 0.028, 0.028], 0.4, 322),
    satin([0.34, 0.016, 0.01], 0.2, 0.18, 323),
    drawDecals(DECALS.size, `${markings()}${TAG}${CLUB}${SKULL}${LABEL}`),
  ]);
  return { ...common, base, orange, frame, decal };
}

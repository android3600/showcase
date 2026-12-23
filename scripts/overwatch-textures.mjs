// 오버워치의 표면 질감: 바랜 모래빛 칠, 풀빛 조준경, 그을린 소음기, 직접 그린 덩굴 새김과 딱지
import { bakeDecals, commonTextures } from './grad-textures.mjs';
import { paint } from './grit-textures.mjs';
import { matte } from './nue-textures.mjs';

/** 각인 모음에서 각 그림의 자리 [왼쪽, 위, 폭, 높이] (화소) */
export const DECALS = { size: 1536, engraving: [0, 0, 1536, 400], sticker: [0, 420, 380, 460], scrawl: [420, 420, 700, 420] };

/** 가운데 바퀴 무늬에서 앞뒤로 뻗는 덩굴 한쪽 */
const vine = `<path d="M150 0C230 -96 330 -92 390 -20S520 80 610 20S720 -30 750 0"/>
  <path d="M150 0C220 86 300 96 350 50S330 -20 300 14M390 -20C440 -100 540 -96 560 -40S500 10 486 -30M610 20C600 90 520 110 470 80M610 20C660 -60 710 -50 716 -18"/>
  <path d="M230 -72C240 -130 300 -140 330 -112M260 74C280 130 350 130 380 96M560 -40C600 -90 650 -84 664 -52"/>`;
const wheel = Array.from({ length: 8 }, (_, k) => `<g transform="rotate(${k * 45})"><path d="M0 -44C-40 -84 -34 -132 0 -156C34 -132 40 -84 0 -44Z"/><circle cx="0" cy="-104" r="10"/></g>`).join('');
const engraving = `<g transform="translate(768 200)" fill="none" stroke="#dcddcb" stroke-opacity="0.72" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">
    ${wheel}<circle r="36"/><circle r="172" stroke-width="9"/>${vine}<g transform="scale(-1 1)">${vine}</g>
  </g>`;

/** 푸른 갈기를 세운 주황색 해골 딱지 */
const sticker = `<g transform="translate(0 420)">
    <path fill="#58c6d6" d="M58 236C20 150 60 60 128 26C124 58 138 70 156 74C160 40 196 14 240 12C228 40 240 56 262 62C300 52 336 74 352 112C322 112 310 128 314 152L250 210L96 252Z"/>
    <path fill="#e8692f" d="M104 238C104 160 158 116 224 116S344 166 344 242C344 292 320 322 296 338V410H128V362C108 330 104 290 104 238Z"/>
    <path fill="#e24a55" d="M128 362L60 410C70 440 100 448 128 440H296V410H128Z"/>
    <path fill="#1d1a1c" d="M150 238C176 210 206 222 210 252C206 284 160 288 150 262ZM252 252C258 220 296 212 316 240C314 278 262 286 252 252ZM230 282L248 318H214Z"/>
    <path stroke="#1d1a1c" stroke-width="10" d="M160 352V400M196 356V404M232 356V404M268 352V400"/>
  </g>`;

/** 붉은 붓으로 휘갈긴 서명 */
const scrawl = `<g transform="translate(420 420)" fill="none" stroke="#b9342c" stroke-opacity="0.85" stroke-linecap="round" stroke-linejoin="round">
    <path stroke-width="30" d="M60 330C120 250 170 130 230 80C300 40 340 110 270 180C220 230 150 236 130 216"/>
    <path stroke-width="24" d="M330 190C270 210 260 290 310 280C350 270 370 200 372 184C360 240 366 280 400 262C440 236 440 180 462 172C480 170 452 250 470 252C500 240 520 150 552 138C584 130 540 226 566 230C600 230 620 160 650 96"/>
    <path stroke-width="16" d="M150 370C300 330 480 320 620 300"/>
  </g>`;

export async function buildOverwatchTextures() {
  const [common, body, frame, barrel, scope, can, decal] = await Promise.all([
    commonTextures(), paint([0.225, 0.215, 0.17], 61), matte([0.05, 0.053, 0.055], 0.4, 23), paint([0.27, 0.26, 0.21], 44),
    paint([0.105, 0.115, 0.08], 27), paint([0.125, 0.112, 0.094], 15, { tint: [0.05, 0.046, 0.042], amount: 0.3 }), bakeDecals(engraving + sticker + scrawl, DECALS.size),
  ]);
  return { ...common, body, frame, barrel, scope, can, decal };
}

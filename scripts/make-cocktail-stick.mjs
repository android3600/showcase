// 칵테일 스틱 모델 만들기: 카타나와 같은 몸체에 색만 다르다
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:cocktail-stick 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeKatanaVariant } from './make-katana.mjs';

/** 온통 보랏빛 칠 */
const LOOK = { handle: [0.27, 0.016, 0.36], collar: [0.2, 0.013, 0.27], blade: [0.36, 0.024, 0.48], keen: [0.55, 0.08, 0.68], maker: '#d9b4e6', seed: 33 };

export const writeCocktailStick = (outputPath) => writeKatanaVariant(outputPath, 'cocktail-stick', { mark: 'maker' }, LOOK);

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/cocktail-stick.glb');
  await writeCocktailStick(output);
  const { size } = await stat(output);
  console.log(`models/cocktail-stick.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}

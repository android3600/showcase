// 데저터 모델 만들기: 테스테라와 같은 몸체에 연두색 칠, 둥근 조임 고리, 총열을 묶은 띠와 철사
// 모양만 있는 전시용 모델이며, 수치를 바꾼 뒤 npm run make:dezerter 로 다시 뽑는다.
import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as THREE from 'three';
import { buildDezerterTextures } from './dezerter-textures.mjs';
import { buildTesteraParts, X, Y } from './make-testera.mjs';
import { writeModel } from './model-tools.mjs';
import { roundedSection, wrapShell } from './shell-tools.mjs';

/** 총열 덮개와 손받침을 한꺼번에 묶은 띠. 아래로 갈수록 뒤로 기운다 */
function buildStrap() {
  const [top, bottom] = [Y(51.8), Y(85.2)];
  const section = roundedSection({ halfWidth: 0.163, halfHeight: (top - bottom) / 2, radius: 0.055, centerY: (top + bottom) / 2 });
  const around = 2 * section.half;
  const g = wrapShell(section, [[X(320.6), 0], [X(324.8), 0], [X(324.8), around], [X(320.6), around]], [], { thickness: 0.012, bevel: 0.003 });
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const low = Math.min(1, Math.max(0, (Y(64) - p.getY(i)) / 0.2));
    // 손받침은 총열 덮개보다 좁으므로 아래쪽을 오므린다
    p.setX(i, p.getX(i) - 0.024 * low);
    p.setZ(i, p.getZ(i) * (1 - 0.25 * low));
  }
  return [g];
}
/** 띠를 조인 철사. 위로 삐죽 솟아 있다 */
function buildWire() {
  const wire = (points, radius) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(([px, py, z]) => new THREE.Vector3(X(px), Y(py), z))), 40, radius, 10);
  const tip = (px, py, z, radius) => new THREE.SphereGeometry(radius, 12, 8).translate(X(px), Y(py), z);
  return [
    wire([[322.6, 53, 0.09], [320.4, 51.4, 0.06], [321.6, 48.6, 0.05], [320.8, 47.2, 0.045], [319.4, 47.4, 0.04]], 0.011), tip(319.4, 47.4, 0.04, 0.011),
    wire([[322.8, 53, 0.02], [323.6, 50.8, 0.045], [321.8, 49.2, 0.062], [321.4, 48, 0.034]], 0.009), tip(321.4, 48, 0.034, 0.009),
    wire([[318.6, 52.4, 0.12], [317, 50.6, 0.09], [319.6, 51.6, 0.07], [322.6, 52, 0.06], [326, 52, 0.09]], 0.008), tip(318.6, 52.4, 0.12, 0.008), tip(326, 52, 0.09, 0.008),
  ];
}

export const buildDezerterParts = () => buildTesteraParts({
  round: true,
  coat: ['breech', 'rib', 'frame', 'plate', 'hoop', 'grip-panel', 'link', 'fore', 'ribs'],
  extra: [['strap', 'strap', buildStrap(), 0.3], ['wire', 'silver', buildWire(), 0.2]],
});

export async function writeDezerter(outputPath) {
  const { decal, ...surfaces } = await buildDezerterTextures();
  await writeModel(outputPath, 'dezerter', buildDezerterParts(), surfaces, decal);
}

// 직접 실행했을 때만 파일을 쓴다
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = resolve(dirname(fileURLToPath(import.meta.url)), '../models/dezerter.glb');
  await writeDezerter(output);
  const { size } = await stat(output);
  console.log(`models/dezerter.glb 생성 (${(size / 1024).toFixed(0)}KB)`);
}

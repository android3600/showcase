// models-src/ 의 원본 GLB 를 압축해 models/ 에 쓴다 (npm run optimize)
import { mkdir, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Logger, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = resolve(import.meta.dirname, '..');
const SOURCE = join(ROOT, 'models-src');
const OUTPUT = join(ROOT, 'models');
const MAX_TEXTURE = 2048;
const LIMIT = 10 * 1024 * 1024;

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)}MB`;

/** 폴더가 없으면 빈 목록으로 본다 */
async function listSources() {
  try {
    return (await readdir(SOURCE)).filter((name) => /\.glb$/i.test(name)).sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function main() {
  const names = await listSources();
  if (names.length === 0) {
    console.log('압축할 파일이 없습니다. models-src 폴더에 원본 GLB 파일을 넣고 다시 실행해 주세요.');
    return;
  }

  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  await mkdir(OUTPUT, { recursive: true });
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

  for (const name of names) {
    const input = join(SOURCE, name);
    // 사이트의 목록은 소문자 확장자만 찾으므로 맞춰 쓴다
    const outputName = name.replace(/\.glb$/i, '.glb');
    const output = join(OUTPUT, outputName);
    try {
      const doc = await io.read(input);
      doc.setLogger(new Logger(Logger.Verbosity.ERROR));
      await doc.transform(
        dedup(),
        prune(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [MAX_TEXTURE, MAX_TEXTURE] }),
        meshopt({ encoder: MeshoptEncoder }),
      );
      await io.write(output, doc);

      const [before, after] = await Promise.all([stat(input), stat(output)]);
      console.log(`${outputName}: ${mb(before.size)} → ${mb(after.size)}`);
      if (after.size > LIMIT) {
        console.warn(`  경고: 10MB 를 넘습니다. 면 수나 텍스처 수를 줄인 원본을 쓰는 편이 좋습니다.`);
      }
    } catch (error) {
      // 한 파일이 깨져 있어도 나머지는 계속 처리한다
      console.error(`${name}: 압축하지 못했습니다 (${error.message})`);
      process.exitCode = 1;
    }
  }
}

await main();

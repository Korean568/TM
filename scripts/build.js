// 인터넷에 올릴 게임 화면 파일을 dist 폴더에 모읍니다. (npm run deploy가 알아서 실행)
import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
const copy = (from, to) => cp(path.join(root, from), path.join(dist, to), { recursive: true });
await Promise.all([
  copy('public', '.'),
  copy('shared', 'shared'),
  ...['three.module.js', 'three.core.js'].map((f) => copy(`node_modules/three/build/${f}`, `vendor/three/${f}`)),
  copy('node_modules/three/LICENSE', 'vendor/three/LICENSE'),
  ...['400.css', 'files', 'LICENSE'].flatMap((f) => [copy(`node_modules/@fontsource/limelight/${f}`, `vendor/title-font/${f}`), copy(`node_modules/@fontsource/song-myung/${f}`, `vendor/title-font-ko/${f}`)]),
  ...['wght.css', 'files', 'LICENSE'].map((f) => copy(`node_modules/@fontsource-variable/oswald/${f}`, `vendor/head-font/${f}`)),
  ...['wght.css', 'files', 'LICENSE'].map((f) => copy(`node_modules/@fontsource-variable/noto-sans-kr/${f}`, `vendor/body-font/${f}`)),
]);

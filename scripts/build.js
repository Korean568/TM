// 인터넷에 올릴 게임 화면 파일을 dist 폴더에 모읍니다. (npm run deploy가 알아서 실행)
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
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

// GitHub Pages는 파일을 10분 동안 저장해 두게 합니다. 파일 주소 뒤에 버전을 붙여서, 새로 배포하면 옛날 파일과 섞이지 않게 합니다 (public/js/fresh.js 참고)
const list = async (dir) => (await readdir(path.join(dist, dir))).filter((f) => f.endsWith('.js')).sort().map((f) => `${dir}/${f}`);
const code = [...await list('js'), ...await list('shared')], html = path.join(dist, 'index.html');
const hash = createHash('sha256');
for (const f of [...code, 'index.html', 'style.css']) hash.update(f + (await readFile(path.join(dist, f), 'utf8')).replaceAll('\r', ''));
const v = hash.digest('hex').slice(0, 12);
let page = await readFile(html, 'utf8');
const swap = (from, to) => { if (page.split(from).length !== 2) throw new Error(`index.html: ${from}`); page = page.replace(from, () => to); };
const imports = { three: './vendor/three/three.module.js' };
for (const f of code) { imports[`./${f}`] = `./${f}?v=${v}`; if (f.startsWith('shared/')) imports[f] = `./${f}?v=${v}`; }
swap(page.match(/<script type="importmap">.*?<\/script>/s)[0], `<meta name="build" content="${v}">\n<script type="importmap">${JSON.stringify({ imports })}</script>`);
swap('href="style.css"', `href="style.css?v=${v}"`);
swap('src="js/fresh.js"', `src="js/fresh.js?v=${v}"`);
swap('src="js/main.js"', `src="js/main.js?v=${v}"`);
await writeFile(html, page);
await writeFile(path.join(dist, 'version.txt'), v);

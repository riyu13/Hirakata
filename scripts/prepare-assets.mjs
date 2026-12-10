import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const vendorDir = path.join(rootDir, 'public', 'vendor');
const dataDir = path.join(rootDir, 'public', 'data');
fs.mkdirSync(vendorDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

fs.copyFileSync(
  path.join(rootDir, 'node_modules', 'hanzi-writer', 'dist', 'hanzi-writer.min.js'),
  path.join(vendorDir, 'hanzi-writer.min.js')
);

const chars = [
  ...'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん',
  ...'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ',
  ...'ゃゅょ',
  ...'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン',
  ...'ガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ',
  ...'ャュョ'
];

const jpDataDir = path.join(rootDir, 'node_modules', '@k1low', 'hanzi-writer-data-jp');
const bundle = {};

for (const ch of chars) {
  const filePath = path.join(jpDataDir, `${ch}.json`);
  if (fs.existsSync(filePath)) {
    const val = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const newStrokes = [];
    const newMedians = [];
    for (let i = 0; i < val.medians.length; i++) {
      const m = val.medians[i];
      const prev = newMedians[newMedians.length - 1];
      const sameTail =
        prev &&
        m.length >= 3 &&
        prev.length >= 3 &&
        JSON.stringify(m.slice(-3)) === JSON.stringify(prev.slice(-3));
      const isOffCanvas = m.some(([x, y]) => x < 0 || y < -150);
      if ((sameTail || isOffCanvas) && newStrokes.length > 0) {
        newStrokes[newStrokes.length - 1] += ' ' + val.strokes[i];
      } else {
        newStrokes.push(val.strokes[i]);
        newMedians.push(m);
      }
    }
    bundle[ch] = {
      strokes: newStrokes,
      medians: newMedians
    };
  }
}

const outPath = path.join(dataDir, 'kana-strokes.json');
fs.writeFileSync(outPath, JSON.stringify(bundle));
console.log(`Prepared ${Object.keys(bundle).length} normalized kana stroke definitions -> ${outPath}`);

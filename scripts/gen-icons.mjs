import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = dirname(fileURLToPath(import.meta.url));
const svgPath = join(__dirname, '../src/popup/logo-mark.svg');
const svgBuffer = readFileSync(svgPath);

mkdirSync('public/icons', { recursive: true });

for (const size of [16, 48, 128]) {
  const density = size <= 16 ? 320 : 144;
  await sharp(svgBuffer, { density })
    .resize(size, size, { fit: 'fill' })
    .png()
    .toFile(`public/icons/icon-${size}.png`);
}

console.log('Wrote public/icons/icon-{16,48,128}.png');

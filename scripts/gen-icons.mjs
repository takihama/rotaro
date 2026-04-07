import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

mkdirSync('public/icons', { recursive: true });

for (const size of [16, 48, 128]) {
  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: { r: 214, g: 90, b: 31, alpha: 1 },
    },
  })
    .png()
    .toFile(`public/icons/icon-${size}.png`);
}

console.log('Wrote public/icons/icon-{16,48,128}.png');

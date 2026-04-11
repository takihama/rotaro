import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = join(root, 'dist');
const manifest = join(dist, 'manifest.json');
const out = join(root, 'rotaro-chrome-store.zip');

if (!existsSync(manifest)) {
  console.error('No dist/manifest.json. Run: bun run build');
  process.exit(1);
}

const proc = Bun.spawn(['zip', '-X', '-r', out, '.'], {
  cwd: dist,
  stdout: 'inherit',
  stderr: 'inherit',
});

const code = await proc.exited;
if (code === 0) {
  console.log(`Wrote ${out}`);
}
process.exit(code);

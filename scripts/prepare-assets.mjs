// Build the versioned gzip scene cache before `next dev` / `next build`.
// Static hosts don't reliably compress .glb / .hdr, so both originals stay in place
// as fallbacks and these byte-identical streams get their own immutable URLs.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const cacheDir = join('public', 'scene-cache');
const sources = [
  ['CAROUSEL_GZIP', join('public', 'models', 'carousel.glb')],
  ['STUDIO_GZIP', join('public', 'env', 'studio.hdr')],
];

// The directory is generated, so start from scratch every time. This removes
// hashes left by previous asset versions instead of letting them pile up.
rmSync(cacheDir, { recursive: true, force: true });
mkdirSync(cacheDir, { recursive: true });

const manifest = {};
for (const [key, source] of sources) {
  const bytes = readFileSync(source);
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const file = `${basename(source)}.${version}.bin`;
  writeFileSync(join(cacheDir, file), gzipSync(bytes, { level: 9 }));
  manifest[key] = `/scene-cache/${file}`;
}

const manifestFile = join(cacheDir, 'manifest.json');
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`scene-cache: ${Object.values(manifest).join(', ')}`);

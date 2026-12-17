import type { NextConfig } from 'next';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { gzipSync } from 'node:zlib';

// Static hosts don't reliably compress .glb / .hdr. Keep both originals for
// older browsers and publish byte-identical gzip streams under versioned URLs.
function packedAsset(source: string) {
  const bytes = readFileSync(join('public', source));
  const version = createHash('sha256').update(bytes).digest('hex').slice(0, 16);
  const url = `/scene-cache/${basename(source)}.${version}.bin`;
  const file = join('public', url);
  if (!existsSync(file)) {
    mkdirSync('public/scene-cache', { recursive: true });
    writeFileSync(file, gzipSync(bytes, { level: 9 }));
  }
  return url;
}

/*
  Static export: `npm run build` writes plain HTML, CSS and JS to out/, so any static host
  (EdgeOne Pages, Vercel) can serve it without a server. With trailingSlash every page is a
  folder: /about/ is out/about/index.html.
*/
const nextConfig: NextConfig = {
  env: {
    CAROUSEL_GZIP: packedAsset('models/carousel.glb'),
    STUDIO_GZIP: packedAsset('env/studio.hdr'),
  },
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: {
    // one 404 page for both root layouts (English at /, Chinese at /zh/)
    globalNotFound: true,
  },
};

export default nextConfig;

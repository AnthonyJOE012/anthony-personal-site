import type { NextConfig } from 'next';

/*
  Static export: `npm run build` writes plain HTML, CSS and JS to out/, so any static host
  (EdgeOne Pages, Vercel) can serve it without a server. With trailingSlash every page is a
  folder: /about/ is out/about/index.html.
*/
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  experimental: {
    // one 404 page for both root layouts (English at /, Chinese at /zh/)
    globalNotFound: true,
  },
};

export default nextConfig;

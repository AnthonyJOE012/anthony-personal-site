// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Static output: every page is pre-built to plain HTML, so the site can be hosted
// anywhere (EdgeOne Pages, Vercel, or a plain server).
export default defineConfig({
  integrations: [react()],
  i18n: {
    // English lives at /, Chinese at /zh/
    defaultLocale: 'en',
    locales: ['en', 'zh'],
    routing: { prefixDefaultLocale: false },
  },
  build: { format: 'directory' },
  devToolbar: { enabled: false },
});

/*
  404 for any address that is not a page (out/404.html after the build).
  It skips both root layouts, so it brings its own <html> and global styles.
*/
import type { Metadata } from 'next';
import PointerEffects from '@/components/PointerEffects';
import { MenuProvider } from '@/components/CommandMenu';
import '@/styles/global.css';
import styles from '@/views/notfound.module.css';

export const metadata: Metadata = {
  title: '404 · Anthony',
  icons: { icon: { url: '/favicon.svg', type: 'image/svg+xml' } },
};

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <PointerEffects />
        <MenuProvider locale="en" />
        <main className={styles.page}>
          <h1 className={styles.code}>404</h1>
          <p>
            This page doesn’t exist.{' '}
            <a className="link" href="/">
              back home
            </a>
          </p>
          <p lang="zh-CN">
            这个页面不存在。
            <a className="link" href="/zh/">
              回到首页
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}

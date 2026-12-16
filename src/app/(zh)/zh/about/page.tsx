/* /zh/about/ */
import type { Metadata } from 'next';
import { ui } from '@/i18n/ui';
import AboutView from '@/views/AboutView';

export const metadata: Metadata = { title: ui.zh.nav.about };

export default function Page() {
  return <AboutView locale="zh" />;
}

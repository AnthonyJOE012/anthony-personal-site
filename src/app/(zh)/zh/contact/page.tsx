/* /zh/contact/ */
import type { Metadata } from 'next';
import { ui } from '@/i18n/ui';
import ContactView from '@/views/ContactView';

export const metadata: Metadata = { title: ui.zh.nav.contact };

export default function Page() {
  return <ContactView locale="zh" />;
}

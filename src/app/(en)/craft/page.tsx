/* /craft/ */
import type { Metadata } from 'next';
import { ui } from '@/i18n/ui';
import CraftView from '@/views/CraftView';

export const metadata: Metadata = { title: ui.en.nav.craft };

export default function Page() {
  return <CraftView locale="en" />;
}

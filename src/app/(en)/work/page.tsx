/* /work/ */
import type { Metadata } from 'next';
import { ui } from '@/i18n/ui';
import WorkView from '@/views/WorkView';

export const metadata: Metadata = { title: ui.en.nav.work };

export default function Page() {
  return <WorkView locale="en" />;
}

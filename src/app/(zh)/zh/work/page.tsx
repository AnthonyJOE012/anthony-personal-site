/* /zh/work/ */
import type { Metadata } from 'next';
import { ui } from '@/i18n/ui';
import WorkView from '@/views/WorkView';

export const metadata: Metadata = { title: ui.zh.nav.work };

export default function Page() {
  return <WorkView locale="zh" />;
}

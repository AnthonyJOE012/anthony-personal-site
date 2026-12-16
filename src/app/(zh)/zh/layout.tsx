/* Root layout of the Chinese pages (/zh/…): <html lang="zh-CN">. */
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import SiteDocument from '@/components/SiteDocument';
import { siteMetadata, siteViewport } from '@/data/site';

export const metadata: Metadata = siteMetadata('zh');
export const viewport: Viewport = siteViewport;

export default function ChineseLayout({ children }: { children: ReactNode }) {
  return <SiteDocument locale="zh">{children}</SiteDocument>;
}

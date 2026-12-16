/* Root layout of the English pages (/…): <html lang="en">. */
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import SiteDocument from '@/components/SiteDocument';
import { siteMetadata, siteViewport } from '@/data/site';

export const metadata: Metadata = siteMetadata('en');
export const viewport: Viewport = siteViewport;

export default function EnglishLayout({ children }: { children: ReactNode }) {
  return <SiteDocument locale="en">{children}</SiteDocument>;
}

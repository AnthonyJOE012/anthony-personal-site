'use client';
/*
  The carousel as used on the site: project links use Next.js navigation (no full page load),
  and destination pages wait for the first 3D frame before using the connection.
  HomeCarousel itself stays free of Next.js so the Figma code layer can reuse it.
*/
import { useRouter } from 'next/navigation';
import { projectHref, projects } from '@/data/projects';
import { localePath, ui } from '@/i18n/ui';
import HomeCarousel, { type HomeCarouselProps } from './HomeCarousel';

export default function SiteCarousel(props: Omit<HomeCarouselProps, 'onNavigate' | 'onSceneReady'>) {
  const router = useRouter();
  const locale = props.locale ?? 'en';
  const prefetchDestinations = () => {
    for (const key of Object.keys(ui[locale].nav)) {
      router.prefetch(localePath(locale, `/${key}/`));
    }
    for (const project of projects) {
      if (project.slug) router.prefetch(projectHref(project, locale));
    }
  };
  return (
    <HomeCarousel
      posterBase="/images/carousel/"
      onSceneReady={prefetchDestinations}
      {...props}
      onNavigate={(href) => router.push(href)}
    />
  );
}

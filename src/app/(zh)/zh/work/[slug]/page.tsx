/* /zh/work/<slug>/: one page per project in src/data/projects.ts, made at build time */
import type { Metadata } from 'next';
import { projectBySlug, projectSlugs } from '@/data/projects';
import ProjectView from '@/views/ProjectView';

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return projectSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: projectBySlug(slug)?.title.zh };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  return <ProjectView locale="zh" slug={slug} />;
}

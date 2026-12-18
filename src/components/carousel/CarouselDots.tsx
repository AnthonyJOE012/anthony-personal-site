import type { CSSProperties } from 'react';
import { projects, type Locale, type Project } from '../../data/projects';
import { ui } from '../../i18n/ui';

const dotTitle = (project: Project, locale: Locale) =>
  project.slug ? project.title[locale] : ui[locale].soon;

export default function CarouselDots({
  current,
  locale,
  onSelect,
  showCurrentLabel = true,
  loading = false,
}: {
  current: number;
  locale: Locale;
  onSelect: (index: number) => void;
  /** The 3D scene is still pending: the dots temporarily become the loading wave. */
  loading?: boolean;
  /** The 3D view renders the current project as a small floating card instead. */
  showCurrentLabel?: boolean;
}) {
  return (
    <nav
      className="hc-dots"
      aria-label={ui[locale].projects}
      aria-busy={loading || undefined}
      data-loading={loading ? '' : undefined}
      style={{ '--hc-dot-count': projects.length } as CSSProperties}
    >
      {projects.map((project, index) => (
        <button
          key={project.num}
          type="button"
          className="hc-dot"
          disabled={loading}
          style={{ '--hc-dot-index': index } as CSSProperties}
          aria-current={index === current ? 'true' : undefined}
          aria-label={`${project.num} ${dotTitle(project, locale)}`}
          onClick={() => onSelect(index)}
        >
          {(index !== current || showCurrentLabel) && (
            <span className="hc-dot__label" aria-hidden="true">
              <span className="hc-dot__label-inner">{dotTitle(project, locale)}</span>
            </span>
          )}
        </button>
      ))}
    </nav>
  );
}

export { dotTitle };

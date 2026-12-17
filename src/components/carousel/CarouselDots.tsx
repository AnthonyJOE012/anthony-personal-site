import { projects, type Locale, type Project } from '../../data/projects';
import { ui } from '../../i18n/ui';

const dotTitle = (project: Project, locale: Locale) =>
  project.slug ? project.title[locale] : ui[locale].soon;

export default function CarouselDots({
  current,
  locale,
  onSelect,
  showCurrentLabel = true,
}: {
  current: number;
  locale: Locale;
  onSelect: (index: number) => void;
  /** The 3D view renders the current project as a small floating card instead. */
  showCurrentLabel?: boolean;
}) {
  return (
    <nav className="hc-dots" aria-label={ui[locale].projects}>
      {projects.map((project, index) => (
        <button
          key={project.num}
          type="button"
          className="hc-dot"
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

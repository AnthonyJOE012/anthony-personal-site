import type { MouseEvent, RefObject } from 'react';
import { projectHref, projects, type Locale, type Project } from '../../data/projects';

function CardPanel({ project, locale }: { project: Project; locale: Locale }) {
  return (
    <span className="hc-card__panel">
      <span className="hc-card__thumb" />
      <span className="hc-card__title">{project.cardTitle[locale]}</span>
      <span className="hc-card__line">{project.line[locale]}</span>
      <span className="hc-card__num">{project.num}</span>
    </span>
  );
}

function followProjectLink(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  navigate: boolean,
  onNavigate?: (href: string) => void,
) {
  if (!navigate) {
    event.preventDefault();
    return;
  }
  if (onNavigate && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    onNavigate(href);
  }
}

export function ProjectCard({
  cardRef,
  project,
  locale,
  href,
  open,
  floating = false,
  morph = false,
  navigate,
  onNavigate,
}: {
  cardRef: RefObject<HTMLAnchorElement | null>;
  project: Project;
  locale: Locale;
  href?: string;
  open: boolean;
  floating?: boolean;
  /** Expanded from the small card: use the card-extending morph instead of the default rise. */
  morph?: boolean;
  navigate: boolean;
  onNavigate?: (href: string) => void;
}) {
  return (
    <a
      ref={cardRef}
      className={`hc-card${open ? ' is-open' : ''}`}
      href={href}
      data-floating={floating ? '' : undefined}
      data-morph={morph ? '' : undefined}
      aria-hidden={!open}
      tabIndex={-1}
      onClick={(event) => {
        if (!href) {
          event.preventDefault();
          return;
        }
        followProjectLink(event, href, navigate, onNavigate);
      }}
    >
      <CardPanel project={project} locale={locale} />
    </a>
  );
}

export function HoldCards({
  locale,
  held,
  registerRef,
  navigate,
  onNavigate,
}: {
  locale: Locale;
  held: number[];
  registerRef: (index: number, node: HTMLAnchorElement | null) => void;
  navigate: boolean;
  onNavigate?: (href: string) => void;
}) {
  return projects.map((project, index) => {
    const href = projectHref(project, locale);
    const shown = held.includes(index);
    return (
      <a
        key={`hold-${project.num}`}
        ref={(node) => registerRef(index, node)}
        data-hold={project.num}
        className={`hc-card hc-card--hold${shown ? ' is-open' : ''}`}
        href={href}
        style={shown ? { zIndex: 2 + held.length - held.indexOf(index) } : undefined}
        aria-hidden={!shown}
        tabIndex={-1}
        onClick={(event) => followProjectLink(event, href, navigate, onNavigate)}
      >
        <CardPanel project={project} locale={locale} />
      </a>
    );
  });
}

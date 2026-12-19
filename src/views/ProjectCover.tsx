/* A work-page cover, shared by the twelve projects and the "others" blocks. */
import type { ProjectCover as ProjectCoverData } from '../data/projects';
import styles from './subpage.module.css';

export default function ProjectCover({ cover }: { cover: ProjectCoverData }) {
  if (cover.type === 'video') {
    return (
      <video
        className={styles.stageMedia}
        src={cover.src}
        poster={cover.poster}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
      />
    );
  }

  return (
    <img
      className={styles.stageMedia}
      src={cover.src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
    />
  );
}

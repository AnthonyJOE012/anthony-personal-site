/*
  The body of a project page. The blocks and their text live in src/data/projects.ts,
  already chosen for the page's language; add a new block type here when the unions in
  projects.ts gain one.
*/
import type { ProjectBlock } from '../data/projects';
import styles from './project.module.css';

function assertNever(value: never): never {
  throw new Error(`Unknown project block: ${JSON.stringify(value)}`);
}

function Caption({ children }: { children: string }) {
  return <figcaption className={styles.caption}>{children}</figcaption>;
}

export default function ProjectBlocks({ blocks }: { blocks: ProjectBlock[] }) {
  if (blocks.length === 0) return null;

  return (
    <div className={styles.blocks}>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'text':
            return (
              <section key={index} className={styles.textBlock}>
                {block.heading && <h2 className={styles.blockHeading}>{block.heading}</h2>}
                {block.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex} className={styles.paragraph}>
                    {paragraph}
                  </p>
                ))}
              </section>
            );

          case 'image':
            return (
              <figure key={index} className={styles.figure}>
                <img
                  className={styles.media}
                  src={block.src}
                  alt={block.alt}
                  width={block.width}
                  height={block.height}
                  loading="lazy"
                  decoding="async"
                />
                {block.caption && <Caption>{block.caption}</Caption>}
              </figure>
            );

          case 'video':
            return (
              <figure key={index} className={styles.figure}>
                <video
                  className={styles.media}
                  src={block.src}
                  poster={block.poster}
                  aria-label={block.alt}
                  autoPlay={block.autoplay === true}
                  muted={block.autoplay === true}
                  loop={block.loop === true}
                  controls={block.controls ?? true}
                  playsInline
                  preload="metadata"
                />
                {block.caption && <Caption>{block.caption}</Caption>}
              </figure>
            );

          case 'gallery':
            return (
              <div key={index} className={styles.gallery} data-columns={block.columns ?? 2}>
                {block.images.map((image, imageIndex) => (
                  <figure key={imageIndex} className={styles.galleryItem}>
                    <img
                      className={styles.media}
                      src={image.src}
                      alt={image.alt}
                      width={image.width}
                      height={image.height}
                      loading="lazy"
                      decoding="async"
                    />
                    {image.caption && <Caption>{image.caption}</Caption>}
                  </figure>
                ))}
              </div>
            );

          default:
            return assertNever(block);
        }
      })}
    </div>
  );
}

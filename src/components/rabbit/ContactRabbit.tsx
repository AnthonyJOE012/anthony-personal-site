'use client';
/*
  The 3D rabbit of the contact page, in place of the rabbit picture of the Figma frame. Loads
  after the page (three.js and the model come in their own chunk), fades in when the first frame
  is drawn, and leans towards the pointer. Without WebGL, or with Save-Data on, there is no rabbit.
*/
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Framing, Pointer } from './RabbitScene';
import styles from './rabbit.module.css';

const RabbitScene = lazy(() => import('./RabbitScene'));

// The picture in Figma is 4:3. On desktop it sits at (399, -96), 2112 x 1584 in the 1920 frame
// and the canvas starts at x = 600; on mobile it sits at (-12.7, 500.6), 448.7 x 336.7, inside
// the 336 x 378 box at (33, 480). The camera below draws the whole picture. Rabbit 11 is not the
// rabbit of that picture (a longer body, the head lower), so it is raised 10 degrees nose-up and
// fitted to the eye of the picture and the height of its ears: seen from the side, 10 degrees
// towards the head and 9 degrees above.
const CAMERA = {
  position: [-0.947, 0.827, 4.852] as [number, number, number],
  target: [-0.092, 0.046, 0] as [number, number, number],
  fov: 30,
  tilt: (10 * Math.PI) / 180,
};
const DESKTOP: Framing = { ...CAMERA, region: { x: (600 - 399) / 2112, y: 96 / 1584, w: 1320 / 2112 } };
const MOBILE: Framing = { ...CAMERA, region: { x: (33 + 12.7) / 448.7, y: (480 - 500.6) / 336.7, w: 336 / 448.7 } };

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export default function ContactRabbit({ modelUrl = '/models/rabbit-11.glb' }: { modelUrl?: string }) {
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [mobile, setMobile] = useState(false);
  const pointer = useRef<Pointer>({ x: 0, y: 0 });
  const wake = useRef<(() => void) | null>(null);

  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    setOn(!saveData && canUseWebGL());
    const narrow = window.matchMedia('(max-width: 899px)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMobile(narrow.matches);
    update();
    narrow.addEventListener('change', update);
    const move = (e: PointerEvent) => {
      if (reduced.matches || e.pointerType === 'touch') return;
      pointer.current = { x: (e.clientX / window.innerWidth) * 2 - 1, y: 1 - (e.clientY / window.innerHeight) * 2 };
      wake.current?.();
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      narrow.removeEventListener('change', update);
      window.removeEventListener('pointermove', move);
    };
  }, []);

  if (!on) return null;
  return (
    <div className={styles.rabbit} data-ready={ready || undefined} aria-hidden="true">
      <Suspense fallback={null}>
        <RabbitScene
          className={styles.canvas}
          modelUrl={modelUrl}
          framing={mobile ? MOBILE : DESKTOP}
          pointer={pointer}
          wake={wake}
          onReady={() => setReady(true)}
        />
      </Suspense>
    </div>
  );
}

'use client';
/*
  The contact rabbit: rabbit 11 ("Dash") of LaRonde-III.blend on its own, without the pole parts
  (public/models/rabbit-11.glb, see tools/model/README.md), in the same Blender studio light as
  the carousel, placed like the rabbit image in the Figma contact frame. It leans a little towards
  the pointer. Renders only while something moves (frameloop "demand").
*/
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { prepareMaterials, updateRabbitUniforms, type RabbitLook } from '../carousel/materials';
import { EXPOSURE, KEY, STUDIO_HDR, type PanelLight } from '../carousel/studio';
import { addEyeGlow, type EyeGlowLook } from './eyeGlow';

/** Close up: less scatter than on the carousel, so the body keeps its shape, and more warm light
 * through the ears and legs. */
const LOOK: RabbitLook = { scatter: 0.12, rim: 0.35, panels: 0.5, eye: 1.4, thin: 0.35, under: 0.55, albedo: 0.6 };

/** The soft red haze round the eye, like a Gaussian blur of the painted red. */
const EYE_GLOW: EyeGlowLook = { color: '#ff1a1a', opacity: 0.55, spread: 2.6 };

/**
 * Warm panels for the close-up (rabbit space, metres): one behind the rabbit and low, shining
 * through the belly and legs towards the camera; one above and behind for the ears.
 */
/** Room light against key light for the close-up (the carousel uses 1 and 1). */
const ENV_INTENSITY = 0.8;
const KEY_GAIN = 1.35;

const PANELS: PanelLight[] = [
  { position: [0.25, -0.55, -1.9], normal: [0, 0.25, 1], power: 120 },
  { position: [0.6, 1.4, -1.6], normal: [-0.2, -0.45, 0.85], power: 70 },
];

/**
 * The camera of the whole 4:3 rabbit picture placed in Figma (position, target and vertical fov
 * of that picture), and the part of it the canvas shows: left edge x, top edge y and width w as
 * fractions of the picture. The height follows from the canvas, so a taller window shows more
 * of the legs instead of cutting them off.
 */
export interface Framing {
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  region: { x: number; y: number; w: number };
  /** the rabbit raised nose-up by this angle (radians) */
  tilt: number;
}

export interface Pointer {
  x: number; // -1 (left) .. 1 (right)
  y: number; // -1 (bottom) .. 1 (top)
}

function Studio({ url }: { url: string }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const hdr = useLoader(HDRLoader, url);
  useLayoutEffect(() => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromEquirectangular(hdr);
    scene.environment = target.texture;
    // closer up the room light is turned down against the key light, for more shape
    scene.environmentIntensity = ENV_INTENSITY;
    pmrem.dispose();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene, hdr]);
  return null;
}

function CameraFraming({ framing }: { framing: Framing }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera & { manual?: boolean };
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  useLayoutEffect(() => {
    camera.manual = true; // keep react-three-fiber from resetting the aspect on resize
    const FULL_W = 4000;
    const FULL_H = 3000;
    const { x, y, w } = framing.region;
    const h = (w * FULL_W) / FULL_H / (width / Math.max(height, 1));
    camera.fov = framing.fov;
    camera.aspect = FULL_W / FULL_H;
    camera.near = 0.1;
    camera.far = 50;
    camera.setViewOffset(FULL_W, FULL_H, x * FULL_W, y * FULL_H, w * FULL_W, h * FULL_H);
    camera.position.set(...framing.position);
    camera.lookAt(new THREE.Vector3(...framing.target));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [camera, framing, width, height]);
  return null;
}

interface RabbitProps {
  url: string;
  tilt: number;
  pointer: React.RefObject<Pointer>;
  onReady: () => void;
}

function Rabbit({ url, tilt, pointer, onReady }: RabbitProps) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const camera = useThree((s) => s.camera);
  // once per model, however often this runs (React runs it twice in development)
  const { root, uniforms } = useMemo(() => {
    const scene = gltf.scene;
    const prepared = { root: scene, uniforms: prepareMaterials(scene, LOOK, PANELS) };
    addEyeGlow(scene, EYE_GLOW);
    return prepared;
  }, [gltf]);
  const turn = useRef<THREE.Group>(null);
  const motion = useRef({ yaw: 0, pitch: 0, vyaw: 0, vpitch: 0 });
  const announced = useRef(false);

  useFrame((state, delta) => {
    const dt = delta > 0.25 ? 1 / 60 : Math.min(delta, 0.05);
    const m = motion.current;
    const p = pointer.current ?? { x: 0, y: 0 };
    // lean towards the pointer: a soft spring, no overshoot to speak of
    const targetYaw = p.x * 0.16;
    const targetPitch = -p.y * 0.07;
    const k = 40;
    const c = 2 * Math.sqrt(k) * 0.9;
    m.vyaw += (-k * (m.yaw - targetYaw) - c * m.vyaw) * dt;
    m.vpitch += (-k * (m.pitch - targetPitch) - c * m.vpitch) * dt;
    m.yaw += m.vyaw * dt;
    m.pitch += m.vpitch * dt;
    if (turn.current) {
      turn.current.rotation.set(m.pitch, m.yaw, 0);
      turn.current.updateMatrixWorld();
    }
    // the warm panels stay put in the studio while the rabbit turns
    updateRabbitUniforms(uniforms, camera);
    const moving =
      Math.abs(m.yaw - targetYaw) > 1e-4 ||
      Math.abs(m.pitch - targetPitch) > 1e-4 ||
      Math.abs(m.vyaw) > 1e-4 ||
      Math.abs(m.vpitch) > 1e-4;
    if (moving) state.invalidate();
    if (!announced.current) {
      announced.current = true;
      requestAnimationFrame(() => requestAnimationFrame(onReady));
    }
  });

  return (
    <group ref={turn}>
      <group rotation={[0, 0, -tilt]}>
        <primitive object={root} />
      </group>
    </group>
  );
}

/** Sets up an invalidate hook so pointer moves can wake the demand loop. */
function Waker({ wake }: { wake: React.RefObject<(() => void) | null> }) {
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    wake.current = () => invalidate();
    return () => {
      wake.current = null;
    };
  }, [invalidate, wake]);
  return null;
}

export interface RabbitSceneProps {
  modelUrl: string;
  framing: Framing;
  pointer: React.RefObject<Pointer>;
  wake: React.RefObject<(() => void) | null>;
  onReady: () => void;
  className?: string;
  envUrl?: string;
}

const GL_PROPS = {
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance' as const,
  toneMapping: THREE.NeutralToneMapping,
  toneMappingExposure: EXPOSURE,
};

export default function RabbitScene({
  modelUrl,
  framing,
  pointer,
  wake,
  onReady,
  className,
  envUrl = STUDIO_HDR,
}: RabbitSceneProps) {
  const keyPosition = useMemo(() => KEY.direction.clone().multiplyScalar(10).toArray(), []);
  return (
    <Canvas className={className} frameloop="demand" dpr={[1, 1.75]} gl={GL_PROPS} aria-hidden="true">
      <CameraFraming framing={framing} />
      <Waker wake={wake} />
      <directionalLight color={KEY.color} intensity={KEY.intensity * KEY_GAIN} position={keyPosition} />
      <Suspense fallback={null}>
        <Studio url={envUrl} />
        <Rabbit url={modelUrl} tilt={framing.tilt} pointer={pointer} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}

'use client';
/*
  The 3D carousel: the La Ronde model, its camera from Blender ("01 Portrait") and the Blender
  photo studio (a Cycles panorama for the soft light plus the main softbox as the one shadow
  light, see studio.ts). Renders only when something moves (frameloop "demand").
*/
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { projects } from '../../data/projects';
import type { Rig, RabbitRect } from './controller';
import { bob, camera as cameraMeta, seats, spring } from './rig';
import { CAROUSEL_RABBIT, prepareMaterials, updateRabbitUniforms } from './materials';
import { EXPOSURE, KEY, STUDIO_HDR } from './studio';

/** How far a rabbit rises when hovered (model units; a seat is about 5.4 from the pole). */
const LIFT = 0.2;

// Blender camera "01 Portrait" (84.2 mm lens, 36 mm sensor) renders 2880 x 2160. The Figma index
// shows a crop of that render (image fill "LaRonde-III 1", CROP transform below); the camera
// renders exactly that crop, so the 3D view lines up with the Figma frame.
const RENDER_W = 2880;
const RENDER_H = 2160;
const CROP = { x: 0.03912908583879471, y: 0.09912702441215515, w: 0.9234464764595032, h: 0.8097112774848938 };
const LOOK_AT = new THREE.Vector3(...cameraMeta.position).addScaledVector(
  new THREE.Vector3(...cameraMeta.forward),
  38.7,
);

function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera & { manual?: boolean };
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  useLayoutEffect(() => {
    camera.manual = true; // keep react-three-fiber from resetting the aspect on resize
    camera.fov = cameraMeta.fov_vertical_deg_at_4x3;
    camera.aspect = RENDER_W / RENDER_H;
    camera.near = 1;
    camera.far = 200;
    camera.setViewOffset(
      RENDER_W,
      RENDER_H,
      CROP.x * RENDER_W,
      CROP.y * RENDER_H,
      CROP.w * RENDER_W,
      CROP.h * RENDER_H,
    );
    camera.position.set(...(cameraMeta.position as [number, number, number]));
    camera.lookAt(LOOK_AT);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }, [camera, width, height]);
  return null;
}

/** The studio panorama as image-based light (not as background: the page stays white). */
function StudioEnvironment({ url }: { url: string }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const hdr = useLoader(HDRLoader, url);
  useLayoutEffect(() => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromEquirectangular(hdr);
    scene.environment = target.texture;
    scene.environmentIntensity = 1;
    pmrem.dispose();
    return () => {
      scene.environment = null;
      target.dispose();
    };
  }, [gl, scene, hdr]);
  return null;
}

/** "01 Main softbox": a 5 m disc, so its shadows are soft. */
function KeyLight({ shadows }: { shadows: boolean }) {
  const position = useMemo(() => KEY.direction.clone().multiplyScalar(22).toArray(), []);
  return (
    <directionalLight
      color={KEY.color}
      intensity={KEY.intensity}
      position={position}
      castShadow={shadows}
      shadow-mapSize={[1024, 1024]}
      shadow-camera-left={-9.5}
      shadow-camera-right={9.5}
      shadow-camera-top={9.5}
      shadow-camera-bottom={-9.5}
      shadow-camera-near={8}
      shadow-camera-far={38}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
      shadow-radius={14}
      shadow-blurSamples={20}
    />
  );
}

/** Corners of the bounding box of everything under node, in node's own space. */
function localCorners(node: THREE.Object3D): THREE.Vector3[] {
  node.updateWorldMatrix(true, true);
  const inverse = node.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const relative = new THREE.Matrix4();
  node.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    relative.multiplyMatrices(inverse, mesh.matrixWorld);
    box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(relative));
  });
  const { min, max } = box;
  const corners: THREE.Vector3[] = [];
  for (const x of [min.x, max.x])
    for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) corners.push(new THREE.Vector3(x, y, z));
  return corners;
}

interface ModelProps {
  rig: Rig;
  url: string;
  shadows: boolean;
  onReady: () => void;
}

function Model({ rig, url, shadows, onReady }: ModelProps) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);

  const parts = useMemo(() => {
    const root = gltf.scene;
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = shadows && !mesh.userData.sheer; // the silk passes never cast
      mesh.receiveShadow = shadows;
    });
    // once per model, however often this runs (React runs it twice in development)
    const rabbitUniforms = prepareMaterials(root, CAROUSEL_RABBIT);
    const turn = root.getObjectByName('turn');
    if (!turn) throw new Error('carousel.glb has no "turn" node');
    const seatParts = seats.map((seat) => {
      const node = root.getObjectByName(seat.node);
      if (!node) throw new Error(`carousel.glb has no "${seat.node}" node`);
      return { seat, node, base: node.position.y, project: projects.findIndex((p) => p.seat === seat.node) };
    });
    const rabbits = projects.map((p) => {
      const part = seatParts.find((s) => s.seat.node === p.seat)!;
      return { part, corners: localCorners(part.node) };
    });
    return { root, turn, seatParts, rabbits, rabbitUniforms };
  }, [gltf, shadows]);

  // projection helpers handed to the DOM side
  const scratch = useMemo(() => new THREE.Vector3(), []);
  useLayoutEffect(() => {
    rig.invalidate = () => invalidate();
    rig.rect = (index: number): RabbitRect | null => {
      const rabbit = parts.rabbits[index];
      if (!rabbit) return null;
      const m = rabbit.part.node.matrixWorld;
      let left = Infinity;
      let right = -Infinity;
      let top = Infinity;
      let bottom = -Infinity;
      let cz = 0;
      for (const c of rabbit.corners) {
        scratch.copy(c).applyMatrix4(m);
        cz += scratch.distanceTo(camera.position) / 8;
        scratch.project(camera);
        const x = ((scratch.x + 1) / 2) * size.width;
        const y = ((1 - scratch.y) / 2) * size.height;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
      return { left, right, top, bottom, cx: (left + right) / 2, depth: cz };
    };
    invalidate();
    return () => {
      rig.invalidate = () => {};
      rig.rect = () => null;
    };
  }, [rig, parts, camera, size, scratch, invalidate]);

  const announced = useRef(false);
  useFrame((state, delta) => {
    updateRabbitUniforms(parts.rabbitUniforms, camera);
    // after a pause the first delta is the whole pause; slow frames are capped so nothing jumps
    const dt = delta > 0.25 ? 1 / 60 : Math.min(delta, 0.1);
    let moving = false;

    const omega = rig.dragging ? 30 : rig.omega;
    [rig.value, rig.velocity] = spring(rig.value, rig.velocity, rig.target, omega, dt);
    if (Math.abs(rig.value - rig.target) < 1e-4 && Math.abs(rig.velocity) < 1e-3) {
      rig.value = rig.target;
      rig.velocity = 0;
    } else {
      moving = true;
    }
    parts.turn.rotation.y = rig.value;

    // hover lift: a light spring with a little overshoot, stepped at 120 Hz
    const steps = Math.max(1, Math.ceil(dt * 120));
    const h = dt / steps;
    for (let k = 0; k < rig.lift.length; k++) {
      let x = rig.lift[k];
      let v = rig.liftVelocity[k];
      const t = rig.liftTarget[k];
      for (let i = 0; i < steps; i++) {
        v += (-(18 * 18) * (x - t) - 2 * 0.5 * 18 * v) * h;
        x += v * h;
      }
      if (Math.abs(x - t) < 1e-3 && Math.abs(v) < 1e-2) {
        x = t;
        v = 0;
      } else {
        moving = true;
      }
      rig.lift[k] = x;
      rig.liftVelocity[k] = v;
    }

    for (const p of parts.seatParts) {
      p.node.position.y = p.base + bob(p.seat, rig.value) + (p.project >= 0 ? LIFT * rig.lift[p.project] : 0);
    }
    parts.root.updateMatrixWorld();
    rig.onFrame?.();
    if (moving) state.invalidate();
    if (!announced.current) {
      announced.current = true;
      requestAnimationFrame(() => requestAnimationFrame(onReady));
    }
  });

  return <primitive object={parts.root} />;
}

const CAMERA_PROPS = {
  position: cameraMeta.position as [number, number, number],
  near: 1,
  far: 200,
  fov: cameraMeta.fov_vertical_deg_at_4x3,
};
// Opaque on the white page, so the silk can tint what is behind it (see materials.ts).
const GL_PROPS = {
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance' as const,
  toneMapping: THREE.NeutralToneMapping,
  toneMappingExposure: EXPOSURE,
};

export interface CarouselSceneProps {
  rig: Rig;
  modelUrl: string;
  envUrl?: string;
  shadows?: boolean;
  onReady: () => void;
  className?: string;
}

export default function CarouselScene({
  rig,
  modelUrl,
  envUrl = STUDIO_HDR,
  shadows = true,
  onReady,
  className,
}: CarouselSceneProps) {
  return (
    <Canvas
      className={className}
      frameloop="demand"
      dpr={[1, 2]}
      shadows={shadows ? 'variance' : false}
      gl={GL_PROPS}
      camera={CAMERA_PROPS}
      aria-hidden="true"
    >
      <color attach="background" args={['#ffffff']} />
      <CameraRig />
      <KeyLight shadows={shadows} />
      <Suspense fallback={null}>
        <StudioEnvironment url={envUrl} />
        <Model rig={rig} url={modelUrl} shadows={shadows} onReady={onReady} />
      </Suspense>
    </Canvas>
  );
}

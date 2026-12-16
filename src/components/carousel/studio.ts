/*
  The photo studio of LaRonde-III.blend, measured for three.js.

  public/env/studio.hdr is a Cycles panorama of the studio taken from the middle of the carousel
  (0, 0, 4 in Blender): the cyclorama, the glowing white floor and every softbox except the main
  one, in three.js orientation. The main softbox ("01 Main softbox") is the one light that throws
  clear shadows, so it is a shadow-casting directional light instead, with the strength measured
  from the same panorama. Units are the ones Cycles uses, so the Blender exposure carries over.
*/
import * as THREE from 'three';

/** Blender colour management: Khronos PBR Neutral view, exposure -0.395 stops. */
export const EXPOSURE = 2 ** -0.395;

/** "01 Main softbox": a 5 m disc up front on the left, 1.73 W/m² at the carousel. */
export const KEY = {
  /** unit vector from the carousel towards the light */
  direction: new THREE.Vector3(-0.4683, 0.625, 0.6245).normalize(),
  color: new THREE.Color().setRGB(1, 0.949, 0.947, THREE.LinearSRGBColorSpace),
  intensity: 1.803,
};

/**
 * "14 Apricot · 透光" 00–03: four warm panels in Blender that only light the rabbits (light
 * linking). The front two sit behind the front rabbits and shine through them; the back two light
 * the faces of the rabbits on the far side. Positions and facing directions in three.js space;
 * power in Blender watts (radiant intensity along the facing direction is power / pi).
 */
export interface PanelLight {
  position: [number, number, number];
  normal: [number, number, number];
  power: number;
}

export const APRICOT_COLOR = new THREE.Color().setRGB(1, 0.604, 0.468, THREE.LinearSRGBColorSpace);

export const APRICOT: PanelLight[] = [
  { position: [-4.12, 4.11, 2.21], normal: [0.4235, -0.291, 0.8579], power: 348.6 },
  { position: [4.274, 4.924, 1.641], normal: [-0.5941, -0.2669, 0.7588], power: 331.8 },
  { position: [-2.744, 4.394, -2.744], normal: [0.5664, -0.3749, -0.7339], power: 249.9 },
  { position: [2.768, 3.917, -2.146], normal: [-0.2908, -0.3632, -0.8852], power: 241.5 },
];

export const STUDIO_HDR = '/env/studio.hdr';

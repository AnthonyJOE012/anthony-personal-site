/*
  A soft red glow over the rabbit's eye, like a Gaussian blur of the red: a sprite with a Gaussian
  fall-off placed just in front of the painted eye. The eye is found from the vertex colours
  (strong red with little green, the same test as the eye in carousel/materials.ts); only the eye
  on the camera's side (+z in rabbit space) gets the glow, so it never shines through the head.
*/
import * as THREE from 'three';

export interface EyeGlowLook {
  /** glow colour (display sRGB) */
  color: string;
  /** strength at the centre, 0..1 */
  opacity: number;
  /** glow diameter as a multiple of the eye's own size */
  spread: number;
}

const TEXTURE_SIZE = 128;

function gaussianTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = TEXTURE_SIZE;
  canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available for the eye glow');
  const image = ctx.createImageData(TEXTURE_SIZE, TEXTURE_SIZE);
  const half = TEXTURE_SIZE / 2;
  const sigma = 0.36; // in units of the radius: about 0 at the sprite's edge
  for (let y = 0; y < TEXTURE_SIZE; y++) {
    for (let x = 0; x < TEXTURE_SIZE; x++) {
      const r = Math.hypot(x + 0.5 - half, y + 0.5 - half) / half;
      const a = r >= 1 ? 0 : Math.exp(-(r * r) / (2 * sigma * sigma));
      const i = (y * TEXTURE_SIZE + x) * 4;
      image.data[i] = 255;
      image.data[i + 1] = 255;
      image.data[i + 2] = 255;
      image.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface EyeSpot {
  center: THREE.Vector3;
  normal: THREE.Vector3;
  size: number;
}

/** The painted eye on the +z side of the rabbit, in root space, or null if there is none. */
function findEye(root: THREE.Object3D): EyeSpot | null {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const relative = new THREE.Matrix4();
  const normalMatrix = new THREE.Matrix3();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  const normal = new THREE.Vector3();
  let count = 0;

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const { position, normal: normals, color } = mesh.geometry.attributes;
    if (!position || !normals || !color) return;
    relative.multiplyMatrices(toRoot, mesh.matrixWorld);
    normalMatrix.getNormalMatrix(relative);
    for (let i = 0; i < position.count; i++) {
      const r = color.getX(i);
      const g = color.getY(i);
      if (r - g < 0.5 || g > 0.25) continue;
      p.fromBufferAttribute(position, i).applyMatrix4(relative);
      if (p.z <= 0) continue;
      n.fromBufferAttribute(normals, i).applyMatrix3(normalMatrix).normalize();
      box.expandByPoint(p);
      center.add(p);
      normal.add(n);
      count++;
    }
  });
  if (count === 0) return null;
  const extent = box.getSize(new THREE.Vector3());
  return {
    center: center.divideScalar(count),
    normal: normal.normalize(),
    size: Math.max(extent.x, extent.y, extent.z),
  };
}

/**
 * Adds the glow sprite under root (once per root, however often it is called). Returns the sprite,
 * or null when the model has no painted eye.
 */
export function addEyeGlow(root: THREE.Object3D, look: EyeGlowLook): THREE.Sprite | null {
  const existing = root.getObjectByName('eye glow');
  if (existing) return existing as THREE.Sprite;
  const eye = findEye(root);
  if (!eye) return null;
  const material = new THREE.SpriteMaterial({
    map: gaussianTexture(),
    color: new THREE.Color(look.color),
    opacity: look.opacity,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.name = 'eye glow';
  const diameter = eye.size * look.spread;
  // just in front of the eye surface, so the head does not cut the glow
  sprite.position.copy(eye.center).addScaledVector(eye.normal, eye.size * 0.35);
  sprite.scale.set(diameter, diameter, 1);
  sprite.renderOrder = 5;
  root.add(sprite);
  return sprite;
}

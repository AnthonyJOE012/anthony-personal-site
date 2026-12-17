import { Loader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { STUDIO_HDR } from './studio';

async function unpack(url: string) {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error(`Failed to load ${url}`);
  const bytes = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(bytes).arrayBuffer();
}

// Keep useLoader's per-URL cache. Custom URLs, older browsers and a missing
// or damaged compressed asset all take the original Three.js loading path.
class SceneAsset<T> extends Loader<T> {
  constructor(
    private original: Loader<T>,
    private originalUrl: string,
    private packedUrl: string | undefined,
    private parse: (bytes: ArrayBuffer) => T | Promise<T>,
  ) {
    super();
  }

  override load(
    url: string,
    onLoad: (data: T) => void,
    onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    const fallback = () => this.original.loadAsync(url, onProgress);
    const result = url === this.originalUrl && this.packedUrl && typeof DecompressionStream !== 'undefined'
      ? unpack(this.packedUrl).then(this.parse).catch(fallback)
      : fallback();
    result.then(onLoad, onError);
  }
}

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const hdr = new HDRLoader();

export const carouselLoader = new SceneAsset(
  gltf,
  '/models/carousel.glb',
  process.env.CAROUSEL_GZIP,
  (bytes) => gltf.parseAsync(bytes, '/models/'),
);
export const studioLoader = new SceneAsset(
  hdr,
  STUDIO_HDR,
  process.env.STUDIO_GZIP,
  (bytes) => hdr.createDataTexture(bytes),
);

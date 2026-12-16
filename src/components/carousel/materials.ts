/*
  Materials of the La Ronde model, tuned against the Cycles render.

  The glb carries flattened Principled materials. Three of them need more than glTF can say:
  - the rabbits ("Rosée", frosted silicone with a milky core): light soaks in and comes out
    softened, warm where the body is thin, and the four apricot panels that only light the
    rabbits glow through them. Done here as a patch of the physical shader; how thin the body is
    at each vertex comes baked from Cycles (_THIN, see tools/model/export_web.py).
  - the silk ribbons ("Grenadine", sheer red silk): a mix of red silk and a pink-tinted see-through
    layer that thickens towards the edges. Drawn in two passes, a multiply pass for the tint and an
    additive pass for the silk itself, so what is behind turns pink instead of grey.
  - everything else keeps its glb values; anisotropy and transmission are switched off.
*/
import * as THREE from 'three';
import { APRICOT, APRICOT_COLOR, type PanelLight } from './studio';

// ---------------------------------------------------------------- rabbits

export interface RabbitLook {
  /** how far light spreads round the body (0 = plain surface, 1 = fully even) */
  scatter: number;
  /** warm light let through at the outline */
  rim: number;
  /** strength of the apricot panels (1 = Blender watts) */
  panels: number;
  /** glow of the red eyes */
  eye: number;
  /** warm light coming through where the body is thin (ears, legs) */
  thin: number;
  /** share of the room light that reaches the underside (the turntable shades it from the floor) */
  under: number;
  /** body colour multiplier on the painted vertex colour */
  albedo: number;
}

export const CAROUSEL_RABBIT: RabbitLook = {
  scatter: 0.22,
  rim: 0.35,
  panels: 0.3,
  eye: 0.8,
  thin: 0.4,
  under: 0.5,
  albedo: 0.56,
};

export type RabbitUniforms = ReturnType<typeof createRabbitUniforms>;

function createRabbitUniforms(look: RabbitLook, panels: PanelLight[]) {
  const n = 4;
  return {
    uPanelPos: { value: Array.from({ length: n }, () => new THREE.Vector3()) },
    uPanelDir: { value: Array.from({ length: n }, () => new THREE.Vector3(0, -1, 0)) },
    uPanelPower: { value: Array.from({ length: n }, (_, i) => (panels[i] ? panels[i].power / Math.PI : 0)) },
    uPanelColor: { value: APRICOT_COLOR.clone() },
    uPanelGain: { value: look.panels },
    uScatter: { value: look.scatter },
    uRim: { value: look.rim },
    uEye: { value: look.eye },
    uThin: { value: look.thin },
    uUnder: { value: look.under },
    panels,
  };
}

const scratch = new THREE.Vector3();

/**
 * Put the panels into view space. `frame` places them in the world (identity for the carousel,
 * whose studio does not turn).
 */
export function updateRabbitUniforms(u: RabbitUniforms, camera: THREE.Camera, frame?: THREE.Matrix4) {
  const view = camera.matrixWorldInverse;
  u.panels.forEach((p, i) => {
    scratch.set(...p.position);
    if (frame) scratch.applyMatrix4(frame);
    u.uPanelPos.value[i].copy(scratch).applyMatrix4(view);
    scratch.set(...p.normal);
    if (frame) scratch.transformDirection(frame);
    u.uPanelDir.value[i].copy(scratch).transformDirection(view);
  });
}

const RABBIT_PARS = /* glsl */ `
uniform vec3 uPanelPos[ 4 ];
uniform vec3 uPanelDir[ 4 ];
uniform float uPanelPower[ 4 ];
uniform vec3 uPanelColor;
uniform float uPanelGain;
uniform float uScatter;
uniform float uRim;
uniform float uEye;
uniform float uThin;
uniform float uUnder;
varying float vThin;
#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
// room light, less of it from below
vec3 rabbitIrradiance( const in vec3 n ) {
	float down = - inverseTransformDirection( n, viewMatrix ).y;
	return getIBLIrradiance( n ) * mix( 1.0, uUnder, smoothstep( 0.0, 0.8, down ) );
}
#endif
`;

// image-based light: blend the irradiance of the normal with the average of both sides, more so
// for red (it travels furthest in the silicone), and keep some for a warm outline
const RABBIT_IBL = /* glsl */ `
	vec3 rabbitRim = vec3( 0.0 );
	vec3 rabbitGlow = vec3( 0.0 );
	// 0 where the body is thick, 1 through the ears and the thin ends of the legs
	float rabbitThin = smoothstep( 0.3, 0.95, vThin );
	#if defined( RE_IndirectDiffuse ) && defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
	{
		vec3 irrFront = rabbitIrradiance( geometryNormal );
		vec3 irrBack = rabbitIrradiance( - geometryNormal );
		vec3 irrMean = 0.5 * ( irrFront + irrBack );
		iblIrradiance += mix( irrFront, irrMean, uScatter * vec3( 1.0, 0.86, 0.78 ) );
		float edge = 1.0 - saturate( dot( geometryNormal, geometryViewDir ) );
		rabbitRim = pow( edge, 2.2 ) * uRim * irrMean * vec3( 1.0, 0.8, 0.7 );
		// light from the far side, reddened on its way through the silicone
		rabbitGlow = rabbitThin * uThin * irrBack * vec3( 1.0, 0.6, 0.42 );
	}
	#endif
`;

// the apricot panels: soft wrap on the side that faces them, light coming through towards the
// eye on the side that faces away
const RABBIT_PANELS = /* glsl */ `
	{
		vec3 albedo = material.diffuseContribution;
		reflectedLight.indirectDiffuse += ( rabbitRim + rabbitGlow ) * albedo * RECIPROCAL_PI;
		// the panels shine through thin parts far more than through the body
		float throughGain = 0.25 * mix( 0.35, 1.0 + 2.0 * uThin, rabbitThin );
		for ( int i = 0; i < 4; i ++ ) {
			vec3 toLight = uPanelPos[ i ] - geometryPosition;
			float d2 = max( dot( toLight, toLight ), 0.5 );
			vec3 L = toLight * inversesqrt( d2 );
			float emit = saturate( dot( - L, uPanelDir[ i ] ) );
			vec3 E = uPanelColor * ( uPanelPower[ i ] * uPanelGain * emit / d2 );
			float nl = dot( geometryNormal, L );
			vec3 wrap = saturate( ( vec3( nl ) + vec3( 0.7, 0.5, 0.4 ) ) / vec3( 1.7, 1.5, 1.4 ) );
			float through = pow( saturate( dot( geometryViewDir, - normalize( L + geometryNormal * 0.45 ) ) ), 3.0 );
			reflectedLight.directDiffuse += E * albedo * ( wrap * RECIPROCAL_PI + through * throughGain );
		}
	}
`;

// the painted colour: the pink inside the ears is washed out by the milky silicone in Cycles
const RABBIT_PAINT = /* glsl */ `
	#if defined( USE_COLOR )
		vec3 paint = vColor.rgb;
		float redness = paint.r - paint.g;
		// pinks only (inner ear, the outer halo of the eye: some green left); the eye reds stay
		float pinkish = smoothstep( 0.08, 0.4, redness ) * smoothstep( 0.25, 0.38, paint.g );
		diffuseColor.rgb *= mix( paint, vec3( 1.0, 0.86, 0.84 ), 0.6 * pinkish );
	#endif
`;

const RABBIT_EYE = /* glsl */ `
	#ifdef USE_COLOR
		// the painted eye: strong red with little green; the pink inside the ears stays matte
		float rabbitEye = smoothstep( 0.5, 0.7, vColor.r - vColor.g ) * ( 1.0 - smoothstep( 0.2, 0.32, vColor.g ) );
		totalEmissiveRadiance += vColor.rgb * rabbitEye * uEye;
	#endif
`;

function patchRabbit(material: THREE.MeshPhysicalMaterial, uniforms: RabbitUniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uPanelPos: uniforms.uPanelPos,
      uPanelDir: uniforms.uPanelDir,
      uPanelPower: uniforms.uPanelPower,
      uPanelColor: uniforms.uPanelColor,
      uPanelGain: uniforms.uPanelGain,
      uScatter: uniforms.uScatter,
      uRim: uniforms.uRim,
      uEye: uniforms.uEye,
      uThin: uniforms.uThin,
      uUnder: uniforms.uUnder,
    });
    // thinness per vertex (0 when the model has none)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _thin;\nvarying float vThin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin = _thin;');
    const maps = THREE.ShaderChunk.lights_fragment_maps.replace(
      'iblIrradiance += getIBLIrradiance( geometryNormal );',
      '// rabbit: handled below',
    );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${RABBIT_PARS}`)
      .replace('#include <color_fragment>', RABBIT_PAINT)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${RABBIT_EYE}`)
      .replace('#include <lights_fragment_maps>', `${maps}\n${RABBIT_IBL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${RABBIT_PANELS}`);
  };
  material.customProgramCacheKey = () => 'la-ronde-rabbit';
  material.needsUpdate = true;
}

export function makeRabbitMaterial(source: THREE.Material, uniforms: RabbitUniforms, look: RabbitLook) {
  const src = source as THREE.MeshPhysicalMaterial;
  const m = new THREE.MeshPhysicalMaterial({
    name: src.name,
    vertexColors: src.vertexColors,
    color: new THREE.Color(look.albedo, look.albedo, look.albedo),
    roughness: 0.34,
    metalness: 0,
    ior: 1.414,
    specularIntensity: 0.77,
    clearcoat: 0.1,
    clearcoatRoughness: 0.39,
    side: src.side,
  });
  patchRabbit(m, uniforms);
  return m;
}

// ---------------------------------------------------------------- silk

const SILK_TINT = new THREE.Color().setRGB(1, 0.544, 0.593, THREE.LinearSRGBColorSpace);
const SILK_RED = new THREE.Color().setRGB(0.604, 0.002, 0.013, THREE.LinearSRGBColorSpace);

// Blender: Mix(Transparent pink, Principled red) by Layer Weight facing (blend 0.38) mapped to
// 0.296 .. 0.658: the silk is sheer face-on and denser where it turns away.
const SILK_WEIGHT = /* glsl */ `
float silkWeight( vec3 n, vec3 v ) {
	float facing = 1.0 - pow( abs( dot( normalize( n ), normalize( v ) ) ), 0.76 );
	return mix( 0.296, 0.658, facing );
}
`;

/** Multiply pass: tints whatever is behind the silk by the see-through part. */
function makeSilkTintMaterial() {
  return new THREE.ShaderMaterial({
    name: 'Grenadine tint',
    uniforms: {
      uTint: { value: SILK_TINT.clone() },
      uRed: { value: SILK_RED.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalV;
      varying vec3 vViewV;
      void main() {
        vec4 mv = modelViewMatrix * vec4( position, 1.0 );
        vNormalV = normalMatrix * normal;
        vViewV = - mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTint;
      uniform vec3 uRed;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      ${SILK_WEIGHT}
      void main() {
        float w = silkWeight( vNormalV, vViewV );
        // the see-through part, plus the light the silk itself lets through (transmission 0.24)
        vec3 t = ( 1.0 - w ) * uTint + w * 0.24 * uRed;
        // the frame buffer holds display values; a power curve keeps the tint the same there
        gl_FragColor = vec4( pow( t, vec3( 1.0 / 2.2 ) ), 1.0 );
      }
    `,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** Additive pass: the lit red silk, weighted by how much of the mix it is. */
function makeSilkMaterial(source: THREE.Material) {
  const src = source as THREE.MeshPhysicalMaterial;
  const m = new THREE.MeshPhysicalMaterial({
    name: src.name,
    color: SILK_RED.clone(),
    roughness: 0.315,
    ior: 1.37,
    specularIntensity: 0.52,
    sheen: 1,
    sheenColor: new THREE.Color().setRGB(1, 0.098, 0.144, THREE.LinearSRGBColorSpace).multiplyScalar(0.36),
    sheenRoughness: 0.432,
    clearcoat: 0.17,
    clearcoatRoughness: 0.22,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${SILK_WEIGHT}`)
      .replace(
        '#include <opaque_fragment>',
        `diffuseColor.a = silkWeight( geometryNormal, geometryViewDir ) * 0.76;\n#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'la-ronde-silk';
  return m;
}

// ---------------------------------------------------------------- baked occlusion

// The glb carries Cycles ambient occlusion per vertex (_AO, see tools/model/export_web.py). It
// darkens the image-based light in creases the way three.js' aoMap would, without needing UVs.
const AO_STRENGTH = '0.9';

function applyBakedAo(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float _ao;\nvarying float vBakedAo;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBakedAo = _ao;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vBakedAo;')
    .replace(
      '#include <aomap_fragment>',
      `#include <aomap_fragment>
	{
		float bakedAo = mix( 1.0, saturate( vBakedAo ), ${AO_STRENGTH} );
		reflectedLight.indirectDiffuse *= bakedAo;
		#if defined( USE_CLEARCOAT )
			clearcoatSpecularIndirect *= bakedAo;
		#endif
		#if defined( USE_SHEEN )
			sheenSpecularIndirect *= bakedAo;
		#endif
		#if defined( USE_ENVMAP ) && defined( STANDARD )
			float bakedNV = saturate( dot( geometryNormal, geometryViewDir ) );
			reflectedLight.indirectSpecular *= computeSpecularOcclusion( bakedNV, bakedAo, material.roughness );
		#endif
	}`,
    );
}

function addBakedAo(material: THREE.Material) {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  if (material.userData.bakedAo) return; // patching twice declares the attribute twice
  material.userData.bakedAo = true;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    applyBakedAo(shader);
  };
  material.customProgramCacheKey = () => `${key()}+baked-ao`;
  material.needsUpdate = true;
}

// ---------------------------------------------------------------- all together

const hidden = new THREE.MeshBasicMaterial({ visible: false });

/**
 * Swap in the tuned materials under root and return the rabbit uniforms they read (update them
 * every frame with updateRabbitUniforms).
 *
 * Runs once per model: a loaded glb is shared by every mount, and in development React calls the
 * setup of a component twice. A second pass over the same model would patch the shaders twice
 * (they then fail to compile and the parts vanish), so it gets the first pass's uniforms back.
 * The mark is kept on the model itself, which also outlives a hot reload of this file.
 */
export function prepareMaterials(root: THREE.Object3D, look: RabbitLook, panels: PanelLight[] = APRICOT): RabbitUniforms {
  const done = root.userData.rabbitUniforms as RabbitUniforms | undefined;
  if (done) return done;
  const rabbit = createRabbitUniforms(look, panels);
  root.userData.rabbitUniforms = rabbit;
  const cache = new Map<THREE.Material, THREE.Material>();
  let silk: THREE.Material | null = null;
  const tint = makeSilkTintMaterial();
  const silkMeshes: THREE.Mesh[] = [];

  const convert = (material: THREE.Material): THREE.Material => {
    const done = cache.get(material);
    if (done) return done;
    let out: THREE.Material = material;
    const m = material as THREE.MeshPhysicalMaterial;
    if (m.name.startsWith('Rosee')) {
      out = makeRabbitMaterial(m, rabbit, look);
    } else if (m.name.startsWith('Grenadine')) {
      silk ??= makeSilkMaterial(m);
      out = silk;
    } else {
      // the exported anisotropy has no tangents and turns the red stripes of the poles white
      if ('anisotropy' in m && m.anisotropy) m.anisotropy = 0;
      // transmission would show the page through wax and silk instead of the light
      if ('transmission' in m && m.transmission) m.transmission = 0;
    }
    cache.set(material, out);
    return out;
  };

  const withAo = new Set<THREE.Material>();
  const withoutAo = new Set<THREE.Material>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    list.forEach((m) => (mesh.geometry.attributes._ao ? withAo : withoutAo).add(convert(m)));
  });
  // a material shared with a mesh that has no occlusion would read zeros there
  withAo.forEach((m) => withoutAo.has(m) || addBakedAo(m));

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(convert);
      if (mesh.material.some((x) => x === silk)) silkMeshes.push(mesh);
    } else {
      mesh.material = convert(mesh.material);
      if (mesh.material === silk) silkMeshes.push(mesh);
    }
  });

  // The silk leaves its mesh for two twins drawn after everything else: the tint pass, then the
  // silk pass. Neither casts a shadow (sheer silk barely does).
  for (const mesh of silkMeshes) {
    const only = (pass: THREE.Material) =>
      Array.isArray(mesh.material) ? mesh.material.map((x) => (x === silk ? pass : hidden)) : pass;
    const twins = [new THREE.Mesh(mesh.geometry, only(tint)), new THREE.Mesh(mesh.geometry, only(silk!))];
    twins.forEach((twin, k) => {
      twin.name = `${mesh.name}_silk${k}`;
      twin.position.copy(mesh.position);
      twin.quaternion.copy(mesh.quaternion);
      twin.scale.copy(mesh.scale);
      twin.renderOrder = 10 + k;
      twin.userData.sheer = true; // callers that switch shadows on leave these out
      twin.castShadow = false;
      twin.receiveShadow = true;
      mesh.parent?.add(twin);
    });
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map((x) => (x === silk ? hidden : x));
    else mesh.visible = false;
  }
  return rabbit;
}

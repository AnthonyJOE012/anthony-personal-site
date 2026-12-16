// Store the baked 0..1 attributes (_AO, _THIN) as normalized unsigned bytes: node attrs8.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [, , input, output] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
let n = 0;
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    for (const name of ['_AO', '_THIN']) {
      const a = prim.getAttribute(name);
      if (!a || a.getComponentType() !== 5126) continue;
      const src = a.getArray();
      const dst = new Uint8Array(src.length);
      for (let i = 0; i < src.length; i++) dst[i] = Math.round(Math.min(1, Math.max(0, src[i])) * 255);
      const b = doc.createAccessor().setType('SCALAR').setArray(dst).setNormalized(true).setBuffer(a.getBuffer());
      prim.setAttribute(name, b);
      n++;
    }
  }
}
for (const a of doc.getRoot().listAccessors()) if (a.listParents().length === 1) a.dispose();
await io.write(output, doc);
console.log('converted', n, 'attributes');

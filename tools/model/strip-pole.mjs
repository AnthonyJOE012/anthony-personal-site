// For a rabbit shown on its own: drop the pole parts it carries on the carousel, the brass sleeve
// and collars ('Spun brass', 'Antique brass') and the two gilt rings round the pole above the
// saddle and below the girth ('Pale gilding' within 0.16 of the pole axis, |y| beyond 0.4).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const [, , input, output] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(input);
const POLE = new Set(['Spun brass', 'Antique brass']);
let dropped = 0, cut = 0;
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh(); if (!mesh) continue;
  const W = node.getWorldMatrix();
  const apply = (v) => [W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12], W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13], W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14]];
  for (const p of mesh.listPrimitives()) {
    const name = p.getMaterial()?.getName() ?? '';
    if (POLE.has(name)) { mesh.removePrimitive(p); p.dispose(); dropped++; continue; }
    if (name !== 'Pale gilding') continue;
    const pos = p.getAttribute('POSITION'); const idx = p.getIndices(); const arr = idx.getArray();
    const v = [0, 0, 0];
    const ring = (i) => { pos.getElement(i, v); const w = apply(v); return Math.hypot(w[0], w[2]) < 0.16 && Math.abs(w[1]) > 0.4; };
    const keep = [];
    for (let t = 0; t < arr.length; t += 3) {
      if (ring(arr[t]) && ring(arr[t + 1]) && ring(arr[t + 2])) { cut++; continue; }
      keep.push(arr[t], arr[t + 1], arr[t + 2]);
    }
    idx.setArray(new (arr.constructor)(keep));
  }
}
await doc.transform(prune());
await io.write(output, doc);
console.log('dropped primitives', dropped, 'ring triangles cut', cut);

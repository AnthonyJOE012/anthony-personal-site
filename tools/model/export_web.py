"""Convert LaRonde-III.blend into a light web glb.

Usage: python -I export_web.py -- <in.blend> <out_dir> [static_ratio turn_ratio seat_ratio]

ONLY_SEAT=11 exports that rabbit alone (with its saddle, at the origin in seat space) to
rabbit-11-raw.glb, for close-ups such as the contact page; the third ratio is used for it.

Every exported mesh gets a baked ambient occlusion value per vertex (attribute _AO, Cycles AO
with a 1 m reach, baked after reduction with all parts in place), which the site multiplies into
the image-based light. AO_SAMPLES and AO_DISTANCE override the bake settings. Rabbits also get
_THIN (1 where the body is thin: ears, legs), baked as Cycles AO traced into the body with a
0.4 m reach (THIN_SAMPLES, THIN_DISTANCE), for the light that comes through them.

Groups: base (static plinth + mast), turn (everything parented under TURN except
rabbits), seat_01..12 (each rabbit with its saddle and fittings, in seat space).
Subdivision and the Bore hole-cutting modifiers are switched off before anything
is evaluated (the Bore booleans need ~12 GB).
"""
import bpy, bmesh, sys, math, re, json, time, os
from mathutils import Matrix

args = sys.argv[sys.argv.index("--") + 1:]
path, out_dir = args[0], args[1]
ratios = dict(static=0.15, turn=0.07, seat=0.22)
if len(args) >= 5:
    ratios = dict(static=float(args[2]), turn=float(args[3]), seat=float(args[4]))
os.makedirs(out_dir, exist_ok=True)
SC = 'La Ronde III   •   露色回旋'
t0 = time.time()


def log(*a):
    print(f"[{time.time() - t0:6.1f}s]", *a, flush=True)


with bpy.data.libraries.load(path, link=False) as (src, dst):
    dst.scenes = [SC]
for o in bpy.data.objects:
    for m in o.modifiers:
        if (m.type == 'NODES' and m.node_group and m.node_group.name.startswith('Bore')) or m.type == 'SUBSURF':
            m.show_viewport = False
            m.show_render = False
bpy.data.scenes.remove(bpy.data.scenes['Scene'])
sc = bpy.context.scene
turn = bpy.data.objects['TURN  •  R  Z  |  旋转红色裙边']
turn.rotation_euler[2] = 0.0
dg = bpy.context.evaluated_depsgraph_get()
dg.update()
log("scene ready", sc.name)

excluded = set(bpy.data.collections['08   摄影   /   Studio'].all_objects)
# note: 'Rosée / Rim light' also holds the 12 rabbit bodies (light linking), so it is not excluded
seats = {o for o in bpy.data.objects if o.name.startswith('Seat')}


def hidden(o):
    if o in excluded or o.hide_render or not o.visible_camera:
        return True
    return all(c.hide_render for c in o.users_collection)


def group_of(o):
    p = o
    while p is not None:
        if p in seats:
            return p
        if p == turn:
            return 'turn'
        p = p.parent
    return 'static'


# ---------- materials ----------
ng = bpy.data.node_groups['ROSÉE   •   全部兔子   /   磨砂硅胶与红眼']
ramp = [n for n in ng.nodes if n.type == 'VALTORGB'][0].color_ramp
rosee_mats = {m for m in bpy.data.materials if 'Rosée' in m.name}


def clean_name(n):
    n = n.split('|')[0]
    n = re.sub(r'^[\d\s•]+', '', n)
    n = re.sub(r'[^\x20-\x7e]', '', n)
    return re.sub(r'\s+', ' ', n).strip() or 'mat'


def flatten_material(m):
    nt = m.node_tree
    if nt is None:
        return
    bsdfs = [n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED']
    outs = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL']
    if not bsdfs or not outs:
        return
    b = bsdfs[0]
    bc = b.inputs['Base Color']
    if bc.is_linked and bc.links[0].from_node.type == 'VALTORGB':
        els = bc.links[0].from_node.color_ramp.elements
        avg = [sum(e.color[k] for e in els) / len(els) for k in range(4)]
        nt.links.remove(bc.links[0])
        bc.default_value = avg
    for sock in ('Normal', 'Roughness', 'Metallic'):
        s = b.inputs[sock]
        if s.is_linked:
            nt.links.remove(s.links[0])
    surf = outs[0].inputs['Surface']
    if not surf.is_linked or surf.links[0].from_node != b:
        if surf.is_linked:
            nt.links.remove(surf.links[0])
        nt.links.new(b.outputs['BSDF'], surf)
    vol = outs[0].inputs['Volume']
    if vol.is_linked:
        nt.links.remove(vol.links[0])


rosee = bpy.data.materials.new('Rosee silicone')
rosee.use_nodes = True
rb = [n for n in rosee.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
ca = rosee.node_tree.nodes.new('ShaderNodeVertexColor')
ca.layer_name = 'Col'
rosee.node_tree.links.new(ca.outputs['Color'], rb.inputs['Base Color'])
rb.inputs['Roughness'].default_value = 0.34
rb.inputs['Coat Weight'].default_value = 0.1

for m in bpy.data.materials:
    if m not in rosee_mats and m != rosee:
        flatten_material(m)
        m.name = clean_name(m.name)


def smootherstep(t):
    return t * t * t * (t * (t * 6 - 15) + 10)


def add_rabbit_colors(me):
    nac = me.attributes.get('Nacre')
    rub = me.attributes.get('Rubis')
    if nac is None or rub is None:
        return False
    n = len(me.vertices)
    nd = [0.0] * (4 * n)
    nac.data.foreach_get('color', nd)
    rd = [0.0] * (3 * n)
    rub.data.foreach_get('vector', rd)
    out = [0.0] * (4 * n)
    for i in range(n):
        x, y, z = rd[3 * i], rd[3 * i + 1], rd[3 * i + 2]
        v = abs(x) ** 1.62 + abs(y)
        t = min(max((v - 0.78) / (1.64 - 0.78), 0.0), 1.0)
        f = 1.0 - smootherstep(t)
        r = ramp.evaluate(min(max(z, 0.0), 1.0))
        for k in range(3):
            out[4 * i + k] = nd[4 * i + k] * (1 - f) + r[k] * f
        out[4 * i + 3] = 1.0
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    col.data.foreach_set('color', out)
    return True


# ---------- merge ----------
def merge(objs, space_inv, name, split_materials=False):
    bm = bmesh.new()
    mats, idx = [], {}
    tris_in = 0
    for o in objs:
        oe = o.evaluated_get(dg)
        me = bpy.data.meshes.new_from_object(oe, preserve_all_data_layers=True, depsgraph=dg)
        if len(me.polygons) == 0:
            bpy.data.meshes.remove(me)
            continue
        slots = [s.material for s in o.material_slots] or [None]
        if any(m in rosee_mats for m in slots):
            add_rabbit_colors(me)
            slots = [rosee if m in rosee_mats else m for m in slots]
        remap = []
        for m in slots:
            if m not in idx:
                idx[m] = len(mats)
                mats.append(m)
            remap.append(idx[m])
        mi = [0] * len(me.polygons)
        me.polygons.foreach_get('material_index', mi)
        me.polygons.foreach_set('material_index', [remap[min(i, len(remap) - 1)] for i in mi])
        M = space_inv @ o.matrix_world
        me.transform(M)
        if split_materials and len(set(remap)) > 1:
            # disconnect each material region so decimation cannot smear stripes across materials
            tb = bmesh.new()
            tb.from_mesh(me)
            for k in sorted(set(remap))[1:]:
                faces = [f for f in tb.faces if f.material_index == k]
                if faces:
                    bmesh.ops.split(tb, geom=faces, use_only_faces=False)
            tb.to_mesh(me)
            tb.free()
        if M.determinant() < 0:
            try:
                me.flip_normals()
            except AttributeError:
                _b = bmesh.new(); _b.from_mesh(me); bmesh.ops.reverse_faces(_b, faces=_b.faces); _b.to_mesh(me); _b.free()
        me.calc_loop_triangles()
        tris_in += len(me.loop_triangles)
        bm.from_mesh(me)
        bpy.data.meshes.remove(me)
    out = bpy.data.meshes.new(name)
    bm.to_mesh(out)
    bm.free()
    for m in mats:
        out.materials.append(m)
    return out, tris_in


def decimate(me, ratio, name, planar_deg=None):
    ob = bpy.data.objects.new(name + '_tmp', me)
    sc.collection.objects.link(ob)
    mod = ob.modifiers.new('dec', 'DECIMATE')
    if planar_deg:
        # planar dissolve keeps material borders exact (candy stripes)
        mod.decimate_type = 'DISSOLVE'
        mod.angle_limit = math.radians(planar_deg)
        mod.delimit = {'MATERIAL'}
    else:
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = ratio
    dg2 = bpy.context.evaluated_depsgraph_get()
    dg2.update()
    new = bpy.data.meshes.new_from_object(ob.evaluated_get(dg2), preserve_all_data_layers=True, depsgraph=dg2)
    new.name = name
    for m in me.materials:
        pass
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    new.calc_loop_triangles()
    return new


groups = {'static': [], 'turn': []}
for s in seats:
    groups[s] = []
for o in sc.collection.all_objects:
    if o.type != 'MESH' or hidden(o):
        continue
    groups[group_of(o)].append(o)
log("groups", {(k if isinstance(k, str) else k.name): len(v) for k, v in groups.items()})

export_objs = []
ident = Matrix.Identity(4)
turn_inv = turn.matrix_world.inverted()
only_seat = os.environ.get('ONLY_SEAT')
if only_seat:
    groups['static'] = []
    groups['turn'] = []
    seats = {s for s in seats if re.search(r'(\d+)', s.name).group(1) == only_seat.zfill(2)}
    assert seats, f"no seat {only_seat}"

base_me, n = merge(groups['static'], ident, 'base')
base_me = decimate(base_me, ratios['static'], 'base')
log("base", n, "->", len(base_me.loop_triangles), "mats", len(base_me.materials))
base_ob = bpy.data.objects.new('base', base_me)

turn_root = bpy.data.objects.new('turn', None)
export_objs += [turn_root] if only_seat else [base_ob, turn_root]
# split the turning part by top-level collection so each gets its own reduction ratio
TURN_PARTS = [('skirt', '00', 0.25), ('turntable', '02', 0.16), ('pavilion', '03', 0.2), ('frieze', '04', 0.06), ('poles', '05', 0.3), ('spindles', '05', 0.16), ('pendants', '06', 0.15)]
top_of = {}
for c in sc.collection.children:
    for o in c.all_objects:
        top_of.setdefault(o, c.name[:2])
turn_tris = 0
for part, prefix, r in TURN_PARTS:
    objs = [o for o in groups['turn'] if top_of.get(o) == prefix]
    if part == 'poles':
        objs = [o for o in objs if o.name.startswith('Candy twist')]
    elif part == 'spindles':
        objs = [o for o in objs if not o.name.startswith('Candy twist')]
    rest = [o for o in groups['turn'] if top_of.get(o) not in [p[1] for p in TURN_PARTS]]
    if part == 'skirt':
        objs += rest  # anything turning that sits outside the known collections
    if not objs:
        continue
    # stripes keep their edges when each colour is its own island before reduction
    me, n = merge(objs, turn_inv, f'turn_{part}', split_materials=(part in ('poles', 'pavilion', 'turntable')))
    me = decimate(me, r * ratios['turn'] / 0.07, f'turn_{part}')
    turn_tris += len(me.loop_triangles)
    log(f"turn_{part}", len(objs), "objs", n, "->", len(me.loop_triangles), "mats", len(me.materials))
    ob = bpy.data.objects.new(f'turn_{part}', me)
    ob.parent = turn_root
    export_objs.append(ob)

seat_meta = []
total = len(base_me.loop_triangles) + turn_tris
for s in sorted(seats, key=lambda o: o.name):
    num = re.search(r'(\d+)', s.name).group(1)
    pose = clean_name(s.name.split('•')[-1])
    key = f"seat_{num}"
    fc = [f for f in s.animation_data.drivers if f.data_path == 'location' and f.array_index == 2][0]
    m = re.match(r'\s*([-\d.]+)\s*\+\s*([-\d.]+)\s*\*\s*stroke\s*\*\s*sin\(2\*theta\)\s*\*\s*(-?\d+)', fc.driver.expression)
    base_z, amp, sign = float(m[1]), float(m[2]), float(m[3])
    local = turn_inv @ s.matrix_world
    me, n = merge(groups[s], s.matrix_world.inverted(), f"rabbit_{num}")
    me = decimate(me, ratios['seat'], f"rabbit_{num}")
    total += len(me.loop_triangles)
    log(key, pose, n, "->", len(me.loop_triangles), "mats", len(me.materials))
    e = bpy.data.objects.new(key, None)
    e.parent = turn_root
    e.matrix_world = Matrix.Identity(4) if only_seat else local
    rob = bpy.data.objects.new(f"rabbit_{num}", me)
    rob.parent = e
    export_objs += [e, rob]
    t = local.translation
    seat_meta.append(dict(node=key, mesh=f"rabbit_{num}", pose=pose, blender_xyz=[round(t.x, 4), round(t.y, 4), round(t.z, 4)],
                          angle_deg=round(math.degrees(math.atan2(t.y, t.x)), 3), base_z=base_z, amp=amp, sign=sign))
log("total tris", total)

# camera 01 Portrait, converted to three.js (Y up): (x, y, z) -> (x, z, -y)
cam = bpy.data.objects['01   Portrait   •   正视']
mw = cam.matrix_world
fwd = mw.to_3x3() @ __import__('mathutils').Vector((0, 0, -1))
p = mw.translation
conv = lambda v: [round(v.x, 4), round(v.z, 4), round(-v.y, 4)]
meta = dict(
    source='LaRonde-III.blend (12-15 upload), scene La Ronde III',
    ratios=ratios, total_tris=total,
    camera=dict(name='01 Portrait', position=conv(p), forward=conv(fwd), lens_mm=cam.data.lens, sensor_width_mm=cam.data.sensor_width,
                render=[sc.render.resolution_x, sc.render.resolution_y],
                fov_vertical_deg_at_4x3=round(math.degrees(2 * math.atan((cam.data.sensor_width * 0.75 / 2) / cam.data.lens)), 4)),
    turn=dict(node='turn', axis='y', note='Blender TURN rotation_euler.z == three.js turn.rotation.y; lift = 1'),
    seats=seat_meta,
    bob='seat.position.y = base_z + amp * lift * sin(2 * theta) * sign   (Blender z -> three.js y, theta = turn rotation)')

exp = bpy.data.scenes.new('Export')
for o in export_objs:
    exp.collection.objects.link(o)
bpy.data.scenes.remove(sc)
log("export scene", bpy.context.scene.name, len(exp.objects))


def flip(me):
    try:
        me.flip_normals()
    except AttributeError:
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.reverse_faces(b, faces=b.faces); b.to_mesh(me); b.free()


def fill_buried(me, vals, closed=0.03, rounds=8):
    """Vertices with no open side at all sit inside other parts or under decals (the diamonds
    on the column, the stars on the skirt): hidden, but their triangles reach visible surface,
    so they take the occlusion of their open neighbours instead of black."""
    import numpy as np
    v = np.asarray(vals, dtype=np.float64)
    e = np.zeros(2 * len(me.edges), dtype=np.int64)
    me.edges.foreach_get('vertices', e)
    e = e.reshape(-1, 2)
    buried = v < closed
    for _ in range(rounds):
        if not buried.any():
            break
        ok = ~buried
        total = np.zeros_like(v)
        count = np.zeros_like(v)
        for a, b in ((0, 1), (1, 0)):
            src, dst = e[:, a], e[:, b]
            m = ok[src] & buried[dst]
            np.add.at(total, dst[m], v[src[m]])
            np.add.at(count, dst[m], 1)
        got = count > 0
        v[got] = total[got] / count[got]
        buried &= ~got
    v[buried] = 0.7
    return v.tolist()


def densify(me, max_len=0.35, rounds=3):
    """Split long edges so big flat faces (the diamonds on the column, the platform) get
    vertices in the middle too; per-vertex occlusion from a crease at a corner would otherwise
    shade the whole face."""
    b = bmesh.new()
    b.from_mesh(me)
    for _ in range(rounds):
        long = [e for e in b.edges if e.calc_length() > max_len]
        if not long:
            break
        bmesh.ops.subdivide_edges(b, edges=long, cuts=1, use_grid_fill=False)
        bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4])
    b.to_mesh(me)
    b.free()
    me.calc_loop_triangles()


def bake_ao(scene, objs, samples, distance):
    """Ambient occlusion into a float attribute _AO on every mesh, all parts occluding each other.

    Baked as emission from an Ambient Occlusion shader node, which honours the reach (a plain
    AO bake looks across the whole carousel and greys the column under the canopy). Many shells
    in the model face inwards (harmless in Cycles, which shades both sides), so the bake runs
    twice, once with every face flipped, and keeps the more open side of each vertex.
    """
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 4
    scene.world = bpy.data.worlds.new('AO world')
    scene.render.bake.target = 'VERTEX_COLORS'

    mat = bpy.data.materials.new('AO bake')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = samples
    ao.inputs['Distance'].default_value = distance
    em = nt.nodes.new('ShaderNodeEmission')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(ao.outputs['AO'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])

    meshes = [o for o in objs if o.type == 'MESH']
    for o in meshes:
        if o.name.startswith(('base', 'turn_skirt', 'turn_turntable', 'turn_pavilion', 'turn_frieze')):
            n0 = len(o.data.loop_triangles)
            densify(o.data)
            log("densify", o.name, n0, "->", len(o.data.loop_triangles))
    keep_active = {o: (o.data.color_attributes.active_color_name if o.data.color_attributes.active_color else None)
                   for o in meshes}
    keep_mats = {o: list(o.data.materials) for o in meshes}
    for o in meshes:
        if len(o.data.materials) == 0:
            o.data.materials.append(mat)
        for i in range(len(o.data.materials)):
            o.data.materials[i] = mat
    vl = scene.view_layers[0]
    for o in vl.objects:
        o.select_set(o in meshes)
    vl.objects.active = meshes[0]
    results = {o: [] for o in meshes}
    for side in (0, 1):
        for o in meshes:
            if side:
                flip(o.data)
            a = o.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
            o.data.color_attributes.active_color = a
        bpy.ops.object.bake(type='EMIT')
        for o in meshes:
            me = o.data
            a = me.color_attributes['AO']
            col = [0.0] * (4 * len(me.vertices))
            a.data.foreach_get('color', col)
            results[o].append(col[0::4])
            me.color_attributes.remove(a)
            if side:
                flip(me)
        log("ao side", side, "baked")
    for o in meshes:
        me = o.data
        for i, m in enumerate(keep_mats[o]):
            me.materials[i] = m
        if not keep_mats[o]:
            me.materials.clear()
        vals = fill_buried(me, [max(x, y) for x, y in zip(*results[o])])
        f = me.attributes.new('_AO', 'FLOAT', 'POINT')
        f.data.foreach_set('value', vals)
        if keep_active[o]:
            me.color_attributes.active_color = me.color_attributes[keep_active[o]]
        n = max(len(vals), 1)
        log("ao", o.name, len(vals), "verts, mean", round(sum(vals) / n, 3), "p10", round(sorted(vals)[n // 10], 3) if vals else None)


def signed_volume(me):
    me.calc_loop_triangles()
    v = me.vertices
    s = 0.0
    for t in me.loop_triangles:
        a, b, c = (v[i].co for i in t.vertices)
        s += a.dot(b.cross(c))
    return s / 6.0


def bake_thin(scene, objs, samples, distance):
    """How thin each rabbit is around each vertex (attribute _THIN, 1 = thin), for the light that
    comes through the ears and legs in Cycles (subsurface plus the apricot panels behind).

    Cycles ambient occlusion traced into the body ("inside", own object only): a ray that meets
    the far side within `distance` is occluded, so 1 - AO is high where the body is thin.
    """
    rabbits = [o for o in objs if o.type == 'MESH' and o.name.startswith('rabbit_')]
    if not rabbits:
        return
    mat = bpy.data.materials.new('Thin bake')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = samples
    ao.inside = True
    ao.only_local = True
    ao.inputs['Distance'].default_value = distance
    em = nt.nodes.new('ShaderNodeEmission')
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(ao.outputs['AO'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])

    keep_mats = {o: list(o.data.materials) for o in rabbits}
    keep_active = {o: (o.data.color_attributes.active_color_name if o.data.color_attributes.active_color else None)
                   for o in rabbits}
    flipped = set()
    for o in rabbits:
        vol = signed_volume(o.data)
        if vol < 0:  # inside-out shells would trace out of the body instead of through it
            flip(o.data)
            flipped.add(o)
        for i in range(len(o.data.materials)):
            o.data.materials[i] = mat
        a = o.data.color_attributes.new('THIN', 'FLOAT_COLOR', 'POINT')
        o.data.color_attributes.active_color = a
    vl = scene.view_layers[0]
    for o in vl.objects:
        o.select_set(o in rabbits)
    vl.objects.active = rabbits[0]
    bpy.ops.object.bake(type='EMIT')
    for o in rabbits:
        me = o.data
        a = me.color_attributes['THIN']
        col = [0.0] * (4 * len(me.vertices))
        a.data.foreach_get('color', col)
        me.color_attributes.remove(a)
        if o in flipped:
            flip(me)
        for i, m in enumerate(keep_mats[o]):
            me.materials[i] = m
        vals = [min(1.0, max(0.0, 1.0 - x)) for x in col[0::4]]
        f = me.attributes.new('_THIN', 'FLOAT', 'POINT')
        f.data.foreach_set('value', vals)
        if keep_active[o]:
            me.color_attributes.active_color = me.color_attributes[keep_active[o]]
        n = max(len(vals), 1)
        srt = sorted(vals)
        log("thin", o.name, "flipped" if o in flipped else "", "p10/50/90",
            round(srt[n // 10], 3), round(srt[n // 2], 3), round(srt[9 * n // 10], 3))


bake_ao(exp, export_objs, int(os.environ.get('AO_SAMPLES', 16)), float(os.environ.get('AO_DISTANCE', 1.0)))
bake_thin(exp, export_objs, int(os.environ.get('THIN_SAMPLES', 32)), float(os.environ.get('THIN_DISTANCE', 0.4)))
glb = os.path.join(out_dir, f'rabbit-{only_seat.zfill(2)}-raw.glb' if only_seat else 'carousel-raw.glb')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=False, use_active_scene=True, export_apply=False,
                          export_yup=True, export_cameras=False, export_lights=False, export_materials='EXPORT',
                          export_vertex_color='MATERIAL', export_normals=True, export_texcoords=False, export_extras=False,
                          export_animations=False, export_skins=False, export_morph=False, export_attributes=True)
if not only_seat:
    with open(os.path.join(out_dir, 'carousel-meta.json'), 'w') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
log("wrote", glb, os.path.getsize(glb))
print("VmHWM", [l.strip() for l in open('/proc/self/status') if l.startswith('VmHWM')])

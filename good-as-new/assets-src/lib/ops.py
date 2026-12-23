"""Everything that needs Blender's own mesh tools: booleans, bevels, slicing, simplifying."""
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .chance import chance
from .shape import POINT, Shape, unit

_FACE = {'surface': 'INT', 'crease': 'FLOAT'}


def to_mesh(shape: Shape) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new('shape')
    mesh.vertices.add(len(shape.v))
    mesh.vertices.foreach_set('co', shape.v.astype(np.float32).ravel())
    mesh.loops.add(len(shape.corners))
    mesh.loops.foreach_set('vertex_index', shape.corners)
    mesh.polygons.add(len(shape.counts))
    mesh.polygons.foreach_set('loop_start', shape.starts.astype(np.int32))
    mesh.attributes.new('surface', 'INT', 'FACE').data.foreach_set('value', shape.surface)
    mesh.attributes.new('crease', 'FLOAT', 'FACE').data.foreach_set('value', shape.crease.astype(np.float32))
    mesh.attributes.new('detail', 'FLOAT2', 'CORNER').data.foreach_set('vector', shape.uv.astype(np.float32).ravel())
    if shape.uv1 is not None:
        mesh.attributes.new('unique', 'FLOAT2', 'CORNER').data.foreach_set('vector', shape.uv1.astype(np.float32).ravel())
    mesh.attributes.new('hint', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', shape.hint.astype(np.float32).ravel())
    for key, value in shape.point.items():
        mesh.attributes.new(f'p_{key}', 'FLOAT', 'POINT').data.foreach_set('value', value.astype(np.float32))
    mesh.update(calc_edges=True)
    return mesh


def _get(data, field: str, count: int, width: int, kind=np.float32) -> np.ndarray:
    out = np.empty(count * width, kind)
    data.foreach_get(field, out)
    return out.reshape(count, width) if width > 1 else out


def from_mesh(mesh: bpy.types.Mesh) -> Shape:
    n, m, f = len(mesh.vertices), len(mesh.loops), len(mesh.polygons)
    shape = Shape(_get(mesh.vertices, 'co', n, 3), _get(mesh.polygons, 'loop_total', f, 1, np.int32),
                  _get(mesh.loops, 'vertex_index', m, 1, np.int32))
    a = mesh.attributes
    if 'detail' in a:
        shape.uv = _get(a['detail'].data, 'vector', m, 2).astype(float)
    if 'unique' in a:
        shape.uv1 = _get(a['unique'].data, 'vector', m, 2).astype(float)
    if 'surface' in a:
        shape.surface = _get(a['surface'].data, 'value', f, 1, np.int32)
        shape.crease = _get(a['crease'].data, 'value', f, 1).astype(float)
        hint = _get(a['hint'].data, 'vector', n, 3).astype(float)
        # Points made between a known normal and an unknown one keep none.
        length = np.linalg.norm(hint, axis=1)
        shape.hint = np.where(length[:, None] > 0.7, unit(hint), 0)
        shape.point = {k: _get(a[f'p_{k}'].data, 'value', n, 1).astype(float) for k in POINT}
    bpy.data.meshes.remove(mesh)
    return shape


def _in_bmesh(shape: Shape, work) -> Shape:
    mesh = to_mesh(shape)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    work(bm)
    bm.to_mesh(mesh)
    bm.free()
    return from_mesh(mesh)


def _modified(shape: Shape, kind: str, **settings) -> Shape:
    """Runs one of Blender's modifiers. `object` may be another Shape."""
    made = [bpy.data.objects.new('work', to_mesh(shape))]
    modifier = made[0].modifiers.new('m', kind)
    for key, value in settings.items():
        if isinstance(value, Shape):
            made.append(bpy.data.objects.new('tool', to_mesh(value)))
            value = made[-1]
        setattr(modifier, key, value)
    scene = bpy.context.scene
    for o in made:
        scene.collection.objects.link(o)
    graph = bpy.context.evaluated_depsgraph_get()
    graph.update()
    result = bpy.data.meshes.new_from_object(made[0].evaluated_get(graph))
    for o in made:
        mesh = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(mesh)
    return from_mesh(result)


# --- cutting -------------------------------------------------------------------------------------

def boolean(shape: Shape, tool: Shape, kind: str, r=0.0) -> Shape:
    operation = {'cut': 'DIFFERENCE', 'fuse': 'UNION', 'keep': 'INTERSECT'}[kind]
    a, b = shape.copy(), tool.copy()
    if (b.surface < 0).any() and len(a.surface):
        # A cutter without a material leaves faces of whatever it cut.
        b.surface[b.surface < 0] = np.bincount(a.surface[a.surface >= 0]).argmax() if (a.surface >= 0).any() else -1
    # The crease value carries which body a face came from through the operation.
    ca, cb = a.crease.copy(), b.crease.copy()
    a.crease, b.crease = ca + 1000, cb + 2000
    out = _modified(a, 'BOOLEAN', object=b, operation=operation, solver='EXACT', use_self=False)
    if not len(out.counts):
        raise ValueError(f'{kind} left nothing: do the two shapes overlap, and are both closed?')
    from_tool = out.crease >= 1500
    if r > 0:
        out = _round_seam(out, r)
        from_tool = out.crease >= 1500
    out.crease = out.crease - np.where(from_tool, 2000, 1000)
    # New faces are often long and thin, so what they claim as a known normal is not to be trusted.
    touched = np.zeros(len(out.v), bool)
    touched[out.corners[from_tool[out.face_of_corner]]] = True
    out.hint[touched] = 0
    return out


def _round_seam(shape: Shape, r: float) -> Shape:
    def work(bm):
        origin = bm.faces.layers.float['crease']
        bmesh.ops.dissolve_degenerate(bm, dist=r * 0.02, edges=bm.edges)
        seam = [e for e in bm.edges if len(e.link_faces) == 2
                and (e.link_faces[0][origin] < 1500) != (e.link_faces[1][origin] < 1500)]
        bmesh.ops.bevel(bm, geom=seam, offset=r, offset_type='OFFSET', segments=2, profile=0.5,
                        affect='EDGES', clamp_overlap=True, material=-1)
    return _in_bmesh(shape, work)


def slice_at(shape: Shape, axis: int, places) -> Shape:
    normal = Vector([1.0 if i == axis else 0.0 for i in range(3)])

    def work(bm):
        for at in places:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7,
                                   plane_co=normal * float(at), plane_no=normal)
    return _in_bmesh(shape, work)


def trim(shape: Shape, at, normal) -> Shape:
    """Takes away what lies in front of a plane and closes the cut."""
    def work(bm):
        cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-7,
                                     plane_co=Vector(at), plane_no=Vector(normal), clear_outer=True)
        edges = [e for e in cut['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if edges:
            bmesh.ops.contextual_create(bm, geom=edges)
    return _in_bmesh(shape, work)


def chip(shape: Shape, count: int, size: float, seed=None, where=None) -> Shape:
    rng = chance('chip', count, size, seed=seed)
    mesh = to_mesh(shape)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bpy.data.meshes.remove(mesh)
    edges = [e for e in bm.edges if e.is_convex and len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.3]
    spots = np.array([[*(e.verts[0].co + e.verts[1].co) / 2, e.calc_length()] for e in edges]).reshape(-1, 4)
    ends = np.array([[*e.verts[0].co, *e.verts[1].co] for e in edges]).reshape(-1, 6)
    bm.free()
    if where is not None and len(spots):
        chosen = np.asarray(where(spots[:, :3], None), float) > 0.5
        spots, ends = spots[chosen], ends[chosen]
    if not len(spots):
        return shape.copy()
    tools = []
    for i in rng.choice(len(spots), count, p=spots[:, 3] / spots[:, 3].sum()):
        t = rng.random()
        at = ends[i, :3] * t + ends[i, 3:] * (1 - t)
        stone = _stone(size * (0.5 + rng.random()), rng)
        stone.v += at
        tools.append(stone)
    out = shape
    for stone in tools:
        stone.point['bare'][:] = 0.9
        out = boolean(out, stone, 'cut')
    return out


def _stone(r: float, rng) -> Shape:
    """A rough little lump with flat faces."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    v = np.array([x.co for x in bm.verts])
    faces = [[x.index for x in f.verts] for f in bm.faces]
    bm.free()
    v = v * (0.65 + 0.7 * rng.random((len(v), 1))) * (0.7 + 0.6 * rng.random(3))
    return Shape.from_faces(v, faces).smooth(20)


# --- changing density ----------------------------------------------------------------------------

def bevel(shape: Shape, r: float, angle: float, steps: int) -> Shape:
    def work(bm):
        edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > np.radians(angle)]
        bmesh.ops.bevel(bm, geom=edges, offset=r, offset_type='OFFSET', segments=steps, profile=0.5,
                        affect='EDGES', clamp_overlap=True, material=-1)
    return _in_bmesh(shape, work)


def subdivide(shape: Shape, times: int, smooth: bool) -> Shape:
    return _modified(shape, 'SUBSURF', levels=times, subdivision_type='CATMULL_CLARK' if smooth else 'SIMPLE')


def thicken(shape: Shape, thickness: float) -> Shape:
    return _modified(shape, 'SOLIDIFY', thickness=thickness, offset=-1.0, use_even_offset=True)


def simplify(shape: Shape, share: float) -> Shape:
    if share >= 1:
        return shape.copy()
    out = _modified(shape, 'DECIMATE', decimate_type='COLLAPSE', ratio=max(share, 1e-4), use_collapse_triangulate=True)
    return resample(_without_folds(out), shape)


def _without_folds(shape: Shape) -> Shape:
    """Drops pairs of triangles lying back to back: what is left where something thin was closed up."""
    t = np.sort(shape.corners.reshape(-1, 3), 1)
    _, which, count = np.unique(t, axis=0, return_inverse=True, return_counts=True)
    good = count[which.reshape(-1)] == 1
    if good.all():
        return shape
    keep = np.repeat(good, 3)
    used, corners = np.unique(shape.corners[keep], return_inverse=True)
    new = Shape(shape.v[used], shape.counts[good], corners.reshape(-1), shape.uv[keep])
    new.surface, new.crease = shape.surface[good], shape.crease[good]
    if shape.uv1 is not None:
        new.uv1 = shape.uv1[keep]
    return new


def tree(shape: Shape) -> BVHTree:
    faces = np.split(shape.corners, shape.starts[1:])
    return BVHTree.FromPolygons(shape.v.tolist(), [f.tolist() for f in faces])


def gap(above: Shape, below: Shape) -> float:
    """How far one shape can fall straight down before it touches the other."""
    found = np.inf
    for falling, still, way in ((above, below, -1), (below, above, 1)):
        low, high = still.low - 1e-6, still.high + 1e-6
        p = falling.v[((falling.v >= low) & (falling.v <= high))[:, [0, 2]].all(1)]
        cast = tree(still).ray_cast
        for q in p.tolist():
            d = cast(q, (0, way, 0))[3]
            if d is not None and d < found:
                found = d
    if not np.isfinite(found):
        raise ValueError('rest: there is nothing below this shape')
    return found


def resample(new: Shape, old: Shape) -> Shape:
    """Takes what belongs to points (masks, normals, weights) from the nearest place on `old`."""
    find, starts = tree(old), old.starts
    keys = list(POINT)
    source = np.column_stack([old.hint, *[old.point[k] for k in keys]] + ([old.weights] if old.weights is not None else []))
    out = np.zeros((len(new.v), source.shape[1]))
    for i, p in enumerate(new.v.tolist()):
        _, _, face, _ = find.find_nearest(p)
        ids = old.corners[starts[face]:starts[face] + old.counts[face]]
        w = 1 / (np.linalg.norm(old.v[ids] - p, axis=1) + 1e-7)
        out[i] = (w / w.sum()) @ source[ids]
    known = np.linalg.norm(out[:, :3], axis=1) > 0.7
    new.hint = np.where(known[:, None], unit(out[:, :3]), 0)
    new.point = {k: out[:, 3 + i] for i, k in enumerate(keys)}
    if old.weights is not None:
        new.bones, new.weights = list(old.bones), out[:, 3 + len(keys):]
    return new


def triangles(shape: Shape) -> tuple[np.ndarray, np.ndarray]:
    """Corners of every triangle (t × 3), and the face each came from."""
    if (shape.counts == 3).all():
        return np.arange(len(shape.corners)).reshape(-1, 3), np.arange(len(shape.counts))
    mesh = to_mesh(shape)
    mesh.calc_loop_triangles()
    t = len(mesh.loop_triangles)
    corners = _get(mesh.loop_triangles, 'loops', t, 3, np.int32)
    faces = _get(mesh.loop_triangles, 'polygon_index', t, 1, np.int32)
    bpy.data.meshes.remove(mesh)
    return corners, faces


def unwrap(shape: Shape, margin: float) -> Shape:
    mesh = to_mesh(shape)
    layer = mesh.uv_layers.new(name='unwrapped')
    mesh.uv_layers.active = layer
    o = bpy.data.objects.new('unwrap', mesh)
    bpy.context.scene.collection.objects.link(o)
    with bpy.context.temp_override(active_object=o, object=o, selected_objects=[o], selected_editable_objects=[o]):
        bpy.context.view_layer.objects.active = o
        o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=np.radians(66), island_margin=margin)
        bpy.ops.object.mode_set(mode='OBJECT')
    unique = _get(mesh.uv_layers['unwrapped'].uv, 'vector', len(mesh.loops), 2).astype(float)
    bpy.data.objects.remove(o)
    out = from_mesh(mesh)
    out.uv1 = np.clip(unique, 0, 1)
    return out


def convex_hull(points: np.ndarray) -> Shape:
    bm = bmesh.new()
    for p in points:
        bm.verts.new(p)
    hull = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=list({g for g in hull['geom_interior'] + hull['geom_unused']}), context='VERTS')
    bm.verts.index_update()
    v = np.array([x.co for x in bm.verts])
    faces = [[x.index for x in f.verts] for f in bm.faces]
    bm.free()
    return Shape.from_faces(v, faces)


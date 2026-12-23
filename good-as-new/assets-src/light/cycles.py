"""Measures light with Cycles, one lamp at a time.

Light is caught on white sheets that no ray can see: copies of the lit surfaces, a little in front of
them, and six small ones around each point of the volume. So everything is in one unit, how bright
white paper is there, and the real things keep their own colours.
"""
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from lib.shape import unit

THREADS = 2
LIFT = 0.002          # metres between a surface and the sheet in front of it
SHEET_LIFT = 0.012    # the same for walls, whose tiles aren't quite level
AXES = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float)


def grid_points(grid) -> np.ndarray:
    """The points of the volume, x fastest, then y, then z."""
    low, size, cells = grid
    z, y, x = np.meshgrid(*[np.arange(cells[k]) for k in (2, 1, 0)], indexing='ij')
    return low + np.stack([x, y, z], -1).reshape(-1, 3) * size / (cells - 1)


def _merge(things) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    start = np.cumsum([0, *(len(t.p) for t in things)])
    return (np.concatenate([t.p for t in things]), np.concatenate([t.faces + s for t, s in zip(things, start)]),
            np.concatenate([t.albedo for t in things]))


def squeezed(scene, points: np.ndarray) -> np.ndarray:
    """Points in a gap, such as below a shelf: what stands on the shelf would read them too."""
    p, faces, _ = _merge([t for t in scene.things if t.draw == 'set' and t.size > 0.25])
    tree = BVHTree.FromPolygons(p.tolist(), faces.tolist())
    way = np.arange(-1, 2)
    ways = unit(np.stack(np.meshgrid(way, way, way), -1).reshape(-1, 3)[np.arange(27) != 13])
    near = [sum(tree.ray_cast(Vector(point), Vector(w), 0.1)[0] is not None for w in ways) for point in points]
    return np.array(near) > 0.45 * len(ways)


# ---- Materials ----------------------------------------------------------------------------------------

def _material(name: str):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    tree = material.node_tree
    tree.nodes.clear()
    return material, tree, tree.nodes.new('ShaderNodeOutputMaterial')


def _painted() -> bpy.types.Material:
    """Matt paint in the brightness that the mesh carries."""
    material, tree, out = _material('set')
    colour, paint = tree.nodes.new('ShaderNodeAttribute'), tree.nodes.new('ShaderNodeBsdfDiffuse')
    colour.attribute_name = 'albedo'
    tree.links.new(colour.outputs['Color'], paint.inputs['Color'])
    tree.links.new(paint.outputs[0], out.inputs[0])
    return material


def _glowing(front: float, back: float) -> bpy.types.Material:
    material, tree, out = _material('glow')
    glow = tree.nodes.new('ShaderNodeEmission')
    where, strength = tree.nodes.new('ShaderNodeNewGeometry'), tree.nodes.new('ShaderNodeMath')
    strength.operation = 'MULTIPLY_ADD'
    strength.inputs[1].default_value, strength.inputs[2].default_value = back - front, front
    tree.links.new(where.outputs['Backfacing'], strength.inputs[0])
    tree.links.new(strength.outputs[0], glow.inputs['Strength'])
    tree.links.new(glow.outputs[0], out.inputs[0])
    return material


def _white(name: str, side: int) -> tuple[bpy.types.Material, bpy.types.Image]:
    """What falls on it is written into a picture."""
    material, tree, out = _material(name)
    paint, node = tree.nodes.new('ShaderNodeBsdfDiffuse'), tree.nodes.new('ShaderNodeTexImage')
    paint.inputs['Color'].default_value = (1, 1, 1, 1)
    tree.links.new(paint.outputs[0], out.inputs[0])
    picture = bpy.data.images.new(name, side, side, float_buffer=True)
    picture.colorspace_settings.name = 'Non-Color'
    node.image = picture
    tree.nodes.active = node
    return material, picture


def _object(name: str, p, faces, material, *, n=None, uv=None, albedo=None) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(p))
    mesh.vertices.foreach_set('co', np.asarray(p, np.float32).ravel())
    count, size = faces.shape
    mesh.loops.add(count * size)
    mesh.loops.foreach_set('vertex_index', faces.astype(np.int32).ravel())
    mesh.polygons.add(count)
    mesh.polygons.foreach_set('loop_start', np.arange(count, dtype=np.int32) * size)
    if uv is not None:
        mesh.uv_layers.new(name='light').data.foreach_set('uv', uv.astype(np.float32).ravel())
    if albedo is not None:
        colours = np.column_stack([albedo] * 3 + [np.ones(len(albedo))]).astype(np.float32)
        mesh.attributes.new('albedo', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', colours.ravel())
    mesh.update()
    if n is not None:
        mesh.polygons.foreach_set('use_smooth', np.ones(count, bool))
        mesh.normals_split_custom_set_from_vertices(np.asarray(n, np.float32).tolist())
    mesh.materials.append(material)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    return thing


# ---- Measuring ------------------------------------------------------------------------------------------

class Meter:
    def __init__(self, layout, quality):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.layout, self.quality, self.scene = layout, quality, layout.scene
        s = self.s = bpy.context.scene
        s.render.engine = 'CYCLES'
        s.cycles.device = 'CPU'
        s.render.threads_mode, s.render.threads = 'FIXED', THREADS
        s.cycles.max_bounces = s.cycles.diffuse_bounces = 6
        s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
        s.cycles.sample_clamp_indirect = 8
        s.cycles.use_adaptive_sampling = s.cycles.use_denoising = False
        s.world = bpy.data.worlds.new('sky')
        s.world.use_nodes = True
        self.sky = s.world.node_tree.nodes['Background'].inputs
        self.sky['Color'].default_value = (1, 1, 1, 1)

        # The glass of lamps is put back in when its turn comes.
        lamps = {name for lamp in self.scene.lamps if lamp.kind == 'lamp' for name in lamp.glass}
        p, faces, albedo = _merge([t for t in self.scene.things if t.draw == 'set' and t.node not in lamps])
        self.paint = _painted()
        self.solid = [_object('set', p, faces, self.paint, albedo=albedo)]
        for corners, bright in self.scene.walls:
            self.solid.append(_object('outside', corners, np.array([[0, 1, 2, 3]]), self.paint, albedo=np.full(4, bright)))
        for opening in self.scene.portals:
            self._portal(*opening)
        self.sheets = {'map': self._surfaces(), 'cells': self._points()}

    def _portal(self, at, across, up) -> None:
        light = bpy.data.lights.new('opening', 'AREA')
        light.shape, light.size, light.size_y = 'RECTANGLE', float(np.linalg.norm(across)), float(np.linalg.norm(up))
        light.cycles.is_portal = True
        thing = bpy.data.objects.new('opening', light)
        x, y, m = unit(across), unit(up), np.eye(4)
        # An area light shines along its own -Z: into the room.
        m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, np.cross(x, y), at + (across + up) / 2
        thing.matrix_world = [list(map(float, column)) for column in m]
        self.s.collection.objects.link(thing)

    def _catcher(self, name: str, side: int, p, n, faces, uv):
        material, picture = _white(name, side)
        thing = _object(name, np.concatenate(p), np.concatenate(faces), material, n=np.concatenate(n), uv=np.concatenate(uv) / side)
        for kind in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
            setattr(thing, f'visible_{kind}', False)
        return thing, picture

    def _surfaces(self):
        layout = self.layout
        p, n, faces, uv, count = [], [], [], [], 0
        square = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)
        for sheet in self.scene.sheets:
            flat = square * [sheet.wide, sheet.high]
            p.append(sheet.at + flat @ np.stack([sheet.right, sheet.up]) + sheet.out * SHEET_LIFT)
            n.append(np.tile(sheet.out, (4, 1)))
            faces.append(np.array([[0, 1, 2], [0, 2, 3]]) + count)
            uv.append(layout.sheets[sheet.name].at(flat, layout.scale)[[0, 1, 2, 0, 2, 3]])
            count += 4
        for part in layout.parts:
            if not part.sheets:
                t = part.thing
                p.append(t.p + unit(t.n) * LIFT)
                n.append(unit(t.n))
                faces.append(t.faces + count)
                uv.append(part.uv)
                count += len(t.p)
        return self._catcher('map', layout.side, p, n, faces, uv)

    def _points(self):
        points = grid_points(self.scene.grid)
        out = np.tile(AXES, (len(points), 1))
        i, side = np.arange(len(out)), int(np.ceil(np.sqrt(len(out))))
        a = np.roll(out, 1, 1)
        b = np.cross(out, a)
        square = np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]])
        p = np.repeat(points, 6, 0)[:, None] + 0.03 * (square[None, :, :1] * a[:, None] + square[None, :, 1:] * b[:, None])
        faces = np.array([[0, 1, 2], [0, 2, 3]])[None] + 4 * i[:, None, None]
        spot = np.column_stack([i % side, i // side])[:, None] + (square[None] + 1) / 2
        return self._catcher('cells', side, [p.reshape(-1, 3)], [np.repeat(out, 4, 0)], [faces.reshape(-1, 3)], [spot[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 2)])

    def _measure(self, direct=True, share=1.0) -> dict[str, np.ndarray]:
        found = {}
        for name, samples in (('map', self.quality.samples), ('cells', self.quality.probes)):
            thing, picture = self.sheets[name]
            self.s.cycles.samples = max(8, round(samples * share))
            for other in self.s.objects:
                other.select_set(other is thing)
            bpy.context.view_layer.objects.active = thing
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'} if direct else {'INDIRECT'}, margin=0, use_clear=True)
            a = np.empty(picture.size[0] * picture.size[1] * 4, np.float32)
            picture.pixels.foreach_get(a)
            found[name] = a.reshape(picture.size[1], picture.size[0], 4)[..., :3].mean(-1)
        return found

    def backs(self) -> dict[str, np.ndarray]:
        """Which share of what is seen from a pixel is the wrong side of something."""
        self.sky['Strength'].default_value = 0
        material = _glowing(0, 1)
        # As a lamp each of the triangles would be aimed at, which takes ages.
        material.cycles.emission_sampling = 'NONE'
        self.solid[0].data.materials[0] = material
        return self._measure(share=0.25)

    def shine(self, lamp) -> dict[str, np.ndarray]:
        self.sky['Strength'].default_value = 1 if lamp.kind == 'sky' else 0
        if lamp.kind == 'sun':
            light = bpy.data.lights.new('sun', 'SUN')
            light.energy, light.angle = np.pi, np.radians(1.5)
            a, h = np.radians(lamp.towards)
            thing = bpy.data.objects.new('sun', light)
            thing.rotation_euler = Vector((np.sin(a) * np.cos(h), np.sin(h), -np.cos(a) * np.cos(h))).to_track_quat('Z', 'Y').to_euler()
            self.s.collection.objects.link(thing)
        things = [t for t in self.scene.things if t.node in lamp.glass]
        if len(things) != len(lamp.glass):
            raise ValueError(f"lamp '{lamp.name}': there is no {' or '.join(lamp.glass)}")
        for t in things:
            if lamp.kind == 'panel':
                (x0, y, z0), (x1, _, z1) = t.p.min(0), t.p.max(0)
                corners = np.array([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]) - [0, 0.004, 0]
                _object('panel', corners, np.array([[0, 1, 2, 3]]), _glowing(lamp.glass[t.node], 0))
            else:
                a, b, c = (t.p[t.faces[:, k]] for k in range(3))
                # From afar a round thing shows a quarter of its skin.
                shown = np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 8
                strength = lamp.glass[t.node] * np.pi / shown
                _object('lamp', t.p, t.faces, _glowing(strength, strength))
        return self._measure(direct=lamp.kind != 'sun')


# ---- Afterwards -------------------------------------------------------------------------------------------

def clean(picture: np.ndarray, folder: Path) -> np.ndarray:
    """Takes out the grain. Cycles only runs its denoiser on what a camera sees, so one looks at the picture."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s, side, c = bpy.context.scene, len(picture), bpy.context.scene.cycles
    s.render.engine = 'CYCLES'
    s.render.threads_mode, s.render.threads = 'FIXED', THREADS
    c.samples, c.use_adaptive_sampling = 1, False
    c.pixel_filter_type, c.filter_width = 'GAUSSIAN', 0.01
    c.use_denoising, c.denoiser = True, 'OPENIMAGEDENOISE'
    c.denoising_input_passes, c.denoising_prefilter, c.denoising_quality = 'RGB', 'NONE', 'HIGH'
    image = bpy.data.images.new('grain', side, side, float_buffer=True)
    image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(np.repeat(picture.astype(np.float32)[..., None], 4, 2).ravel())
    image.update()
    material, tree, out = _material('picture')
    texture, glow = tree.nodes.new('ShaderNodeTexImage'), tree.nodes.new('ShaderNodeEmission')
    texture.image, texture.interpolation = image, 'Closest'
    tree.links.new(texture.outputs[0], glow.inputs[0])
    tree.links.new(glow.outputs[0], out.inputs[0])
    square = np.array([[0, 0], [1, 0], [1, 1], [0, 1]], float)
    _object('picture', np.column_stack([square - 0.5, np.zeros(4)]), np.array([[0, 1, 2, 3]]), material, uv=square)
    camera = bpy.data.cameras.new('camera')
    camera.type, camera.ortho_scale = 'ORTHO', 1
    s.camera = bpy.data.objects.new('camera', camera)
    s.camera.location = (0, 0, 1)
    s.collection.objects.link(s.camera)
    s.render.resolution_x = s.render.resolution_y = side
    s.render.image_settings.file_format, s.render.image_settings.color_depth = 'OPEN_EXR', '32'
    s.view_settings.view_transform = 'Standard'
    s.render.filepath = str(folder / 'clean.exr')
    bpy.ops.render.render(write_still=True)
    result = bpy.data.images.load(s.render.filepath)
    result.colorspace_settings.name = 'Non-Color'
    a = np.empty(side * side * 4, np.float32)
    result.pixels.foreach_get(a)
    return np.maximum(a.reshape(side, side, 4)[..., 0], 0)


def fill(picture: np.ndarray, good: np.ndarray) -> np.ndarray:
    """Pixels without light of their own take over from those around them."""
    a, good = np.where(good, picture, 0).astype(float), good.copy()
    while not good.all():
        total, count = np.zeros_like(a), np.zeros(good.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            weight = 1.0 if 0 in (dy, dx) else 0.7
            ys, yt = slice(max(0, -dy), len(a) - max(0, dy)), slice(max(0, dy), len(a) - max(0, -dy))
            xs, xt = slice(max(0, -dx), len(a) - max(0, dx)), slice(max(0, dx), len(a) - max(0, -dx))
            total[yt, xt] += a[ys, xs] * weight
            count[yt, xt] += good[ys, xs] * weight
        new = ~good & (count > 0)
        if not new.any():
            break
        a[new] = total[new] / count[new]
        good |= new
    return a

"""Renders packs in a neutral studio, straight from the finished file: what these pictures show is
what the browser gets. The light and the stand-in materials are in studio.json, shared with
bench/pack.html."""
import fnmatch
import json
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix

from . import style
from .packfile import read
from .shape import unit, vec

STUDIO = json.loads((Path(__file__).parent / 'studio.json').read_text())
SHOWS = ('look', 'clay', 'wire', 'open', 'bare', 'dirt', 'wet', 'normal', 'grain')


def quaternion_matrix(q) -> np.ndarray:
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


class Loaded:
    """A pack as read from its file, with places worked out for a pose."""

    def __init__(self, path: Path):
        self.header, self.meshes = read(path)
        self.nodes = self.header['nodes']

    def places(self, pose: str | None = None) -> list[tuple[np.ndarray, np.ndarray]]:
        turns = self.header['poses'].get(pose, {}) if pose else {}
        if pose and not turns:
            raise SystemExit(f"no pose '{pose}'. There are: {', '.join(self.header['poses']) or 'none'}")
        out = []
        for i, node in enumerate(self.nodes):
            m, at = quaternion_matrix(turns.get(str(i), node['r'])), vec(node['t'])
            if node['parent'] >= 0:
                pm, pat = out[node['parent']]
                m, at = pm @ m, pm @ at + pat
            out.append((m, at))
        return out

    def dock(self, name: str) -> tuple[np.ndarray, np.ndarray, float]:
        """Eye, target and angle of view of a dock."""
        for node, (m, at) in zip(self.nodes, self.places()):
            if node['name'] == name:
                return at, at - m[:, 2] * node['props']['distance'], node['props']['fov']
        docks = [n['name'] for n in self.nodes if n['name'].startswith('dock:')]
        raise SystemExit(f"no '{name}' in this pack. There are: {', '.join(docks) or 'none'}")

    def points(self, i: int, mesh: dict, places) -> tuple[np.ndarray, np.ndarray]:
        """Positions and normals of a node's mesh in pack coordinates, bent by its bones."""
        node = self.nodes[i]
        m, at = places[i]
        if 'skin' not in node:
            return mesh['position'] @ m.T + at, mesh['normal'] @ m.T
        skin = self.header['skins'][node['skin']]
        p, n = np.zeros_like(mesh['position']), np.zeros_like(mesh['normal'])
        for k, (joint, inverse) in enumerate(zip(skin['joints'], skin['inverse'])):
            w = (mesh['weights'] * (mesh['joints'] == k)).sum(1)[:, None]
            b = np.array(inverse).reshape(4, 4).T
            bm, bat = places[joint]
            p += w * ((mesh['position'] @ b[:3, :3].T + b[:3, 3]) @ bm.T + bat)
            n += w * (mesh['normal'] @ (bm @ b[:3, :3]).T)
        return p, unit(n)


# --- light ---------------------------------------------------------------------------------------

def environment(width=512) -> np.ndarray:
    """The studio as a picture all round, height × width × 3, first row at the bottom."""
    height = width // 2
    u, v = np.meshgrid((np.arange(width) + 0.5) / width, (np.arange(height) + 0.5) / height)
    a, b = -(u - 0.5) * 2 * np.pi, (v - 0.5) * np.pi
    d = np.stack([np.cos(a) * np.cos(b), np.sin(b), -np.sin(a) * np.cos(b)], -1)
    sky = {k: vec(c) for k, c in STUDIO['sky'].items()}
    up = np.clip(d[..., 1:2], 0, 1) ** 0.6
    down = np.clip(-d[..., 1:2], 0, 1) ** 0.6
    out = sky['side'] * (1 - up - down) + sky['top'] * up + sky['bottom'] * down
    for light in STUDIO['lights']:
        z = unit(vec(light['towards']))
        x = unit(np.cross([0, 1, 0], z))
        y = np.cross(z, x)
        front = d @ z
        ax = np.degrees(np.arctan2(d @ x, front))
        ay = np.degrees(np.arctan2(d @ y, front))
        edge = np.clip(1 - (np.abs(ax) - light['size'][0]) / 4, 0, 1) * np.clip(1 - (np.abs(ay) - light['size'][1]) / 4, 0, 1)
        out = out + (edge * (front > 0))[..., None] * vec(light['colour']) * light['strength']
    return out


def _world(scene) -> None:
    picture = environment()
    h, w = picture.shape[:2]
    image = bpy.data.images.new('studio', w, h, float_buffer=True)
    image.colorspace_settings.name = 'Linear Rec.709'
    image.pixels.foreach_set(np.concatenate([picture, np.ones((h, w, 1))], 2).astype(np.float32).ravel())
    world = bpy.data.worlds.new('studio')
    scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    where = nodes.new('ShaderNodeTexCoord')
    turn = nodes.new('ShaderNodeMapping')  # Blender's pictures of the sky have Z up, the game has Y up
    turn.vector_type = 'VECTOR'
    turn.inputs['Rotation'].default_value = (np.pi / 2, 0, 0)
    texture = nodes.new('ShaderNodeTexEnvironment')
    texture.image = image
    links.new(where.outputs['Generated'], turn.inputs['Vector'])
    links.new(turn.outputs['Vector'], texture.inputs['Vector'])
    links.new(texture.outputs['Color'], nodes['Background'].inputs['Color'])


def noise_tile(cells=64, fine=8) -> np.ndarray:
    """Soft noise that repeats after `cells`, as a picture. The browser computes the same one, so
    every scratch sits in the same place, and it's faster than Blender's own noise."""
    def octave(count, size):
        x = np.arange(count, dtype=np.uint32)
        h = x[None, :] * np.uint32(374761393) + x[:, None] * np.uint32(668265263)
        h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177)
        angle = (h ^ (h >> np.uint32(16))) / 2 ** 32 * 2 * np.pi
        t = np.arange(count * size) / size
        i, f = np.floor(t).astype(int), t % 1
        fade = f * f * f * (f * (f * 6 - 15) + 10)

        def corner(dy, dx):
            a = angle[np.ix_((i + dy) % count, (i + dx) % count)]
            return np.cos(a) * (f - dx)[None, :] + np.sin(a) * (f - dy)[:, None]
        u, v = fade[None, :], fade[:, None]
        return ((corner(0, 0) * (1 - u) + corner(0, 1) * u) * (1 - v)
                + (corner(1, 0) * (1 - u) + corner(1, 1) * u) * v)
    return np.clip(0.5 + (octave(cells, fine) + 0.5 * octave(cells * 2, fine // 2)) * 0.4, 0, 1)


# --- stand-in materials ----------------------------------------------------------------------------

def looks(header: dict) -> dict[str, np.ndarray]:
    """Per surface of a pack: numbers for the stand-in material."""
    rows = {k: [] for k in ('base', 'under', 'params', 'under_params', 'detail', 'flags')}
    for name, colour, shine, flags in header['surfaces']:
        m = STUDIO['materials'][name]
        base = vec(style.linear(colour, header['slots']))
        rough = float(np.clip(m['rough'] - shine * 0.3, 0.03, 1))
        rows['base'].append(base)
        rows['params'].append((m['metal'], rough, m['coat']))
        if m['under'] == 'self':
            rows['under'].append(base + (1 - base) * (0.35 if m['metal'] else 0.12))
            rows['under_params'].append((m['metal'], max(0.08, rough - 0.2) if m['metal'] else rough, 0))
        else:
            stuff, tint = m['under']
            rows['under'].append(vec(style.linear(tint, header['slots'])))
            rows['under_params'].append((STUDIO['materials'][stuff]['metal'], STUDIO['materials'][stuff]['rough'], 0))
        rows['detail'].append((m['grain'], m['bump'], m['stretch']))
        rows['flags'].append((float(m['pattern'] == 'weave'), m['sheen'], float(flags & style.GLOW > 0)))
    return {k: np.array(v, float) for k, v in rows.items()}


class _Wires:
    """A small shorthand for shader nodes."""

    def __init__(self, material):
        material.use_nodes = True
        self.tree = material.node_tree
        self.tree.nodes.clear()

    def node(self, kind, inputs=(), **settings):
        n = self.tree.nodes.new(kind)
        for k, v in settings.items():
            setattr(n, k, v)
        for k, v in dict(inputs).items():
            if isinstance(v, bpy.types.NodeSocket):
                self.tree.links.new(v, n.inputs[k])
            else:
                n.inputs[k].default_value = v
        return n

    def attribute(self, name):
        return self.node('ShaderNodeAttribute', attribute_name=name).outputs

    def split(self, name):
        return self.node('ShaderNodeSeparateXYZ', {0: self.attribute(name)['Vector']}).outputs

    def math(self, operation, *values):
        return self.node('ShaderNodeMath', enumerate(values), operation=operation).outputs[0]

    def mix(self, t, a, b, kind='RGBA'):
        n = self.node('ShaderNodeMix', data_type=kind)
        sockets = [s for s in n.inputs if s.enabled]
        for socket, value in zip(sockets, (t, a, b)):
            if isinstance(value, bpy.types.NodeSocket):
                self.tree.links.new(value, socket)
            else:
                socket.default_value = value
        return next(s for s in n.outputs if s.enabled)

    def ramp(self, value, low, high):
        return self.node('ShaderNodeMapRange', {'Value': value, 'From Min': low, 'From Max': high},
                         interpolation_type='SMOOTHSTEP').outputs[0]


def _noise_image() -> bpy.types.Image:
    image = bpy.data.images.get('noise')
    if image is None:
        tile = noise_tile()
        n = len(tile)
        image = bpy.data.images.new('noise', n, n, float_buffer=True)
        image.colorspace_settings.name = 'Non-Color'
        image.pixels.foreach_set(np.stack([tile, tile, tile, np.ones((n, n))], 2).astype(np.float32).ravel())
    return image


def _look_material() -> bpy.types.Material:
    """The same sums as in src/bench/pack.ts; change both together."""
    material = bpy.data.materials.new('look')
    w = _Wires(material)
    base, under = w.attribute('base')['Color'], w.attribute('under')['Color']
    params, bare_params, detail, flags, mask = (w.split(k) for k in ('params', 'under_params', 'detail', 'flags', 'wear'))
    uv = w.split('uvw')
    grain, bump, stretch = detail
    weave, sheen, glow = flags

    def noise(x, y):
        spot = w.node('ShaderNodeCombineXYZ', {0: w.math('DIVIDE', x, 64.0), 1: w.math('DIVIDE', y, 64.0)}).outputs[0]
        return w.node('ShaderNodeTexImage', {'Vector': spot}, image=_noise_image()).outputs[0]

    # Detail: soft noise, drawn out along V, or a weave.
    across = w.math('DIVIDE', uv[0], grain)
    along = w.math('DIVIDE', uv[1], w.math('MULTIPLY', grain, stretch))
    threads = w.math('MULTIPLY', w.math('SINE', w.math('MULTIPLY', across, np.pi)),
                     w.math('SINE', w.math('MULTIPLY', w.math('DIVIDE', uv[1], grain), np.pi)))
    height = w.mix(weave, noise(across, along), w.math('MULTIPLY_ADD', threads, 0.5, 0.5), 'FLOAT')
    normal = w.node('ShaderNodeBump', {'Height': height, 'Distance': w.math('MULTIPLY', grain, 0.6), 'Strength': bump})

    # Wear is broken up by noise that doesn't care about the material.
    patches = noise(w.math('MULTIPLY', uv[0], 220.0), w.math('MULTIPLY', uv[1], 220.0))
    bare = w.ramp(w.math('ADD', mask[1], w.math('MULTIPLY', w.math('SUBTRACT', patches, 0.5), 0.8)), 0.36, 0.62)
    dirt = w.math('MULTIPLY', mask[2], w.math('MULTIPLY_ADD', patches, 1.1, 0.35))
    dirt = w.math('MINIMUM', dirt, 0.92)
    wet = w.attribute('wet')['Fac']

    colour = w.mix(bare, base, under)
    colour = w.mix(dirt, colour, (*STUDIO['dirt'], 1))
    colour = w.mix(wet, colour, w.mix(0.7, colour, (*STUDIO['dirt'], 1)))
    metal = w.math('MULTIPLY', w.mix(bare, params[0], bare_params[0], 'FLOAT'), w.math('SUBTRACT', 1.0, dirt))
    rough = w.mix(dirt, w.mix(bare, params[1], bare_params[1], 'FLOAT'), 0.9, 'FLOAT')
    rough = w.mix(wet, rough, 0.22, 'FLOAT')
    coat = w.math('MULTIPLY', params[2], w.math('SUBTRACT', 1.0, w.math('MAXIMUM', bare, dirt)))

    skin = w.node('ShaderNodeBsdfPrincipled', {
        'Base Color': colour, 'Metallic': metal, 'Roughness': rough, 'Normal': normal.outputs[0],
        'Coat Weight': coat, 'Coat Roughness': 0.06, 'Sheen Weight': w.math('MULTIPLY', sheen, 0.5), 'Sheen Roughness': 0.5,
        'Emission Color': colour, 'Emission Strength': w.math('MULTIPLY', glow, 3.0)})
    w.node('ShaderNodeOutputMaterial', {'Surface': skin.outputs[0]})
    return material


def _plain_material(show: str) -> bpy.types.Material:
    """One mask as grey, or the shape alone."""
    material = bpy.data.materials.new(show)
    w = _Wires(material)
    if show in ('clay', 'wire'):
        colour = (0.42, 0.40, 0.37, 1)
        if show == 'wire':
            line = w.node('ShaderNodeWireframe', {'Size': 0.7}, use_pixel_size=True).outputs[0]
            colour = w.mix(line, colour, (0.02, 0.05, 0.12, 1))
        shader = w.node('ShaderNodeBsdfPrincipled', {'Base Color': colour, 'Roughness': 0.45})
    else:
        if show == 'normal':
            n = w.node('ShaderNodeNewGeometry').outputs['Normal']
            colour = w.node('ShaderNodeVectorMath', {0: n, 1: (0.5, 0.5, 0.5), 2: (0.5, 0.5, 0.5)}, operation='MULTIPLY_ADD').outputs[0]
        elif show == 'grain':
            uv = w.split('uvw')
            place = w.node('ShaderNodeCombineXYZ', {0: uv[0], 1: uv[1]}).outputs[0]
            colour = w.node('ShaderNodeTexChecker', {'Vector': place, 'Scale': 100.0, 'Color1': (0.8, 0.35, 0.1, 1),
                                                     'Color2': (0.1, 0.3, 0.6, 1)}).outputs[0]
        elif show == 'wet':
            colour = w.attribute('wet')['Fac']
        else:
            colour = w.split('wear')[('open', 'bare', 'dirt').index(show)]
        shader = w.node('ShaderNodeEmission', {'Color': colour})
    w.node('ShaderNodeOutputMaterial', {'Surface': shader.outputs[0]})
    return material


def _see_through(draw: str) -> bpy.types.Material:
    material = bpy.data.materials.new(draw)
    w = _Wires(material)
    base = w.attribute('base')['Color']
    clear = w.node('ShaderNodeBsdfTransparent', {'Color': w.mix(0.25 if draw == 'glass' else 0.8, (1, 1, 1, 1), base)}).outputs[0]
    shine = w.node('ShaderNodeBsdfGlossy', {'Roughness': 0.03, 'Color': (1, 1, 1, 1)}).outputs[0]
    edge = w.node('ShaderNodeFresnel', {'IOR': 1.45}).outputs[0]
    both = w.node('ShaderNodeMixShader', {0: edge, 1: clear, 2: shine}).outputs[0]
    w.node('ShaderNodeOutputMaterial', {'Surface': both})
    return material


# --- the set ----------------------------------------------------------------------------------------

class Studio:
    def __init__(self, samples=24, threads=3):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = s = bpy.context.scene
        s.render.engine = 'CYCLES'
        s.cycles.device = 'CPU'
        s.cycles.samples = samples
        s.cycles.use_adaptive_sampling = True
        s.cycles.adaptive_threshold = 0.04
        s.cycles.use_denoising = True
        s.cycles.denoising_quality, s.cycles.denoising_prefilter = 'BALANCED', 'FAST'
        s.cycles.max_bounces = 4
        s.cycles.use_light_tree = False  # the sky is the only light
        s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
        s.render.use_persistent_data = True
        s.render.threads_mode, s.render.threads = 'FIXED', threads
        s.view_settings.view_transform = 'Khronos PBR Neutral'
        s.view_settings.exposure = float(np.log2(STUDIO['exposure']))
        s.render.image_settings.file_format = 'PNG'
        self.camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
        s.collection.objects.link(self.camera)
        s.camera = self.camera
        _world(s)
        self.objects: list[bpy.types.Object] = []
        self.materials: dict[str, bpy.types.Material] = {}
        self.few: int | None = None

    def _material(self, key: str) -> bpy.types.Material:
        if key not in self.materials:
            self.materials[key] = (_look_material() if key == 'look' else _see_through(key)
                                   if key in ('glass', 'liquid', 'decal') else _plain_material(key))
        return self.materials[key]

    def clear(self) -> None:
        for o in self.objects:
            mesh = o.data
            bpy.data.objects.remove(o)
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)
        self.objects = []

    def show(self, pack: Loaded, show='look', pose=None, only='*', lod=0, explode=0.0) -> 'Shown':
        self.clear()
        # A mask is one flat colour per point: nothing to average, nothing to clean up.
        flat = show not in ('look', 'clay', 'wire')
        self.scene.cycles.use_denoising = not flat
        self.few = 3 if flat else None
        places, numbers = pack.places(pose), looks(pack.header)
        shown = Shown()
        moved = _apart(pack, places, only, explode) if explode else {}
        for i, node in enumerate(pack.nodes):
            if 'mesh' not in node or not _wanted(pack.nodes, i, only):
                continue
            number = node['mesh']
            lods = pack.header['meshes'][number].get('lods', [])
            if lod and lods:
                number = lods[min(lod, len(lods)) - 1]['mesh']
            mesh = pack.meshes[number]
            p, n = pack.points(i, mesh, places)
            p = p + moved.get(i, 0.0)
            draw = node.get('draw', 'set')
            self._object(node['name'], mesh, p, n, numbers, self._material(draw if draw != 'set' and show == 'look' else show))
            shown.names.append((node['name'], (p.min(0) + p.max(0)) / 2))
            shown.low = np.minimum(shown.low, p.min(0))
            shown.high = np.maximum(shown.high, p.max(0))
        if not shown.names:
            raise SystemExit(f"nothing in this pack is called '{only}'")
        self._floor(shown, plain=flat)
        return shown

    def _object(self, name, mesh, p, n, numbers, material) -> None:
        me = bpy.data.meshes.new(name)
        index = mesh['index']
        me.vertices.add(len(p))
        me.vertices.foreach_set('co', p.astype(np.float32).ravel())
        me.loops.add(index.size)
        me.loops.foreach_set('vertex_index', index.ravel().astype(np.int32))
        me.polygons.add(len(index))
        me.polygons.foreach_set('loop_start', np.arange(0, index.size, 3, dtype=np.int32))
        per_point = {k: v[mesh['surface']] for k, v in numbers.items()}
        per_point['wear'] = mesh['mask'][:, :3]
        per_point['uvw'] = np.column_stack([mesh['uv'], np.zeros(len(p))])
        for key, value in per_point.items():
            me.attributes.new(key, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', value.astype(np.float32).ravel())
        me.attributes.new('wet', 'FLOAT', 'POINT').data.foreach_set('value', mesh['mask'][:, 3].astype(np.float32))
        me.update(calc_edges=True)
        me.normals_split_custom_set_from_vertices(n.tolist())
        me.materials.append(material)
        o = bpy.data.objects.new(name, me)
        self.scene.collection.objects.link(o)
        self.objects.append(o)

    def _floor(self, shown, plain: bool) -> None:
        """A sheet of studio paper that curves up at the back. It takes shadows and gives none."""
        r = shown.radius
        t = np.concatenate([[0, 4.0], 4 + 5 * np.sin(np.linspace(0, np.pi / 2, 10)[1:]), [9]])
        h = np.concatenate([[0, 0], 5 * (1 - np.cos(np.linspace(0, np.pi / 2, 10)[1:])), [14]])
        a = np.linspace(0, 2 * np.pi, 48, endpoint=False)
        p = np.stack([np.cos(a)[:, None] * t, np.broadcast_to(h, (48, len(h))), np.sin(a)[:, None] * t], 2) * r
        p = p.reshape(-1, 3) + [shown.middle[0], shown.low[1], shown.middle[2]]
        k = len(t)
        faces = [(i * k + j, i * k + j + 1, (i + 1) % 48 * k + j + 1, (i + 1) % 48 * k + j) for i in range(48) for j in range(k - 1)]
        me = bpy.data.meshes.new('floor')
        me.from_pydata(p.tolist(), [], faces)
        me.shade_smooth()
        key = 'floor-plain' if plain else 'floor'
        if key not in self.materials:
            m = bpy.data.materials.new(key)
            w = _Wires(m)
            colour = (*STUDIO['ground'], 1)
            shader = (w.node('ShaderNodeEmission', {'Color': (0.02, 0.03, 0.06, 1)}) if plain
                      else w.node('ShaderNodeBsdfPrincipled', {'Base Color': colour, 'Roughness': 0.9}))
            w.node('ShaderNodeOutputMaterial', {'Surface': shader.outputs[0]})
            self.materials[key] = m
        me.materials.append(self.materials[key])
        o = bpy.data.objects.new('floor', me)
        o.visible_shadow = o.visible_glossy = o.visible_diffuse = False
        self.scene.collection.objects.link(o)
        self.objects.append(o)

    # --- pictures ---------------------------------------------------------------------------------

    def look(self, eye, target, fov: float) -> None:
        z = unit(vec(eye) - vec(target))
        x = unit(np.cross([0, 1, 0], z)) if abs(z[1]) < 0.999 else vec(1, 0, 0)
        m = np.eye(4)
        m[:3, :3] = np.stack([x, np.cross(z, x), z], 1)
        m[:3, 3] = eye
        self.camera.matrix_world = Matrix(m.tolist())
        c = self.camera.data
        c.sensor_fit, c.angle = 'VERTICAL', np.radians(fov)
        far = np.linalg.norm(vec(eye) - vec(target))
        c.clip_start, c.clip_end = far * 0.01, far * 60

    def orbit(self, shown, azimuth: float, height: float, zoom=1.0, target=None, fov=28.0) -> None:
        """Looks at everything from an angle: azimuth 0 stands on the +Z side, 90 on the +X side."""
        a, e = np.radians([azimuth, height])
        way = vec(np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e))
        middle = vec(target) if target is not None else shown.middle
        across = vec(np.cos(a), 0, -np.sin(a))
        above = np.cross(way, across)
        tall = np.tan(np.radians(fov / 2))
        wide = tall * self.scene.render.resolution_x / self.scene.render.resolution_y
        # As close as the corners of the box round everything allow.
        p = shown.corners - middle
        away = p @ way + np.maximum(np.abs(p @ across) / wide, np.abs(p @ above) / tall)
        self.look(middle + way * away.max() * 1.04 / zoom, middle, fov)

    def picture(self, path: Path, size: tuple[int, int], samples=None) -> Path:
        r = self.scene.render
        r.resolution_x, r.resolution_y, r.resolution_percentage = *size, 100
        self.scene.cycles.samples = self.few or samples or self.scene.cycles.samples
        r.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        return path

    def on_screen(self, p, size) -> tuple[float, float]:
        m = np.array(self.camera.matrix_world)
        q = (vec(p) - m[:3, 3]) @ m[:3, :3]
        half = np.tan(self.camera.data.angle / 2)
        return size[0] / 2 + q[0] / -q[2] / half * size[1] / 2, size[1] / 2 - q[1] / -q[2] / half * size[1] / 2


def _apart(pack: Loaded, places, only: str, far: float) -> dict[int, np.ndarray]:
    """How far each thing moves in an exploded view: away from the middle, bolts along their axis,
    and then up or down until it's clear of everything bigger."""
    boxes = {}
    for i, node in enumerate(pack.nodes):
        if 'mesh' in node and _wanted(pack.nodes, i, only):
            p = pack.points(i, pack.meshes[node['mesh']], places)[0]
            boxes[i] = np.stack([p.min(0), p.max(0)])
    low, high = np.min([b[0] for b in boxes.values()], 0), np.max([b[1] for b in boxes.values()], 0)
    middle, gap = (low + high) / 2, np.linalg.norm(high - low) * 0.02
    out, placed = {}, []
    for i in sorted(boxes, key=lambda i: -np.prod(np.ptp(boxes[i], 0) + gap)):
        box = boxes[i]
        push = (box.mean(0) - middle) * far
        if pack.nodes[i]['name'].startswith('bolt:'):
            push = push + places[i][0][:, 1] * np.ptp(box, 0).max() * 1.2
        up = None
        for other, was in placed * 3:  # getting clear of one may run into another
            here = box + push
            if (here[0] < other[1]).all() and (other[0] < here[1]).all():
                up = box[0][1] >= was if up is None else up
                push[1] += other[1][1] - here[0][1] + gap if up else other[0][1] - here[1][1] - gap
        out[i] = push
        placed.append((box + push, box[0][1]))
    return out


class Shown:
    """What is on the set: names with their places, and how much room it takes."""

    def __init__(self):
        self.names: list[tuple[str, np.ndarray]] = []
        self.low, self.high = np.full(3, np.inf), np.full(3, -np.inf)

    @property
    def middle(self) -> np.ndarray:
        return (self.low + self.high) / 2

    @property
    def corners(self) -> np.ndarray:
        return np.array([[(self.low, self.high)[i][0], (self.low, self.high)[j][1], (self.low, self.high)[k][2]]
                         for i in (0, 1) for j in (0, 1) for k in (0, 1)])

    @property
    def radius(self) -> float:
        return float(np.linalg.norm(self.high - self.low) / 2)


def _wanted(nodes, i: int, only: str) -> bool:
    """A node is wanted by its own name or by that of anything it hangs on."""
    while i >= 0:
        if any(fnmatch.fnmatch(nodes[i]['name'], part) for part in only.split(',')):
            return True
        i = nodes[i]['parent']
    return False

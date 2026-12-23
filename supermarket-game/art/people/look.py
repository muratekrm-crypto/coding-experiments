"""Pictures of people: Cycles on the CPU, a low warm sun from the left front, cool sky, a warm floor.
Everything handed in is already posed by rig.deform(), so a picture shows what a graphics card would show."""
import json
import math
import os
import sys

import numpy as np

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
SPECS = os.path.join(ROOT, 'src', 'data', 'specs')
INKS = {name: colour[1:] for name, colour in json.load(open(os.path.join(SPECS, 'palette.json'))).items()}
TABLE = json.load(open(os.path.join(SPECS, 'materials.json')))['materials']


def slot():
    """Drawing takes one of the two render slots of this machine (tools/slot.mjs). Scripts build and remember their
    meshes first, then call this: it starts them once more inside a slot, where everything comes from the drawer."""
    if 'SC_SLOT' in os.environ:
        return
    sys.stdout.flush()
    os.execvp('node', ['node', os.path.join(ROOT, 'tools', 'slot.mjs'), '--', sys.executable, *(['-I'] if sys.flags.isolated else []), *sys.argv])


def linear(name):
    h = INKS[name]
    c = np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def grain(name):
    """The four fields of a grain of the game (art/textures), first axis up: tone or mask, roughness or tone, and how the
    surface leans along u and v."""
    from PIL import Image
    a = np.asarray(Image.open(os.path.join(ROOT, 'public', 'tex', 'grain', name + '.webp')).convert('L')).astype(np.float32) / 255
    n = len(a) // 2
    return a[:n, :n], a[:n, n:], a[n:, :n], a[n:, n:]


def _flip(p):
    p = np.asarray(p, float)
    return np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)


class Stage:
    def __init__(self, size=(480, 640), samples=24, floor=True, wall=None, threads=3, sun=3.6, sky=0.75, sun_from=(-0.62, 0.62, 0.72)):
        if 'SC_SLOT' not in os.environ:
            raise RuntimeError('Pictures need a render slot: call look.slot() first, or start with node tools/slot.mjs --')
        import bpy
        self.bpy = bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        s = self.scene = bpy.context.scene
        s.render.engine = 'CYCLES'
        s.cycles.device = 'CPU'
        s.cycles.samples = samples
        s.cycles.use_adaptive_sampling = True
        s.cycles.adaptive_threshold = 0.04
        s.cycles.max_bounces = 4
        s.cycles.use_denoising = True
        s.cycles.seed = 7
        s.render.threads_mode = 'FIXED'
        s.render.threads = threads
        s.render.resolution_x, s.render.resolution_y = size
        s.render.image_settings.file_format = 'PNG'
        s.view_settings.view_transform = 'Standard'
        s.view_settings.look = 'None'
        s.render.use_persistent_data = True
        w = bpy.data.worlds.new('sky')
        s.world = w
        w.use_nodes = True
        nt = w.node_tree
        bg = nt.nodes['Background'] if 'Background' in nt.nodes else nt.nodes.new('ShaderNodeBackground')
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        tc = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Generated'], sep.inputs[0])
        nt.links.new(sep.outputs['Z'], ramp.inputs[0])
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (*(linear('oat') * 0.75), 1)
        ramp.color_ramp.elements[1].position = 0.55
        ramp.color_ramp.elements[1].color = (*(linear('sky') * 1.05), 1)
        nt.links.new(ramp.outputs[0], bg.inputs['Color'])
        bg.inputs['Strength'].default_value = sky
        d = np.array(sun_from, float)
        lamp = bpy.data.lights.new('sun', 'SUN')
        lamp.energy = sun
        lamp.angle = math.radians(4)
        lamp.color = (1.0, 0.83, 0.62)
        o = bpy.data.objects.new('sun', lamp)
        from mathutils import Vector
        o.rotation_euler = Vector(_flip(d)).to_track_quat('Z', 'Y').to_euler()
        s.collection.objects.link(o)
        cam = bpy.data.cameras.new('eye')
        self.cam = bpy.data.objects.new('eye', cam)
        s.collection.objects.link(self.cam)
        s.camera = self.cam
        self.mats = {}
        if floor:
            self.quad('floor', [(-9, 0, -9), (9, 0, -9), (9, 0, 9), (-9, 0, 9)][::-1], 'sand')
        if wall is not None:
            self.quad('wall', [(-9, 0, wall), (9, 0, wall), (9, 5, wall), (-9, 5, wall)], 'mint')

    def quad(self, name, pts, ink):
        self.add(name, np.array(pts, float), np.array([[0, 1, 2], [0, 2, 3]]), None, paint=ink)

    def camera(self, at, to, fov=30, ortho=None):
        from mathutils import Vector
        a, b = _flip(at), _flip(to)
        self.cam.location = a
        self.cam.rotation_euler = Vector(b - a).to_track_quat('-Z', 'Y').to_euler()
        c = self.cam.data
        c.clip_start = 0.02
        if ortho:
            c.type = 'ORTHO'
            c.ortho_scale = ortho
        else:
            c.type = 'PERSP'
            c.sensor_fit = 'VERTICAL'
            c.angle = math.radians(fov)

    def material(self, key):
        """key: ink name, or a tuple (kind, detail)."""
        if key in self.mats:
            return self.mats[key]
        bpy = self.bpy
        m = bpy.data.materials.new(str(key))
        m.use_nodes = True
        nt = m.node_tree
        p = nt.nodes['Principled BSDF']
        p.inputs['Roughness'].default_value = 0.72
        p.inputs['Specular IOR Level'].default_value = 0.3
        if key == 'vertex':
            a = nt.nodes.new('ShaderNodeAttribute')
            a.attribute_name = 'paint'
            nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
        elif isinstance(key, str):
            p.inputs['Base Color'].default_value = (*linear(key), 1)
        self.mats[key] = m
        return m

    def image(self, name, px):
        """A picture from numbers, the first row at the bottom."""
        h, w, k = px.shape
        im = self.bpy.data.images.new(name, w, h, float_buffer=True, alpha=k == 4)
        im.colorspace_settings.name = 'Non-Color'
        im.alpha_mode = 'CHANNEL_PACKED'
        full = np.ones((h, w, 4), np.float32)
        full[..., :k] = px
        im.pixels.foreach_set(full.ravel())
        return im

    def decal(self, name, colour, cover, rough=0.58):
        """Something drawn on the skin (rows from the top), clear where nothing is drawn."""
        if name in self.mats:
            return self.mats[name]
        m = self.mats[name] = self.bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = self.image(name, np.concatenate([colour, cover], -1)[::-1])
        p = nt.nodes['Principled BSDF']
        p.inputs['Roughness'].default_value = rough
        p.inputs['Specular IOR Level'].default_value = 0.3
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        nt.links.new(t.outputs['Alpha'], p.inputs['Alpha'])
        return m

    def fabric(self, material, a, b):
        """A material of the game with its grain, in ink a and, if it has a pattern, b. The colour of the points is its shade."""
        name = f'{material}-{a}-{b}'
        if name in self.mats:
            return self.mats[name]
        spec = TABLE[material]
        one, two, du, dv = grain(spec['grain'])
        k = spec['grainStrength']
        if 'second' in spec:
            c = linear(a) * (1 - one[..., None]) + linear(b) * one[..., None]
            c = c * (1 + (two[..., None] - 0.5) * 2 * k)
        else:
            c = linear(a) * (1 + (one[..., None] - 0.5) * 2 * k)
        m = self.mats[name] = self.bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        p = nt.nodes['Principled BSDF']
        co, ma, shade, mix = (nt.nodes.new(x) for x in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeAttribute', 'ShaderNodeVectorMath'))
        ma.inputs['Scale'].default_value = (1 / spec['grainSize'], 1 / spec['grainSize'], 1)
        nt.links.new(co.outputs['UV'], ma.inputs['Vector'])
        shade.attribute_name = 'paint'
        mix.operation = 'MULTIPLY'

        def picture(px, tag):
            t = nt.nodes.new('ShaderNodeTexImage')
            t.image = self.image(name + tag, px)
            nt.links.new(ma.outputs[0], t.inputs[0])
            return t.outputs['Color']
        nt.links.new(picture(c, ' ink'), mix.inputs[0])
        nt.links.new(shade.outputs['Color'], mix.inputs[1])
        nt.links.new(mix.outputs[0], p.inputs['Base Color'])
        n = np.stack([-(du - 0.5) * 1.6 * k, -(dv - 0.5) * 1.6 * k, np.ones_like(du)], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        bump = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(picture(n * 0.5 + 0.5, ' relief'), bump.inputs['Color'])
        nt.links.new(bump.outputs[0], p.inputs['Normal'])
        p.inputs['Roughness'].default_value = spec['roughness']
        p.inputs['Metallic'].default_value = spec['metal']
        p.inputs['Specular IOR Level'].default_value = 0.25
        return m

    def glass(self):
        if 'glass' not in self.mats:
            m = self.bpy.data.materials.new('glass')
            m.use_nodes = True
            p = m.node_tree.nodes['Principled BSDF']
            p.inputs['Base Color'].default_value = (0.9, 0.95, 1, 1)
            p.inputs['Roughness'].default_value = 0.05
            p.inputs['Alpha'].default_value = 0.10
            self.mats['glass'] = m
        return self.mats['glass']

    def gloss(self, name, ink, rough=0.08, dim=1.0):
        if name not in self.mats:
            m = self.bpy.data.materials.new(name)
            m.use_nodes = True
            p = m.node_tree.nodes['Principled BSDF']
            p.inputs['Base Color'].default_value = (*(linear(ink) * dim), 1)
            p.inputs['Roughness'].default_value = rough
            p.inputs['Specular IOR Level'].default_value = 0.6
            self.mats[name] = m
        return self.mats[name]

    def add(self, name, v, t, n=None, paint=None, colour=None, material=None, uv=None, rough=None):
        """colour: linear rgb per vertex. material: a ready Blender material."""
        bpy = self.bpy
        v = _flip(v)
        me = bpy.data.meshes.new(name)
        t = np.asarray(t, np.int32)
        me.vertices.add(len(v))
        me.vertices.foreach_set('co', v.astype(np.float32).ravel())
        me.loops.add(len(t) * 3)
        me.loops.foreach_set('vertex_index', t.ravel())
        me.polygons.add(len(t))
        me.polygons.foreach_set('loop_start', np.arange(len(t), dtype=np.int32) * 3)
        me.update(calc_edges=True)
        if uv is not None:
            layer = me.uv_layers.new(name='uv')
            layer.data.foreach_set('uv', np.asarray(uv, np.float32)[t.ravel()].ravel())
        if n is not None:
            me.polygons.foreach_set('use_smooth', np.ones(len(t), bool))
            me.normals_split_custom_set_from_vertices(_flip(n).astype(np.float32))
        if colour is not None:
            at = me.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT')
            c = np.ones((len(v), 4), np.float32)
            c[:, :3] = colour
            at.data.foreach_set('color', c.ravel())
            me.materials.append(material or self.material('vertex'))
        elif material is not None:
            me.materials.append(material)
        else:
            me.materials.append(self.material(paint or 'oat'))
        o = bpy.data.objects.new(name, me)
        self.scene.collection.objects.link(o)
        return o

    def clear(self, keep=('floor', 'wall')):
        for o in list(self.scene.collection.objects):
            if o.type == 'MESH' and o.name.split('.')[0] not in keep:
                me = o.data
                self.bpy.data.objects.remove(o)
                self.bpy.data.meshes.remove(me)

    def shot(self, path):
        import contextlib
        self.scene.render.filepath = path
        old = os.dup(1)
        null = os.open(os.devnull, os.O_WRONLY)
        os.dup2(null, 1)
        try:
            self.bpy.ops.render.render(write_still=True)
        finally:
            os.dup2(old, 1)
            os.close(old)
            os.close(null)
        return path


def wires(v, t, path, yaw=0, scale=900, size=(700, 700), centre=None, mark=None):
    """Edges only, back faces left out: for judging where the triangles went."""
    from PIL import Image, ImageDraw
    c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    m = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
    q = v @ m.T
    o = (q.max(0) + q.min(0)) / 2 if centre is None else np.array(centre) @ m.T
    x = size[0] / 2 + (q[:, 0] - o[0]) * scale
    y = size[1] / 2 - (q[:, 1] - o[1]) * scale
    im = Image.new('RGB', size, (243, 233, 214))
    d = ImageDraw.Draw(im)
    a = q[t]
    nz = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0])
    l = np.linalg.norm(nz, axis=1)
    order = np.argsort(a[:, :, 2].mean(1))
    sun = np.array([-0.5, 0.5, 0.7])
    for i in order:
        if nz[i, 2] <= 0:
            continue
        f = max(0, float(nz[i] @ sun / max(l[i], 1e-12)))
        g = int(120 + 110 * f)
        p = [(x[k], y[k]) for k in t[i]]
        d.polygon(p, fill=(g, int(g * .93), int(g * .82)), outline=(60, 50, 44))
    if mark is not None:
        for i in np.flatnonzero(mark):
            d.ellipse([x[i] - 2, y[i] - 2, x[i] + 2, y[i] + 2], fill=(216, 67, 46))
    im.save(path)


def sheet(paths, out, columns, gap=4):
    from PIL import Image
    ims = [Image.open(p).convert('RGB') if isinstance(p, str) else p for p in paths]
    w, h = max(i.width for i in ims), max(i.height for i in ims)
    rows = -(-len(ims) // columns)
    s = Image.new('RGB', (columns * (w + gap) - gap, rows * (h + gap) - gap), (59, 52, 46))
    for k, i in enumerate(ims):
        s.paste(i, ((k % columns) * (w + gap), (k // columns) * (h + gap)))
    s.save(out)
    return out

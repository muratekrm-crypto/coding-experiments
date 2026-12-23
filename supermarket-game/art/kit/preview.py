"""Pictures of finished pieces, drawn with Cycles from exactly the points that are packed.

look 'game'    sunlight with shadows, everything else from the baked openness: what the game will do.
               Mistakes in the baked shade are visible here.
look 'studio'  real bounced light, for judging shape.
"""
from __future__ import annotations

import atexit
import math
import os
import tempfile
from pathlib import Path

import numpy as np

from . import specs
from .mesh import GLASS, LABEL, LAMP, rotation

THREADS = int(os.environ.get("SC_THREADS", "3"))


def lin(hexcode):
    c = [int(hexcode[k:k + 2], 16) / 255 for k in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


class Stage:
    def __init__(self, look="game", sun=(-42, 38), wall=None, floor="floor", samples=40, opening=None, power=3.0, ambient=1.0, soft=2.2):
        """sun: (turn, height) in degrees; -42 is from the left front. power and
        soft edge (degrees) of the sun; ambient: share of the light from the sky."""
        self.ambient = ambient
        import bpy
        self.bpy = bpy
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.look = look
        s = self.s = bpy.context.scene
        s.render.engine = "CYCLES"
        c = s.cycles
        c.device = "CPU"
        c.samples = samples
        c.use_adaptive_sampling = True
        c.adaptive_threshold = 0.03
        c.use_denoising = True
        try:
            c.denoiser = "OPENIMAGEDENOISE"
        except TypeError:
            c.use_denoising = False
        c.seed = 1
        c.max_bounces = 8
        c.transparent_max_bounces = 12
        c.transmission_bounces = 6
        c.glossy_bounces = 3
        c.diffuse_bounces = 0 if look == "game" else 3
        c.sample_clamp_indirect = 4
        s.render.threads_mode = "FIXED"
        s.render.threads = THREADS
        s.render.use_persistent_data = True
        s.view_settings.view_transform = "Standard"
        s.view_settings.look = "None"
        s.render.film_transparent = False
        s.render.image_settings.file_format = "PNG"
        self.mats = {}
        self.images = {}
        self.neighbours = 0.0        # metres: things added while this is not 0 are also shaded by what stands round them
        self._world()
        l = bpy.data.lights.new("sun", "SUN")
        l.energy = power
        l.angle = math.radians(soft)
        l.color = (1.0, 0.855, 0.66)
        o = bpy.data.objects.new("sun", l)
        a, h = math.radians(sun[0]), math.radians(sun[1])
        d = (math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h))
        o.rotation_euler = self._look(d, (0, 0, 0))
        s.collection.objects.link(o)
        if floor:
            self._plane(((-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)), "#C9BBA0", 0.45)
        if wall is not None:
            self._plane(((-9, wall, 0), (9, wall, 0), (9, wall, 5), (-9, wall, 5)), "#E6D9C0", 0.8)
        if opening:                                         # a wall with a hole: half width, height, front, back
            x, z, y0, y1 = opening
            for a, b, c, e in ((-9, -x, 0, z), (x, 9, 0, z), (-9, 9, z, 4)):
                for p in (((a, y0, c), (b, y0, c), (b, y0, e), (a, y0, e)), ((b, y1, c), (a, y1, c), (a, y1, e), (b, y1, e))):
                    self._plane(p, "#E6D9C0", 0.8)

    def window(self, x, z, y, columns, rows, bar=0.05):
        """A wall in front of everything with one large window: nobody sees it, but the sun comes through it."""
        (x0, x1), (z0, z1) = x, z
        far = 14
        panes = [((-far, far), (-1, z0)), ((-far, far), (z1, far)), ((-far, x0), (z0, z1)), ((x1, far), (z0, z1))]
        panes += [((x0 + (x1 - x0) * k / columns - bar / 2, x0 + (x1 - x0) * k / columns + bar / 2), (z0, z1)) for k in range(1, columns)]
        panes += [((x0, x1), (z0 + (z1 - z0) * k / rows - bar / 2, z0 + (z1 - z0) * k / rows + bar / 2)) for k in range(1, rows)]
        for a, b in panes:
            o = self._plane(((a[0], y, b[0]), (a[1], y, b[0]), (a[1], y, b[1]), (a[0], y, b[1])), "#E6D9C0", 0.8)
            o.visible_camera = o.visible_glossy = o.visible_diffuse = o.visible_transmission = False

    def _look(self, pos, at):
        from mathutils import Vector
        d = Vector(at) - Vector(pos)
        return d.to_track_quat("-Z", "Y").to_euler()

    def _world(self):
        w = self.bpy.data.worlds.new("w")
        self.s.world = w
        w.use_nodes = True
        nt = w.node_tree
        nt.nodes.clear()
        n = nt.nodes
        geo = n.new("ShaderNodeTexCoord")
        sep = n.new("ShaderNodeSeparateXYZ")
        nt.links.new(geo.outputs["Generated"], sep.inputs[0])
        ramp = n.new("ShaderNodeValToRGB")
        e = ramp.color_ramp.elements
        e[0].position, e[0].color = 0.0, (0.17, 0.135, 0.10, 1)
        e[1].position, e[1].color = 1.0, (0.62, 0.62, 0.60, 1)
        for p, c in ((0.48, (0.24, 0.20, 0.16, 1)), (0.52, (0.55, 0.53, 0.50, 1)), (0.72, (0.72, 0.74, 0.76, 1))):
            q = e.new(p)
            q.color = c
        m = n.new("ShaderNodeMath"); m.operation = "MULTIPLY_ADD"; m.inputs[1].default_value = 0.5; m.inputs[2].default_value = 0.5
        nt.links.new(sep.outputs[2], m.inputs[0])
        nt.links.new(m.outputs[0], ramp.inputs[0])
        # a bright shop window at the left front, for gloss
        def between(sock, lo, hi):
            a = n.new("ShaderNodeMath"); a.operation = "GREATER_THAN"; a.inputs[1].default_value = lo
            b = n.new("ShaderNodeMath"); b.operation = "LESS_THAN"; b.inputs[1].default_value = hi
            c = n.new("ShaderNodeMath"); c.operation = "MULTIPLY"
            nt.links.new(sock, a.inputs[0]); nt.links.new(sock, b.inputs[0])
            nt.links.new(a.outputs[0], c.inputs[0]); nt.links.new(b.outputs[0], c.inputs[1])
            return c.outputs[0]
        ax = between(sep.outputs[0], -0.80, -0.24)
        az = between(sep.outputs[2], 0.08, 0.60)
        ay = n.new("ShaderNodeMath"); ay.operation = "LESS_THAN"; ay.inputs[1].default_value = 0
        nt.links.new(sep.outputs[1], ay.inputs[0])
        m1 = n.new("ShaderNodeMath"); m1.operation = "MULTIPLY"
        m2 = n.new("ShaderNodeMath"); m2.operation = "MULTIPLY"
        nt.links.new(ax, m1.inputs[0]); nt.links.new(az, m1.inputs[1])
        nt.links.new(m1.outputs[0], m2.inputs[0]); nt.links.new(ay.outputs[0], m2.inputs[1])
        mix = n.new("ShaderNodeMixRGB"); mix.inputs[2].default_value = (2.3, 2.15, 1.9, 1)
        nt.links.new(m2.outputs[0], mix.inputs[0]); nt.links.new(ramp.outputs[0], mix.inputs[1])
        bg = n.new("ShaderNodeBackground"); bg.inputs[1].default_value = 1.0 if self.look == "game" else 0.95
        nt.links.new(mix.outputs[0], bg.inputs[0])
        # the camera sees a quiet ground instead
        lp = n.new("ShaderNodeLightPath")
        bg2 = n.new("ShaderNodeBackground"); bg2.inputs[0].default_value = (*lin("#D9CDB6"), 1)
        ms = n.new("ShaderNodeMixShader")
        nt.links.new(lp.outputs["Is Camera Ray"], ms.inputs[0])
        nt.links.new(bg.outputs[0], ms.inputs[1]); nt.links.new(bg2.outputs[0], ms.inputs[2])
        out = n.new("ShaderNodeOutputWorld")
        nt.links.new(ms.outputs[0], out.inputs[0])
        if self.look == "game":
            w.cycles_visibility.diffuse = False

    def _ambient(self, nt, color, open_sock):
        """Emission for the light that does not come from the sun: cool from above, warm from below."""
        n = nt.nodes
        geo = n.new("ShaderNodeNewGeometry")
        sep = n.new("ShaderNodeSeparateXYZ")
        nt.links.new(geo.outputs["Normal"], sep.inputs[0])
        f = n.new("ShaderNodeMath"); f.operation = "MULTIPLY_ADD"; f.inputs[1].default_value = .5; f.inputs[2].default_value = .5
        nt.links.new(sep.outputs[2], f.inputs[0])
        amb = n.new("ShaderNodeMixRGB")
        amb.inputs[1].default_value = (*(self.ambient * c for c in (0.285, 0.235, 0.18)), 1)
        amb.inputs[2].default_value = (*(self.ambient * c for c in (0.43, 0.47, 0.52)), 1)
        nt.links.new(f.outputs[0], amb.inputs[0])
        # a little more from the window side
        fy = n.new("ShaderNodeMath"); fy.operation = "MULTIPLY_ADD"; fy.inputs[1].default_value = -.16; fy.inputs[2].default_value = .98
        nt.links.new(sep.outputs[1], fy.inputs[0])
        fx = n.new("ShaderNodeMath"); fx.operation = "MULTIPLY_ADD"; fx.inputs[1].default_value = -.10
        nt.links.new(sep.outputs[0], fx.inputs[0]); nt.links.new(fy.outputs[0], fx.inputs[2])
        m0 = n.new("ShaderNodeMath"); m0.operation = "MULTIPLY"
        nt.links.new(fx.outputs[0], m0.inputs[0]); nt.links.new(open_sock, m0.inputs[1])
        mul = n.new("ShaderNodeMixRGB"); mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = 1
        nt.links.new(color, mul.inputs[1]); nt.links.new(amb.outputs[0], mul.inputs[2])
        em = n.new("ShaderNodeEmission")
        nt.links.new(mul.outputs[0], em.inputs[0]); nt.links.new(m0.outputs[0], em.inputs[1])
        return em

    def _plane(self, pts, color, rough):
        bpy = self.bpy
        me = bpy.data.meshes.new("plane")
        me.from_pydata(pts, [], [(0, 1, 2, 3)])
        m = bpy.data.materials.new("plane")
        m.use_nodes = True
        m.cycles.emission_sampling = "NONE"
        nt = m.node_tree
        b = nt.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*lin(color), 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Specular IOR Level"].default_value = 0.1
        if self.look == "game":
            ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
            ao.inputs["Distance"].default_value = getattr(self, "ao_reach", 0.6)
            ao.samples = 8
            self.floor_ao = ao
            rgb = nt.nodes.new("ShaderNodeRGB"); rgb.outputs[0].default_value = (*lin(color), 1)
            p = nt.nodes.new("ShaderNodeMath"); p.operation = "POWER"; p.inputs[1].default_value = 1.3
            nt.links.new(ao.outputs["AO"], p.inputs[0])
            em = self._ambient(nt, rgb.outputs[0], p.outputs[0])
            add = nt.nodes.new("ShaderNodeAddShader")
            nt.links.new(b.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1])
            nt.links.new(add.outputs[0], nt.nodes["Material Output"].inputs[0])
        me.materials.append(m)
        o = bpy.data.objects.new("plane", me)
        self.s.collection.objects.link(o)
        return o

    def _grain(self, nt, spec, color):
        """Rough stand-ins for the detail textures of the game: they show scale and direction of the coordinates."""
        n = nt.nodes
        uv = n.new("ShaderNodeUVMap"); uv.uv_map = "uv"
        mp = n.new("ShaderNodeMapping")
        nt.links.new(uv.outputs[0], mp.inputs[0])
        kind = spec.get("grain") or ""
        stretch, scale, amount, bump = (1, 1), 60, 0.0, 0.0
        size = float(spec.get("grainSize", .3))
        k = float(spec.get("grainStrength", .3))
        if kind == "brushwork":
            stretch, scale, amount, bump = (0.10, 1), 220, 0.12 * k, 0.25 * k
        elif kind in ("wood", "boards"):
            stretch, scale, amount, bump = (0.05, 1), 120, 0.42 * k, 0.15 * k
        elif kind == "brushed":
            stretch, scale, amount, bump = (0.02, 1), 900, 0.2 * k, 0.12 * k
        elif kind == "terrazzo":
            stretch, scale, amount, bump = (1, 1), 64 / size, 0.34 * k, 0.0
        elif kind == "card":
            stretch, scale, amount, bump = (0.10, 1), 330, 0.10, 0.12
        elif kind in ("paper", "plaster", "weave", "knit", "denim", "rubber", "stone", "leather", "hammered"):
            stretch, scale, amount, bump = (1, 1), 90 / size, 0.12 * k + .03, 0.1 * k
        else:
            return color, None
        mp.inputs["Scale"].default_value = (stretch[0], stretch[1], 1)
        t = n.new("ShaderNodeTexVoronoi" if kind == "terrazzo" else "ShaderNodeTexNoise")
        t.inputs["Scale"].default_value = scale
        if kind != "terrazzo":
            t.inputs["Detail"].default_value = 3
        nt.links.new(mp.outputs[0], t.inputs["Vector"])
        fac = t.outputs["Color"] if kind == "terrazzo" else t.outputs[0]     # chips of stone, each with a tone of its own
        r = n.new("ShaderNodeMapRange")
        r.inputs[1].default_value, r.inputs[2].default_value = 0.3, 0.7
        r.inputs[3].default_value, r.inputs[4].default_value = 1 - amount, 1 + amount * 0.45
        nt.links.new(fac, r.inputs[0])
        mul = n.new("ShaderNodeVectorMath"); mul.operation = "SCALE"
        nt.links.new(color, mul.inputs[0]); nt.links.new(r.outputs[0], mul.inputs["Scale"])
        bp = n.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.0006
        nt.links.new(fac, bp.inputs["Height"])
        return mul.outputs[0], bp.outputs[0]

    def material(self, number, flags, label=None, tint=None):
        key = (number, flags, label, tint, self.neighbours)
        if key in self.mats:
            return self.mats[key]
        bpy = self.bpy
        spec = specs.material_by_number(number)
        m = bpy.data.materials.new(spec["name"])
        m.use_nodes = True
        m.cycles.emission_sampling = "NONE"          # emission stands for ambient light here; it must not light the neighbours
        nt = m.node_tree
        n = nt.nodes
        b = n["Principled BSDF"]
        out = n["Material Output"]
        hexc = specs.ink(tint or spec["ink"])
        rgb = n.new("ShaderNodeRGB"); rgb.outputs[0].default_value = (*lin(hexc), 1)
        color, normal = rgb.outputs[0], None
        rough = float(spec.get("roughness", .5))
        if flags & LABEL and label:
            img = self.images.get(label)
            if img is None:
                img = self.images[label] = bpy.data.images.load(label)
            uv = n.new("ShaderNodeUVMap"); uv.uv_map = "uv"
            t = n.new("ShaderNodeTexImage"); t.image = img; t.extension = "EXTEND"
            nt.links.new(uv.outputs[0], t.inputs[0])
            color = t.outputs[0]
        else:
            color, normal = self._grain(nt, spec, color)
        ed = n.new("ShaderNodeAttribute"); ed.attribute_name = "edge"
        up = n.new("ShaderNodeVectorMath"); up.operation = "SCALE"
        k = n.new("ShaderNodeMath"); k.operation = "MULTIPLY_ADD"; k.inputs[1].default_value = 0.14; k.inputs[2].default_value = 1
        nt.links.new(ed.outputs["Fac"], k.inputs[0])
        nt.links.new(color, up.inputs[0]); nt.links.new(k.outputs[0], up.inputs["Scale"])
        color = up.outputs[0]
        nt.links.new(color, b.inputs["Base Color"])
        if normal:
            nt.links.new(normal, b.inputs["Normal"])
        metal = float(spec.get("metal", 0))
        b.inputs["Roughness"].default_value = max(.05, rough)
        b.inputs["Metallic"].default_value = metal
        b.inputs["Specular IOR Level"].default_value = 0.4
        b.inputs["Coat Weight"].default_value = float(spec.get("coat", 0)) * 0.6
        b.inputs["Coat Roughness"].default_value = 0.12
        if flags & GLASS:
            tr = n.new("ShaderNodeBsdfTransparent"); c = lin(hexc)
            top = max(c)
            tr.inputs[0].default_value = tuple(max(x / top, 0.003) ** 0.35 * top ** 0.08 for x in c) + (1,)
            gl = n.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = 0.03
            fr = n.new("ShaderNodeFresnel")                 # panes are single faces: the same from both sides
            side = n.new("ShaderNodeNewGeometry")
            ior = n.new("ShaderNodeMapRange"); ior.inputs[3].default_value, ior.inputs[4].default_value = 1.45, 1 / 1.45
            nt.links.new(side.outputs["Backfacing"], ior.inputs[0]); nt.links.new(ior.outputs[0], fr.inputs[0])
            mx = n.new("ShaderNodeMixShader")
            nt.links.new(fr.outputs[0], mx.inputs[0]); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2])
            nt.links.new(mx.outputs[0], out.inputs[0])
        elif self.look == "game":
            at = n.new("ShaderNodeAttribute"); at.attribute_name = "open"
            s = n.new("ShaderNodeVectorMath"); s.operation = "SCALE"; s.inputs["Scale"].default_value = 1 - metal
            nt.links.new(color, s.inputs[0])
            light = at.outputs["Fac"]
            if self.neighbours:
                ao = n.new("ShaderNodeAmbientOcclusion"); ao.samples = 8; ao.inputs["Distance"].default_value = self.neighbours
                both = n.new("ShaderNodeMath"); both.operation = "MULTIPLY"
                nt.links.new(light, both.inputs[0]); nt.links.new(ao.outputs["AO"], both.inputs[1])
                light = both.outputs[0]
            em = self._ambient(nt, s.outputs[0], light)
            add = n.new("ShaderNodeAddShader")
            nt.links.new(b.outputs[0], add.inputs[0]); nt.links.new(em.outputs[0], add.inputs[1])
            last = add.outputs[0]
            if flags & LAMP:
                e2 = n.new("ShaderNodeEmission"); nt.links.new(color, e2.inputs[0]); e2.inputs[1].default_value = 1.0      # as in the game: its ink once more
                a2 = n.new("ShaderNodeAddShader")
                nt.links.new(last, a2.inputs[0]); nt.links.new(e2.outputs[0], a2.inputs[1])
                last = a2.outputs[0]
            nt.links.new(last, out.inputs[0])
        self.mats[key] = m
        return m

    def data(self, mesh, label=None, tints=None, clay=False):
        """A Blender mesh from a finished Mesh. tints: slot -> ink."""
        bpy = self.bpy
        me = bpy.data.meshes.new("m")
        tri = mesh.index.reshape(-1, 3)
        me.vertices.add(len(mesh.p))
        me.vertices.foreach_set("co", mesh.p.astype(np.float32).ravel())
        me.loops.add(len(mesh.index))
        me.loops.foreach_set("vertex_index", mesh.index.astype(np.int32))
        me.polygons.add(len(tri))
        me.polygons.foreach_set("loop_start", np.arange(0, len(mesh.index), 3, dtype=np.int32))
        me.polygons.foreach_set("use_smooth", np.ones(len(tri), bool))
        me.update(calc_edges=True)
        uv = me.uv_layers.new(name="uv")
        uv.data.foreach_set("uv", mesh.uv[mesh.index].astype(np.float32).ravel())
        for name, v in (("open", mesh.o), ("edge", mesh.edge)):
            a = me.attributes.new(name, "FLOAT", "POINT")
            a.data.foreach_set("value", np.asarray(v, np.float32))
        me.normals_split_custom_set_from_vertices(mesh.n.astype(np.float32).tolist())
        keys, idx = {}, np.zeros(len(tri), np.int32)
        for t in range(len(tri)):
            i = tri[t][0]
            tint = (tints or {}).get(int(mesh.slot[i]))
            k = (int(mesh.mat[i]), int(mesh.flags[i]), label if mesh.flags[i] & LABEL else None, tint)
            if k not in keys:
                keys[k] = len(keys)
                me.materials.append(self.material(*k))
            idx[t] = keys[k]
        me.polygons.foreach_set("material_index", idx)
        me.update()
        return me

    def add(self, mesh, at=(0, 0, 0), turn=0.0, label=None, tints=None, matrix=None, data=None):
        me = data if data is not None else self.data(mesh, label, tints)
        o = self.bpy.data.objects.new("o", me)
        if matrix is not None:
            from mathutils import Matrix
            o.matrix_world = Matrix(matrix)
        else:
            o.location = at
            o.rotation_euler = (0, 0, math.radians(turn))
        self.s.collection.objects.link(o)
        return o

    def add_built(self, built, lod=0, at=(0, 0, 0), turn=0.0, label=None, tints=None, pose=None):
        """A piece with its moving parts, in the inks it usually has. pose: name -> degrees or metres."""
        tints = tints or {k + 1: c["ink"] for k, c in enumerate(built.colours)}
        out = [self.add(built.lods[lod], at, turn, label, tints)] if built.lods[lod].triangles else []
        base = np.eye(4)
        a = math.radians(turn)
        base[:3, :3] = [[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]
        base[:3, 3] = at
        for name, m in built.moving.items():
            w = place(built.moving, name, pose or {})
            if m["lods"][lod].triangles:
                out.append(self.add(m["lods"][lod], label=label, tints=tints, matrix=(base @ w).tolist()))
        return out

    def clear(self):
        for o in list(self.s.collection.objects):
            if o.name.startswith("o"):
                self.bpy.data.objects.remove(o)

    def shot(self, pos, at, size=(560, 560), fov=30.0, samples=None):
        from PIL import Image
        bpy = self.bpy
        cam = self.s.camera
        if cam is None:
            cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
            self.s.collection.objects.link(cam)
            self.s.camera = cam
        cam.data.sensor_fit = "VERTICAL"
        cam.data.angle = math.radians(fov)
        cam.data.clip_start = 0.01
        cam.location = pos
        cam.rotation_euler = self._look(pos, at)
        self.s.render.resolution_x, self.s.render.resolution_y = size
        self.s.render.resolution_percentage = 100
        if samples:
            self.s.cycles.samples = samples
        tmp = Path(os.environ.get("SC_TMP") or tempfile.gettempdir()) / f"kit_{os.getpid()}.png"
        self.s.render.filepath = str(tmp)
        bpy.ops.render.render(write_still=True)
        im = Image.open(tmp).convert("RGB")
        im.load()
        tmp.unlink()
        return im


def place(moving, name, pose):
    """4 x 4 that takes the points of a moving part (stored round its pivot) into the space of the piece."""
    m = moving[name]
    out = np.eye(4)
    v = pose.get(name, 0)
    if m["kind"] == "slide":
        out[:3, 3] = np.array(m["pivot"], float) + np.array(m["axis"], float) * v
    else:
        out[:3, :3] = rotation(m["axis"], v)
        out[:3, 3] = m["pivot"]
    if m["parent"]:
        up = moving[m["parent"]]
        rest = np.eye(4)
        rest[:3, 3] = -np.array(up["pivot"], float)
        out = place(moving, m["parent"], pose) @ rest @ out
    return out


def around(center, distance, yaw, pitch):
    """A camera place: yaw 0 in front, positive to the right; pitch above the horizon."""
    a, p = math.radians(yaw), math.radians(pitch)
    return (center[0] + distance * math.sin(a) * math.cos(p), center[1] - distance * math.cos(a) * math.cos(p),
            center[2] + distance * math.sin(p))


def _font(size, face="caprasimo"):
    from PIL import ImageFont
    f = Path(__file__).resolve().parent / "fonts" / "caprasimo-latin-400-normal.woff2"
    try:
        return ImageFont.truetype(str(f), size)
    except OSError:
        return ImageFont.load_default(size)


# ground, type, accent, word, motif, second colour of the motif
SAMPLES = {
    "peas": ("#7FA650", "#FBF6EA", "#1F5246", "peas", "dots", "#A7CDB4"),
    "tomatoes": ("#D8432E", "#FBF6EA", "#6D3350", "tomatoes", "dots", "#EDB9A4"),
    "corn": ("#1F7A78", "#F5D77A", "#F6B73C", "sweetcorn", "dots", "#FBF6EA"),
    "jam": ("#F3E9D6", "#6D3350", "#A63A5B", "plum jam", "drops", "#EDB9A4"),
    "marmalade": ("#F3E9D6", "#5A3F30", "#F2A65E", "marmalade", "drops", "#F5D77A"),
    "biscuits": ("#F6B73C", "#25211D", "#DDA02B", "biscuits", "check", "#F5D77A"),
    "crackers": ("#BBD9E2", "#223A57", "#2D6C9F", "crackers", "check", "#DCEBEE"),
    "crisps": ("#D8432E", "#25211D", "#F5D77A", "crisps", "burst", "#F2A65E"),
    "pretzels": ("#1F5246", "#25211D", "#F2A65E", "pretzels", "burst", "#F5D77A"),
    "oil": ("#F3E9D6", "#1F5246", "#5F7A3C", "olive oil", "leaf", None),
    "vinegar": ("#FBF6EA", "#6D3350", "#A63A5B", "vinegar", "leaf", None),
    "print": ("#C9AE86", "#1F5246", "#1F5246", "peas", "dots", "#A7CDB4"),
}


def sample_label(name, spec=None, folder=None):
    """A plain test print, so that the previews show size, direction and place of the label. Not game art.

    spec: the package it is for. The print is drawn for the area of its label, like the real ones, and then pressed into 2 : 1.
    """
    shape = spec["id"] if spec else "flat"
    f = Path(folder or os.environ.get("SC_TMP") or tempfile.gettempdir()) / f"sample_{name}_{shape}_{os.getpid()}.png"
    if f.exists():
        return str(f)
    atexit.register(f.unlink, missing_ok=True)
    from PIL import Image, ImageDraw
    ground, ink, accent, word, motif, second = SAMPLES[name]
    area = spec["label"] if spec else {"map": "face", "around": 2, "from": 0, "to": 1}
    k = 2                                                            # drawn 256 units high, two pixels each
    wide = 256 * area["around"] / (area["to"] - area["from"])
    seen = {"wrap": 0.31, "panels": spec["w"] / (spec["w"] + spec["d"]) if spec else 1, "face": 1}[area["map"]] * wide
    cx = seen / 2 if area["map"] == "panels" else wide / 2           # middle and width of what one sees from the front
    unit = min(1.0, seen / 230)
    im = Image.new("RGB", (round(wide * k), 256 * k), ground)
    d = ImageDraw.Draw(im)

    def el(x, y, r, c, s=1.0):
        d.ellipse([(x - r) * k, (y - r * s) * k, (x + r) * k, (y + r * s) * k], fill=c)

    def bar(x0, y0, x1, y1, c):
        d.rectangle([x0 * k, y0 * k, x1 * k, y1 * k], fill=c)

    def text(x, y, what, size, room):
        size = min(size, room / d.textlength(what, font=_font(100)) * 100)
        d.text((x * k, y * k), what, font=_font(int(size * k)), fill=ink, anchor="mm")
    if motif == "dots":
        for q in range(-3, 4):
            x, y = cx + 30 * q * unit, 176 + (12 if q % 2 else -8) * unit
            el(x, y, 25 * unit, accent)
            el(x - 7 * unit, y - 8 * unit, 7 * unit, second)
        bar(0, 0, wide, 14, accent)
        bar(0, 242, wide, 256, accent)
    elif motif == "drops":
        for q in range(math.ceil(wide / 46) + 1):
            for r in range(5):
                x, y = q * 46 + (23 if r % 2 else 0), r * 58 + 12
                el(x, y, 13, accent, 1.25)
                el(x - 4, y - 5, 3, second, 1.3)
        bar(cx - seen / 2, 88, cx + seen / 2, 172, ground)
    elif motif == "check":
        for q in range(math.ceil(wide / 32)):
            bar(q * 32, 0, q * 32 + 14, 256, accent)
        for r in range(8):
            bar(0, r * 32, wide, r * 32 + 5, second)
        r = min(74, seen * 0.42)
        el(cx, 154, r, "#B98550"); el(cx, 154, r * 0.87, "#DDB57C")
        for q in range(10):
            el(cx + 0.6 * r * math.cos(q * math.pi / 5), 154 + 0.6 * r * math.sin(q * math.pi / 5), r * 0.07, "#8C6A50")
    elif motif == "burst":
        r = [((0.47 if q % 2 else 0.24) * seen, (116 if q % 2 else 62)) for q in range(28)]
        d.polygon([((cx + r[q][0] * math.cos(q * math.pi / 14)) * k, (138 + r[q][1] * math.sin(q * math.pi / 14)) * k) for q in range(28)], fill=accent)
        el(cx, 178, 36 * unit, second, 0.7); el(cx - 18 * unit, 188, 30 * unit, "#DDB57C", 0.6)
    elif motif == "leaf":
        bar(cx - seen * 0.4, 30, cx + seen * 0.4, 34, accent)
        for q in range(6):
            el(cx + (q - 2.5) * seen * 0.13, 196 + (10 if q % 2 else -10), seen * 0.07, accent, 0.45)
        bar(cx - seen * 0.4, 195, cx + seen * 0.4, 198, ink)
    text(cx, {"dots": 86, "drops": 130, "check": 42, "burst": 122, "leaf": 112}[motif], word, 72, seen * 0.84)
    text(cx, {"dots": 226}.get(motif, 238), "net 400 g   Ternsea", 11, seen * 0.7)
    if area["map"] != "face":
        text((wide + seen) / 2 if area["map"] == "panels" else cx + wide / 3, 130, "side", 26, (wide - seen) * 0.7)
    im.resize((1024, 512)).save(f)
    return str(f)


def sheet(built, path, label=None, tints=None, tile=560, samples=40, look="game", pose=None, closeup=None, views=None):
    """Three-quarter view, front, close-up and light version on one page."""
    from PIL import Image, ImageDraw
    d = built.d
    w, h, dp = d.size
    if d.kind == "goods" and not (closeup or built.extra.get("closeup")):
        closeup = dict(at=(0, -dp / 2, h * .8), distance=max(w, h) * 1.6, yaw=28, pitch=20)
    big = max(w, h, dp)
    wall = d.wall + 0.002 if d.wall is not None else None
    hole = (w / 2, h, -dp / 2 + 0.012, dp / 2 - 0.012) if d.stands == "opening" else None
    st = Stage(look, wall=wall, samples=samples, opening=hole, floor=None if d.stands in ("ceiling", "hung") else "floor")     # lamps are seen from below
    if hasattr(st, "floor_ao"):
        st.floor_ao.inputs["Distance"].default_value = min(0.6, big * 0.5)
    c = (0, d.wall - dp / 2 if d.stands == "hung" else 0, h / 2)
    r = math.sqrt(w * w + h * h + dp * dp) / 2
    fov = 28.0
    dist = r / math.sin(math.radians(fov / 2)) * 1.06
    built_pose = pose or built.extra.get("pose")
    if label is None and built.extra.get("sample"):
        label = sample_label(built.extra["sample"], d.spec)
    st.add_built(built, 0, label=label, tints=tints, pose=built_pose)
    S = (tile, tile)
    pics = [("three-quarter", st.shot(around(c, dist, 32, 16), c, S, fov))]
    pics.append(("front", st.shot(around(c, dist * 0.97, 0, 3), c, S, fov)))
    q = closeup or built.extra.get("closeup") or dict(at=(w * .3, -dp / 2, h * .8), distance=big * .8, yaw=28, pitch=18)
    pics.append(("close", st.shot(around(q["at"], q["distance"], q["yaw"], q["pitch"]), q["at"], S, fov)))
    for v in (views or built.extra.get("views") or []):
        if v.get("pose") is not None:
            st.clear()
            st.add_built(built, 0, label=label, tints=tints, pose=v["pose"])
        pics.append((v.get("name", "view"), st.shot(around(v["at"], v["distance"], v["yaw"], v["pitch"]), v["at"], S, fov)))
    st.clear()
    if len(built.lods) > 1:
        st.add_built(built, 1, label=label, tints=tints, pose=built_pose)
        pics.append(("far version", st.shot(around(c, dist, 32, 16), c, S, fov)))
    cols = 2 if len(pics) <= 4 else 3
    rows = -(-len(pics) // cols)
    head = 46
    page = Image.new("RGB", (cols * tile + (cols - 1) * 4, rows * (tile + 4) + head), "#F3E9D6")
    dr = ImageDraw.Draw(page)

    def tris(k):
        return built.lods[k].triangles + sum(m["lods"][k].triangles for m in built.moving.values())
    dr.text((12, 8), f"{d.name}", font=_font(26), fill="#25211D")
    dr.text((14 + dr.textlength(d.name, font=_font(26)) + 14, 17),
            f"{w:.3g} x {h:.3g} x {dp:.3g} m    triangles " + " / ".join(str(tris(k)) for k in range(len(built.lods))),
            font=_font(15), fill="#5A3F30")
    for k, (name, im) in enumerate(pics):
        x, y = (k % cols) * (tile + 4), head + (k // cols) * (tile + 4)
        page.paste(im, (x, y))
        dr.text((x + 10, y + 8), name, font=_font(14), fill="#5A3F30")
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    page.save(path)
    return path

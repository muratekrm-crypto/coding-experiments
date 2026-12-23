# helpers for rendering models straight into flat texture pictures (colour, normal, light) with Cycles on the processor
import bpy,math,os,sys,time,numpy as np
from mathutils import Vector,Matrix
def fresh(samples=32,threads=0):
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=samples; c.use_denoising=False; c.max_bounces=0; c.transparent_max_bounces=48; c.use_adaptive_sampling=False
    c.pixel_filter_type='BLACKMAN_HARRIS'; c.filter_width=1.3; s.render.film_transparent=True; s.view_settings.view_transform='Raw'; s.view_settings.look='None'; s.display_settings.display_device='sRGB'; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.render.image_settings.color_depth='16'; s.render.resolution_percentage=100; s.render.use_persistent_data=True
    if threads: s.render.threads_mode='FIXED'; s.render.threads=threads
    s.world=bpy.data.worlds.new('w'); s.world.use_nodes=True; return s
def load(i): 
    a=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'assets/ph/{i}/{i}.gltf'); return [o for o in bpy.data.objects if o not in a and o.type=='MESH']
def base(m):   # image node feeding base colour, image node feeding alpha (or none), plain colour
    img=al=None; col=(.5,.5,.5,1)
    if m and m.use_nodes:
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED':
                def src(sock):
                    if not sock.is_linked: return None
                    q=sock.links[0].from_node
                    while q and q.type!='TEX_IMAGE':
                        nx=[l.from_node for s in q.inputs for l in s.links]; q=nx[0] if nx else None
                    return q.image if q else None
                img=src(n.inputs['Base Color']); al=src(n.inputs['Alpha']); col=tuple(n.inputs['Base Color'].default_value)
    return img,al,col
def make(m,mode,ao=.25,gain=None):   # emission material for one picture
    img,al,col=base(m) if not isinstance(m,tuple) else (None,None,m); n=bpy.data.materials.new('x'); n.use_nodes=True; t=n.node_tree; t.nodes.clear(); N=t.nodes.new; L=t.links.new; out=N('ShaderNodeOutputMaterial'); e=N('ShaderNodeEmission')
    if not isinstance(m,tuple) and m and m.name.startswith('hide'): tr=N('ShaderNodeBsdfTransparent'); L(tr.outputs[0],out.inputs[0]); return n
    if mode=='albedo':
        if img: q=N('ShaderNodeTexImage'); q.image=img; L(q.outputs[0],e.inputs[0])
        else: e.inputs[0].default_value=col
    elif mode=='normal':
        g=N('ShaderNodeNewGeometry'); v=N('ShaderNodeVectorTransform'); v.vector_type='NORMAL'; v.convert_from='WORLD'; v.convert_to='CAMERA'; L(g.outputs['Normal'],v.inputs[0]); mul=N('ShaderNodeVectorMath'); mul.operation='MULTIPLY_ADD'; mul.inputs[1].default_value=(.5,.5,-.5); mul.inputs[2].default_value=(.5,.5,.5); L(v.outputs[0],mul.inputs[0]); L(mul.outputs[0],e.inputs[0])
    else:
        a=N('ShaderNodeAmbientOcclusion'); a.samples=8; a.inputs['Distance'].default_value=ao; L(a.outputs['Color'],e.inputs[0])
    if al:
        q=N('ShaderNodeTexImage'); q.image=al; tr=N('ShaderNodeBsdfTransparent'); mix=N('ShaderNodeMixShader'); fac=q.outputs['Alpha'] if al==img else q.outputs['Color']; L(fac,mix.inputs[0]); L(tr.outputs[0],mix.inputs[1]); L(e.outputs[0],mix.inputs[2]); L(mix.outputs[0],out.inputs[0])
    else: L(e.outputs[0],out.inputs[0])
    return n
def camera(half,centre,elev,az,dist=20):
    s=bpy.context.scene; c=bpy.data.cameras.get('c') or bpy.data.cameras.new('c'); o=bpy.data.objects.get('cam') or bpy.data.objects.new('cam',c)
    if o.name not in s.collection.objects: s.collection.objects.link(o)
    c.type='ORTHO'; c.ortho_scale=2*half; c.clip_start=.01; c.clip_end=1000; d=Vector((math.cos(elev)*math.sin(az),-math.cos(elev)*math.cos(az),math.sin(elev))); o.location=Vector(centre)+d*dist; o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler(); s.camera=o; return o
def shot(fn,w,h): s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.filepath=os.path.abspath(fn); bpy.ops.render.render(write_still=True)

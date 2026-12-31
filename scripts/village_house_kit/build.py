"""Build from Blender in background mode with --python build.py."""
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from facades import build_facades
from roofs import build_roofs

OUT = HERE.parents[1] / "assets" / "blender"
bpy.ops.wm.read_factory_settings(use_empty=True)
gallery = bpy.context.scene
gallery.name = "01 • Village houses"
catalog = bpy.data.scenes.new("02 • Component catalog")
sources = bpy.data.scenes.new("03 • Editable sources")
for scene in (gallery, catalog, sources):
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.length_unit = 'METERS'
    scene["grid_m"] = .5

def rgb(code):
    vals = [int(code[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v < .04045 else ((v+.055)/1.055)**2.4 for v in vals) + (1,)

materials = {}
def material(key, code, rough=.5, metal=0):
    m = bpy.data.materials.new(key)
    m.diffuse_color = rgb(code)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = rgb(code)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    materials[key] = m
    return m

for key, color, rough, metal in [
    ("aluminium","8B9997",.34,.63),("darkmetal","38443F",.38,.53),
    ("glass","496867",.17,.38),("darkglass","344B4B",.19,.36),
    ("wood","79654F",.54,0),("concrete","C6BBA9",.83,0),
    ("silver","A8ACA3",.29,.72),("ivory","E2DAC8",.59,0),("black","252C29",.55,.22),
    ("coping","D5C9B2",.68,0),("terracotta","AD5742",.58,0),
    ("terracotta2","C97356",.63,0),("green","81966E",.78,0),
    ("greenlight","A5AD88",.67,0),("brownmetal","655447",.46,.44),
    ("glassrail","92B8AE",.13,.18),("roofdeck","A8A59A",.86,0),
    ("studio","DDDCD6",.86,0)]:
    material(key,color,rough,metal)
m = materials["glassrail"]
p = m.node_tree.nodes.get("Principled BSDF")
p.inputs["Alpha"].default_value=.32
m.diffuse_color=(*m.diffuse_color[:3], .32)
p.inputs["Coat Weight"].default_value=.6

def finish_material(key,title,colors,grout,spacing):
    m=material(key,colors[0],.74)
    m.name=key+" • "+title
    m.asset_mark()
    if not spacing:
        return m
    n=m.node_tree.nodes
    link=m.node_tree.links.new
    def mathnode(op,a,b=None):
        t=n.new("ShaderNodeMath")
        t.operation=op
        for i,val in enumerate((a,b)):
            if val is None: continue
            if isinstance(val,(int,float)): t.inputs[i].default_value=val
            else: link(val,t.inputs[i])
        return t.outputs[0]
    # Mesh coordinates are authored in metres around the attachment origin.
    tc=n.new("ShaderNodeTexCoord")
    sep=n.new("ShaderNodeSeparateXYZ")
    link(tc.outputs['Object'],sep.inputs[0])
    horizontal=mathnode('ADD',sep.outputs[0],sep.outputs[1])
    u=mathnode('DIVIDE',horizontal,spacing)
    v=mathnode('DIVIDE',sep.outputs[2],spacing)
    edge=mathnode('MINIMUM',mathnode('FRACT',u),mathnode('FRACT',v))
    line=mathnode('LESS_THAN',edge,.037)
    parity=mathnode('MODULO',mathnode('ADD',mathnode('FLOOR',u),mathnode('FLOOR',v)),2)
    mix=n.new("ShaderNodeMixRGB")
    link(parity,mix.inputs[0])
    mix.inputs[1].default_value=rgb(colors[0])
    mix.inputs[2].default_value=rgb(colors[1])
    groutmix=n.new("ShaderNodeMixRGB")
    link(line,groutmix.inputs[0])
    link(mix.outputs[0],groutmix.inputs[1])
    groutmix.inputs[2].default_value=rgb(grout)
    link(groutmix.outputs[0],n.get('Principled BSDF').inputs['Base Color'])
    return m

finish_material('M01','Cream tile',('E7D7B6','E4D3B1'),'AC9E86',.5)
finish_material('M02','White tile',('E5E3D9','E5E3D9'),'A6A79F',.22)
finish_material('M03','Checkerboard',('BE887C','EAD8BE'),'C1AEA0',.30)
finish_material('M04','Painted render',('D8CCB8','D8CCB8'),'D8CCB8',None)
materials['finish']=materials['M04']

def collection(name,parent):
    c=bpy.data.collections.new(name)
    parent.children.link(c)
    return c

class Modules:
    def __init__(self):
        self.modules={}
        self.names={}
    def part(self,id,descriptive_name):
        self.id=id
        self.names[id]=descriptive_name
        self.current=collection(id+" • "+descriptive_name,sources.collection)
        self.modules[id]=self.current
        self.current['kit_id']=id
        self.current.asset_mark()
        self.current.asset_data.description=descriptive_name+" | Hong Kong village-house kit, metres"
        self.groups={}
    def mesh(self,name,vertices,faces,materialKey):
        # Batch details that share their descriptive name and material.
        vs,fs=self.groups.setdefault((name,materialKey),([],[]))
        offset=len(vs)
        vs.extend(vertices)
        fs.extend([tuple(i+offset for i in f) for f in faces])
    def box(self,name,center,dims,materialKey):
        x,y,z=center
        w,d,h=[a/2 for a in dims]
        v=[(x+sx*w,y+sy*d,z+sz*h) for sx,sy,sz in
           [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        self.mesh(name,v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],materialKey)
    def finish(self):
        for (name,key),(verts,faces) in self.groups.items():
            data=bpy.data.meshes.new(self.id+" • "+name)
            data.from_pydata(verts,[],faces)
            data.update()
            obj=bpy.data.objects.new(self.id+" • "+name,data)
            self.current.objects.link(obj)
            data.materials.append(materials[key])
            if key=='finish': obj["finish_surface"]=True
    def with_finish(self,id,code):
        original=self.modules[id]
        tag=id+"/"+code
        if tag in self.modules: return self.modules[tag]
        c=collection(id+" • "+self.names[id]+" / "+code,sources.collection)
        for prop,val in original.items():
            c[prop]=val
        c['finish_id']=code
        for o in original.objects:
            if o.get('finish_surface'):
                copy=o.copy()
                c.objects.link(copy)
                copy.material_slots[0].link='OBJECT'
                copy.material_slots[0].material=materials[code]
            else:
                c.objects.link(o)
        self.modules[tag]=c
        return c

api=Modules()
build_facades(api)
build_roofs(api)
api.part('H01','Three-storey shell')
for z in (0,3,6):
    for x in (.35,7.15):
        api.box('Front corner return',(x,.10,z+1.4),(.30,.20,2.8),'finish')
    for x in (.10,7.40):
        api.box('Tiled corner facing',(x,-.001,z+1.4),(.20,.002,2.8),'finish')
    api.box('Rear infill',(3.75,8.40,z+1.4),(7.10,.20,2.8),'ivory')
    api.box('Floor edge',(3.75,4.25,z+2.90),(7.5,8.5,.2),'concrete')
api.box('Ground floor',(3.75,4.25,.025),(7.10,8.10,.05),'roofdeck')
api.finish()

# Store the attachment contract on the source collections for inspection after appending.
for id, module in api.modules.items():
    module["grid_m"]=.5
    if id.startswith("F"):
        module["wall_body_xyz_m"]=(6.5,.2,2.8)
        module["mount"]="Left edge, exterior face, floor datum"
    elif id.startswith("S"):
        module["wall_body_xyz_m"]=(8.5,.2,2.8)
        module["mount"]="Front end, exterior face, floor datum"
    elif id.startswith(("B","L")):
        short=id.endswith("B01")
        module["balcony_width_projection_m"]=(3.5,1.) if short else (6.5,1.5)
        module["mount"]="Rear-left slab corner at slab top, Z=3 or 6"
    elif id.startswith("R"):
        module["footprint_xy_m"]=(7.5,8.5)
        module["mount"]="Front-left roof datum at Z=9"
    elif id.startswith("A"):
        module["mount"]="Horizontal centre, wall face, accessory base"
    else:
        module["footprint_xy_m"]=(7.5,8.5)
        module["floor_datums_m"]=(0.,3.,6.,9.)
        module["mount"]="Front-left ground corner"

for family in ("H01","F01","F02","F03","F04","S01","S02"):
    for finish_code in ("M01","M02","M03","M04"):
        api.with_finish(family,finish_code)

def instance(parent,name,src,position,house=None,level=None):
    ob=bpy.data.objects.new(name,None)
    parent.objects.link(ob)
    ob.empty_display_type='PLAIN_AXES'
    ob.empty_display_size=.24
    ob.instance_type='COLLECTION'
    ob.instance_collection=src
    ob.parent=house
    ob.location=position
    ob['kit_id']=src['kit_id']
    if level is not None: ob['storey']=level
    return ob

house_specs=[
    ('Older tiled','M03','F02','F04','B02','L03','R02'),
    ('Short balconies','M02','F01','F01','B01','L02','R03'),
    ('Modern glass','M01','F01','F04','B02','L01','R01')]
for i,(title,finish,ground,upper,slab,rail,roof) in enumerate(house_specs):
    col=collection(f'{i+1:02d}  {title}',gallery.collection)
    house=bpy.data.objects.new(title+' • front-left datum',None)
    col.objects.link(house)
    house.empty_display_size=.4
    house.location=(i*13,i*6.24,0)
    house['finish_id']=finish
    def place(id,pos,z=None,finish_code=None):
        src=api.with_finish(id,finish_code) if finish_code else api.modules[id]
        name=id+' / '+title+(f' / level {z}' if z is not None else '')
        return instance(col,name,src,pos,house,z)
    place('H01',(0,0,0),finish_code=finish)
    for level in range(3):
        z=3*level
        place(upper if level else ground,(.5,0,z),level,finish)
        side='S02' if level else 'S01'
        # The front and rear 0.2 m side-panel ends meet the return/rear corner.
        right=place(side,(7.5,0,z),level)
        right.rotation_euler.z=math.pi/2
        left=place(side,(0,0,z),level)
        left.rotation_euler.z=math.pi/2
        left.scale.y=-1
        if level:
            place(slab,(.5,0,z),level)
            place(rail+'-'+slab,(.5,0,z),level)
    place(roof,(0,0,9))

def text_object(parent, label, pos):
    data=bpy.data.curves.new(label,'FONT')
    data.body=label
    data.size=.36
    data.extrude=.001
    data.materials.append(materials['darkmetal'])
    o=bpy.data.objects.new('Legend / '+label,data)
    parent.objects.link(o)
    o.location=pos
    return o

rows=[
    ['F01','F02','F03','F04'],['S01','S02','A01','A02','A03'],
    ['B01','L01-B01','L02-B01','L03-B01'],
    ['B02','L01-B02','L02-B02','L03-B02'],['R01','R02','R03','H01']]
row_names=['Front cassettes','Side cassettes and accessories','Short balconies','Wide balconies','Roof attachments and shell']
for r,ids in enumerate(rows):
    group=collection(f'{r+1:02d}  '+row_names[r],catalog.collection)
    for k,id in enumerate(ids):
        x,y=k*10.7,r*8.0
        instance(group,id+" / display",api.modules[id],(x,y,0))
        text_object(group,id+"   "+api.names[id],(x,y-2.5,.01))
group=collection('06  Wall finishes',catalog.collection)
for i,code in enumerate(('M01','M02','M03','M04')):
    x=i*10.7
    instance(group,code+' / sample',api.with_finish('F01',code),(x,-7,0))
    text_object(group,materials[code].name,(x,-8,.01))
bpy.context.window.scene=sources
bpy.context.view_layer.update()
for col in list(bpy.context.view_layer.layer_collection.children):
    col.exclude=(col.collection['kit_id']!='H01' or 'finish_id' in col.collection)

bpy.context.window.scene=gallery

def stage_mesh(name,verts,faces,mat,parent):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.materials.append(mat)
    ob=bpy.data.objects.new(name,mesh)
    parent.objects.link(ob)
    return ob

studio=collection('Presentation • camera, lights and ground',gallery.collection)
floor=stage_mesh('Studio ground',[(-200,-200,-.012),(200,-200,-.012),(200,200,-.012),(-200,200,-.012)],[(0,1,2,3)],materials['studio'],studio)
floor.hide_select=True
target=Vector((16.75,10.3,4.65))
view_dir=Vector((.48,-1,.40)).normalized()
camdata=bpy.data.cameras.new('Orthographic architectural view')
cam=bpy.data.objects.new('Three-house portrait',camdata)
studio.objects.link(cam)
cam.location=target+view_dir*65
cam.rotation_euler=(-view_dir).to_track_quat('-Z','Y').to_euler()
camdata.type='ORTHO'
camdata.ortho_scale=42
gallery.camera=cam

world=bpy.data.worlds.new('Daylight studio')
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.80,.86,.92,1)
bg.inputs[1].default_value=.85
gallery.world=world
def area(name,loc,power,size,color):
    light=bpy.data.lights.new(name,'AREA')
    light.energy=power
    light.shape='DISK'
    light.size=size
    light.color=color
    ob=bpy.data.objects.new(name,light)
    studio.objects.link(ob)
    ob.location=Vector(loc)
    ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
area('Softbox',(9,-15,35),5400,24,(1,.90,.78))
sun=bpy.data.lights.new('Afternoon sun','SUN')
sun.energy=2.65
sun.angle=math.radians(18)
light=bpy.data.objects.new('Afternoon sun',sun)
studio.objects.link(light)
light.rotation_euler=Vector((.65,.55,-1)).to_track_quat('-Z','Y').to_euler()
gallery.render.engine='CYCLES'
gallery.cycles.samples=32
gallery.cycles.use_denoising=True
gallery.render.resolution_x=2200
gallery.render.resolution_y=800
gallery.render.resolution_percentage=100
gallery.render.image_settings.file_format='PNG'
gallery.view_settings.view_transform='AgX'
gallery.render.film_transparent=False
# Give scene switching a useful starting view; the initial gallery opens in camera view.
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            s=a.spaces.active
            s.overlay.show_extras=False
            s.overlay.show_floor=False
            s.overlay.show_axis_x=False
            s.overlay.show_axis_y=False
            s.overlay.grid_scale=.5
            s.region_3d.view_distance=48
            s.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
            s.region_3d.view_location=target
            s.region_3d.view_perspective='CAMERA'
            s.shading.type='MATERIAL'
            s.shading.color_type='MATERIAL'
            s.shading.show_cavity=True
            s.shading.cavity_type='WORLD'
            s.shading.light='STUDIO'
bpy.context.preferences.filepaths.save_version=0
gallery.render.filepath='//village-house-kit.png'
notes=HERE.parents[1]/'assets'/'blender'/'village-house-kit.md'
if notes.exists():
    bpy.data.texts.load(str(notes),internal=True)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'village-house-kit.blend'),compress=True)
bpy.ops.render.render(write_still=True)

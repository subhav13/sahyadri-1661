"""Build the editable First Light rig from the untouched Rig scene and the browser's baked rest matrices."""
import json
import math
import random
import sys
from math import cos, pi, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[1]
imports = root / 'Unreal/Import'
manifest = json.loads((imports / 'manifest.json').read_text())
poses = json.loads((root / 'game/art/moves.json').read_text())['data']
bpy.ops.wm.open_mainfile(filepath=str(root / 'Blender/Sahyadri-Rig.blend'), load_ui=False, use_scripts=False)
scene = bpy.context.scene
scene.frame_set(1)
bpy.context.preferences.filepaths.save_version = 0


def rest(index):
    values = poses[index*16:index*16+16]
    axes = Matrix.Rotation(pi/2, 4, 'X')
    return axes @ Matrix([values[i:i+4] for i in range(0, 16, 4)]).transposed() @ axes.inverted()


head = rest(2)
for label, color, roughness in [('EyeWet', (.22,.164,.124), .19), ('Iris', (.063,.027,.011), .16),
                                 ('Pupil', (.004,.002,.002), .1), ('SkinLid', (.245,.088,.04), .51)]:
    material = bpy.data.materials.new(label)
    material.use_nodes = True
    material.diffuse_color = (*color, 1)
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    manifest['materials'][label] = [color, 0, roughness]

for label in ('ColumnFace', 'OfficerFace', 'Skin', 'SkinLid'):
    mat = bpy.data.materials[label]
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Subsurface Weight'].default_value = .085
    bsdf.inputs['Subsurface Scale'].default_value = .002
    noise = mat.node_tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 280
    bump = mat.node_tree.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = .24
    bump.inputs['Distance'].default_value = .00035
    mat.node_tree.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    mat.node_tree.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])


class Detail:
    def __init__(self):
        self.verts, self.faces, self.materials, self.weights = [], [], [], {}

    def surface(self, joint, label, rows):
        start = len(self.verts)
        for j, row in enumerate(rows):
            for i, pt in enumerate(row):
                index = len(self.verts)
                self.verts.append(head @ Vector(pt))
                if i and j:
                    self.faces.append((index-len(row)-1, index-len(row), index, index-1))
                    self.materials.append(label)
        self.weights.setdefault(joint, []).extend(range(start, len(self.verts)))

    def strand(self, label, path, widths, joint='Head'):
        rows = []
        for j, p in enumerate(path):
            d = (Vector(path[min(j+1,len(path)-1)])-Vector(path[max(0,j-1)])).normalized()
            a = d.orthogonal().normalized()
            b = a.cross(d)
            rows.append([Vector(p)+widths[j]*(a*cos(k*tau/5)+b*sin(k*tau/5)) for k in range(6)])
        self.surface(joint, label, rows)

    def join(self, body):
        data = bpy.data.meshes.new('Portrait')
        data.from_pydata(self.verts, [], self.faces)
        labels = sorted(set(self.materials))
        for label in labels:
            data.materials.append(bpy.data.materials[label])
        for f, label in zip(data.polygons, self.materials):
            f.material_index = labels.index(label)
            f.use_smooth = True
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
        ob = bpy.data.objects.new('Portrait', data)
        scene.collection.objects.link(ob)
        ob.matrix_world = body.matrix_world
        for joint, ids in self.weights.items():
            ob.vertex_groups.new(name=joint).add(ids, 1, 'REPLACE')
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        body.select_set(True)
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.join()


def upgrade(who, variant):
    rng = random.Random(1661+variant)
    arm = bpy.data.objects['Rig_'+who]
    mesh = bpy.data.objects['SK_'+who]
    arm.location.x = 0
    bpy.context.view_layer.update()
    geo = Detail()
    inverse = head.inverted()
    faces = [list(f.vertices) for f in mesh.data.polygons
             if mesh.data.materials[f.material_index].name.endswith('Face')]
    coords = [inverse @ v.co for v in mesh.data.vertices]
    # Distinct cheek breadth and chin projection. Leave the orbital UV landmarks pinned.
    for index in set(i for face in faces for i in face):
        pt = coords[index]
        amount = max(0, 1-abs(pt.z-.026)*26)
        pt.x *= 1+(.02,.085,-.055,.052)[variant]*amount
        pt.y += amount*(.001,.004,-.002,.003)[variant]
        mesh.data.vertices[index].co = head @ pt
    skin = BVHTree.FromPolygons(coords, faces)

    def depth(x,z):
        hit = skin.ray_cast(Vector((x,.25,z)), Vector((0,-1,0)))[0]
        return hit.y if hit else .08

    bones = {}
    for side, suffix in [(-1, '_L'), (1, '_R')]:
        x0 = side*(.038,.04,.038,.039)[variant]
        z0 = (.084,.082,.083,.085)[variant]
        eye = 'Blink'+suffix
        iris = 'Gaze'+suffix
        bones[eye] = ('Head', head @ Vector((x0,depth(x0,z0),z0)))
        bones[iris] = (eye,bones[eye][1])
        def eye_point(x,z,offset):
            bulge = .0035*max(0,1-((x-x0)/.018)**2-((z-z0)/.011)**2)
            return (x, depth(x,z)+offset+bulge, z)

        rows = []
        for j in range(7):
            row = []
            for k in range(21):
                t = (k-10)/10
                z = z0+(.0045*j/3-.0046)*(1-t*t)+.0009*t*side
                row.append(eye_point(x0+.014*t,z,.0014))
            rows.append(row)
        geo.surface(eye,'EyeWet',rows)
        for label, radius, bias in [('Iris',.0042,.0031), ('Pupil',.0024,.0036)]:
            geo.surface(iris,label,[[eye_point(x0+radius*r*cos(k*tau/24),z0+.0005+radius*r*sin(k*tau/24),bias)
                                     for k in range(25)] for r in (.01,.5,1)])
        for j in (0,6):
            geo.strand('SkinLid', rows[j], [.00045+.0012*sin(i*pi/20) for i in range(21)], eye)
        geo.strand('Hair',rows[6],[.00058]*21,eye)
        for i in range(38):
            t = i/38
            x = side*(.013+.046*t)
            z = z0+.014+.005*sin(t*pi)+rng.uniform(-.0015,.0015)
            geo.strand('Hair',[(x,depth(x,z)+.001,z),(x+side*.004,depth(x,z)+.001,z+.003),
                               (x+side*.007,depth(x,z)-.001,z+.004)],[.0006,.0009,.00008])
        for i in range(55):
            t = i/55
            x = side*(.003+.036*t)
            z = .024-.012*t+rng.uniform(-.002,.002)
            y = depth(x,z)
            geo.strand('Hair' if i%6 else 'Hair | chestnut',
                       [(x,y,z),(x+side*.003,y+.004,z-.006),(x+side*.008,y+.001,z-.014+.006*t)],
                       [.00095,.00125,.00007])
        # A helix inside the existing ear and a dark hairline under the wrap.
        geo.strand('SkinLid',[(side*(.095+.009*cos(a*.22)),.017,.07+.023*sin(a*.22))
                             for a in range(26)], [.002]*26)
        for i in range(44):
            angle = .89+i*.048
            radius = rng.uniform(.096,.114)
            geo.strand('Hair' if i%7 else 'Hair | chestnut',
                       [(side*(radius+.004*sin(k+i))*sin(angle),radius*cos(angle)-.016,
                         .165-k*.023+rng.uniform(-.003,.003)) for k in range(6)],
                       [.004,.006,.006,.005,.004,.0003])
    # Cloth lining closes the gap between temple and helmet rim.
    geo.surface('Head','Hair', [[(.107*sin(a*tau/48),.114*cos(a*tau/48)-.015,
                                  .157-.084*j/6+.063*max(0,cos(a*tau/48))**2)
                                 for a in range(49)] for j in range(7)])
    if who=='Guard':
        for k in range(2):
            geo.strand('Madder shadow',
                       [(.104*sin(t*tau/48),.117*cos(t*tau/48)-.019,-.101+k*.032+.004*sin(t*.28))
                        for t in range(49)], [.010]*49)
        for i in range(24):
            angle = i*tau/24
            geo.strand('Chased brass',[(.135*sin(angle),.145*cos(angle),.116),
                                        (.138*sin(angle),.148*cos(angle),.12)], [.003,.003])
    geo.join(mesh)
    # Split the distal forearm and foot weights, preserving the source animation transforms.
    for side, suffix in [(-1,'_L'),(1,'_R')]:
        for parent, joint, idx in [('Forearm','Wrist',8 if side<0 else 10),('Shin','Foot',4 if side<0 else 6)]:
            transform = rest(idx)
            inv = transform.inverted()
            group = mesh.vertex_groups[parent+suffix]
            points = [(v.index, inv @ v.co) for v in mesh.data.vertices if any(g.group==group.index for g in v.groups)]
            limit = -.28 if joint=='Wrist' else -.40
            ids = [i for i,p in points if p.z<limit]
            assert ids, (who,joint)
            bones[joint+suffix] = (parent+suffix,transform @ Vector((0,0,limit)))
            mesh.vertex_groups.new(name=joint+suffix).add(ids,1,'REPLACE')
            group.remove(ids)
            if joint=='Wrist':
                name='Twist'+suffix
                bones[name]=(parent+suffix,transform @ Vector((0,0,-.18)))
                twist=mesh.vertex_groups.new(name=name)
                for i,p in points:
                    if limit<=p.z<-.11:
                        weight=min(1.,(-p.z-.11)/.16)
                        group.add([i],1-weight,'REPLACE')
                        twist.add([i],weight,'REPLACE')
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for label,(parent,location) in bones.items():
        bone = arm.data.edit_bones.new(label)
        bone.parent = arm.data.edit_bones[parent]
        bone.head = location
        bone.tail = location+Vector((0,0,.025))
    bpy.ops.object.mode_set(mode='OBJECT')
    for suffix in ('_L','_R'):
        blink = arm.pose.bones['Blink'+suffix]
        gaze = arm.pose.bones['Gaze'+suffix]
        for clip in range(18):
            for t in (0,8,10,12,18,23):
                frame = 1+clip*24+t
                blink.scale.y = .09 if t==10 and clip in (0,10,13,14) else 1
                blink.keyframe_insert('scale',frame=frame)
                gaze.location.x = .0011*sin(t*tau/23)*(1 if clip<2 else .32)
                gaze.keyframe_insert('location',frame=frame)
    scene.frame_set(1)
    mesh.select_set(True)
    bpy.context.view_layer.update()
    print(who, len(arm.data.bones), len(mesh.data.vertices),flush=True)
    if '--preview' not in sys.argv:
        bpy.ops.export_scene.fbx(filepath=str(imports/(who+'.fbx')),use_selection=True,object_types={'MESH','ARMATURE'},
                                 axis_forward='-Y',axis_up='Z',add_leaf_bones=False,bake_anim=True,
                                 bake_anim_use_all_actions=False,bake_anim_use_nla_strips=False,
                                 bake_anim_simplify_factor=0,path_mode='STRIP',mesh_smooth_type='FACE')
    arm.location.x = (0,2,4,-2)[variant]


for index, name in enumerate(('Officer','Guard','Scout','Captain')):
    upgrade(name,index)
if '--preview' not in sys.argv:
    (imports/'manifest.json').write_text(json.dumps(manifest, indent=2))
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Blender/FirstLight.blend'),compress=True)

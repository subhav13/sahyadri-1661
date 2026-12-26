"""Blender 4.3, run under factory startup. Dimensions in metres."""
from math import cos, sin, pi
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1] / 'Unreal/Import'


def empty():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export(name):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.join()
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.object.name = name
    bpy.ops.export_scene.fbx(filepath=str(root / (name + '.fbx')), use_selection=True,
                             bake_anim=False, axis_forward='-Y', axis_up='Z')


def timber(p, dims, angle=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=(0, angle, 0))
    wood = bpy.context.object
    wood.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = wood.modifiers.new('Edges', 'BEVEL')
    bevel.width = .006
    bevel.segments = 2
    bpy.ops.object.modifier_apply(modifier=bevel.name)


empty()
bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.021, depth=3.25, location=(0, 0, 1.625))
bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=.055, location=(0, 0, 3.26))
vertices = []
faces = []
for i in range(33):
    u = i / 32
    for j in range(9):
        v = j / 8
        vertices.append((u * .14 * sin(10*u + v), u * (1.14 - .25*sin(pi*v)),
                         3.17 - v*.72 - .18*u + .065*sin(7*u + v)*u))
        n = len(vertices)-1
        if i and j:
            faces.append((n-10, n-1, n, n-9))
mesh = bpy.data.meshes.new('Pennant')
mesh.from_pydata(vertices, [], faces)
bpy.context.collection.objects.link(bpy.data.objects.new('Folds', mesh))
export('Standard')

empty()
timber((.23, 0, 0), (1.14, .06, .075))
timber((-.51, 0, -.058), (.43, .075, .099), -.29)
for pos, radius, length in [(.29, .026, 1.33), (.89, .032, .045), (.13, .031, .032), (.57, .031, .03)]:
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=radius, depth=length,
                                       location=(pos, 0, .05), rotation=(0, pi/2, 0))
timber((-.28, .04, .077), (.016, .016, .14), .5)
export('Matchlock')

empty()
for side in (1,-1):
    for i in range(3):
        timber((0, .63*side, .67+i*.18), (2.1, .048, .155), .03*i)
    for x in (-.91, .91):
        timber((x, .63*side, .89), (.07, .08, .82))
    timber((1, .44*side, .41), (3.52, .088, .095), .12)
    bpy.ops.mesh.primitive_torus_add(major_radius=.57, minor_radius=.052, location=(0,.79*side,.59),
                                    rotation=(pi/2, 0, 0), minor_segments=8)
    for i in range(6):
        timber((0,.79*side,.59), (1.12, .047, .045), pi*i/6)
for i in range(8):
    timber((0, i*.15-.52, .62), (2, .143, .066))
export('Cart')

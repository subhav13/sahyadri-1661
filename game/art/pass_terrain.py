"""Build a sculpted, vertex-painted trail for the native map with Blender 4.3."""
from math import sin
import runpy
from pathlib import Path
import bpy


surface = runpy.run_path(str(Path(__file__).resolve().parents[2] /
                             'Unreal/Content/Python/pass_surface.py'))['surface']


def grid(first, last, start, stop):
    return ([first+i for i in range(start-first)] +
            [i/4 for i in range(start*4, stop*4)] + list(range(stop, last+1)))


def export():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    xs, ys = grid(-40, 87, -12, 50), grid(-22, 22, -8, 8)
    vertices, faces, tints, coords = [], [], [], []
    n = len(ys)
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            z, tint = surface(x, y)
            vertices.append((x, y, z))
            tints.append(tint)
            coords.append(((x+.13*sin(.75*y+.17*x))/2.9, (y+.15*sin(.63*x-.24*y))/2.9))
            if i and j:
                k = i*n+j
                faces.append((k-n-1, k-1, k, k-n))
    mesh = bpy.data.meshes.new('PassFloor')
    mesh.from_pydata(vertices, [], faces)
    assert not mesh.validate()
    mesh.uv_layers.new(name='Soil')
    colours = mesh.color_attributes.new(name='Mud and dampness', type='BYTE_COLOR', domain='CORNER')
    uv = mesh.uv_layers['Soil']
    for loop in mesh.loops:
        uv.data[loop.index].uv = coords[loop.vertex_index]
        colours.data[loop.index].color = tints[loop.vertex_index]
    for p in mesh.polygons:
        p.use_smooth = True
        assert p.normal.z > 0
    obj = bpy.data.objects.new('PassFloor', mesh)
    bpy.context.collection.objects.link(obj)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    dest = Path(__file__).resolve().parents[2] / 'Unreal/Import/PassFloor.fbx'
    bpy.ops.export_scene.fbx(filepath=str(dest), use_selection=True, axis_forward='-Y', axis_up='Z',
                             bake_anim=False, colors_type='LINEAR', mesh_smooth_type='FACE')
    print(len(vertices), 'vertices,', len(faces)*2, 'triangles, dimensions', tuple(obj.dimensions))


if __name__ == '__main__':
    export()

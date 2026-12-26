"""Blender -b --disable-autoexec path.blend -P tools/study.py -- output/folder"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

out = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
out.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
scene.cycles.use_denoising = True
scene.cycles.seed = 1661
scene.render.resolution_x = 640
scene.render.resolution_y = 520
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.world = bpy.data.worlds.new("Slate")
scene.world.color = (.14, .155, .19)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.frame_set(1)
for ob in scene.objects:
    if ob.type == 'MESH':
        ob.hide_render = ob.name not in ('SK_Officer', 'SK_Guard')
for name, x in [('Officer', .205), ('Guard', -.205)]:
    bpy.data.objects['Rig_' + name].location.x = x
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.lens = 54
for pos, energy, size in [((2, 2, 3), 125, 2), ((-2, 1, 2), 60, 1.4), ((1, -2, 2.5), 160, 1)]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    lamp = bpy.context.object
    lamp.data.energy = energy
    lamp.data.size = size
    lamp.rotation_euler = (Vector((0, 0, 1.6)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
for label, yaw, frame, distance, height in [
        ('front', 0, 1, 1.33, 1.64), ('profile', 82, 1, 1.43, 1.63),
        ('back', 180, 1, 3.6, 1.25), ('guard', 15, 157, 3.9, 1.19),
        ('cut', -24, 60, 4.2, 1.13)]:
    scene.frame_set(frame)
    for name, x in [('Officer', 1), ('Guard', -1)]:
        arm = bpy.data.objects['Rig_' + name]
        arm.location.x = x * (.205 if distance < 2 else .6)
        arm.rotation_euler.z = math.radians(yaw)
    camera.location = (0, distance, height)
    camera.rotation_euler = (math.pi / 2, 0, math.pi)
    scene.render.filepath = str(out / (label + '.png'))
    bpy.ops.render.render(write_still=True)

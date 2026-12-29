"""Light the generated pass and vary the edge of the track. Run once per new map."""
from math import sin
from random import Random
from pathlib import Path
from runpy import run_path

import unreal as ue


def dress(lighting_only=False):
    actors = ue.get_editor_subsystem(ue.EditorActorSubsystem)
    parts = actors.get_all_level_actors()
    rng = Random(8061)
    u = rng.uniform
    game = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir()))
    height = run_path(str(game / 'Content/Python/pass_surface.py'))['surface']
    trees, props = [], {}
    for actor in parts:
        if isinstance(actor, ue.DirectionalLight):
            # Look down the valley. The high ridge used to block the whole sun disk.
            actor.set_actor_rotation(ue.Rotator(roll=0, pitch=-25, yaw=177), False)
            light = actor.get_component_by_class(ue.DirectionalLightComponent)
            light.set_editor_property('intensity', 23800.)
            light.set_editor_property('temperature', 4490.)
            light.set_editor_property('light_source_angle', 2.1)
            light.set_editor_property('volumetric_scattering_intensity', .78)
        elif isinstance(actor, ue.SkyLight):
            actor.get_component_by_class(ue.SkyLightComponent).set_editor_property('intensity', 1.48)
        elif isinstance(actor, ue.ExponentialHeightFog):
            fog = actor.get_component_by_class(ue.ExponentialHeightFogComponent)
            fog.set_editor_property('fog_density', .022)
            fog.set_editor_property('volumetric_fog_distance', 6300.)
        elif not lighting_only and isinstance(actor, ue.StaticMeshActor):
            c = actor.static_mesh_component
            mesh = c.get_editor_property('static_mesh')
            if not mesh:
                continue
            path = mesh.get_path_name()
            if '/tree_small_02/' in path or '/island_tree_01/' in path:
                if '/tree_small_02/' in path:
                    trees.append(mesh)
                # Break up the uniform ceiling with a lower layer of crowns.
                p = actor.get_actor_location()
                if -900 < p.x < 5300 and sin(p.x * .018 + p.y * .017) > .18:
                    h = u(.88, 1.65)
                    actor.set_actor_scale3d(ue.Vector(h, h, h*.95))
            for kind in ('Stone','Grass','Fern'):
                if '/Pass/' + kind + '/' in path:
                    props[kind] = (mesh, c.get_material(0))

    if lighting_only:
        return

    def place(kind, x, y, scale, offset):
        z = height(.01*x, -.01*y)[0]*100 + offset
        mesh, surface = props[kind]
        a = actors.spawn_actor_from_class(ue.StaticMeshActor, ue.Vector(x,y,z),
                                         ue.Rotator(roll=0,pitch=0,yaw=u(-180,180)))
        c = a.static_mesh_component
        c.set_static_mesh(mesh)
        if surface:
            c.set_material(0, surface)
        c.set_collision_enabled(ue.CollisionEnabled.NO_COLLISION)
        a.set_actor_scale3d(ue.Vector(scale,scale,scale*u(.72,1.16)))
        c.set_mobility(ue.ComponentMobility.STATIC)

    props['Tree'] = (trees[0], None)
    for side in [-1, 1]:
        for i in range(21):
            x = -1290 + i*300 + u(-64,64)
            place('Tree',x,side*u(636,815),u(.54,1.28),-8)
        for i in range(54):
            x = u(-920,3900)
            y = side*(u(272,565) + 61*sin(x*.009))
            place('Grass',x,y,u(.23,.75),-2)
            if abs(y)>405:
                place('Fern',x+u(-58,58),y,u(.31,.82),-3)
            for j in range(rng.randint(2,5)):
                size = u(.022,.135)
                place('Stone',x+u(-65,65),y+u(-60,60),size,-size*18)
    ue.log('FirstLight dawn dressing complete.')

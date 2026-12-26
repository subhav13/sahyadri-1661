"""Run once with Unreal Editor 5.5. Creates /Game/Pass/FirstLight."""
import json
import random
import re
from pathlib import Path

import unreal as ue

src = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir())) / 'Import'
spec = json.loads((src / 'manifest.json').read_text())
root = '/Game/Pass'
level = root + '/FirstLight'
assets = ue.EditorAssetLibrary
tools = ue.AssetToolsHelpers.get_asset_tools()
actors = ue.get_editor_subsystem(ue.EditorActorSubsystem)
levels = ue.get_editor_subsystem(ue.LevelEditorSubsystem)
mel = ue.MaterialEditingLibrary
prop = ue.MaterialProperty
V = ue.Vector
R = ue.Rotator
rng = random.Random(1661)
uniform = rng.uniform


def configure(obj, **values):
    for k, v in values.items():
        obj.set_editor_property(k, v)
    return obj


def ingest(path, group, cls, kind=None):
    folder = root + '/' + group
    def find():
        for key in assets.list_assets(folder, recursive=True, include_folder=False):
            item = assets.load_asset(key)
            if isinstance(item, cls):
                return item
    if assets.does_directory_exist(folder):
        obj = find()
        if obj:
            return obj
    job = configure(ue.AssetImportTask(), filename=str(src / path), destination_path=folder,
                    automated=True, save=True, replace_existing=False)
    if kind:
        actor = kind == 'rig'
        ui = configure(ue.FbxImportUI(), automated_import_should_detect_type=False,
                       import_as_skeletal=actor, import_mesh=True, import_animations=actor,
                       import_materials=False, import_textures=False, create_physics_asset=False,
                       mesh_type_to_import=(ue.FBXImportType.FBXIT_SKELETAL_MESH if actor
                                            else ue.FBXImportType.FBXIT_STATIC_MESH))
        if actor:
            configure(ui.anim_sequence_import_data, use_default_sample_rate=False,
                      custom_sample_rate=24, remove_redundant_keys=False)
        else:
            configure(ui.static_mesh_import_data, combine_meshes=True, auto_generate_collision=False,
                      build_nanite=group in ('Cliff', 'Stone', 'Trunk'))
        job.options = ui
    tools.import_asset_tasks([job])
    job.get_objects()
    obj = find()
    if not obj:
        raise RuntimeError('Import failed for ' + path + ' in ' + folder)
    return obj


def texture(name):
    tex = ingest(name + '.jpg', 'Maps/' + name, ue.Texture2D)
    if name.endswith('_N'):
        configure(tex, compression_settings=ue.TextureCompressionSettings.TC_NORMALMAP,
                  srgb=False, flip_green_channel=True)
    if name.endswith('_R'):
        configure(tex, srgb=False)
    return tex


def key(name):
    return re.sub('[^a-z0-9]', '', str(name).lower())


def material(name, base=None, metal=0, rough=.76, detail=None):
    label = 'M_' + key(name)
    folder = root + '/Surface'
    path = folder + '/' + label
    m = assets.load_asset(path) if assets.does_asset_exist(path) else tools.create_asset(
        label, folder, ue.Material, ue.MaterialFactoryNew())
    mel.delete_all_material_expressions(m)
    configure(m, two_sided=True)
    def node(cls, x, y, **kw):
        return configure(mel.create_material_expression(m, cls, x, y), **kw)
    uv = node(ue.MaterialExpressionTextureCoordinate, -900, -150,
              u_tiling=24. if name == 'Trail' else (3. if base else 1.),
              v_tiling=11. if name == 'Trail' else (3. if base else 1.))
    def sample(label, y, output):
        tex = texture(label)
        st = ue.MaterialSamplerType
        mode = st.SAMPLERTYPE_NORMAL if label.endswith('_N') else (st.SAMPLERTYPE_LINEAR_COLOR if label.endswith('_R') else st.SAMPLERTYPE_COLOR)
        s = node(ue.MaterialExpressionTextureSample, -610, y, texture=tex, sampler_type=mode)
        mel.connect_material_expressions(uv, '', s, 'UVs')
        mel.connect_material_property(s, 'R' if label.endswith('_R') else 'RGB', output)
    if base:
        rgb = node(ue.MaterialExpressionConstant3Vector, -310, -420, constant=ue.LinearColor(*base, 1))
        mel.connect_material_property(rgb, '', prop.MP_BASE_COLOR)
    else:
        sample(name + '_D', -490, prop.MP_BASE_COLOR)
    if detail:
        sample(detail + '_N', 230, prop.MP_NORMAL)
    if detail and (src / (detail + '_R.jpg')).exists():
        sample(detail + '_R', -120, prop.MP_ROUGHNESS)
    else:
        mel.connect_material_property(node(ue.MaterialExpressionConstant, -230, -85, r=rough), '', prop.MP_ROUGHNESS)
    mel.connect_material_property(node(ue.MaterialExpressionConstant, -230, -240, r=metal), '', prop.MP_METALLIC)
    mel.recompile_material(m)
    return m


def spawn(cls, xyz, yaw=0, pitch=0):
    return actors.spawn_actor_from_class(cls, V(*xyz), R(roll=0, pitch=pitch, yaw=yaw))


def landscape(mesh, pos, yaw, scale, surface=None):
    a = spawn(ue.StaticMeshActor, pos, yaw)
    c = a.static_mesh_component
    c.set_static_mesh(mesh)
    if surface:
        for i in range(c.get_num_materials()):
            c.set_material(i, surface)
    a.set_actor_scale3d(V(*scale))
    c.set_mobility(ue.ComponentMobility.STATIC)
    return a


def build():
    if assets.does_asset_exist(level):
        raise RuntimeError('FirstLight already exists. Open it directly or rename your copy before rebuilding.')
    if not levels.save_all_dirty_levels():
        raise RuntimeError("Save your current map before building FirstLight")
    assets.make_directory(root)
    models = {}
    for name in ('Officer', 'Guard', 'Scout', 'Captain'):
        model = ingest(name + '.fbx', name, ue.SkeletalMesh, 'rig')
        takes = [assets.load_asset(p) for p in assets.list_assets(root + '/' + name)]
        anim = next((t for t in takes if isinstance(t, ue.AnimSequence)), None)
        if not anim:
            raise RuntimeError('Missing animation for ' + name + '. Check the FBX importer and the Output Log.')
        models[name] = model, anim
    surfaces = {}
    for name, (rgb, metal, rough) in spec['materials'].items():
        if name.endswith('Face'):
            surfaces[key(name)] = material(name, None, metal, rough)
            continue
        detail = 'Metal' if metal > .5 else 'Hide' if 'hide' in name else None if name.startswith(('Skin','Hair','Eye','Iris','Pupil')) else 'Cotton'
        surfaces[key(name)] = material(name, rgb, metal, rough, detail)
    scans = {}
    for n in ('Cliff', 'Stone', 'Trunk', 'Grass', 'Fern'):
        scans[n] = ingest(n + '.fbx', n, ue.StaticMesh, 'scan'), material(n, detail=n)
    trail = material('Trail', detail='Trail')
    trees = []
    for n in ('tree_small_02', 'island_tree_01'):
        mesh = ingest(n + '/model.gltf', n, ue.StaticMesh)
        settings = mesh.get_editor_property('nanite_settings')
        configure(settings, enabled=True)
        configure(mesh, nanite_settings=settings)
        trees.append(mesh)
    for sound in sorted((src / 'Audio').glob('*.wav')):
        ingest('Audio/' + sound.name, 'Audio/' + sound.stem, ue.SoundWave)

    props = {n: ingest(n + '.fbx', n, ue.StaticMesh, 'scan') for n in ('Standard', 'Matchlock', 'Cart')}
    water = material('Crossing', (.075, .116, .119), rough=.18)
    timber = material('Timber', (.135, .058, .024), rough=.72, detail='Trunk')
    assets.save_directory(root)
    if not levels.new_level(level):
        raise RuntimeError('Cannot create ' + level)
    def unit(name, pos, yaw):
        mesh, track = models[name]
        a = spawn(ue.SkeletalMeshActor, pos, yaw)
        c = a.get_component_by_class(ue.SkeletalMeshComponent)
        c.set_mobility(ue.ComponentMobility.MOVABLE)
        c.set_skeletal_mesh_asset(mesh)
        c.set_collision_enabled(ue.CollisionEnabled.NO_COLLISION)
        configure(a, tags=[ue.Name(name), ue.Name(track.get_path_name())])
        for i, slot in enumerate(c.get_material_slot_names()):
            surface = surfaces.get(key(re.sub(r'_skin[0-9]+$', '', str(slot), flags=re.I)))
            if surface:
                c.set_material(i, surface)
            else:
                raise RuntimeError('Unmatched material ' + name + ': ' + str(slot))
    unit('Officer', (0, 0, 1), 0)
    spawn(ue.PlayerStart, (-365, 0, 138))
    for j in range(21):
        for k in range(7):
            role = 'Captain' if k == 3 and j % 5 == 0 else 'Scout' if (j+k) % 3 == 1 else 'Guard'
            unit(role, (755+j*171+uniform(-34,34), (k-3)*119+uniform(-22,22), 1), 180)
    cube = assets.load_asset('/Engine/BasicShapes/Cube.Cube')
    for i in range(4):
        landscape(cube, (1500+i*5000,0,-50), 0, (50,30,1), trail)
    landscape(cube, (4400,0,-4), 0, (6,19,.13), water)
    for name, count, surface in [('Standard', 3, surfaces['maddersilk']),
                                 ('Truce', 1, surfaces['ivorytrim']), ('Matchlock', 10, timber)]:
        for i in range(count):
            obj = landscape(props['Standard' if name == 'Truce' else name], (0,0,-900), 0, (1,1,1), surface)
            obj.static_mesh_component.set_mobility(ue.ComponentMobility.MOVABLE)
            obj.static_mesh_component.set_collision_enabled(ue.CollisionEnabled.NO_COLLISION)
            configure(obj, tags=[ue.Name(name)])
    # Match the four sight and movement blockers in Rules/Battle.h.
    for x, y, radius in [(4100,200,150), (8000,400,140), (8200,300,110), (12100,-300,210)]:
        if x == 8000:
            obj = landscape(props['Cart'], (x,y,0), 32, (1.12,1.12,1.12), timber)
        else:
            rock, surface = scans['Stone']
            span = rock.get_bounds().box_extent
            obj = landscape(rock, (x,y,0), 0, (radius/span.x,radius/span.y,150/span.z), surface)
        proxy = landscape(cube, (x,y,78), 0, (radius*.014,radius*.014,1.56))
        proxy.set_actor_hidden_in_game(True)
        proxy.static_mesh_component.set_cast_shadow(False)
    def patch(label, x, y, z, s, yaw=None):
        mesh, surface = scans[label]
        landscape(mesh, (x,y,z), uniform(-180,180) if yaw is None else yaw,
                  s if isinstance(s,tuple) else (s,s,s), surface)
    for side in (-1,1):
        boundary = landscape(cube, (9000,side*935,200), 0, (200,1,6))
        boundary.set_actor_hidden_in_game(True)
        boundary.static_mesh_component.set_cast_shadow(False)
        for j in range(40):
            patch('Cliff', j*550-870, side*1830, -50, (1.8,1.45,uniform(2.3,4.7)), 90*side+uniform(-18,18))
        for j in range(111):
            h = uniform(2.25,4.5)
            landscape(trees[j%2], (j*182-810,side*uniform(1020,1540),-35),uniform(-180,180),(h*.8,h*.8,h))
        for j in range(154):
            patch('Stone',uniform(-650,18600),side*uniform(934,1180),-18,uniform(.21,.86))
        for j in range(21):
            patch('Trunk',j*895,side*1060,21,1.1,uniform(-26,26))
        for j in range(450):
            patch('Fern',uniform(-630,18500),side*uniform(804,1070),-3,uniform(.65,2))
            patch('Grass',uniform(-630,18500),side*uniform(660,1040),-2,uniform(.4,2.5))
    spawn(ue.SkyAtmosphere, (0,0,0))
    sun = spawn(ue.DirectionalLight, (0,0,1200), 193, -14).get_component_by_class(ue.DirectionalLightComponent)
    sun.set_mobility(ue.ComponentMobility.MOVABLE)
    configure(sun, intensity=42000., atmosphere_sun_light=True, use_temperature=True,
              temperature=4050., light_source_angle=1.22, volumetric_scattering_intensity=1.6)
    sky = spawn(ue.SkyLight, (0,0,700)).get_component_by_class(ue.SkyLightComponent)
    sky.set_mobility(ue.ComponentMobility.MOVABLE)
    configure(sky, real_time_capture=True, intensity=.84)
    fog = spawn(ue.ExponentialHeightFog, (0,0,80)).get_component_by_class(ue.ExponentialHeightFogComponent)
    configure(fog, fog_density=.036, fog_height_falloff=.39, enable_volumetric_fog=True,
              volumetric_fog_distance=7400., volumetric_fog_scattering_distribution=.51)
    if not levels.save_current_level():
        raise RuntimeError('Could not save ' + level)
    ue.log('FirstLight saved. Press Play in the editor.')


if __name__ == '__main__':
    build()

"""Run once with Unreal Editor 5.5. Creates /Game/Pass/FirstLight."""
import functools
import json
import random
import re
import runpy
from pathlib import Path

import unreal as ue

src = Path(ue.Paths.convert_relative_path_to_full(ue.Paths.project_dir())) / 'Import'
spec = json.loads((src / 'manifest.json').read_text())
cast = runpy.run_path(str(src.parent / 'Content/Python/pass_cast.py'))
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
                      vertex_color_import_option=ue.VertexColorImportOption.REPLACE,
                      build_nanite=group in ('Cliff', 'Stone', 'Trunk'))
        job.options = ui
    tools.import_asset_tasks([job])
    job.get_objects()
    obj = find()
    if not obj:
        raise RuntimeError('Import failed for ' + path + ' in ' + folder)
    return obj


@functools.lru_cache(maxsize=None)
def texture(name):
    tex = ingest(name + '.jpg', 'Maps/' + name, ue.Texture2D)
    if name.endswith('_N'):
        configure(tex, compression_settings=ue.TextureCompressionSettings.TC_NORMALMAP,
                  srgb=False, flip_green_channel=True)
    if name.endswith('_R'):
        configure(tex, compression_settings=ue.TextureCompressionSettings.TC_MASKS, srgb=False)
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
    foliage = name in ('Grass', 'Fern')
    skin = name in ('Skin', 'OfficerFace', 'ColumnFace')
    configure(m, two_sided=True, shading_model=(
        ue.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE if foliage else
        ue.MaterialShadingModel.MSM_SUBSURFACE if skin else ue.MaterialShadingModel.MSM_DEFAULT_LIT))

    def node(cls, x, y, **kw):
        return configure(mel.create_material_expression(m, cls, x, y), **kw)

    def wire(source, dest, input_name):
        if not mel.connect_material_expressions(source[0], source[1], dest, input_name):
            raise RuntimeError(f'{label} could not wire {source[1]} to {input_name}')

    def output(source, pin):
        if not mel.connect_material_property(source[0], source[1], pin):
            raise RuntimeError(f'{label} could not connect {pin}')

    def number(value, y):
        return node(ue.MaterialExpressionConstant, -240, y, r=value), ''

    def scale(signal, amount, x, y):
        mul = node(ue.MaterialExpressionMultiply, x, y, const_b=amount)
        wire(signal, mul, 'A')
        return mul, ''

    def mix(a, b, t, x, y):
        lerp = node(ue.MaterialExpressionLinearInterpolate, x, y)
        for value, field in [(a, 'A'), (b, 'B'), (t, 'Alpha')]:
            wire(value, lerp, field)
        return lerp, ''

    tiling = 3. if base else 1.
    uv = node(ue.MaterialExpressionTextureCoordinate, -1800, -70, u_tiling=tiling, v_tiling=tiling)

    def sample(asset, y, channel='RGB', coords=uv):
        st = ue.MaterialSamplerType
        mode = (st.SAMPLERTYPE_NORMAL if asset.endswith('_N') else
                st.SAMPLERTYPE_MASKS if asset.endswith('_R') else st.SAMPLERTYPE_COLOR)
        s = node(ue.MaterialExpressionTextureSample, -1430, y, texture=texture(asset), sampler_type=mode)
        wire((coords, ''), s, 'UVs')
        return s, channel

    if name == 'Trail':
        paint = node(ue.MaterialExpressionVertexColor, -1080, -40)
        fine = node(ue.MaterialExpressionTextureCoordinate, -1800, 320, u_tiling=1.37, v_tiling=1.37)
        def soil(suffix, y, channel='RGB'):
            forest = sample('Trail_' + suffix, y, channel)
            mud = sample('Mud_' + suffix, y + 290, channel, fine)
            return mix(forest, mud, (paint, 'R'), -820, y)
        albedo = soil('D', -1020)
        gloss = soil('R', -390, 'R')
        normal = soil('N', 280)
        output(mix(albedo, scale(albedo, .42, -590, -960), (paint, 'G'), -300, -720), prop.MP_BASE_COLOR)
        output(mix(gloss, scale(gloss, .48, -590, -290), (paint, 'G'), -300, -210), prop.MP_ROUGHNESS)
        output(normal, prop.MP_NORMAL)
    else:
        if base:
            if key(name) in cast['DYES']:
                colour = node(ue.MaterialExpressionVectorParameter, -750, -640,
                              parameter_name=ue.Name('Dye'), default_value=ue.LinearColor(*base, 1)), ''
            else:
                colour = node(ue.MaterialExpressionConstant3Vector, -640, -740, constant=ue.LinearColor(*base, 1)), ''
            if detail:
                # Retain each dye. Modulate its brightness with the red channel
                # of the measured weave, leather grain or oxidised metal.
                gain = {'Metal': 3.6, 'Hide': 10.0, 'Cotton': 3.25}[detail]
                detail_map = scale(sample(detail+'_D', -990, 'R'), gain, -990, -940)
                mask = node(ue.MaterialExpressionLinearInterpolate, -720, -960, const_a=1., const_alpha=.34)
                wire(detail_map, mask, 'B')
                product = node(ue.MaterialExpressionMultiply, -450, -780)
                wire(colour, product, 'A')
                wire((mask, ''), product, 'B')
                colour = product, ''
        else:
            coords = uv
            if key(name) in cast['FACES']:
                # The wet eyelid strip uses exactly the same atlas shift.
                shift = node(ue.MaterialExpressionScalarParameter, -2500, -490,
                             parameter_name=ue.Name('FaceU'), default_value=0.)
                axis = node(ue.MaterialExpressionConstant2Vector, -2500, -680, r=1., g=0.)
                offset = node(ue.MaterialExpressionMultiply, -2230, -500)
                wire((axis, ''), offset, 'A')
                wire((shift, ''), offset, 'B')
                coords = node(ue.MaterialExpressionAdd, -1770, -470)
                wire((uv, ''), coords, 'A')
                wire((offset, ''), coords, 'B')
            colour = sample(name.removeprefix('Tear') + '_D', -740, coords=coords)
        output(colour, prop.MP_BASE_COLOR)
        if skin or foliage:
            output(scale(colour, .42 if foliage else .28, -300, -540), prop.MP_SUBSURFACE_COLOR)
            if skin:
                output(number(.86, -370), prop.MP_OPACITY)
        if detail:
            output(sample(detail + '_N', 300), prop.MP_NORMAL)
        gloss = number(rough, -65)
        if detail and (src / (detail + '_R.jpg')).exists():
            # Preserve the difference between burnished brass and dull steel.
            rough_map = sample(detail + '_R', -100, 'R')
            lerp = node(ue.MaterialExpressionLinearInterpolate, -540, -110, const_a=rough,
                        const_alpha=.20 if metal > .5 else .48)
            wire(rough_map, lerp, 'B')
            gloss = lerp, ''
        output(gloss, prop.MP_ROUGHNESS)
        output(number(metal, -240), prop.MP_METALLIC)
    if name in spec['materials']:
        mel.set_material_usage(m, ue.MaterialUsage.MATUSAGE_SKELETAL_MESH)
    if name in ('Stone', 'Trunk', 'Cliff'):
        mel.set_material_usage(m, ue.MaterialUsage.MATUSAGE_NANITE)
    mel.recompile_material(m)
    return m


def wardrobe(surfaces):
    folder = root + '/Wardrobe'
    variants = {}
    for slot in sorted(cast['FACES'] | cast['DYES'].keys()):
        face = slot in cast['FACES']
        options = range(-2, 3) if face else range(len(cast['DYES'][slot]))
        for index in options:
            label = f'MI_{slot}_{index + 2 if face else index}'
            path = folder + '/' + label
            instance = assets.load_asset(path) if assets.does_asset_exist(path) else tools.create_asset(
                label, folder, ue.MaterialInstanceConstant, ue.MaterialInstanceConstantFactoryNew())
            mel.set_material_instance_parent(instance, surfaces[slot])
            if face:
                ok = mel.set_material_instance_scalar_parameter_value(instance, ue.Name('FaceU'), index / 3.)
            else:
                dye = ue.LinearColor(*cast['DYES'][slot][index], 1.)
                ok = mel.set_material_instance_vector_parameter_value(instance, ue.Name('Dye'), dye)
            if not ok:
                raise RuntimeError('Could not set material parameter for ' + label)
            mel.update_material_instance(instance)
            variants[slot, index] = instance
    return variants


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
    for name in ('Ravine', 'Tread', 'Swing', 'Ward', 'Steel'):
        voice = ingest('Audio/' + name + '.wav', 'Audio/' + name, ue.SoundWave)
        if voice.get_path_name() != f'{root}/Audio/{name}/{name}.{name}':
            raise RuntimeError('Unexpected SoundWave path for ' + name)
        configure(voice, looping=name == 'Ravine')
    models = {}
    for name in ('Officer', 'Guard', 'Scout', 'Captain'):
        folder = 'Dawn/' + name
        model = ingest(name + '.fbx', folder, ue.SkeletalMesh, 'rig')
        takes = [assets.load_asset(p) for p in assets.list_assets(root + '/' + folder)]
        anim = next((t for t in takes if isinstance(t, ue.AnimSequence)), None)
        if not anim:
            raise RuntimeError('Missing animation for ' + name + '. Check the FBX importer and the Output Log.')
        models[name] = model, anim
    surfaces = {}
    for name, (rgb, metal, rough) in spec['materials'].items():
        if name.endswith('Face'):
            surfaces[key(name)] = material(name, None, metal, rough)
            continue
        detail = 'Metal' if metal > .5 else 'Hide' if 'hide' in name else None if name == 'Skin' or name.startswith('Hair') else 'Cotton'
        surfaces[key(name)] = material(name, rgb, metal, rough, detail)
    variants = wardrobe(surfaces)
    scans = {}
    for n in ('Cliff', 'Stone', 'Trunk', 'Grass', 'Fern'):
        scans[n] = ingest(n + '.fbx', n, ue.StaticMesh, 'scan'), material(n, detail=n)
    trail = material('Trail')
    floor = ingest('PassFloor.fbx', 'PassFloor', ue.StaticMesh, 'scan')
    bounds = floor.get_bounding_box()
    if abs(bounds.max.x - 8700) > 5 or abs(bounds.min.x + 4000) > 5:
        raise RuntimeError('PassFloor scale or heading is incorrect. Check the FBX import axes.')
    height = runpy.run_path(str(src.parent / 'Content/Python/pass_surface.py'))['surface']
    def ground(x, y, offset):
        return (x, y, offset + 100 * height(x * .01, -y * .01)[0])
    trees = []
    for n in ('tree_small_02', 'island_tree_01'):
        mesh = ingest(n + '/model.gltf', n, ue.StaticMesh)
        settings = mesh.get_editor_property('nanite_settings')
        configure(settings, enabled=True)
        configure(mesh, nanite_settings=settings)
        trees.append(mesh)
    if not assets.save_directory(root):
        raise RuntimeError("Failed to save imported assets")
    if not levels.new_level(level):
        raise RuntimeError('Cannot create ' + level)
    def unit(name, pos, yaw, squad=0, look=None):
        mesh, track = models[name]
        a = spawn(ue.SkeletalMeshActor, ground(*pos), yaw)
        c = a.get_component_by_class(ue.SkeletalMeshComponent)
        c.set_mobility(ue.ComponentMobility.MOVABLE)
        c.set_skeletal_mesh_asset(mesh)
        c.set_collision_enabled(ue.CollisionEnabled.NO_COLLISION)
        if look:
            face, dye, hair, scale = look
            a.set_actor_scale3d(V(*scale))
        configure(a, tags=[ue.Name(name), ue.Name(track.get_path_name()), ue.Name(str(squad))])
        for i, slot in enumerate(c.get_material_slot_names()):
            tag = key(slot)
            surface = surfaces.get(tag)
            if look and tag in cast['FACES']:
                surface = variants[tag, face]
            elif look and tag in cast['DYES']:
                surface = variants[tag, hair if tag.startswith('hair') else dye]
            if surface:
                c.set_material(i, surface)
            else:
                ue.log_warning('Unmatched material ' + str(slot))
    unit('Officer', (0, 0, 1), 0)
    spawn(ue.PlayerStart, (-365, 0, 138))
    column = runpy.run_path(str(src.parent / 'Content/Python/pass_layout.py'))['column']
    formation = list(column(rng))
    for (role, position, squad), look in zip(formation, cast['costumes'](formation), strict=True):
        unit(role, position, 180, squad, look)
    terrain = landscape(floor, (0,0,0), 0, (1,1,1), trail)
    configure(terrain, tags=[ue.Name('PassFloor')])
    def patch(label, x, y, z, s, yaw=None):
        mesh, surface = scans[label]
        landscape(mesh, ground(x,y,z), uniform(-180,180) if yaw is None else yaw,
                  s if isinstance(s,tuple) else (s,s,s), surface)
    for side in (-1,1):
        for j in range(12):
            patch('Cliff', j*550-870, side*1350, -255, (1.8,1.45,uniform(2.3,4.7)), 90*side+uniform(-18,18))
        for j in range(34):
            h = uniform(2.25,4.5)
            landscape(trees[j%2], ground(j*182-810,side*uniform(760,1250),-35),uniform(-180,180),(h*.8,h*.8,h))
        for j in range(42):
            patch('Stone',uniform(-650,5000),side*uniform(663,910),-18,uniform(.21,.86))
        for j in range(6):
            patch('Trunk',j*895,side*758,21,1.1,uniform(-26,26))
        for j in range(185):
            patch('Fern',uniform(-630,4930),side*uniform(503,840),-3,uniform(.65,2))
            patch('Grass',uniform(-630,4930),side*uniform(352,680),-2,uniform(.4,2.5))
    # Broken silhouettes beyond both ends of the play area.
    for sign, ridge in ((1, 6300), (-1, -2490)):
        for i in range(-6, 7):
            x, y = ridge + uniform(-440,440), i * 295 + uniform(-105,105)
            h = uniform(2.8,5.5)
            landscape(trees[i%2], ground(x,y,-65), uniform(-180,180), (h*.86,h*.86,h))
            if i % 2 == 0:
                patch('Cliff', x+sign*540, y, -155, (2.4,2.1,uniform(2.8,5.4)))
    spawn(ue.SkyAtmosphere, (0,0,0))
    sun = spawn(ue.DirectionalLight, (0,0,1200), 193, -14).get_component_by_class(ue.DirectionalLightComponent)
    sun.set_mobility(ue.ComponentMobility.MOVABLE)
    configure(sun, intensity=42000., atmosphere_sun_light=True, use_temperature=True,
              temperature=4275., contact_shadow_length=.045, light_source_angle=1.22, volumetric_scattering_intensity=1.6)
    sky = spawn(ue.SkyLight, (0,0,700)).get_component_by_class(ue.SkyLightComponent)
    sky.set_mobility(ue.ComponentMobility.MOVABLE)
    configure(sky, real_time_capture=True, intensity=.84)
    fog = spawn(ue.ExponentialHeightFog, (0,0,80)).get_component_by_class(ue.ExponentialHeightFogComponent)
    configure(fog, fog_density=.036, fog_height_falloff=.39, enable_volumetric_fog=True,
              volumetric_fog_distance=7400., volumetric_fog_scattering_distribution=.51)
    runpy.run_path(str(src.parent / "Content/Python/pass_dawn.py"))["dress"]()
    if not levels.save_current_level():
        raise RuntimeError('Could not save ' + level)
    ue.log('FirstLight saved. Press Play in the editor.')


if __name__ == '__main__':
    build()

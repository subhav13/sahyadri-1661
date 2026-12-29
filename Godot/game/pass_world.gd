extends Node3D

const ROLES = ["Guard","Scout","Captain","Officer"]
const CLOTH = preload("res://costume.gdshader")
const EARTH = preload("res://ground.gdshader")
var heights: Array
var dyes: Dictionary
var gear := {}
var packs := {}
var models: Array = []
var contact_mesh := PlaneMesh.new()
var contacts: Array = []
var actors: Array = []
var players: Array = []
var skeletons: Array = []
var clips: Array[int] = []
var blend_left: Array[float] = []
var variants := {}
const INDIGO = ["333d43","263849","36302a","51412e","353c32","393340"]
const BAND = ["913e25","722a1c","895527","875732","712622","56402e"]
const FACE_COLUMN = [0,2,1]
var rng := RandomNumberGenerator.new()

func ground(x: float, y: float) -> float:
    var a := clampf(100 + 4*x, 0, 379.99)
    var b := clampf(64 + 4*y, 0, 127.99)
    var i := floori(a)
    var j := floori(b)
    return lerpf(lerpf(heights[i][j], heights[i+1][j], a-i),
            lerpf(heights[i][j+1], heights[i+1][j+1], a-i), b-j)

func place(x: float, y: float, h: float=0) -> Vector3:
    return Vector3(y,ground(x,y)+h,-x)

func tex(key: String):
    return load("res://art/"+key+".jpg")

func cloth(label: String):
    if gear.has(label): return gear[label]
    var v = dyes[label]
    var rgb = Color(v[0][0],v[0][1],v[0][2]).linear_to_srgb()
    var m
    if "Face" in label or label=="Skin" or "Hair" in label:
        m = StandardMaterial3D.new()
        if "Face" in label:
            m.albedo_texture = tex(label.trim_prefix("Tear")+"_D")
        else:
            m.albedo_color = rgb
        m.cull_mode = BaseMaterial3D.CULL_DISABLED
        m.roughness = v[2]
        m.metallic = v[1]
    else:
        var key := "Metal" if v[1]>.5 else ("Hide" if "hide" in label else "Cotton")
        m = ShaderMaterial.new()
        m.shader = CLOTH
        for field in {"weave":"D","bump":"N","grain":"R"}:
            m.set_shader_parameter(field, tex(key+"_"+{"weave":"D","bump":"N","grain":"R"}[field]))
        m.set_shader_parameter("drape",label in ["Scarlet shawl","Shawl braid"])
        m.set_shader_parameter("dye",rgb)
        m.set_shader_parameter("metallic",v[1])
        m.set_shader_parameter("roughness",v[2])
        m.set_shader_parameter("density",2.75 if key=="Cotton" else 2.0)
        m.set_shader_parameter("gain",{"Metal":2.8,"Hide":5.5,"Cotton":2.1}[key])
    gear[label] = m
    return m

func dress(role: String):
    var scene = load("res://art/"+role+".fbx")
    var obj = scene.instantiate()
    for mesh in obj.find_children("*","MeshInstance3D",true,false):
        for index in mesh.mesh.get_surface_count():
            var label = mesh.mesh.surface_get_material(index).resource_name
            assert(dyes.has(label),"Unknown material")
            var mat = cloth(label)
            mat.resource_name = label
            mesh.mesh.surface_set_material(index,mat)
    models.append(scene)
    obj.free()

func variations(mesh, role: int, index: int):
    # Identity is stable across resets. The three painted heads occupy thirds
    # of the column atlas. Shift both the face and its tear-line by one cell.
    var cloth_id := (index*13+index/7)%INDIGO.size()
    var head_id := (index*5+index/4)%3
    for slot in mesh.mesh.get_surface_count():
        var mat = mesh.mesh.surface_get_material(slot)
        var tag = mat.resource_name
        var face: bool = tag in ["ColumnFace","TearColumnFace"]
        if not face and tag not in ["Indigo quilt","Madder silk","Madder shadow","Hair","Hair | chestnut"]:
            continue
        var key = [tag, role, head_id if face else cloth_id]
        if not variants.has(key):
            var m = mat.duplicate()
            if face:
                m.uv1_offset.x = float(head_id-FACE_COLUMN[role])/3.
            elif "Hair" in tag:
                m.albedo_color = Color(["211712","130f0d","2c241e","47392f","201c19","1b1612"][cloth_id])
            else:
                var dye := Color(INDIGO[cloth_id] if tag=="Indigo quilt" else BAND[cloth_id])
                if tag=="Madder shadow": dye = dye.darkened(.31)
                m.set_shader_parameter("dye",dye)
            variants[key] = m
        mesh.set_surface_override_material(slot, variants[key])

func add_actor(role: int):
    var actor = models[role].instantiate()
    add_child(actor)
    var index := actors.size()
    if index > 0:
        var factor := .955+.087*fmod(index*.75487766,1.)
        actor.scale = Vector3(1.+.055*sin(index*1.31),factor,1.)
    skeletons.append(actor.find_children("*","Skeleton3D",true,false)[0])
    clips.append(-1)
    blend_left.append(0.)
    for mesh in actor.find_children("*","MeshInstance3D",true,false):
        if index>0: variations(mesh,role,index)
        mesh.lod_bias = .4 if role==3 else .14
        mesh.visibility_range_end = 45.
    var player = actor.find_children("*","AnimationPlayer",true,false)[0]
    player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    player.play("Scene")
    var shade := MeshInstance3D.new()
    shade.mesh = contact_mesh
    shade.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
    add_child(shade)
    contacts.append(shade)
    actors.append(actor)
    players.append(player)

func animate(frame: PackedFloat32Array, dt: float):
    for i in actors.size():
        var off := 16+5*i
        var obj: Node3D = actors[i]
        var target := place(frame[off],frame[off+1],.004)
        obj.position = target
        var x := frame[off]
        var y := frame[off+1]
        var shade: MeshInstance3D = contacts[i]
        shade.position = target + Vector3.UP*.016
        shade.rotation.x = ground(x+.5,y) - ground(x-.5,y)
        shade.rotation.z = ground(x,y+.5) - ground(x,y-.5)
        obj.rotation.y = lerp_angle(obj.rotation.y,-frame[off+2],clampf(dt*18.,0,1) if dt>0 else 1.)
        var clip := int(frame[off+3])
        var t := frame[off+4]
        # Interpolate local joint poses at cuts, preserving the keyed
        # contact frames of wind-up and release. No blend on reset.
        if clips[i]!=clip and not (clips[i]==8 and clip==9):
            blend_left[i] = .085 if clip in [2,3,4,5,7,10] else .145
        clips[i] = clip
        if dt==0. or target.distance_squared_to(actors[0].position)>88.:
            blend_left[i] = 0.
        var bones: Skeleton3D = skeletons[i]
        var previous: Array[Transform3D] = []
        if blend_left[i]>dt:
            for bone in bones.get_bone_count(): previous.append(bones.get_bone_pose(bone))
        players[i].seek((clip*24.0+t*23.0)/24.,true)
        if not previous.is_empty():
            var weight := dt/blend_left[i]
            for bone in bones.get_bone_count():
                bones.set_bone_pose(bone,previous[bone].interpolate_with(bones.get_bone_pose(bone),weight))
        blend_left[i] = maxf(0.,blend_left[i]-dt)

func surface(label: String):
    if gear.has(label): return gear[label]
    var m
    if label=="PassFloor":
        m = ShaderMaterial.new()
        m.shader = EARTH
        for pair in [["litter","Trail"],["mud","Mud"]]:
            m.set_shader_parameter(pair[0],tex(pair[1]+"_D"))
            m.set_shader_parameter(pair[0]+"_bump",tex(pair[1]+"_N"))
            m.set_shader_parameter(pair[0]+"_rough",tex(pair[1]+"_R"))
    else:
        m = StandardMaterial3D.new()
        m.albedo_texture = tex(label+"_D")
        m.normal_enabled = true
        m.normal_texture = tex(label+"_N")
        m.roughness = .86
        m.cull_mode = BaseMaterial3D.CULL_DISABLED
        m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
        if label in ["Grass","Fern"]:
            m.albedo_color = Color(.79,.84,.57)
            m.backlight_enabled = true
            m.backlight = Color(.27,.25,.12)
    gear[label] = m
    return m

func scenery(label: String, x: float, y: float, z: float, size: Vector3, yaw: float):
    var tree := "/" in label
    if not packs.has(label):
        packs[label] = load("res://art/"+label+(".gltf" if tree else ".fbx"))
    var obj: Node3D = packs[label].instantiate()
    add_child(obj)
    obj.rotation.y = yaw
    obj.position = place(x,y,z) if label!="PassFloor" else Vector3.ZERO
    obj.scale = size
    for mesh in obj.find_children("*","MeshInstance3D",true,false):
        mesh.lod_bias = .25
        if not tree:
            mesh.material_override = surface(label)
        else:
            for i in mesh.mesh.get_surface_count():
                var m = mesh.mesh.surface_get_material(i)
                if m and "leaves" in m.resource_name:
                    m.transparency = BaseMaterial3D.TRANSPARENCY_DISABLED
                    m.alpha_scissor_threshold = .38
                    m.cull_mode = BaseMaterial3D.CULL_DISABLED
        if label in ["Grass","Cliff","Stone","PassFloor"]: mesh.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

func randf_between(a,b):
    return rng.randf_range(a,b)

func landscape():
    rng.seed = 1661
    scenery("PassFloor",0,0,0,Vector3.ONE,PI*.5)
    var trees = ["tree_small_02/model","island_tree_01/model"]
    for sign in [-1,1]:
        for j in 13:
            var h = randf_between(1.6,3.8)
            scenery("Cliff", j*5.8-11, sign*13., -2.2, Vector3(1.54,h,1.43),sign*PI*.5+randf_between(-.31,.31))
        for j in 19:
            var h = randf_between(1.55,3.4)
            scenery(trees[j%2],j*3.65-9,sign*randf_between(7.25,11.3),-.43,Vector3(h*.8,h,h*.8),randf_between(0,TAU))
        for j in 34:
            scenery("Stone",randf_between(-7,50),sign*randf_between(5.4,8.4),-.17,Vector3.ONE*randf_between(.19,.77),randf_between(0,TAU))
        for j in 6:
            scenery("Trunk",j*9.5-1,sign*7.,.08,Vector3.ONE*1.1,PI*.5+randf_between(-.5,.5))
        for j in 125:
            scenery("Fern",randf_between(-8,52),sign*randf_between(4.9,8.),-.07,Vector3.ONE*randf_between(.62,1.7),randf_between(0,TAU))
            scenery("Grass",randf_between(-8,52),sign*randf_between(3.5,6.),-.02,Vector3.ONE*randf_between(.6,2.),randf_between(0,TAU))
        for j in range(-3,4):
            var d = (59 if sign>0 else -20) + randf_between(-2,2)
            scenery(trees[abs(j)%2],d,j*3.5,-.7,Vector3.ONE*randf_between(1.7,3.1),randf_between(0,TAU))
            scenery("Cliff",d+sign*6,j*6,-2.,Vector3(2.6,3.7,2),randf_between(-.4,.4))

func dawn():
    var sun := DirectionalLight3D.new()
    add_child(sun)
    sun.rotation_degrees = Vector3(-31,122,0)
    sun.light_color = Color("ffdfb7")
    sun.light_energy = 2.16
    sun.shadow_enabled = true
    sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
    sun.directional_shadow_max_distance = 21
    sun.directional_shadow_blend_splits = true
    sun.shadow_bias = .035
    sun.shadow_normal_bias = .75
    var sky := Sky.new()
    var air := ProceduralSkyMaterial.new()
    air.sky_top_color = Color("779ab0")
    air.sky_horizon_color = Color("ffdda7")
    air.ground_horizon_color = air.sky_horizon_color
    air.ground_bottom_color = Color("624934")
    sky.sky_material = air
    var env := Environment.new()
    env.background_mode = Environment.BG_SKY
    env.sky = sky
    env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
    env.ambient_light_color = Color("c8d7df")
    env.ambient_light_energy = .42
    env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
    env.tonemap_exposure = .96
    env.tonemap_white = 4.
    env.fog_enabled = true
    env.fog_light_color = Color("c1b79e")
    env.fog_light_energy = .74
    env.fog_density = .026
    env.fog_sun_scatter = .006
    env.adjustment_enabled = true
    env.adjustment_contrast = 1.09
    env.adjustment_saturation = .87
    var world := WorldEnvironment.new()
    world.environment = env
    add_child(world)

func create(data: Dictionary):
    heights = data.ground
    dyes = data.materials
    var shadow := ShaderMaterial.new()
    shadow.shader = preload("res://contact.gdshader")
    contact_mesh.material = shadow
    contact_mesh.size = Vector2(1.69,1.32)
    dawn()
    landscape()
    for name in ROLES: dress(name)
    add_actor(3)
    for row in data.formation: add_actor(int(row[2]))

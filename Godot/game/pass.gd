extends Node3D

const WORLD = preload("res://pass_world.gd")
const HUD = preload("res://hud.gd")
var foley := preload("res://foley.gd").new()
var title := preload("res://title.gd").new()
var opening := false
var sim = ClassDB.instantiate("PassSession")
var column := PackedFloat32Array()
var world := WORLD.new()
var eye := Camera3D.new()
var hud := HUD.new()
var state := PackedFloat32Array()
var look := 0.
var tilt := .155
var freeze := false
var demo := false
var command := 0
var focus := false
var kick := 0.
var capture := ""
var frame_number := 0
var requested := 0
var count := 0

func _ready():
    var data = JSON.parse_string(FileAccess.get_file_as_string("res://art/pass.json"))
    for row in data.formation: column.append_array(PackedFloat32Array(row))
    for option in OS.get_cmdline_user_args():
        if option=="--demo": demo = true
        if option.begins_with("--record="): capture = option.trim_prefix("--record=")
        if option.begins_with("--frames="): requested = int(option.trim_prefix("--frames="))
    foley.capture = "--events" in OS.get_cmdline_user_args()
    add_child(foley)
    if capture:
        DirAccess.make_dir_recursive_absolute(capture)
        RenderingServer.frame_post_draw.connect(save_frame)
    get_viewport().mesh_lod_threshold = 2.5
    add_child(world)
    world.create(data)
    add_child(eye)
    eye.near = .055
    eye.far = 130
    eye.fov = 46.
    eye.current = true
    var glaze := CanvasLayer.new()
    add_child(glaze)
    var lens := ColorRect.new()
    glaze.add_child(lens)
    lens.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    lens.mouse_filter = Control.MOUSE_FILTER_IGNORE
    var film := ShaderMaterial.new()
    film.shader = preload("res://lens.gdshader")
    lens.material = film
    var overlay := CanvasLayer.new()
    overlay.layer = 2
    add_child(overlay)
    overlay.add_child(hud)
    hud.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    overlay.add_child(title)
    title.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
    title.play.connect(begin)
    title.leave.connect(get_tree().quit)
    begin(demo)
    if not demo and "--play" not in OS.get_cmdline_user_args():
        show_title()
    print("FIRST_LIGHT 113 actors | ",RenderingServer.get_video_adapter_name()," | demo=",demo)

func show_title():
    restart()
    opening = true
    title.visible = true
    title.selection = 0
    title.queue_redraw()
    hud.visible = false
    Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
    eye.fov = 39.
    eye.position = Vector3(-.93,1.56,2.48)
    eye.look_at(Vector3(-.75,1.25,-.23),Vector3.UP)

func begin(watch: bool):
    opening = false
    title.visible = false
    hud.visible = true
    eye.fov = 46.
    demo = watch
    restart()

func restart():
    sim.start(column)
    state = sim.snapshot()
    freeze = false
    count = 0
    focus = false
    look = 0
    tilt = .155
    kick = 0
    command = 0
    Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if demo else Input.MOUSE_MODE_CAPTURED
    present(0.)

func _input(event):
    if opening:
        title.handle(event)
        return
    if event is InputEventKey and event.pressed and not event.echo and event.keycode==KEY_M:
        show_title()
        return
    if event is InputEventKey and event.pressed and not event.echo:
        match event.keycode:
            KEY_ENTER, KEY_R:
                demo = false
                restart()
            KEY_F8:
                demo = true
                restart()
            KEY_ESCAPE, KEY_P:
                freeze = not freeze
                Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if freeze or demo else Input.MOUSE_MODE_CAPTURED
            KEY_SPACE: command = 4
            KEY_F: command = 3
            KEY_Q: command = 2
            KEY_T: focus = true
            KEY_J: command = 1
    if freeze or demo: return
    if event is InputEventMouseMotion:
        if state.size()>0 and state[8]<0: look += event.relative.x*.00275
        tilt = clampf(tilt+event.relative.y*.0026,-.14,.51)
    if event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT:
        command = 1

func _physics_process(_dt):
    if freeze or opening or state.is_empty(): return
    var x = int(Input.is_key_pressed(KEY_W))-int(Input.is_key_pressed(KEY_S))
    var y = int(Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_A))
    var block := Input.is_key_pressed(KEY_K) or Input.is_mouse_button_pressed(MOUSE_BUTTON_RIGHT)
    if not command and not block and (Input.is_key_pressed(KEY_J) or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT)):
        command = 1
    sim.control(x,y,look,block,command,focus,demo)
    var fresh = sim.snapshot()
    foley.drive(state,fresh,count+1)
    if fresh[7]>state[7]: kick = fresh[7]*.014
    state = fresh
    count += 1
    if count%120==0:
        print("STEP ",count," hp=",state[1]," parries=",state[4]," surrendered=",state[5])
    focus = false
    command = 0
    if state[8]>=0 or demo: look = state[0]

func present(dt: float):
    world.animate(state,dt)
    var front := Vector3(sin(look),0,-cos(look))
    var right := Vector3(cos(look),0,sin(look))
    var base := world.place(state[16],state[17],1.34)
    var locked := state[8]>=0.
    var pivot := base + right * (.39 if locked else .68)
    var dir := front*cos(tilt) - Vector3.UP*sin(tilt)
    var arm := 2.94 if locked else 3.57
    if absf(dir.x)>.01:
        arm = clampf((pivot.x+signf(dir.x)*5.14)/dir.x,1.1,arm)
    kick = maxf(kick-dt*.47,0)
    eye.position = pivot - dir * (arm-kick) + Vector3.UP*kick*.28
    eye.look_at(eye.position+dir,Vector3.UP)
    for i in range(1,world.actors.size()):
        var other = world.actors[i]
        var delta = other.position-eye.position
        var depth = delta.dot(front)
        other.visible = not (depth > -0.85 and depth < arm-.52 and absf(delta.dot(right)) < .72)
    eye.fov = lerpf(eye.fov,39.5 if locked else 46.,clampf(dt*7,0,1))
    hud.update_state(state,freeze,demo,eye,world)

func _process(dt):
    if state.is_empty(): return
    if not opening:
        if not freeze: present(dt)
        else: hud.update_state(state,freeze,demo,eye,world)
    if requested>0 and not capture:
        frame_number+=1
        if frame_number>=requested: get_tree().quit()

func save_frame():
    if frame_number>=requested and requested>0: return
    if frame_number<4:
        print("FRAME ",frame_number," ",Time.get_ticks_msec(),"ms | triangles ",RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME))
    var image := get_viewport().get_texture().get_image()
    var err := image.save_png(capture.path_join("%05d.png"%frame_number))
    if err!=OK:
        push_error("Frame write failed")
        get_tree().quit(1)
    frame_number+=1
    if frame_number%20==0 or frame_number==requested:
        print("SAVED ",frame_number," steps=",count," tick=",state[3]," hp=",state[1],
              " parries=",state[4]," surrendered=",state[5])
    if frame_number==requested: get_tree().quit()

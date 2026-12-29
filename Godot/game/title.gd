extends Control
signal play(watch: bool)
signal leave
const INK := Color("111719")
const BONE := Color("f9ebcd")
const GOLD := Color("ecc586")
const RUST := Color("9f3822")
const TYPE = preload("res://type/Cinzel.ttf")
var selection := 0
var mask := GradientTexture2D.new()
var actions := [Rect2(96,416,342,55),Rect2(96,481,342,55),Rect2(96,546,342,55)]

func _ready():
    var gradient := Gradient.new()
    gradient.colors = PackedColorArray([Color(.014,.021,.024,.98),Color(.025,.027,.025,.92),
           Color(.04,.027,.019,.65),Color(.02,.014,.008,0.)])
    gradient.offsets = PackedFloat32Array([0.,.22,.37,.63])
    mask.gradient = gradient
    mask.width = 1024
    mask.height = 2
    mask.fill_from = Vector2.ZERO
    mask.fill_to = Vector2.RIGHT
    mouse_filter = Control.MOUSE_FILTER_IGNORE

func metrics() -> Vector3:
    var factor = minf(size.x/1280.,size.y/720.)
    return Vector3((size.x-1280.*factor)*.5,(size.y-720.*factor)*.5,factor)

func label(point: Vector2, value: String, px: int, shade: Color, display: bool=false):
    draw_string(TYPE if display else ThemeDB.fallback_font,point,value,HORIZONTAL_ALIGNMENT_LEFT,-1,px,shade)

func activate(which: int):
    if which==2: leave.emit()
    else: play.emit(which==1)

func handle(event):
    if event is InputEventKey and event.pressed and not event.echo:
        match event.keycode:
            KEY_UP,KEY_W: selection = posmod(selection-1,3)
            KEY_DOWN,KEY_S: selection = (selection+1)%3
            KEY_ENTER,KEY_SPACE: activate(selection)
            KEY_F8: activate(1)
            KEY_ESCAPE: activate(2)
        queue_redraw()
    elif event is InputEventMouseMotion or event is InputEventMouseButton:
        var t := metrics()
        if t.z<=0.: return
        var at: Vector2 = (event.position-Vector2(t.x,t.y))/t.z
        for i in actions.size():
            if actions[i].has_point(at):
                selection=i
                queue_redraw()
                if event is InputEventMouseButton and event.button_index==MOUSE_BUTTON_LEFT and event.pressed:
                    activate(i)
                break

func _draw():
    if size.x<100: return
    var t := metrics()
    draw_texture_rect(mask,Rect2(Vector2.ZERO,size),false)
    draw_set_transform(Vector2(t.x,t.y),0.,Vector2.ONE*t.z)
    draw_line(Vector2(98,95),Vector2(135,95),GOLD,2.,true)
    label(Vector2(152,100),"U M B E R K H I N D     /     D A W N",13,GOLD)
    label(Vector2(91,211),"Sahyadri",83,BONE,true)
    label(Vector2(100,274),"1 6 6 1",46,GOLD,true)
    draw_line(Vector2(258,257),Vector2(445,257),Color(GOLD,.64),1.,true)
    label(Vector2(99,337),"Hold the pass for ninety seconds.",20,BONE)
    label(Vector2(99,368),"Break a captain’s guard to turn his men.",18,Color("cebfa6"))
    var names = ["Enter the pass","Watch the fight","Quit"]
    var keys = ["ENTER","F8","ESC"]
    for i in actions.size():
        var r: Rect2 = actions[i]
        if i==selection:
            draw_rect(r,RUST)
            draw_rect(Rect2(r.position,Vector2(3,r.size.y)),GOLD)
        else:
            draw_rect(r,Color(INK,.31))
            draw_line(r.end-Vector2(r.size.x,0),r.end,Color(GOLD,.22),1.)
        label(r.position+Vector2(21,35),names[i],18,BONE)
        label(r.position+Vector2(275,33),keys[i],12,GOLD)
    label(Vector2(97,667),"WASD   Move      J   Cut      K   Guard      Q   Shove      P   Pause",13,Color("c4b59c"))

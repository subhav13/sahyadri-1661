extends Node

const VOICES = ["tread","swing","ward","steel"]
var players := []
var sounds := {}
var next := 0
var capture := false
var muted := false
var stride := 0.
var interval := 0

func _ready():
    muted = DisplayServer.get_name()=="headless" or "--silent" in OS.get_cmdline_user_args()
    if muted: return
    var background := AudioStreamPlayer.new()
    var breeze = load("res://sound/ravine.ogg")
    breeze.loop = true
    background.stream = breeze
    background.volume_db = -6.
    add_child(background)
    background.play()
    for key in VOICES: sounds[key] = load("res://sound/"+key+".wav")
    for i in 12:
        var fx := AudioStreamPlayer.new()
        add_child(fx)
        players.append(fx)

func sound(id: String, db: float, tone: float, step: int):
    if capture: print("EVENT ",step," ",id," ",db," ",tone)
    if muted: return
    var player = players[next]
    next = (next+1)%players.size()
    player.stream = sounds[id]
    player.pitch_scale = tone
    player.volume_db = db
    player.play()

func drive(a: PackedFloat32Array, b: PackedFloat32Array, step: int):
    if a[9]>0 or a[7]>0: return
    if step==1:
        interval = 0
        stride = 0.
    var pitch := 1.+.078*sin(float(step)*2.37)
    stride += Vector2(b[16]-a[16],b[17]-a[17]).length()
    if stride>.93:
        sound("tread",-4.,pitch,step)
        stride = fmod(stride,.93)
    if b[19]!=a[19] and int(b[19]) in [2,3,4,5,7]:
        sound("swing",-12.,pitch*(.8 if b[19]==4 else 1.),step)
    if b[7]>0:
        if int(b[6]) in [1,3,4,5]:
            sound("steel",-6.,pitch,step)
        sound("ward",-3. if b[6]==2 else -7.,.9*pitch,step)
    # The nearest moving rank in the formation, mixed below the officer.
    if step>=interval and b[5]<112:
        var closest := 1e5
        for i in range(21,b.size(),5):
            if b[i+3]!=1: continue
            closest = minf(closest,Vector2(b[i]-b[16],b[i+1]-b[17]).length())
        if closest<10.:
            sound("tread",-12.-closest,1.08*pitch,step)
        interval = step+6+int(6.*abs(sin(step*.372)))


func _exit_tree():
    for child in get_children():
        child.stop()
        child.stream = null

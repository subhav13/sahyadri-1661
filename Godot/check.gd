extends SceneTree

# Exercise the actual game scene with synthetic key events, then run the complete
# repeatable 30-second input sequence and check the live actor transforms.
var game
var failed := false

func _initialize():
    call_deferred("test")

func check(ok: bool, label: String):
    if not ok:
        failed = true
        push_error("FAILED "+label)
    else:
        print("PASS ",label)

func press(key):
    var event := InputEventKey.new()
    event.keycode = key
    event.pressed = true
    game._input(event)

func held(key, is_down: bool):
    var input := InputEventKey.new()
    input.keycode = key
    input.physical_keycode = key
    input.pressed = is_down
    Input.parse_input_event(input)
    Input.flush_buffered_events()

func ticks(n: int):
    for i in n:
        game._physics_process(1./60.)

func test():
    game = load("res://pass.tscn").instantiate()
    root.add_child(game)
    game.set_process(false)
    game.set_physics_process(false)
    check(game.state.size()==581 and game.world.actors.size()==113,"112 opponents and playable officer")
    check(game.world.skeletons.all(func(s): return s.get_bone_count()>=21),"skeletal imports")
    check(game.world.players.all(func(p): return p.get_animation("Scene").length>17.95),"complete animation tracks")
    check(game.world.variants.size()>=24,"independent material choices")
    ticks(20)
    check(game.opening and game.state[3]==0,"opening holds combat")
    press(KEY_ENTER)
    check(not game.opening and not game.demo,"enter the pass")
    press(KEY_P)
    ticks(20)
    check(game.state[3]==0,"pause holds combat")
    press(KEY_P)
    press(KEY_T)
    ticks(1)
    check(game.state[8]==0,"lock on front soldier")
    press(KEY_Q)
    ticks(11)
    check(game.state[6]==2 and game.state[2]<100,"shove opens shield and spends stamina")
    press(KEY_R)
    check(game.state[1]==100 and game.state[3]==0 and game.state[8]<0,"restart clears combat and lock")
    press(KEY_SPACE)
    ticks(21)
    check(absf(game.state[17]-4.)<.001,"dodge travels four metres")
    press(KEY_ENTER)
    press(KEY_J)
    ticks(1)
    check(game.state[19]==2,"manual cut")
    press(KEY_R)
    press(KEY_F)
    ticks(1)
    check(game.state[19]==4,"manual sweep")
    press(KEY_ENTER)
    held(KEY_W,true)
    ticks(12)
    held(KEY_W,false)
    check(game.state[16]>.75 and game.state[16]<.83,"W advances the officer")
    for i in 150:
        if game.state[10]>=0 and game.state[11]<=6: break
        ticks(1)
    held(KEY_K,true)
    ticks(7)
    held(KEY_K,false)
    check(game.state[4]==1 and game.state[1]==100,"guard key parries the first attack")
    press(KEY_J)
    ticks(25)
    check(game.state[5]>0,"manual counter secures the first surrender")
    press(KEY_M)
    ticks(8)
    check(game.opening and game.state[3]==0,"return to menu")
    press(KEY_F8)
    var signature := []
    for i in 600:
        ticks(3)
        if i%5==0:
            game.present(1./12.)
            for actor in game.world.actors:
                if not actor.transform.is_finite():
                    failed = true
                    push_error("Non-finite actor transform")
        if i%100==99:
            signature.append([game.state[3],game.state[1],game.state[4],game.state[5]])
    print("5 second checkpoints [tick, health, parries, surrenders] ",signature)
    check(game.state[15]==1800 and game.state[4]>0 and game.state[5]>0 and game.state[1]>0,
        "30-second pilot with normal health and damage")
    press(KEY_ENTER)
    check(not game.demo and not game.freeze and game.state[3]==0,"resume manual play")
    game.free()
    quit(1 if failed else 0)

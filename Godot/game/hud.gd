extends Control
var state: PackedFloat32Array
var paused := false
var automated := false
var danger := Vector2.ZERO
var gold := Color("e7ba70")
var bone := Color("f6edda")
var ink := Color(.025,.018,.012,.76)

func update_state(frame,stopped,demo,eye,world):
    state = frame
    paused = stopped
    automated = demo
    if state[10]>=0:
        var i = 21+int(state[10])*5
        var p = world.place(state[i],state[i+1],2.12)
        danger = eye.unproject_position(p)
        if eye.is_position_behind(p):
            danger = Vector2(size.x*.5,size.y*.84)
    queue_redraw()

func caption(pos: Vector2, text: String, px: int, color: Color=Color.WHITE, center: bool=false):
    var f := ThemeDB.fallback_font
    if center: pos.x -= f.get_string_size(text,HORIZONTAL_ALIGNMENT_LEFT,-1,px).x*.5
    draw_string_outline(f,pos,text,HORIZONTAL_ALIGNMENT_LEFT,-1,px,3,ink)
    draw_string(f,pos,text,HORIZONTAL_ALIGNMENT_LEFT,-1,px,color)

func _draw():
    if state.is_empty() or size.x<100: return
    var s := size.x/1050.
    var center := size*.5
    if paused or state[9]>0:
        draw_rect(Rect2(Vector2.ZERO,size),ink)
        var title := "PAUSED" if paused else ("THE PASS IS HELD" if state[1]>0 else "THE LINE BROKE")
        caption(center-Vector2(0,44*s),title,int(32*s),bone,true)
        caption(center,"%d surrendered      /      %d parries"%[state[5],state[4]],int(17*s),gold,true)
        caption(center+Vector2(0,43*s),"P   Resume      R   Restart      M   Menu      F8   Watch" if paused else "ENTER   Fight again      M   Menu",int(15*s),bone,true)
        return
    var origin := Vector2(size.x*.048,size.y*.9)
    var span := 162.*s
    draw_rect(Rect2(origin-Vector2(3,3)*s,Vector2(168,17)*s),ink)
    draw_rect(Rect2(origin,Vector2(span*state[1]*.01,6*s)),Color("c95331"))
    draw_rect(Rect2(origin+Vector2(0,8*s),Vector2(span*state[2]*.01,3*s)),gold)
    caption(origin-Vector2(0,10*s),"HOLD THE PASS     %02d"%ceili((5400-state[3])/60.),int(13*s),bone)
    caption(Vector2(size.x*.859,size.y*.925),"%03d   /   112"%state[5],int(17*s),bone)
    if state[10]>=0:
        var p = danger.clamp(Vector2(45,32)*s,size-Vector2(45,65)*s)
        draw_rect(Rect2(p-Vector2(20,2)*s,Vector2(40,4)*s),ink)
        draw_rect(Rect2(p-Vector2(19,1)*s,Vector2(38.*state[11]/state[12],2)*s),bone if state[11]<=11 else gold)
    var msg = ["","Q    BREAK GUARD","GUARD OPEN","PARRY    /    COUNTER NOW","BLOCK","COUNTER","","","CAPTAIN YIELDS"][int(state[6])]
    if msg: caption(Vector2(center.x,size.y*.85),msg,int(14*s),gold,true)
    if not automated and state[3]<335:
        caption(Vector2(center.x,size.y*.977),"WASD   Move     J   Cut     K   Guard     Q   Shove     F   Sweep     SPACE   Roll     T   Focus",int(12*s),bone,true)

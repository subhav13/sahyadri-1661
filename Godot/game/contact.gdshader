shader_type spatial;
render_mode unshaded,blend_mix,depth_draw_never,cull_disabled;
void fragment(){
    float d = length((UV-vec2(.5))*2.);
    ALBEDO = vec3(.022,.012,.006);
    ALPHA = pow(max(0.,1.-d*d),3.)*.54;
}

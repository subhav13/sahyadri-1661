shader_type canvas_item;
uniform sampler2D screen : hint_screen_texture,repeat_disable,filter_linear;
void fragment(){
    vec2 uv = SCREEN_UV;
    vec2 du = SCREEN_PIXEL_SIZE * vec2(.82,0.);
    vec2 dv = SCREEN_PIXEL_SIZE * vec2(0.,.82);
    vec3 c = texture(screen,uv).rgb;
    vec3 n = texture(screen,uv-du).rgb + texture(screen,uv+du).rgb;
    vec3 v = texture(screen,uv-dv).rgb + texture(screen,uv+dv).rgb;
    vec3 soft = (n+v+c*3.)/7.;
    float edge = length(c-soft);
    c = mix(c,soft,smoothstep(.06,.32,edge)*.73);
    float luma = dot(c, vec3(.2126,.7152,.0722));
    c = mix(vec3(luma), c, .96);
    c = max(vec3(.0), c-.02) * 1.045;
    c *= mix(vec3(.87,.974,1.025),vec3(1.075,1.,.864),smoothstep(.2,.8,luma));
    vec2 r = (uv-vec2(.5,.455))*vec2(1.17,1.);
    c *= 1.-.41*smoothstep(.10,.65,dot(r,r));
    COLOR = vec4(c,1.);
}

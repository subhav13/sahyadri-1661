shader_type spatial;
uniform sampler2D litter : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D mud : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D litter_bump : hint_normal,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D mud_bump : hint_normal,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D litter_rough : filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D mud_rough : filter_linear_mipmap_anisotropic,repeat_enable;

void fragment() {
    vec2 b = mat2(vec2(0.79,0.61),vec2(-0.61,0.79))*UV*1.38;
    vec3 earth = texture(mud,b).rgb;
    vec3 leaves = texture(litter,UV).rgb;
    float patch = texture(mud_rough, UV * 0.23).r;
    float tread = smoothstep(.07, .88, COLOR.r + 0.32*(earth.r-leaves.g)+.32*(patch-.5));
    float damp = clamp(COLOR.g+.32*(patch-.5),0.,1.);
    ALBEDO = mix(leaves, earth, tread) * (1.1 - damp*.61);
    NORMAL_MAP = mix(texture(litter_bump,UV).rgb,texture(mud_bump,b).rgb,tread);
    NORMAL_MAP_DEPTH = 1.08;
    ROUGHNESS = clamp(mix(texture(litter_rough,UV).r,texture(mud_rough,b).r,tread)-.35*damp,.26,.96);
}

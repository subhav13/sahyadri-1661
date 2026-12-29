shader_type spatial;
render_mode cull_disabled;
uniform vec3 dye : source_color;
uniform sampler2D weave : source_color,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D bump : hint_normal,filter_linear_mipmap_anisotropic,repeat_enable;
uniform sampler2D grain : filter_linear_mipmap_anisotropic,repeat_enable;
uniform float roughness;
uniform float metallic;
uniform float density;
uniform float gain;
uniform bool drape = false;
void vertex() {
    if (drape) {
        // The source FBX is centimetre-scaled and Z-up. Fix the collar and
        // let the free edge trail the body, including its stitched braid.
        float span = length((MODEL_MATRIX*vec4(VERTEX,0.)).xz);
        float w = smoothstep(.18,.78,span);
        float phase = 4.25*TIME-9.*span + .74*MODEL_MATRIX[3].x;
        VERTEX.z -= .001*w*(1.4+.54*sin(phase));
        VERTEX.x += .00055*w*sin(phase*.76);
        VERTEX.y += .00032*w*cos(phase);
    }
}
void fragment() {
    vec2 p = UV*density;
    float n = texture(weave,p).r*gain;
    float r = texture(grain,p).r;
    vec3 tint = dye*clamp(.68+.32*n,.63,1.48);
    ALBEDO = tint * mix(.79,.91,metallic);
    METALLIC = metallic;
    ROUGHNESS = clamp(mix(roughness,r, .26),.12,.92);
    NORMAL_MAP = texture(bump,p).rgb;
    NORMAL_MAP_DEPTH = mix(.68,.32,metallic);
    RIM = (1.-metallic)*.15;
    RIM_TINT = .64;
}

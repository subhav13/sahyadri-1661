import * as T from "three";
const loader = new T.TextureLoader();
export function surface(name: string, scale = 1) {
  const map = loader.load(
    (
      {
        Trail: "./Trail.webp",
        officer: "./officer.webp",
        column: "./column.webp",
        loom: "./loom.webp",
        steel: "./steel.webp",
        leather: "./rawhide.webp",
        TrailN: "./TrailN.webp",
        spruit_sunrise: "./spruit_sunrise.webp",
        bark_brown_02: "./bark_brown_02.webp",
        fabric_pattern_07: "./fabric_pattern_07.webp",
        metal_plate: "./metal_plate.webp",
        forest_ground_04: "./forest_ground_04.webp",
        brown_mud_03: "./brown_mud_03.webp",
        rocky_terrain_02: "./rocky_terrain_02.webp",
      } as Record<string, string>
    )[name],
  );
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(scale, scale);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 1;
  return map;
}
export const mist = `
vec3 haze(vec3 color,vec3 pt){
 vec3 ray=pt-cameraPosition;
 float len=length(ray);
 float sun=max(0.,dot(normalize(ray),normalize(vec3(.115,.145,-1.))));
 float fog=1.-exp(-max(0.,len-3.)*(.018+.013*exp(-max(0.,pt.y)*.43)));
 vec3 air=mix(vec3(.083,.124,.161),vec3(.57,.352,.191),pow(sun,7.));
 float lowMist=exp(-max(0.,pt.y)*.9)*smoothstep(8.,34.,len);
 fog+=lowMist*.14*(1.-fog);
 return mix(color,air,fog)+vec3(1.,.49,.14)*pow(sun,96.)*fog*.65;
}`;
export function atmosphere(m: T.Material) {
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      "varying vec3 worldP;\n" +
      s.vertexShader.replace(
        "#include <project_vertex>",
        `
 vec4 wpos=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 wpos=instanceMatrix*wpos;
 #endif
 worldP=(modelMatrix*wpos).xyz;
 #include <project_vertex>`,
      );
    s.fragmentShader =
      "varying vec3 worldP;\n" +
      mist +
      "\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `outgoingLight=haze(outgoingLight,worldP);
 #include <opaque_fragment>`,
      );
  };
}

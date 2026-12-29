import { stream } from "./stream";
import { banks } from "./banks";
import { valley } from "./valley";
import * as T from "three";
import { atmosphere, surface } from "./light";
import { cos, sin, pi, tau, max } from "./config";
import type { Game } from "./game";
let seed = 31;
function rand() {
  return (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function paint(kind: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  {
    const grad = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.46, "#ffffff88");
    grad.addColorStop(1, "#ffffff00");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function world(scene: T.Scene, g: Game, low = false, mirror = false) {
  const sky = surface("spruit_sunrise");
  sky.mapping = T.EquirectangularReflectionMapping;
  if (!low) scene.environment = sky;
  scene.environmentIntensity = 0.36;
  scene.background = new T.Color(0xffd891);
  const dome = new T.Mesh(
    new T.SphereGeometry(185, 40, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: sky } },
      vertexShader: `
 varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 varying vec3 p;uniform sampler2D sky;void main(){vec3 v=normalize(p);float sun=length(v-normalize(vec3(.115,.145,-1.)));
 vec3 base=mix(vec3(1.,.52,.21),vec3(.1,.23,.34),smoothstep(.05,.61,v.y));
 base+=.22*texture2D(sky,vec2(.25+v.x*.3,.5+v.y*.46)).rgb;
 base+=vec3(1.,.57,.19)*(.23/(sun+.002)+2.*(1.-smoothstep(.026,.029,sun)));
 gl_FragColor=vec4(base,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  dome.renderOrder = -10;
  scene.add(dome);
  const hemi = new T.HemisphereLight(0xbfd1ed, 0xb4885e, 1.32),
    light = new T.DirectionalLight(0xffba63, 3.3);
  light.position.set(8, 14, -29);
  light.castShadow = !low;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.036;
  light.shadow.radius = 3.5;
  light.shadow.intensity = 0.77;
  Object.assign(light.shadow.camera, {
    left: -22,
    right: 22,
    top: 22,
    bottom: -22,
    near: 0.05,
    far: 90,
  });
  light.shadow.camera.updateProjectionMatrix();
  scene.add(hemi, light, light.target);
  function mat(c: number, map?: T.Texture, cut = false) {
    let m = new T.MeshStandardMaterial({
      color: c,
      map: map || null,
      side: cut ? T.DoubleSide : T.FrontSide,
      alphaTest: cut ? 0.48 : 0,
      roughness: 0.89,
    });
    atmosphere(m);
    return m;
  }
  const rock = mat(0x786858, surface("rocky_terrain_02", 2)),
    bark = mat(0x775339, surface("bark_brown_02", 3)),
    soil = mat(0xf8dcaf, surface("forest_ground_04", 4.1)),
    floor = mat(0xb79369, surface("forest_ground_04", 20));
  soil.map!.repeat.y = 65;
  soil.map!.anisotropy = low ? 2 : 8;
  const sand = surface("Trail");
  const canopy = new T.TextureLoader().load("./tree1.webp");
  canopy.wrapS = canopy.wrapT = T.RepeatWrapping;
  const track = surface("brown_mud_03");
  const fogGround = soil.onBeforeCompile.bind(soil);
  soil.customProgramCacheKey = () => "forest-floor";
  soil.onBeforeCompile = (shader, renderer) => {
    fogGround(shader, renderer);
    shader.uniforms.canopy = { value: canopy };
    shader.uniforms.sand = { value: sand };
    shader.uniforms.track = { value: track };
    shader.fragmentShader =
      "uniform sampler2D sand,track,canopy;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
      #include <map_fragment>
      vec2 proj=vec2(worldP.x-.23*worldP.z,worldP.z*.46)*.125;
      float cover=texture2D(canopy,proj,2.8).a;
      cover+=texture2D(canopy,vec2(-proj.x+.35,proj.y*.74+.26),3.).a;
      float canopyShade=clamp(cover*.67,0.,1.);
      vec3 dirt=texture2D(sand,worldP.xz*.38).rgb;
      vec3 rut=texture2D(track,worldP.zx*.32).rgb;
      float drainage=abs(worldP.z+44.+worldP.x*.18);
      float damp=(1.-smoothstep(2.6,5.1,drainage+rut.r*2.+dirt.b));
      float path=abs(worldP.x+.74*sin(worldP.z*.26)+.36*sin(worldP.z*.78)+1.1*(dirt.g-.19));
      float bands=abs(path-1.22);
      float eroded=smoothstep(.08,.55,bands);
      diffuseColor.rgb=mix(rut*vec3(1.05,.81,.63), diffuseColor.rgb,.3+eroded*.66);
      float verge=smoothstep(2.3,5.8,path+rut.r);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.76,.54),verge);
      diffuseColor.rgb*=mix(vec3(1.08,.99,.89),vec3(.4,.53,.69),canopyShade);
      diffuseColor.rgb*= (.69+.69*smoothstep(.02,.19,dirt.r))*(1.-.37*damp);
      diffuseColor.rgb*=.81+.4*smoothstep(.028,.2,texture2D(track,worldP.xz*.06).r);
    `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.84+.24*(dirt.g-.12)-damp*.52-.12*(1.-eroded),.21,.98);
      `,
        );
  };
  if (!low) {
    soil.normalMap = surface("TrailN", 5);
    soil.normalMap.colorSpace = T.NoColorSpace;
    soil.normalMap.repeat.y = 81;
    soil.normalScale.set(0.65, 0.65);
  }
  floor.map!.repeat.y = 64;
  function mesh(
    geo: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    let o = new T.Mesh(geo, m);
    o.position.set(x, y, -z);
    scene.add(o);
    o.receiveShadow = true;
    return o;
  }
  function ground(w: number, l: number, m: T.Material, y: number, z: number) {
    let o = mesh(new T.PlaneGeometry(w, l), m, 0, y, z);
    o.rotation.x = -pi / 2;
    return o;
  }

  const road = ground(15, 242, soil, -0.01, 96);
  road.geometry = new T.PlaneGeometry(15, 242, 16, 160);
  let pos = road.geometry.attributes.position;
  for (let j = 0; j < pos.count; j++)
    pos.setZ(
      j,
      0.009 +
        rand() * 0.013 -
        Math.pow(Math.abs(pos.getX(j)) / 7.5, 3) * (0.032 + rand() * 0.06),
    );
  road.geometry.computeVertexNormals();
  const riverRocks: number[][] = [];
  const water = stream(mirror);
  const pool = water.pool;
  pool.position.set(0, 0.062, -44);
  pool.rotation.x = -pi / 2;
  scene.add(pool);
  pool.rotation.z = 0.18;
  for (let j = 0; j < 160; j++) {
    let x = sin(j * 12.56 + j) * 14;
    let r = 0.08 + (j % 9) * 0.03;
    blockRiver(
      x,
      44 + x * 0.18 + (j % 2 ? 1 : -1) * ((j % 13) * 0.1 + 2.44),
      r,
    );
  }
  function blockRiver(x: number, z: number, r: number) {
    riverRocks.push([x, z, r]);
  }
  const margin = banks(scene, low);
  batchLeaves();
  function batchLeaves() {
    const leaf = new T.BufferGeometry();
    leaf.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        [
          0, -0.089, 0, 0.034, -0.02, 0.009, 0.031, 0.046, 0.014, 0, 0.1, 0.024,
          -0.031, 0.031, 0.013, -0.025, -0.05, 0.01,
        ],
        3,
      ),
    );
    leaf.setIndex([0, 1, 5, 5, 1, 2, 5, 2, 4, 4, 2, 3]);
    leaf.computeVertexNormals();
    const gg = new T.InstancedMesh(
      leaf,
      new T.MeshLambertMaterial({ color: 0xb77030, side: 2 }),
      3900,
    );
    let tmp = new T.Object3D();
    for (let j = 0; j < gg.count; j++) {
      let x = (rand() - 0.5) * 20;
      tmp.position.set(x, 0.026 + rand() * 0.02, 12 - rand() * 192);
      tmp.rotation.set(-pi / 2, rand() * tau, 0.15, "YXZ");
      tmp.scale.setScalar(0.28 + rand() * 0.58);
      tmp.updateMatrix();
      gg.setMatrixAt(j, tmp.matrix);
      gg.setColorAt(j, new T.Color().setScalar(rand() * 0.93 + 0.08));
    }
    scene.add(gg);
    return gg;
  }
  const glow = paint("soft");
  const sectors: { mesh: T.InstancedMesh; z: number; range: number }[] = [];
  function batch(geo: T.BufferGeometry, m: T.Material, limit: number) {
    const chunks = new Map<number, T.InstancedMesh>(),
      o = new T.Object3D();
    const make = (z: number) => {
      const group = new T.InstancedMesh(geo, m, limit);
      if (low && m instanceof T.MeshStandardMaterial) {
        const material = new T.MeshLambertMaterial({
          color: m.color,
          map: m.map,
          alphaTest: m.alphaTest,
          side: m.side,
        });
        atmosphere(material);
        group.material = material as any;
      }
      group.renderOrder = 0;
      group.count = 0;
      scene.add(group);
      group.receiveShadow = true;
      sectors.push({
        mesh: group,
        z: z * 24 + 12,
        range: 55,
      });
      chunks.set(z, group);
      return group;
    };
    return (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      rx = 0,
      ry = 0,
      rz = 0,
      c = 1,
    ) => {
      const group = chunks.get(Math.floor(z / 24)) || make(Math.floor(z / 24));
      o.position.set(x, y, -z);
      o.scale.set(w, h, d);
      o.rotation.set(rx, ry, rz);
      o.updateMatrix();
      group.setMatrixAt(group.count, o.matrix);
      group.setColorAt(group.count++, new T.Color(c, c, c));
    };
  }
  const stone = new T.DodecahedronGeometry(1, low ? 0 : 1);
  pos = stone.attributes.position;
  for (let j = 0; j < pos.count; j++) {
    let x = pos.getX(j),
      z = pos.getZ(j);
    pos.setY(j, pos.getY(j) * (1 + 0.13 * sin(6 * x) * cos(5 * z)));
  }
  stone.computeVertexNormals();
  const block = batch(stone, rock, 1700),
    trunk = batch(new T.CylinderGeometry(0.57, 1, 1, 8), bark, 1600),
    scans = valley(scene, low, rand);
  for (let [x, z, r] of riverRocks)
    block(x, 0, z, r * 1.26, r * 0.6, r, 0.12, x);
  const shade = new T.MeshBasicMaterial({
    map: glow,
    color: 0x120e18,
    transparent: true,
    opacity: low ? 0.47 : 0.37,
    depthWrite: false,
  });
  // Canopy shade follows the soil in world space, so it cannot slice through the trail.
  // Match the gradient used by the ambush runners.
  const slopes = ground(46, 246, floor, -0.022, 96);
  slopes.geometry = new T.PlaneGeometry(46, 246, 92, 125);
  const bank = slopes.geometry.attributes.position;
  for (let i = 0; i < bank.count; i++) {
    const height = max(0, Math.abs(bank.getX(i)) - 11) * 0.5;
    bank.setZ(
      i,
      height +
        Math.min(1, height) * 0.068 * sin(bank.getY(i) * 1.17 + bank.getX(i)),
    );
  }
  slopes.geometry.computeVertexNormals();
  for (let j = 0; j < 660; j++) {
    let s = rand() ** 4 * 0.19 + 0.022;
    block(
      (rand() - 0.5) * 21,
      0.006,
      rand() * 200 - 9,
      s,
      s * 0.46,
      s * 0.96,
      0.2,
      rand() * tau,
      0.1,
      rand() + 0.58,
    );
  }
  for (let j = 0; j < 6; j++)
    block(-2.2, j * 0.22, -2, 1.1 - j * 0.15, 0.23, 0.9 - j * 0.115, 0.07, j);
  for (let i = 0; i < 3; i++)
    trunk(7 + i * 1.4, 0.39, 80 + i * 1.6, 0.37, 8, 0.43, 0.05, i * 0.57, 1.53);
  block(-9, 0.31, 126, 4, 1.02, 5);
  const cap = mesh(
    new T.CylinderGeometry(1.22, 1.58, 0.64, 9),
    mat(0x867667, surface("rocky_terrain_02", 1)),
    0,
    2.1,
    0,
  );
  cap.scale.z = 0.88;
  const ledge = mesh(stone, rock, 0, 0.1, 0);
  for (let j = 0; j < 9; j++) {
    const crag = new T.IcosahedronGeometry(1, 6),
      verts = crag.attributes.position;
    for (let i = 0; i < verts.count; i++) {
      const x = verts.getX(i),
        z = verts.getZ(i);
      verts.setY(
        i,
        verts.getY(i) *
          (1 + 0.05 * sin(23 * x + j) + 0.08 * cos(13 * z - 2 * x)),
      );
    }
    crag.computeVertexNormals();
    const ridge = mesh(crag, rock, (j - 4) * 8, 0, 75 + 8 * sin(j));
    ridge.scale.set(12, 7 + 4 * cos(j * 1.1), 7);
    ridge.userData.horizon = true;
  }
  ledge.scale.set(3.1, 2.36, 2.8);
  const shadeMesh = new T.InstancedMesh(new T.PlaneGeometry(), shade, 840),
    o = new T.Object3D();
  shadeMesh.userData.live = true;
  shadeMesh.frustumCulled = false;
  scene.add(shadeMesh);
  const rays = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.066,
      blending: T.AdditiveBlending,
      depthWrite: false,
      map: glow,
      color: 0xffd68b,
      side: 2,
    }),
    130,
  );
  for (let j = 0; j < 105; j++) {
    let x = rand() * 34 - 17;
    rays(
      x,
      6,
      rand() * 198,
      rand() * 2 + 0.25,
      22,
      1,
      0,
      0,
      -0.34 + sin(j) * 0.055,
    );
  }
  let flecks = new Float32Array(3000);
  for (let j = 0; j < flecks.length; j += 3) {
    flecks[j] = rand() * 32 - 16;
    flecks[j + 1] = rand() ** 2 * 9;
    flecks[j + 2] = rand() * 64 - 32;
  }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(flecks, 3));
  const dust = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 0.029,
      color: 0xffca67,
      map: glow,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  dust.userData.live = true;
  scene.add(dust);
  const flags = Array.from({ length: 5 }, (_, i) => {
    const s = new T.Group(),
      pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.042, 4.15, 8), bark),
      cloth = new T.Mesh(
        new T.PlaneGeometry(1.31, 0.81, 28, 10),
        new T.MeshStandardMaterial({
          map: i === 4 ? null : surface("loom", 3),
          color: i === 4 ? 0xffffff : 0xc02817,
          emissive: i === 4 ? 0xccccbb : 0x4e0d05,
          side: 2,
        }),
      );
    pole.position.y = 2.07;
    cloth.position.set(0.65, 3.64, 0);
    s.add(pole, cloth);
    scene.add(s);
    return { s, cloth };
  });
  return (cam: T.Camera, t: number) => {
    for (let { mesh, z, range } of sectors)
      mesh.visible = Math.abs(z + cam.position.z) < range;
    water.time.value = t;
    scans(-cam.position.z);
    margin(-cam.position.z, t);
    light.position.set(g.h.x + 8, 14, -g.h.z - 29);
    light.target.position.set(g.h.x, 0, -g.h.z);
    dome.position.copy(cam.position);
    dust.position.set(sin(t * 0.62), sin(t) * 0.42, -g.h.z + 2 * cos(t * 0.3));
    ledge.visible = cap.visible = g.stage === 0;
    cap.position.y = g.h.y - 0.29;
    for (const o of scene.children)
      if (o.userData.horizon) o.visible = g.h.z < 22;

    ledge.scale.y = max(0.001, g.h.y - 0.29);
    let n = 0;
    for (let b of [g.h, ...g.units, ...g.allies]) {
      if ((b.hp <= 0 && b.t < 0) || Math.abs(b.z - g.h.z) > 31) continue;
      if (b.y > 0.2 && b !== g.h) continue;
      // Tight contact under the boots, with a softer sun projection on Low.
      o.position.set(b.x, b.y + 0.078, -b.z);
      o.scale.set(1.18, 0.85, 1);
      o.rotation.set(-pi / 2, 0, 0, "YXZ");
      o.updateMatrix();
      shadeMesh.setMatrixAt(n++, o.matrix);
      o.position.set(b.x - 0.23, b.y + 0.074, -b.z + 0.79);
      o.scale.set(1.06, low ? 3.48 : 2.42, 1);
      o.rotation.set(-pi / 2, -0.27, 0, "YXZ");
      o.updateMatrix();
      shadeMesh.setMatrixAt(n++, o.matrix);
    }
    shadeMesh.count = n;
    shadeMesh.instanceMatrix.needsUpdate = true;
    flags.forEach(({ s, cloth }, i) => {
      const b =
        i === 4 ? g.boss : g.units.find((b) => b.kind === 3 && b.spawn === i);
      s.visible = !!b && (i !== 4 || g.status === "win");
      if (!b) return;
      s.scale.setScalar(i === 4 ? 0.79 : 1);
      s.position.set(
        b.x + (i === 4 ? 0.86 : 0),
        i === 4 ? Math.min(0, g.endTime * 2.4 - 2.45) : 0,
        -b.z + (i === 4 ? -0.8 : 0.1),
      );
      s.rotation.z =
        i === 4 ? 0 : b.hp <= 0 ? Math.min(pi / 2, (0.72 - b.t) * 2.4) : 0;
      const p = cloth.geometry.attributes.position;
      for (let j = 0; j < p.count; j++)
        p.setZ(
          j,
          (p.getX(j) + 0.65) *
            sin(p.getX(j) * 6 - t * 5 + p.getY(j) * 0.8) *
            0.12,
        );
      p.needsUpdate = true;
    });
  };
}

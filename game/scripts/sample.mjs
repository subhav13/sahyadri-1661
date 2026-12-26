import fs from "node:fs";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as T from "three";
globalThis.self = globalThis;
const data = {};
for (let file of process.argv.slice(2)) {
  const buf = fs.readFileSync(file);
  const model = await new GLTFLoader().parseAsync(
    buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    "",
  );
  const mix = new T.AnimationMixer(model.scene);
  function pos(name) {
    return model.scene.getObjectByName(name).getWorldPosition(new T.Vector3());
  }
  for (let [name, target] of Object.entries({
    Jog_Fwd_Loop: "walk",
    Sword_Regular_A: "strike",
    Sword_Regular_B: "reverse",
    Hit_Knockback: "flinch",
    Idle_Shield_Break: "stun",
  })) {
    const clip = model.animations.find((a) => a.name === name);
    if (!clip) continue;
    mix.stopAllAction();
    mix.clipAction(clip).play();
    const pack = (data[target] = []);
    for (let i = 0; i < 24; i++) {
      mix.setTime((clip.duration * i) / 23.01);
      let walk = target === "walk";
      const names = walk
        ? [
            "DEF-thighL",
            "DEF-shinL",
            "DEF-footL",
            "DEF-thighR",
            "DEF-shinR",
            "DEF-footR",
          ]
        : ["upperarm_r", "lowerarm_r", "hand_r", "pelvis", "spine_03", "Head"];
      const p = names.map(pos);
      if (i === 0)
        console.log(
          target,
          p.map((v) => v.toArray().map((x) => x.toFixed(2))),
        );
      let flip = walk ? p[0].x > p[3].x : true;
      pack.push(
        [0, 1, 3, 4].map((j) => {
          const dir = p[j + 1].clone().sub(p[j]).normalize();
          if (flip) {
            dir.z *= -1;
            dir.x *= -1;
          }
          return dir.toArray().map((x) => +x.toFixed(4));
        }),
      );
    }
  }
}
fs.writeFileSync("src/motion.json", JSON.stringify(data));

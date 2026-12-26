import { bake, clips } from "../src/rig";
import { writeFileSync } from "node:fs";
let m = bake();
writeFileSync(
  "art/moves.json",
  JSON.stringify({ clips, data: Array.from(m.image.data as Float32Array) }),
);

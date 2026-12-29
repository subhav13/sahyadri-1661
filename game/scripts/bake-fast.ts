import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { costume } from "../src/characters";
import { bake, clips } from "../src/rig";

const dest = process.argv[2];
if (!dest) throw new Error("Pass a temporary output directory");
const atlas: Record<string, number[][]> = {};
const frames = [2, 9, 7, 7, 9, 5, 1, 9, 5, 7, 2, 6, 6, 5, 4, 9, 6, 3];
if (clips.length !== frames.length)
  throw new Error("Unexpected animation count");
fs.mkdirSync(dest, { recursive: true });
const poses = bake().image.data as Float32Array;
fs.writeFileSync(dest + "/bones", Buffer.from(poses.buffer));
execFileSync("c++", [
  "-std=c++17",
  "-O3",
  "scripts/bake-fast.cpp",
  "-l:libwebp.so.7",
  "-o",
  dest + "/bake",
]);
for (const [name, style, density, face] of [
  ["OfficerLite", 0, 73, 0],
  ["Guard", 0, 42, 0],
  ["Scout", 4, 41, 2],
  ["Captain", 3, 45, 1],
] as const) {
  const hero = name === "OfficerLite";
  const bytes = fs.readFileSync("src/assets/" + name + ".mesh");
  const g = costume(hero, style, new Uint8Array(bytes).buffer);
  const indices = new Uint32Array(g.index!.array);
  const n = g.attributes.position.count;
  const data = new Float32Array(n * 15);
  for (let j = 0; j < n; ++j) {
    const a = g.attributes;
    data.set(
      [
        a.position.getX(j),
        a.position.getY(j),
        a.position.getZ(j),
        a.normal.getX(j),
        a.normal.getY(j),
        a.normal.getZ(j),
        a.part.getX(j),
        a.part.getY(j),
        a.part.getZ(j),
        a.part.getW(j),
        a.surface.getX(j),
        a.surface.getW(j),
        a.gear.getX(j),
        a.surface.getY(j),
        a.surface.getZ(j),
      ],
      j * 15,
    );
  }
  fs.writeFileSync(
    dest + "/model",
    Buffer.concat([
      Buffer.from(new Int32Array([n, indices.length, ...frames]).buffer),
      Buffer.from(data.buffer),
      Buffer.from(indices.buffer),
    ]),
  );
  const label = hero ? "Officer" : name;
  const output = execFileSync(
    dest + "/bake",
    [dest, label, String(density), String(face)],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  atlas[label] = JSON.parse(output);
}
fs.writeFileSync("src/fast.json", JSON.stringify({ frames, atlas }) + "\n");

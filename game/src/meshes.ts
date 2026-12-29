// Vite emits the original packed files. Only one officer is fetched per device.
// The standalone builder substitutes local data URLs without any HTTP requests.
import officer from "./assets/Officer.mesh?url&no-inline";
import small from "./assets/OfficerLite.mesh?url&no-inline";
import guard from "./assets/Guard.mesh?url&no-inline";
import scout from "./assets/Scout.mesh?url&no-inline";
import captain from "./assets/Captain.mesh?url&no-inline";
import cliff from "./assets/Cliff.mesh?url&no-inline";
import fern from "./assets/Fern.mesh?url&no-inline";
import grass from "./assets/Grass.mesh?url&no-inline";
import log from "./assets/Trunk.mesh?url&no-inline";
import stone from "./assets/Stone.mesh?url&no-inline";

const urls = { officer, guard, scout, captain, cliff, fern, grass, log, stone };
type Name = keyof typeof urls;
const data = new Map<Name, ArrayBuffer>();
export function mesh(id: Name) {
  const bytes = data.get(id);
  if (!bytes) throw new Error("Missing geometry for " + id);
  return bytes;
}

export async function prepare(lite: boolean, update: (n: number) => void) {
  const keys = Object.keys(urls) as Name[];
  let finished = 0;
  await Promise.all(
    keys.map(async (id) => {
      const url = id === "officer" && lite ? small : urls[id];
      const response = await fetch(url);
      if (!response.ok) throw new Error(id + " failed to load");
      const bytes = await response.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength % 4)
        throw new Error(id + " is incomplete");
      data.set(id, bytes);
      update(++finished / keys.length);
    }),
  );
}

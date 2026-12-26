export function load(k: string) {
  try {
    return localStorage.getItem("s1661." + k);
  } catch {
    return null;
  }
}
export function save(k: string, v: string) {
  try {
    localStorage.setItem("s1661." + k, v);
  } catch {}
}

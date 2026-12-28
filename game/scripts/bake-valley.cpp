// Fast view keeps the scan silhouettes, leaf shadows and trail relief off the
// frame loop. Rebuild with c++ -O3 -std=c++17 scripts/bake-valley.cpp
// -l:libwebp.so.7
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iterator>
#include <stdexcept>
#include <string>
#include <vector>
using namespace std;
extern "C" unsigned char *WebPDecodeRGB(const uint8_t *, size_t, int *, int *);
extern "C" size_t WebPEncodeRGBA(const uint8_t *, int, int, int, float,
                                 uint8_t **);
extern "C" void WebPFree(void *);
using Pixel = uint32_t;
int channel(float c) { return clamp(int(c + .5f), 0, 255); }
Pixel pack(float r, float g, float b) {
  return 0xff000000u | channel(r) | channel(g) << 8 | channel(b) << 16;
}
void publish(string name, vector<Pixel> &pixels, int w) {
  uint8_t *bytes = nullptr;
  size_t size = WebPEncodeRGBA((const uint8_t *)pixels.data(), w,
                               pixels.size() / w, w * 4, 85, &bytes);
  if (!size || !ofstream("public/" + name + ".webp", ios::binary)
                    .write((char *)bytes, size))
    throw runtime_error(name);
  WebPFree(bytes);
}
struct Surface {
  int w, h;
  uint8_t *map;
  Surface(string name) {
    ifstream f("public/" + name + ".webp", ios::binary);
    vector<uint8_t> data((istreambuf_iterator<char>(f)), {});
    map = WebPDecodeRGB(data.data(), data.size(), &w, &h);
    if (!map)
      throw runtime_error(name);
  }
  ~Surface() { WebPFree(map); }
  const uint8_t *sample(float x, float y) {
    return map + 3 * (min(w - 1, int((x - floorf(x)) * w)) +
                      w * min(h - 1, int((y - floorf(y)) * h)));
  }
};
struct Vertex {
  float x, y, z, nx, ny, nz, u, v;
};
void vegetation() {
  constexpr int W = 384, H = 256;
  vector<Pixel> atlas(W * H * 10);
  int row = 0;
  for (string name : {"Cliff", "Stone", "Fern", "Grass", "Trunk"}) {
    Surface surface(name);
    for (int i = 0; i < 2; i++) {
      ifstream src("src/assets/" + name + ".mesh", ios::binary | ios::ate);
      if (!src)
        throw runtime_error(name);
      vector<Vertex> geo(src.tellg() / sizeof(Vertex));
      src.seekg(0);
      src.read((char *)geo.data(), geo.size() * sizeof(Vertex));
      float a = i ? .75f : -.22f, cs = cos(a), sn = sin(a), xmin = 100,
            xmax = -100, ymin = 100, ymax = -100;
      for (auto &v : geo) {
        float x = v.x * cs - v.z * sn, z = v.x * sn + v.z * cs;
        v.x = x;
        v.z = .96f * z + .28f * v.y;
        v.y = .28f * z - .96f * v.y;
        v.nx = (v.nx * cs - v.nz * sn) * .4f + v.ny * .78f -
               (v.nx * sn + v.nz * cs) * .45f;
        xmin = min(xmin, x);
        xmax = max(xmax, x);
        ymin = min(ymin, v.y);
        ymax = max(ymax, v.y);
      }
      for (auto &v : geo) {
        v.x = 1 + (v.x - xmin) * (W - 2) / (xmax - xmin);
        v.y = 1 + (v.y - ymin) * (H - 2) / (ymax - ymin);
      }
      vector<float> depth(W * H, -100);
      for (size_t k = 0; k + 2 < geo.size(); k += 3) {
        auto a = geo[k], b = geo[k + 1], c = geo[k + 2];
        float u = b.x - a.x, v = b.y - a.y, s = c.x - a.x, t = c.y - a.y,
              det = u * t - v * s;
        if (abs(det) < .001)
          continue;
        for (int y = min({a.y, b.y, c.y}); y <= max({a.y, b.y, c.y}); y++)
          for (int x = min({a.x, b.x, c.x}); x <= max({a.x, b.x, c.x}); x++) {
            float l = ((x - a.x) * t - (y - a.y) * s) / det,
                  m = ((y - a.y) * u - (x - a.x) * v) / det, n = 1 - l - m;
            if (min({l, m, n}) < -.0001)
              continue;
            int j = y * W + x;
            float z = n * a.z + l * b.z + m * c.z;
            if (z <= depth[j])
              continue;
            depth[j] = z;
            auto p = surface.sample(n * a.u + l * b.u + m * c.u,
                                    1 - (n * a.v + l * b.v + m * c.v));
            float key = max(0.f, n * a.nx + l * b.nx + m * c.nx),
                  ao = 1.f - .68f * powf(float(y) / H, 3);
            float gain = row == 2 ? 1.1f : row == 3 ? .96f : .78f;
            atlas[(row * 2 + i) * W * H + j] =
                pack(p[0] * (.57f + .96f * key) * ao * gain,
                     p[1] * (.64f + .66f * key) * ao * gain,
                     p[2] * (.77f + .35f * key) * ao * gain);
          }
      }
    }
    row++;
  }
  publish("PassBanks", atlas, W);
}
float smooth(float x) {
  x = clamp(x, 0.f, 1.f);
  return x * x * (3 - 2 * x);
}
// Periodic value noise, with lattice sizes that divide the tile exactly.
float cover(float x, float y, int size) {
  x *= size / 32.f;
  y *= size / 32.f;
  int ix = floor(x), iy = floor(y);
  auto sample = [=](int i, int j) {
    uint32_t k = ((ix + i) & (size - 1)) * 0x9e3779b9u +
                 ((iy + j) & (2 * size - 1)) * 0x517cc1b7u;
    k ^= k >> 16;
    k *= 0x7feb352du;
    k ^= k >> 15;
    k *= 0x846ca68bu;
    k ^= k >> 16;
    return (k >> 8) / 8388608.f - 1.f;
  };
  float u = smooth(x - ix), v = smooth(y - iy);
  return (1 - v) * ((1 - u) * sample(0, 0) + u * sample(1, 0)) +
         v * ((1 - u) * sample(0, 1) + u * sample(1, 1));
}
void trail() {
  Surface road("Trail"), normal("TrailN"), leaves("forest_ground_04"),
      mud("brown_mud_03");
  constexpr int W = 1024;
  vector<Pixel> pixels(W * W * 2);
  for (int j = 0; j < 2 * W; j++)
    for (int i = 0; i < W; i++) {
      float x = i / 32.f - 16, z = j / 32.f;
      float u = x * .25f, v = z * .25f;
      auto stone = road.sample(u, v), n = normal.sample(u, v),
           soil = mud.sample(x * .11f + z * .03125f, z * .15625f),
           leaf = leaves.sample(z * .1875f, -x * .1875f);
      float grain = (leaf[1] - 76) * .006f,
            path = abs(x + sin(z * .49f) * .51f + cos(z * .19635f) * .46f +
                       grain * .76f);
      float verge = smooth((path - 2.05f) * .41f),
            track = smooth((.32f - abs(path - 1.16f)) / .29f);
      // Project broken tree cover at two scales. The directional normal term
      // lights the same patches at every viewing angle.
      float sx = x - z * .25f;
      float branches = cover(sx, z, 8) + .55f * cover(sx, z, 32) +
                       .28f * cover(x, z, 64) + .11f * cover(x, z, 256);
      float light =
          smooth(.64f + .56f * branches + .24f * grain - .31f * verge);
      float relief = clamp(
          .92f + ((n[0] - 128) * .0028f + (n[1] - 128) * .0058f), .48f, 1.35f);
      float shade = (.95f - .18f * track - .25f * verge) *
                    (.89f + soil[0] * .0018f) * relief;
      float tint[3] = {.88f, .96f, .89f}, rgb[3];
      for (int c = 0; c < 3; c++) {
        float field = leaf[c] * tint[c], grit = stone[c] * .7f + soil[c] * .3f;
        rgb[c] =
            max(5.f, ((field - grit) * verge + grit - 64) * 1.3f + 64) * shade;
      }
      pixels[j * W + i] =
          pack(rgb[0] * (.68f + 1.08f * light), rgb[1] * (.81f + .85f * light),
               rgb[2] * (1.03f + .52f * light));
    }
  publish("PassPath", pixels, W);
}
int main() {
  vegetation();
  trail();
}

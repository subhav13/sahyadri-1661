// Offline orthographic rasterizer. Input models, clips, UVs and joint hierarchy
// come directly from the web game's rig. Trim empty borders before packing.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <iterator>
#include <string>
#include <vector>
using namespace std;
extern "C" unsigned char *WebPDecodeRGB(const uint8_t *, size_t, int *, int *);
extern "C" size_t WebPEncodeRGBA(const uint8_t *, int, int, int, float,
                                 uint8_t **);
constexpr int W = 4096, N = 960;
struct Vertex {
  float x, y, z, nx, ny, nz, r, g, b, j, gloss, id, gear, rough, ao;
};
struct Point {
  float x, y, z, r, g, b;
};
struct Sprite {
  int id, l, t, w, h, x, y;
  vector<uint32_t> pixels;
};
static float bones[432][15][16], depth[N * N];
static uint32_t canvas[N * N], out[W * W];
static int channel(float f) { return clamp(int(f * 255 + .5f), 0, 255); }
static float srgb(float f) { return sqrtf(max(0.f, f)); }
int main(int argc, char **argv) {
  if (argc != 5)
    return 1;
  string path = argv[1], label = argv[2];
  bool hero = label == "Officer";
  const int scale = stoi(argv[3]), cell = stoi(argv[4]), aa = 2;
  ifstream file(path + "/model", ios::binary);
  int nv, ni, counts[18];
  auto read = [&](void *p, int size) { file.read((char *)p, size); };
  read(&nv, 4);
  read(&ni, 4);
  read(counts, sizeof(counts));
  vector<Vertex> mesh(nv);
  vector<uint32_t> faces(ni);
  vector<Point> v(nv);
  read(mesh.data(), nv * sizeof(Vertex));
  read(faces.data(), ni * 4);
  if (!file || !ifstream(path + "/bones", ios::binary)
                    .read((char *)bones, sizeof(bones)))
    return 2;
  ifstream tex(hero ? "public/officer.webp" : "public/column.webp",
               ios::binary);
  vector<uint8_t> buf((istreambuf_iterator<char>(tex)), {});
  int tw, th;
  auto pic = WebPDecodeRGB(buf.data(), buf.size(), &tw, &th);
  if (!pic)
    return 3;
  for (auto &m : mesh) {
    if (m.id == 9) {
      int x = clamp(int((hero ? m.r : (cell + m.r) / 3) * tw), 0, tw - 1),
          y = clamp(int((1 - m.g) * th), 0, th - 1);
      auto rgb = pic + 3 * (x + tw * y);
      m.r = pow(rgb[0] / 255.f, 2.1f);
      m.g = pow(rgb[1] / 255.f, 2.1f);
      m.b = pow(rgb[2] / 255.f, 2.1f);
    }
    if (m.id == 1 && !hero) {
      if (label == "Captain") {
        m.r = .31f;
        m.g = .018f;
        m.b = .014f;
      } else if (label == "Scout") {
        m.r = .15f;
        m.g = .095f;
        m.b = .045f;
      } else {
        m.r = .035f;
        m.g = .098f;
        m.b = .16f;
      }
    }
  }
  vector<Sprite> sprites;
  int id = 0;
  for (int clip = 0; clip < 18; clip++)
    for (int k = 0; k < counts[clip]; k++)
      for (int dir = 0; dir < 8; dir++) {
        int frame =
            clip * 24 +
            (counts[clip] == 1 ? 0 : round(23. * k / (counts[clip] - 1)));
        float a = dir * M_PI / 4, co = cos(a), si = sin(a);
        int l = N, t = N, r = 0, b = 0;
        for (int j = 0; j < nv; j++) {
          auto m = mesh[j];
          float *f = bones[frame][int(m.j)];
          if (!hero && m.j == 12) {
            f = bones[frame][8];
            float y = m.y;
            m.x = -m.x - .12f;
            m.y = -m.z - .31f;
            m.z = -y;
          }
          auto transform = [&](int i) {
            return f[i] * m.x + f[i + 4] * m.y + f[i + 8] * m.z + f[i + 12];
          };
          auto normal = [&](int i) {
            return f[i] * m.nx + f[i + 4] * m.ny + f[i + 8] * m.nz;
          };
          float X = transform(0), Y = transform(1), Z = transform(2),
                z = si * X + co * Z;
          float nx = co * normal(0) - si * normal(2), ny = normal(1),
                nz = si * normal(0) + co * normal(2);
          if (nz * .91f + .415f * ny < 0) {
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          // Wrap warm light on skin and cotton. Retain a cool sky fill on
          // steel.
          float ndl = nx * .36f + ny * .74f - nz * .56f;
          float edge = powf(1 - clamp(nz * .91f + ny * .415f, 0.f, 1.f), 3);
          float metal = clamp(m.gloss, 0.f, 1.f);
          float face = m.id == 9 || m.id == 2;
          float direct = max(0.f, ndl) + .16f * face * max(0.f, ndl + .38f);
          float spec = powf(max(0.f, nx * .38f + ny * .86f + nz * .32f),
                            8.f + 35.f * (1 - m.rough));
          float glint = (.11f + metal * 1.9f) * spec +
                        edge * (.09f + .39f * metal) * max(0.f, ndl + .2f);
          float ambient =
              (.41f + .18f * ny + .42f * face) * (.62f + .38f * m.ao);
          if (hero)
            ambient += .11f;
          auto &p = v[j];
          p.x = N * .5f + scale * aa * (co * X - si * Z);
          p.y = N * .5f + scale * aa * (.415f * z - .91f * (Y - 1));
          p.z = .91f * z + .415f * Y;
          p.r = srgb((ambient + direct * 2.35f) * m.r + glint);
          p.g = srgb((ambient + direct * 1.45f) * m.g + glint * .78f);
          p.b = srgb((ambient * 1.32f + direct * .74f) * m.b + glint * .45f);
          l = min(l, int(p.x));
          t = min(t, int(p.y));
          r = max(r, int(p.x) + 1);
          b = max(b, int(p.y) + 1);
        }
        l = clamp((l - 2) & ~1, 0, N - 2);
        r = clamp((r + 3) & ~1, l + 2, N);
        t = clamp((t - 2) & ~1, 0, N - 2);
        b = clamp((b + 3) & ~1, t + 2, N);
        for (int y = t; y < b; y++) {
          fill(canvas + y * N + l, canvas + y * N + r, 0);
          fill(depth + y * N + l, depth + y * N + r, -100.f);
        }
        for (int i = 0; i < ni; i += 3) {
          auto &m = mesh[faces[i]];
          if ((m.gear == 3 && clip != 17) ||
              (clip == 17 && (m.gear == 1 || m.gear == 2)))
            continue;
          auto A = v[faces[i]], B = v[faces[i + 1]], C = v[faces[i + 2]];
          float u = B.x - A.x, vv = B.y - A.y, w = C.x - A.x, h = C.y - A.y,
                D = u * h - vv * w;
          if (abs(D) < .001)
            continue;
          int x0 = max(l, int(min({A.x, B.x, C.x}))),
              x1 = min(r - 1, int(max({A.x, B.x, C.x})));
          int y0 = max(t, int(min({A.y, B.y, C.y}))),
              y1 = min(b - 1, int(max({A.y, B.y, C.y})));
          for (int y = y0; y <= y1; y++)
            for (int x = x0; x <= x1; x++) {
              float px = x + .5f - A.x, py = y + .5f - A.y;
              float s = (px * h - py * w) / D, q = (py * u - px * vv) / D,
                    o = 1 - s - q;
              if (min({o, s, q}) < -.00001f)
                continue;
              int index = y * N + x;
              float z = o * A.z + s * B.z + q * C.z;
              if (z <= depth[index])
                continue;
              depth[index] = z;
              canvas[index] = 0xff000000u |
                              channel(o * A.r + s * B.r + q * C.r) |
                              (channel(o * A.g + s * B.g + q * C.g) << 8) |
                              (channel(o * A.b + s * B.b + q * C.b) << 16);
            }
        }
        int ax = r, ay = b, bx = l, by = t;
        for (int y = t; y < b; y++)
          for (int x = l; x < r; x++)
            if (canvas[y * N + x]) {
              ax = min(ax, x);
              ay = min(ay, y);
              bx = max(bx, x);
              by = max(by, y);
            }
        l = ax & ~1;
        t = ay & ~1;
        r = (bx + 2) & ~1;
        b = (by + 2) & ~1;
        Sprite sh{id++,
                  (l - N / 2) / 2,
                  (t - N / 2) / 2 - int(.91 * scale),
                  (r - l) / 2,
                  (b - t) / 2,
                  0,
                  0,
                  {}};
        for (int y = t; y < b; y += 2)
          for (int x = l; x < r; x += 2) {
            int red = 0, green = 0, blue = 0, alpha = 0;
            for (int offset : {0, 1, N, N + 1}) {
              unsigned c = canvas[y * N + x + offset];
              if (!c)
                continue;
              red += c & 255;
              green += c >> 8 & 255;
              blue += c >> 16 & 255;
              alpha++;
            }
            sh.pixels.push_back(
                !alpha ? 0
                       : ((255u * alpha / 4) << 24) | ((blue / alpha) << 16) |
                             ((green / alpha) << 8) | (red / alpha));
          }
        sprites.push_back(move(sh));
      }
  sort(sprites.begin(), sprites.end(),
       [](auto &a, auto &b) { return a.h > b.h; });
  int x = 1, y = 1, row = 0;
  for (auto &s : sprites) {
    if (x + s.w >= W) {
      x = 1;
      y += row + 2;
      row = 0;
    }
    if (y + s.h >= W) {
      cerr << "Sprite sheet too tall " << label << endl;
      return 5;
    }
    s.x = x;
    s.y = y;
    for (int j = 0; j < s.h; j++)
      copy_n(s.pixels.data() + j * s.w, s.w, out + (y + j) * W + x);
    x += s.w + 2;
    row = max(row, s.h);
  }
  sort(sprites.begin(), sprites.end(),
       [](auto &a, auto &b) { return a.id < b.id; });
  cout << "[";
  for (auto &s : sprites)
    cout << (s.id ? "," : "") << "[" << s.x << "," << s.y << "," << s.w << ","
         << s.h << "," << s.l << "," << s.t << "," << scale << "]";
  cout << "]";
  uint8_t *bytes = nullptr;
  auto len = WebPEncodeRGBA((const uint8_t *)out, W, y + row + 1, W * 4,
                            hero ? 88 : 81, &bytes);
  cerr << label << " " << y + row + 1 << "px " << len << " bytes" << endl;
  return len && ofstream("public/Pass" + label + ".webp", ios::binary)
                     .write((char *)bytes, len)
             ? 0
             : 6;
}

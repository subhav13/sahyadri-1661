#include "Pilot.h"
#include <emscripten.h>

using namespace FirstLight;
static Session run;
static double snapshot[32 + Budget * 16];
static double cues[12 * 4];
static const char *reason(int index) {
  return run.game.alive(index) ? run.game.units[index].reason : "";
}

extern "C" {
EMSCRIPTEN_KEEPALIVE void start(int mode, unsigned seed) {
  run = Session(Mode(mode), seed);
}
EMSCRIPTEN_KEEPALIVE void retry() { run.retry(); }
EMSCRIPTEN_KEEPALIVE void tick(double x, double y, double angle, int action,
                               int buttons) {
  run.tick({{x, y},
            angle,
            Action(action),
            bool(buttons & 1),
            bool(buttons & 2),
            bool(buttons & 4)});
}
EMSCRIPTEN_KEEPALIVE void demo() { run.tick(pilot(run.game)); }
EMSCRIPTEN_KEEPALIVE const char *intent_reason(int index) {
  return reason(index);
}
EMSCRIPTEN_KEEPALIVE const double *state() {
  auto &g = run.game;
  auto &h = g.hero;
  double head[] = {double(g.mode),
                   double(g.stage),
                   double(g.frame),
                   double(g.elapsed),
                   h.p.x,
                   h.p.y,
                   h.yaw,
                   double(h.hp),
                   double(h.action),
                   double(h.age),
                   double(h.duration),
                   double(h.guard),
                   double(h.resolve),
                   double(h.charges),
                   double(g.flags),
                   double(g.stats.escapes),
                   double(g.stats.score),
                   double(g.stats.chain),
                   double(g.stats.longest),
                   double(g.stats.parries),
                   double(g.stats.hits),
                   double(g.stats.allies),
                   double(g.phase),
                   double(g.melee),
                   double(g.guns),
                   double(g.units.size()),
                   double(h.focus),
                   double(h.volley),
                   h.volleyPoint.x,
                   h.volleyPoint.y,
                   double(g.clock),
                   double(h.storm)};
  std::copy(std::begin(head), std::end(head), snapshot);
  for (unsigned i = 0; i < g.units.size(); ++i) {
    auto &u = g.units[i];
    double row[] = {u.p.x,
                    u.p.y,
                    u.yaw,
                    double(u.hp),
                    double(u.role),
                    double(u.intent),
                    double(u.sense),
                    double(u.wind),
                    double(u.duration),
                    double(u.broken),
                    double(u.stun),
                    double(u.morale),
                    double(u.down),
                    double(u.escaped),
                    u.lock.x,
                    u.lock.y};
    std::copy(std::begin(row), std::end(row), snapshot + 32 + i * 16);
  }
  return snapshot;
}
EMSCRIPTEN_KEEPALIVE const double *feed() {
  for (unsigned i = 0; i < std::size(cues) / 4; ++i) {
    Event e = i < run.game.events.size() ? run.game.events[i]
                                         : Event{Cue(-1), {}, -1};
    cues[i * 4] = double(e.cue);
    cues[i * 4 + 1] = e.p.x;
    cues[i * 4 + 2] = e.p.y;
    cues[i * 4 + 3] = e.id;
  }
  return cues;
}
}

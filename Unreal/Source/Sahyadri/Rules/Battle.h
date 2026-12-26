#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>

namespace FirstLight
{
// Metres, +X down the pass and +Y to the player's right. All durations in 60 Hz ticks.
constexpr double Pi = 3.141592653589793;
constexpr int Budget = 140;
struct Point
{
    double x = 0, y = 0;
    Point operator+(Point b) const { return {x + b.x, y + b.y}; }
    Point operator-(Point b) const { return {x - b.x, y - b.y}; }
    Point operator*(double f) const { return {x * f, y * f}; }
    double dot(Point b) const { return x * b.x + y * b.y; }
    double length() const { return std::sqrt(dot(*this)); }
    Point unit() const { return *this * (1 / std::max(.00001, length())); }
    Point right() const { return {-y, x}; }
    double angle() const { return std::atan2(y, x); }
};
inline Point direction(double yaw)
{
    return {std::cos(yaw), std::sin(yaw)};
}
inline double turn(double from, double to, double speed)
{
    return from + std::clamp(std::remainder(to - from, 2 * Pi), -speed, speed);
}
struct Rock
{
    Point p;
    double radius;
};
inline constexpr Rock Cover[] = {{{41, 2}, 1.5}, {{80, 4}, 1.4}, {{82, 3}, 1.1}, {{121, -3}, 2.1}};
inline constexpr Point Sites[] = {{44, -5}, {84, 6}, {124, -5}};
bool clear(Point a, Point b);
void confine(Point &p);

enum class Mode
{
    Drill,
    Story,
    Score
};
enum class Stage
{
    Reveal,
    Defend,
    Standards,
    Duel,
    Victory,
    Defeat
};
enum class Role
{
    Infantry,
    Shield,
    Gunner,
    Standard,
    Captain,
    Scout,
    Runner
};
enum class Action
{
    Rest,
    Strike,
    Shove,
    Sweep,
    Dodge,
    Volley,
    Storm
};
enum class Intent
{
    Watch,
    Search,
    Close,
    Flank,
    Screen,
    Aim,
    Relocate,
    Escape,
    Recoil,
    Recover,
    Yield
};
enum class Sense
{
    Unknown,
    Sight,
    Sound,
    Call
};
enum class Cue
{
    Horn,
    Block,
    Open,
    Hit,
    Heavy,
    Parry,
    Counter,
    Hurt,
    Wind,
    Aim,
    Hold,
    Shot,
    Warning,
    Arrows,
    Storm,
    Rout,
    Phase,
    Escape,
    Yield,
    Defeat
};
struct Event
{
    Cue cue;
    Point p;
    int id;
};
struct Input
{
    Point move{};
    double yaw = 0;
    Action press = Action::Rest;
    bool guard = false, focus = false, skip = false;
};
struct Unit
{
    Role role = Role::Infantry;
    Intent intent = Intent::Watch;
    Sense sense = Sense::Unknown;
    const char *reason = "on post";
    Point p{}, home{}, goal{}, last{}, velocity{}, lock{}, impulse{};
    double yaw = Pi, stride = 0;
    int hp = 30, squad = -1, seen = -1000, memory = 0, ready = 0, slot = -1;
    int wind = 0, duration = 0, stun = 0, broken = 0, fear = 0, recovery = 0, combo = 0;
    int morale = 100, lastSwing = -1, down = 0;
    bool visible = false, escaped = false;
    bool boss() const { return role == Role::Standard || role == Role::Captain; }
    bool gun() const { return role == Role::Gunner; }
    void plan(Intent state, Point target, const char *why)
    {
        intent = state;
        goal = target;
        reason = why;
    }
};
struct Player
{
    Point p{}, velocity{}, dash{}, aim{1, 0}, volleyPoint{};
    double yaw = 0, stride = 0;
    Action action = Action::Rest, buffer = Action::Rest;
    int hp = 100, guard = 0, age = 0, duration = 0, impact = 0, bufferLife = 0, invulnerable = 0;
    int contacts = 0, swing = 0, combo = 0, lastCut = -100, shoveCD = 0, sweepCD = 0, storm = 0, resolve = 0;
    int volley = 0, charges = 3, focus = -1, counter = -1;
};
struct Stats
{
    int score = 0, chain = 0, longest = 0, parries = 0, hits = 0, escapes = 0, allies = 60, lastHit = -300;
};
struct Battle
{
    Mode mode = Mode::Drill;
    Stage stage = Stage::Defend;
    int frame = 0, clock = 0, elapsed = 0, freeze = 0, slow = 0, phase = 1, flags = 0, wave = 0;
    int melee = 0, guns = 0, nextCut = 0, noiseUntil = 0;
    unsigned seed = 1;
    Point noise{};
    Player hero;
    Stats stats;
    std::vector<Unit> units;
    std::vector<Event> events;
    std::array<int, 8> slots{};
    explicit Battle(Mode selected = Mode::Drill, unsigned initialSeed = 1);
    bool finished() const { return stage == Stage::Victory || stage == Stage::Defeat; }
    bool alive(int i) const { return i >= 0 && i < int(units.size()) && units[i].hp > 0; }
    void step(Input input);
    void emit(Cue cue, Point p, int id = -1) { events.push_back({cue, p, id}); }
    void spawn(Role role, Point p, int squad = -1);
    void advance(Stage next);
    void progress();
    void player(Input input);
    int target(double yaw, double range) const;
    void damage(int id, int amount, Point impulse, Cue cue);
    void yield(int id);
    void hitWindow();
    void react(Point where, int strength, double radius);
    void sense(int id);
    void decide(int id);
    void commit(int id);
    void cancel(int id);
    void release(int id);
    void crowd();
    bool lane(int id, Point end) const;

  private:
    void pressure();
    void retire();
    int random(int n)
    {
        seed = 1664525u * seed + 1013904223u;
        return int((seed >> 8) % unsigned(n));
    }
};
// A retry restores the entire stage boundary, including RNG, stats and timers.
struct Session
{
    Battle game, checkpoint;
    explicit Session(Mode mode = Mode::Drill, unsigned seed = 1) : game(mode, seed), checkpoint(game) {}
    void tick(Input input)
    {
        Stage previous = game.stage;
        game.step(input);
        if (previous != game.stage && !game.finished())
            checkpoint = game;
    }
    void retry()
    {
        game = checkpoint;
        game.events.clear();
    }
};
} // namespace FirstLight

#pragma once

#include <array>

// No engine dependencies. One tick is 1/60 s. Coordinates are metres in the
// plane of the pass, with +X uphill, +Y right and headings in radians.
namespace Pass
{
struct Vec
{
    float x = 0, y = 0;
    Vec operator+(Vec b) const { return {x + b.x, y + b.y}; }
    Vec operator-(Vec b) const { return {x - b.x, y - b.y}; }
    Vec operator*(float s) const { return {x * s, y * s}; }
    float dot(Vec b) const { return x * b.x + y * b.y; }
    Vec right() const { return {-y, x}; }
    float length() const;
    Vec unit() const;
    float angle() const;
};

Vec facing(float yaw);
float deltaAngle(float target, float yaw);
enum class Role
{
    Guard,
    Scout,
    Captain
};
enum class Intent
{
    March,
    Search,
    Approach,
    Screen,
    Flank,
    Reserve,
    Brace,
    Wind,
    Recover,
    Reel,
    Yield
};
enum class Command
{
    None,
    Strike,
    Shove,
    Sweep,
    Roll
};
enum class Cue
{
    None,
    Shield,
    Open,
    Parry,
    Block,
    Counter,
    Hurt,
    Hit,
    Break
};

struct Input
{
    Vec move;
    float yaw = 0;
    bool guard = false;
    Command pressed = Command::None;
};

struct Soldier
{
    Vec pos, seen, velocity, goal;
    float yaw = 3.14159265f, stride = 0;
    Role role = Role::Guard;
    Intent intent = Intent::March;
    int hp = 45, squad = 0, memory = 0, broken = 0, timer = 0, duration = 0;
    bool standingDown = false;
    int windTicks() const { return role == Role::Captain ? 47 : role == Role::Guard ? 43 : 36; }
    bool shielding() const;
    void state(Intent next, int ticks);
};

struct Pose
{
    int clip;
    float phase;
};

class Fight
{
  public:
    static constexpr int Capacity = 140;
    static constexpr int Limit = 90 * 60;
    static constexpr int NoTarget = -1;
    static constexpr float Step = 1.f / 60.f;
    std::array<Soldier, Capacity> soldiers{};
    Vec hero, dash, velocity;
    float yaw = 0, stride = 0, stamina = 100;
    int size = 0, hp = 100, tick = 0, guardTicks = 0, invincible = 0;
    int yielded = 0, captains = 0, parries = 0, counter = NoTarget;
    int cueTicks = 0, freeze = 0, remaining = 0, duration = 0, combo = 0;
    int focus = NoTarget;
    Command action = Command::None;
    Cue cue = Cue::None;

    void add(Vec pos, Role role, int squad);
    void step(const Input &input);
    bool ended() const { return hp <= 0 || tick >= Limit || (size && yielded == size); }
    Pose heroPose() const;
    Pose pose(int i) const;
    void toggleFocus(float lookYaw);
    int danger() const;

  private:
    // Each spatial cell spans one metre. Collision radius is below that.
    static constexpr int Width = 12, Depth = 50;
    std::array<int, Width * Depth> first{};
    std::array<int, Capacity> link{};
    std::array<int, Capacity> leader{}; // index + 1, zero for no captain
    int nextWind = 0, bufferTicks = 0, chainDeadline = 0, sweepReady = 0;
    Command buffer = Command::None;
    void rebuild();
    Vec separate(int id) const;
    void react(int id);
    void move(int id, int &committed);
    void control(const Input &input);
    void strike();
    void resolve(int id);
    void yield(int id);
    void signal(Cue event, int ticks, int hitStop = 0);
};
} // namespace Pass

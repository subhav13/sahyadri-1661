#include "PassFight.h"
#include <algorithm>
#include <cmath>

namespace Pass
{
float Vec::length() const
{
    return std::sqrt(dot(*this));
}
Vec Vec::unit() const
{
    const float d = length();
    return d > .0001f ? *this * (1.f / d) : Vec{};
}
float Vec::angle() const
{
    return std::atan2(y, x);
}
Vec facing(float yaw)
{
    return {std::cos(yaw), std::sin(yaw)};
}
float deltaAngle(float target, float yaw)
{
    return std::remainder(target - yaw, 6.283185307f);
}
static Vec bounds(Vec p)
{
    return {std::clamp(p.x, -4.4f, 42.f), std::clamp(p.y, -4.35f, 4.35f)};
}
static Vec limit(Vec v, float speed)
{
    return v.dot(v) > speed * speed ? v.unit() * speed : v;
}

bool Soldier::shielding() const
{
    return role == Role::Guard && !broken && hp > 0 &&
           (intent == Intent::Brace || intent == Intent::Screen || intent == Intent::Reserve || intent == Intent::Approach);
}
void Soldier::state(Intent next, int ticks)
{
    intent = next;
    timer = duration = ticks;
    velocity = {};
    goal = pos;
}
void Fight::add(Vec pos, Role role, int squad)
{
    if (size == Capacity)
        return;
    Soldier &s = soldiers[size++];
    s.pos = bounds(pos);
    s.role = role;
    s.hp = role == Role::Captain ? 115 : role == Role::Scout ? 30 : 45;
    s.squad = std::clamp(squad, 0, Capacity - 1);
    if (role == Role::Captain)
        leader[s.squad] = size;
    s.stride = std::fmod(size * .618034f, 1.f);
    s.goal = {-3.5f, s.pos.y};
}

void Fight::rebuild()
{
    first.fill(-1);
    for (int i = 0; i < size; ++i)
    {
        const auto &s = soldiers[i];
        if (!s.hp)
            continue;
        const int cell = int(s.pos.x + 6) * Width + int(s.pos.y + 6);
        link[i] = first[cell];
        first[cell] = i;
    }
}
Vec Fight::separate(int id) const
{
    Vec push;
    const Vec here = soldiers[id].pos;
    const int cell = int(here.x + 6) * Width + int(here.y + 6);
    for (int x = -1; x <= 1; ++x)
        for (int y = -1; y <= 1; ++y)
            for (int j = first[cell + x * Width + y]; j >= 0; j = link[j])
            {
                if (id == j || !soldiers[j].hp)
                    continue;
                Vec gap = here - soldiers[j].pos;
                const float d = gap.length();
                if (d < .78f)
                    push = push + (d > .0001f ? gap * (1.f / d) : facing(float(id))) * ((.78f - d) * 9.f);
            }
    return push;
}

void Fight::signal(Cue event, int ticks, int hitStop)
{
    if (cueTicks && event == Cue::Hit && cue != Cue::Hit)
        return;
    cue = event;
    cueTicks = ticks;
    freeze = std::max(freeze, hitStop);
}
void Fight::toggleFocus(float lookYaw)
{
    if (focus >= 0)
    {
        focus = NoTarget;
        return;
    }
    float best = 100.f;
    for (int i = 0; i < size; ++i)
    {
        const auto &s = soldiers[i];
        Vec gap = s.pos - hero;
        float d = gap.length(), front = gap.unit().dot(facing(lookYaw));
        float cost = d + 5.f * (1 - front) - (i == counter ? 4.f : 0.f);
        if (s.hp && !s.standingDown && front > .4f && d < 10.f && cost < best)
        {
            best = cost;
            focus = i;
        }
    }
}
int Fight::danger() const
{
    int id = NoTarget;
    for (int i = 0; i < size; ++i)
        if (soldiers[i].intent == Intent::Wind && (id < 0 || soldiers[i].timer < soldiers[id].timer))
            id = i;
    return id;
}

void Fight::yield(int id)
{
    auto &s = soldiers[id];
    s.hp = 0;
    s.state(Intent::Yield, 64);
    if (focus == id)
        focus = NoTarget;
    if (counter == id)
        counter = NoTarget;
    ++yielded;
    if (s.role != Role::Captain)
        return;
    ++captains;
    signal(Cue::Break, 80, 4);
    // News travels along this captain's section. A soldier already kneeling
    // cannot be counted twice or be returned to combat by an interruption.
    for (int i = 0; i < size; ++i)
    {
        auto &other = soldiers[i];
        if (!other.hp || other.squad != s.squad || other.role == Role::Captain)
            continue;
        const int delay = std::clamp(int((other.pos - s.pos).length() * 6), 4, 85);
        other.state(Intent::Reel, delay);
        other.standingDown = true;
        if (focus == i)
            focus = NoTarget;
        if (counter == i)
            counter = NoTarget;
    }
}

void Fight::strike()
{
    const bool shove = action == Command::Shove, sweep = action == Command::Sweep;
    const float range = shove ? 4.f : sweep ? 2.8f : 2.2f;
    const Vec forward = facing(yaw);
    int targets = 0;
    // Closest first so declaration order never decides who a shove reaches.
    std::array<int, Capacity> hits{};
    for (int i = 0; i < size; ++i)
    {
        const auto &s = soldiers[i];
        if (!s.hp || s.standingDown)
            continue;
        const Vec gap = s.pos - hero;
        if (gap.length() > range || (!sweep && gap.unit().dot(forward) < (shove ? .829f : .643f)))
            continue;
        hits[targets++] = i;
    }
    std::sort(hits.begin(), hits.begin() + targets, [&](int a, int b) {
        return (soldiers[a].pos - hero).length() < (soldiers[b].pos - hero).length();
    });
    for (int k = 0; k < targets && (!shove || k < 4); ++k)
    {
        int i = hits[k];
        auto &s = soldiers[i];
        const Vec away = (s.pos - hero).unit();
        if (shove)
        {
            s.broken = 156;
            s.state(Intent::Reel, 42);
            s.velocity = away * 5.6f;
            signal(Cue::Open, 42, 2);
            continue;
        }
        const bool riposte = i == counter && action == Command::Strike;
        if (!riposte && s.shielding() && facing(s.yaw).dot(away) < -.34f)
        {
            signal(Cue::Shield, 34, 2);
            continue;
        }
        const int damage = riposte ? 55 : sweep ? 14 : combo == 3 ? 30 : 18;
        s.hp = std::max(0, s.hp - damage);
        if (i == counter)
            counter = NoTarget;
        signal(riposte ? Cue::Counter : Cue::Hit, riposte ? 38 : 8, riposte || combo == 3 ? 4 : 2);
        if (!s.hp)
            yield(i);
        else
        {
            s.state(Intent::Reel, riposte ? 43 : 19);
            s.velocity = away * (riposte || combo == 3 ? 7.f : 2.4f);
        }
    }
}

void Fight::control(const Input &input)
{
    if (invincible)
        --invincible;
    if (focus >= 0 && (soldiers[focus].pos - hero).length() > 13.f)
        focus = NoTarget;
    if (counter >= 0 && (soldiers[counter].timer <= 0 || (soldiers[counter].pos - hero).length() > 4.f))
        counter = NoTarget;
    if (remaining && --remaining == 0)
        action = Command::None;
    if (bufferTicks && --bufferTicks == 0)
        buffer = Command::None;
    if (remaining <= 7 && (input.guard || buffer == Command::Roll) && action != Command::Roll)
    {
        remaining = 0;
        action = Command::None;
    }
    if (!remaining)
    {
        yaw = input.yaw;
        if (buffer != Command::None)
        {
            const float cost = buffer == Command::Roll    ? 24.f
                               : buffer == Command::Sweep ? 32.f
                               : buffer == Command::Shove ? 14.f
                                                          : 0.f;
            if (stamina >= cost && (buffer != Command::Sweep || tick >= sweepReady))
            {
                action = buffer;
                buffer = Command::None;
                stamina -= cost;
                if (action == Command::Roll)
                    dash = input.move.length() > .1f ? input.move.unit() : facing(yaw).right();
                if (action == Command::Sweep)
                    sweepReady = tick + 54;
                if (action == Command::Strike)
                {
                    combo = tick > chainDeadline ? 1 : combo % 3 + 1;
                    chainDeadline = tick + 46;
                    if (counter >= 0)
                        yaw = (soldiers[counter].pos - hero).angle();
                }
                remaining = duration = action == Command::Roll ? 21 : action == Command::Sweep ? 36 : 26;
            }
        }
    }
    if (input.guard && !remaining && stamina > 2.f)
        ++guardTicks;
    else
        guardTicks = 0;
    if (!guardTicks && !remaining)
        stamina = std::min(100.f, stamina + .33f);
    const int age = duration - remaining;
    if (action == Command::Roll)
    {
        velocity = dash * (4.f * 60.f / 21.f);
        if (age < 12)
            invincible = std::max(invincible, 1);
    }
    else
        velocity = limit(input.move, 1.f) * ((remaining || guardTicks) ? 1.55f : 3.92f);
    hero = bounds(hero + velocity * Step);
    stride = std::fmod(stride + velocity.length() * Step * .382f, 1.f);
    if ((action == Command::Strike && age == 10) || (action == Command::Shove && age == 9) ||
        (action == Command::Sweep && age == 14))
        strike();
}

void Fight::resolve(int id)
{
    Soldier &s = soldiers[id];
    const Vec gap = hero - s.pos;
    s.state(Intent::Recover, 67);
    if (gap.length() > 2.04f || gap.unit().dot(facing(s.yaw)) < .6f || invincible)
        return;
    if (guardTicks && facing(yaw).dot(gap.unit()) < -.342f)
    {
        if (guardTicks <= 11)
        {
            ++parries;
            counter = id;
            s.state(Intent::Reel, 90);
            s.broken = 90;
            stamina = std::min(100.f, stamina + 12.f);
            signal(Cue::Parry, 56, 5);
            for (int j = 0; j < size; ++j)
            {
                auto &witness = soldiers[j];
                if (j != id && witness.hp && !witness.timer && (witness.pos - s.pos).length() < 3.5f)
                {
                    witness.state(Intent::Reel, 22);
                    witness.velocity = (witness.pos - hero).unit() * 2.8f;
                }
            }
        }
        else
        {
            stamina = std::max(0.f, stamina - (s.role == Role::Captain ? 32.f : 16.f));
            signal(Cue::Block, 18, 2);
        }
        return;
    }
    hp = std::max(0, hp - (s.role == Role::Captain ? 14 : 9));
    invincible = 28;
    signal(Cue::Hurt, 22, 3);
}

// Decide every six ticks, staggered by soldier. Use only a visible pose,
// nearby blade noise or a recent sighting. Do not track hidden player input.
void Fight::react(int id)
{
    auto &s = soldiers[id];
    const Vec delta = hero - s.pos;
    const float dist = delta.length();
    const bool sees = dist < 2.3f || (dist < 14.f && facing(s.yaw).dot(delta.unit()) > .2f);
    const bool hears = dist < 6.f && action != Command::None && action != Command::Roll;
    if (sees || hears)
    {
        s.memory = sees ? 120 : 48;
        s.seen = hero;
    }
    if (!sees)
    {
        s.intent = s.memory ? Intent::Search : Intent::March;
        s.goal = s.memory ? s.seen : Vec{-3.5f, s.pos.y};
        return;
    }

    Vec outward = (s.pos - s.seen).unit();
    if (dist < .01f)
        outward = facing(float(id));
    const float side = s.pos.y > hero.y + .3f ? 1.f : s.pos.y < hero.y - .3f ? -1.f : id % 2 ? 1.f : -1.f;
    const float front = outward.dot(facing(yaw));
    // Keep a second rank behind the melee. Count nearby allies between this
    // soldier and the last visible target. A fallen screen opens a lane, and
    // close contact always overrides formation. Captains can lead a push.
    if (dist > 2.45f)
    {
        int ahead = 0, left = 0, right = 0;
        const Vec flank = outward.right();
        for (int j = 0; j < size; ++j)
        {
            const auto &ally = soldiers[j];
            if (j == id || !ally.hp || ally.standingDown)
                continue;
            const Vec gap = ally.pos - s.seen;
            if (gap.dot(outward) < -.5f || gap.dot(gap) >= dist * dist)
                continue;
            ++ahead;
            if (gap.dot(flank) < 0.f)
                ++left;
            else
                ++right;
        }
        const int slots = s.role == Role::Captain ? 8 : 6;
        if (ahead >= slots)
        {
            const float depth = 3.65f + .135f * std::min(ahead - slots, 68);
            const float shift = std::clamp(float(left - right) * .18f, -1.3f, 1.3f);
            s.intent = Intent::Reserve;
            s.goal = bounds(s.seen + outward * depth + flank * shift);
            return;
        }
    }
    if (s.role == Role::Scout && dist < 6.3f && front > .42f && guardTicks > 18)
    {
        s.intent = Intent::Flank;
        s.goal = bounds(hero + outward * 2.4f + outward.right() * (side * 2.75f));
        return;
    }
    if (s.role == Role::Guard && !s.broken)
    {
        if (leader[s.squad] && dist > 2.4f)
        {
            const auto &captain = soldiers[leader[s.squad] - 1];
            Vec line = captain.pos - hero;
            if (captain.hp && line.length() >= 3.f && (s.pos - captain.pos).length() <= 3.85f)
            {
                s.intent = Intent::Screen;
                s.goal = hero + line.unit() * std::min(3.f, line.length() - 1.3f) +
                         line.unit().right() * (side * .64f);
                return;
            }
        }
        if (dist <= 2.4f)
        {
            s.intent = Intent::Brace;
            s.goal = hero + outward * 1.61f;
            return;
        }
    }
    s.intent = Intent::Approach;
    s.goal = hero + outward * (s.role == Role::Captain ? 1.34f : 1.63f);
}

void Fight::move(int id, int &committed)
{
    auto &s = soldiers[id];
    if (s.memory)
        --s.memory;
    if (s.broken > 0)
        --s.broken;
    if (s.timer > 0)
    {
        --s.timer;
        if (s.intent == Intent::Wind)
        {
            if (!s.timer)
            {
                resolve(id);
                --committed;
            }
            return;
        }
        if (s.intent == Intent::Reel)
        {
            s.pos = bounds(s.pos + s.velocity * Step);
            s.velocity = s.velocity * .87f;
        }
        if (!s.timer && s.standingDown)
            yield(id);
        if (s.timer || !s.hp)
            return;
    }
    if ((tick + id) % 6 == 0 || s.intent == Intent::Recover || s.intent == Intent::Reel)
        react(id);
    const Vec delta = hero - s.pos;
    const bool pursue = s.intent != Intent::March && s.intent != Intent::Search;
    Vec look = pursue ? s.seen - s.pos : s.goal - s.pos;
    if (look.length() > .01f)
        s.yaw += std::clamp(deltaAngle(look.angle(), s.yaw), -.11f, .11f);
    const bool ready = s.intent == Intent::Brace || s.intent == Intent::Approach;
    if (ready && delta.length() < 1.8f && facing(s.yaw).dot(delta.unit()) > .9f && committed < 3 &&
        tick >= nextWind)
    {
        // A telegraph is a commitment. No further tracking until recovery.
        s.state(Intent::Wind, s.windTicks());
        ++committed;
        nextWind = tick + 18;
        return;
    }
    const float speed = s.role == Role::Scout ? 3.37f : s.role == Role::Captain ? 2.44f : 2.06f;
    Vec target = s.goal;
    if (committed >= 3 && ready)
        target = s.pos + delta.unit() * (delta.length() - 3.24f);
    Vec desired = limit((target - s.pos) * 3.f, speed) + separate(id);
    if (delta.length() < .9f)
        desired = desired - delta.unit() * 3.6f;
    s.velocity = s.velocity * .8f + limit(desired, speed) * .2f;
    Vec previous = s.pos;
    s.pos = bounds(s.pos + s.velocity * Step);
    s.stride = std::fmod(s.stride + (s.pos - previous).length() * .382f, 1.f);
}

void Fight::step(const Input &input)
{
    if (ended())
    {
        for (int i = 0; i < size; ++i)
            if (soldiers[i].intent == Intent::Yield && soldiers[i].timer)
                --soldiers[i].timer;
        return;
    }
    if (input.pressed != Command::None)
    {
        buffer = input.pressed;
        bufferTicks = 10;
    }
    if (freeze)
    {
        --freeze;
        return;
    }
    ++tick;
    if (cueTicks && --cueTicks == 0)
        cue = Cue::None;
    control(input);
    rebuild();
    int committed = 0;
    for (int i = 0; i < size; ++i)
        committed += soldiers[i].intent == Intent::Wind;
    for (int i = 0; i < size; ++i)
    {
        auto &s = soldiers[i];
        if (s.hp)
            move(i, committed);
        else if (s.timer)
            --s.timer;
    }
}

Pose Fight::heroPose() const
{
    const float p = remaining ? 1.f - float(remaining) / duration : 0.f;
    if (!hp)
        return {6, .56f};
    switch (action)
    {
        case Command::Strike:
            return {combo == 2 ? 3 : 2, p};
        case Command::Roll:
            return {7, p};
        case Command::Shove:
            return {5, p};
        case Command::Sweep:
            return {4, p};
        default:
            break;
    }
    if (guardTicks)
        return {6, .52f};
    if (velocity.length() > .16f)
        return {1, stride};
    return {0, (tick % 135) / 135.f};
}

Pose Fight::pose(int i) const
{
    const auto &s = soldiers[i];
    const float p = s.duration ? 1.f - float(s.timer) / s.duration : 0.f;
    if (s.intent == Intent::Yield)
        return {13, p};
    if (s.intent == Intent::Reel)
        return {10, p};
    if (s.intent == Intent::Wind)
    {
        if (s.timer > 9)
            return {8, float(s.duration - s.timer) / (s.duration - 9)};
        return {9, (9 - s.timer) / 18.f};
    }
    if (s.intent == Intent::Recover && s.timer > 58)
        return {9, .5f + (67 - s.timer) / 18.f};
    if (s.shielding() && (s.pos - hero).length() < 3.25f)
        return {6, .54f};
    if (s.velocity.length() > .16f)
        return {1, s.stride};
    return {0, ((tick + 17 * i) % 155) / 155.f};
}
} // namespace Pass

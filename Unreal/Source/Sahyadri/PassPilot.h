#pragma once

#include "PassFight.h"
#include <algorithm>
#include <cmath>

namespace Pass
{
// Drives the real controls for capture and regression tests. Can see offscreen
// threats like the HUD. Never patches game state or overrides the camera.
struct Pilot
{
    float look = 0;
    int target = Fight::NoTarget;
    int steps = 0;
    int nextSweep = 0;
    int nextRoll = 0;

    Input sample(const Fight &f)
    {
        ++steps;
        const int threat = f.danger();
        const int contact = threat < 0 ? 999 : f.soldiers[threat].timer;
        const Vec forward = facing(look);
        int near = 0;
        float best = 1e6f;
        int pick = Fight::NoTarget;
        for (int i = 0; i < f.size; ++i)
        {
            const auto &s = f.soldiers[i];
            if (!s.hp || s.standingDown)
                continue;
            const Vec gap = s.pos - f.hero;
            const float dist = gap.length();
            near += dist < 2.55f;
            const float cost = dist + (1.f - forward.dot(gap.unit())) * 1.55f
                               - (i == target ? .5f : 0.f) - (s.role == Role::Captain ? .85f : 0.f);
            if (cost < best)
            {
                pick = i;
                best = cost;
            }
        }
        if (f.counter >= 0 && contact > 16)
            pick = f.counter;
        else if (threat >= 0 && contact <= 29)
            pick = threat;
        target = pick;
        Input input;
        input.yaw = look;
        if (pick < 0 || f.freeze)
            return input;

        const auto &s = f.soldiers[pick];
        const Vec gap = s.pos - f.hero;
        const float distance = gap.length();
        const float turn = deltaAngle(gap.angle(), look);
        const float rate = contact < 17 ? .064f : .038f;
        look += std::clamp(turn * .16f, -rate, rate);
        input.yaw = look;
        if (distance > 1.66f && std::abs(turn) < .9f)
            input.move = gap.unit();
        if (contact <= 7)
            input.guard = true;
        else if (!f.remaining && std::abs(turn) < .48f && contact > 17)
        {
            if (f.counter == pick && distance < 2.15f)
                input.pressed = Command::Strike;
            else if (s.shielding() && f.stamina >= 20 && distance < 2.55f)
                input.pressed = Command::Shove;
            else if (near >= 4 && f.stamina >= 53 && f.tick >= nextSweep)
            {
                input.pressed = Command::Sweep;
                nextSweep = f.tick + 140;
            }
            else if (distance < 1.95f)
                input.pressed = Command::Strike;
        }
        if (!f.remaining && near >= 5 && contact <= 6 && f.stamina >= 42 && f.tick >= nextRoll)
        {
            input.guard = false;
            input.pressed = Command::Roll;
            input.move = Vec{-.74f, f.hero.y > 0 ? -.67f : .67f};
            nextRoll = f.tick + 430;
        }
        return input;
    }
};
} // namespace Pass

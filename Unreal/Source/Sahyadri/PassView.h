#pragma once

#include "PassFight.h"
#include <algorithm>
#include <cmath>

namespace Pass
{
// The orbit always points at the same shoulder pivot. Raise the eye to
// see over the rear rank without removing fighting men from the image.
struct View
{
    bool assist = true;
    float lift = 0;
    float demand = 0;
    static constexpr float bank = 5.05f;

    void advance(const Fight &fight, float yaw)
    {
        const Vec forward = facing(yaw);
        float pressure = 0, rear = 0;
        for (int i = 0; assist && i < fight.size; ++i)
        {
            const auto &s = fight.soldiers[i];
            const Vec gap = s.pos - fight.hero;
            if (!s.hp || gap.dot(gap) > 25.f)
                continue;
            const float close = std::clamp((4.65f - gap.length()) / 2.f, 0.f, 1.f);
            pressure += close;
            const float behind = std::clamp((.5f - gap.dot(forward)) / 1.75f, 0.f, 1.f);
            const float across = std::abs(gap.dot(forward.right()) - .24f);
            const float lane = std::clamp((2.85f - across) / 1.85f, 0.f, 1.f);
            rear = std::max(rear, close * behind * lane);
        }
        // Two filters on the 60 Hz clock. Rise ahead of a crossing and
        // settle more slowly so adjacent soldiers do not pump the camera.
        const float target = 7.f * rear + 6.f * std::clamp((pressure - 2.f) / 6.f, 0.f, 1.f);
        demand += (target - demand) * (target > demand ? .18f : .030f);
        lift += std::clamp((demand - lift) * .135f, -.19f, .4f);
    }

    float pitch(float manual) const
    {
        // Preserve the ends of the player's tilt range.
        const float weight = manual < 11.f ? (manual + 5.f) / 16.f : (30.f - manual) / 19.f;
        return manual + lift * std::clamp(weight, 0.f, 1.f);
    }

    static float arm(float pivotY, float backY, bool locked)
    {
        const float length = locked ? 3.07f : 3.62f;
        if (std::abs(backY) < .001f)
            return length;
        const float edge = backY > 0 ? bank : -bank;
        return std::clamp((edge - pivotY) / backY, 1.05f, length);
    }
};
} // namespace Pass

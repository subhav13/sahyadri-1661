#pragma once

#include "PassFight.h"
#include <cmath>

namespace Pass
{
enum class Sound
{
    Tread,
    Swing,
    Ward,
    Steel,
    Ravine
};

struct SoundEvent
{
    int step;
    Sound sound;
    float db;
    float pitch;
};

// Schedule voices on the input clock. Hit stops consume time on this clock
// while the animation and combat tick stay still.
struct Foley
{
    int step = 0, nextRank = 0;
    float stride = 0;

    template <typename Output>
    void advance(Fight &fight, const Input &input, Output play)
    {
        ++step;
        const bool resting = fight.ended() || fight.freeze > 0;
        const int previous = fight.heroPose().clip;
        const Vec start = fight.hero;
        fight.step(input);
        if (resting)
            return;

        const float pitch = float(1. + .078 * std::sin(step * 2.37));
        stride += (fight.hero - start).length();
        if (stride > .93f)
        {
            play(SoundEvent{step, Sound::Tread, -4.f, pitch});
            stride = std::fmod(stride, .93f);
        }
        const int clip = fight.heroPose().clip;
        if (clip != previous && ((clip >= 2 && clip <= 5) || clip == 7))
            play(SoundEvent{step, Sound::Swing, -12.f, clip == 4 ? pitch * .8f : pitch});

        if (fight.freeze > 0)
        {
            const auto cue = fight.cue;
            if (cue == Cue::Shield || cue == Cue::Parry || cue == Cue::Block || cue == Cue::Counter)
                play(SoundEvent{step, Sound::Steel, -6.f, pitch});
            play(SoundEvent{step, Sound::Ward, cue == Cue::Open ? -3.f : -7.f, .9f * pitch});
        }
        if (step >= nextRank && fight.yielded < fight.size)
        {
            float closest = 10.f;
            for (int i = 0; i < fight.size; ++i)
            {
                if (fight.pose(i).clip != 1)
                    continue;
                const float d = (fight.soldiers[i].pos - fight.hero).length();
                if (d < closest)
                    closest = d;
            }
            if (closest < 10.f)
                play(SoundEvent{step, Sound::Tread, -12.f - closest, 1.08f * pitch});
            nextRank = step + 6 + int(6. * std::abs(std::sin(step * .372)));
        }
    }
};
} // namespace Pass

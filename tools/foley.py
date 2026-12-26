"""Original, deterministic mono PCM for the editor import. Python standard library only."""
import array
import math
import random
import sys
import wave
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "Unreal/Import/Audio"
root.mkdir(exist_ok=True)
rate = 44100
rng = random.Random(1661)


def sound(name, length, layers):
    samples = [0.] * int(rate * length)
    for start, hz, end, decay, gain, attack in layers:
        phase = low = 0.
        for i in range(int(start * rate), len(samples)):
            t = i / rate - start
            t = max(0., t)
            envelope = min(1., t / attack) * math.exp(-t / decay)
            if hz > 0:
                phase += math.tau * (end + (hz - end) * math.exp(-t * 9)) / rate
                value = math.sin(phase + .11 * math.sin(32 * t))
            else:
                low += (rng.uniform(-1, 1) - low) * end
                value = low
            samples[i] += gain * envelope * value
    peak = max(map(abs, samples))
    pcm = array.array('h', (int(27000 * s / peak * min(1, (len(samples) - i) / 640))
                            for i, s in enumerate(samples)))
    if sys.byteorder != 'little':
        pcm.byteswap()
    with wave.open(str(root / (name + '.wav')), 'wb') as f:
        f.setparams((1, 2, rate, 0, 'NONE', ''))
        f.writeframes(pcm.tobytes())


sound('Horn', 3.1, [(delay, 168 * n, 218 * n, .92, level / n, .19)
                    for n in range(1, 8) for delay, level in [(0, 1), (.43, .31), (.84, .13)]])
for name, base in [('Steel', 1110), ('Guard', 338), ('Ring', 1680)]:
    sound(name, .86, [(0, base * n, base * n * .98, .19 / n, .6 / n, .001)
                      for n in (1, 1.49, 2.12, 3.88)] +
          [(0, 0, .8, .03, 1.4, .001), (.01, 139, 70, .074, .82, .002)])
for name, length, cutoff, attack in [('Cloth', .42, .57, .12), ('Breath', .67, .085, .21),
                                      ('Step', .25, .17, .015), ('Water', .45, .43, .025)]:
    sound(name, length, [(0, 0, cutoff, length * .27, 1, attack),
                         (attack, 0, cutoff * .45, length * .19, .7, attack)])
sound('Shot', 1.6, [(delay, 0, .72, .11, vol, .001) for delay, vol in [(0, 1), (.2, .3), (.6, .1)]]
      + [(0, 159, 48, .23, .9, .002), (.036, 0, .063, .41, .85, .005)])
sound('Volley', 1.3, [(k * .039, 0, .27, .13, .7, .035) for k in range(13)]
      + [(k * .039, 1400 + k * 60, 680, .1, .09, .06) for k in range(10)])
sound('Retreat', 1.8, [(k * .134, 130, 61, .087, 1 - k * .08, .007) for k in range(11)]
      + [(k * .134, 0, .22, .1, 1 - k * .08, .012) for k in range(11)])
sound('Birds', 2.7, [(t, f, f * .73, .071, .55, .035)
                     for t, f in [(.56, 3120), (.83, 3340), (.94, 3750), (1.8, 2910)]]
      + [(0, 0, .016, 3, .8, .48)])

"""Render the game's event clock to PCM while the viewport runs offscreen."""
from array import array
from collections import Counter
import csv
from pathlib import Path
import sys
import wave

RATE = 48000
TICK = RATE // 60
VOICES = ('Tread', 'Swing', 'Ward', 'Steel')


def cues(path, seconds):
    events = []
    last = 1
    seen = set()
    with path.open(encoding='utf-8-sig', newline='') as stream:
        for row in csv.DictReader(stream):
            step, index = int(row['step']), int(row['sound'])
            db, pitch = float(row['db']), float(row['pitch'])
            if not (last <= step <= seconds * 60 and 0 <= index < len(VOICES)
                    and -24 <= db <= -3 and .7 <= pitch <= 1.2):
                raise ValueError(f'Out of range sound event {row}')
            if step != last:
                seen.clear()
            # Footsteps for the officer and the column may coincide.
            voice = VOICES[index]
            key = (voice, voice == 'Tread' and db == -4)
            if key in seen:
                raise ValueError(f'Duplicate sound event {row}')
            last = step
            seen.add(key)
            events.append(((step - 1) * TICK, voice, 10 ** (db / 20), pitch))
    if {e[1] for e in events} != set(VOICES):
        raise ValueError('Incomplete encounter sound trace')
    return events


def pcm(folder, name, channels):
    with wave.open(str(folder / (name + '.wav')), 'rb') as source:
        if source.getparams()[:3] != (channels, 2, RATE) or not source.getnframes():
            raise ValueError('Expected 48 kHz PCM for ' + name)
        samples = array('h', source.readframes(source.getnframes()))
    if sys.byteorder != 'little':
        samples.byteswap()
    return samples


def mix(folder: Path, trace: Path, target: Path, seconds: int):
    events = cues(trace, seconds)
    breeze = pcm(folder, 'Ravine', 2)
    effects = {name: pcm(folder, name, 1) for name in VOICES}
    count = RATE * seconds
    bus = array('f', [0.]) * count
    for start, voice, gain, pitch in events:
        src = effects[voice]
        # The trigger is on an exact 800-sample boundary. Pitch changes
        # the playback rate of that voice alone.
        for i in range(min(count - start, int((len(src) - 1) / pitch))):
            position = i * pitch
            j = int(position)
            bus[start + i] += gain * (src[j] + (src[j+1] - src[j]) * (position - j))
    stereo = array('h')
    bed = 10 ** (-6 / 20)
    peak = 0
    for i, effect in enumerate(bus):
        j = (2*i) % len(breeze)
        fade = min(1., (i+1)/480, (count-i)/2400)
        for ambient in (breeze[j], breeze[j+1]):
            value = round((effect + bed * ambient) * fade)
            if abs(value) > 32767:
                raise ValueError('Sound mix clipping')
            peak = max(peak, abs(value))
            stereo.append(value)
    if peak < 1024:
        raise ValueError('Sound mix unexpectedly quiet')
    if sys.byteorder != 'little':
        stereo.byteswap()
    with wave.open(str(target), 'wb') as result:
        result.setparams((2, 2, RATE, count, 'NONE', 'not compressed'))
        result.writeframes(stereo.tobytes())
    return {'source': 'Offline mix of in-game samples from 60 Hz capture events',
            'sample_rate': RATE, 'sample_frames': count, 'peak_pcm': peak,
            'cues': dict(Counter(e[1] for e in events))}

"""Mix the same original cues at the positions recorded by the portable renderer."""
import array
import json
import subprocess
import sys
import wave
from pathlib import Path
from math import hypot

out = Path('output')
tag = sys.argv[1] if len(sys.argv) == 2 else 'drill'
tape = json.loads((out / f'{tag}-audio.json').read_text())
rate = 44100
audio = {}
length = tape['frames'] * rate // 30
left, right = array.array('f', [0]) * length, array.array('f', [0]) * length
for time, label, x, y, volume in tape['audio']:
    if label not in audio:
        with wave.open(f'Unreal/Import/Audio/{label}.wav', 'rb') as source:
            assert source.getframerate() == rate and source.getnchannels() == 1
            track = array.array('h')
            track.frombytes(source.readframes(source.getnframes()))
            if sys.byteorder != 'little':
                track.byteswap()
            audio[label] = track
    amp = volume / (1 + .12 * hypot(x, y))
    offset = round(time * rate)
    pan = max(-.9, min(.9, y / 8))
    for i, sample in enumerate(audio[label][:length-offset], offset):
        left[i] += sample * amp * ((1-pan)/2)**.5
        right[i] += sample * amp * ((1+pan)/2)**.5
both = array.array('h')
for l, r in zip(left, right):
    both.extend(int(max(-31000, min(31000, s))) for s in (l, r))
if sys.byteorder != 'little':
    both.byteswap()
with wave.open(str(out / f'{tag}-mix.wav'), 'wb') as f:
    f.setparams((2, 2, rate, 0, 'NONE', ''))
    f.writeframes(both.tobytes())
subprocess.run(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error',
                '-i', str(out / f'{tag}-silent.mp4'), '-i', str(out / f'{tag}-mix.wav'),
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart',
                str(out / f'FirstLight-{tag}.mp4')], check=True)

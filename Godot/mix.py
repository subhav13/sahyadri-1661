"""Encode a fixed 20 fps game run and mix the game's logged sound cues offline."""
import argparse
from pathlib import Path
import subprocess
import numpy as np

sound = Path(__file__).parent / 'game/sound'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('frames', type=Path, help='Frame directory with the matching .log next to it')
parser.add_argument('movie', type=Path)
opts = parser.parse_args()
frames = sorted(opts.frames.glob('*.png'))
log = opts.frames.with_suffix('.log').read_text(encoding='utf-8')
if not frames or 'FIRST_LIGHT 113 actors' not in log or 'ERROR:' in log:
    raise SystemExit('Incomplete or failed Godot run')
if not all(p.name == f'{n:05}.png' for n,p in enumerate(frames)):
    raise SystemExit('Discontinuous frame sequence')
if f'SAVED {len(frames)} steps=' not in log or '--' in opts.movie.name[:2]:
    raise SystemExit('Missing final frame confirmation or invalid filename')
rate = 48000
samples = len(frames)*rate//20

def decode(path):
    raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(path),
                                    '-ar',str(rate),'-ac','2','-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4').reshape(-1,2)

# The mixer is decoupled from wall time. The graphics driver may take seconds
# per frame, while the control loop always advances at 60 steps per game second.
bed = decode(sound/'ravine.ogg')
out = np.tile(bed, (samples//len(bed)+1, 1))[:samples] * 10**(-6/20)
sounds = {p.stem:decode(p) for p in sound.glob('*.wav')}
hits = 0
for line in log.splitlines():
    if not line.startswith('EVENT '):
        continue
    _, step, name, gain, pitch = line.split()
    offset = int(step)*rate//60
    wave = sounds[name]
    if offset >= samples:
        continue
    width = min(int(len(wave)/float(pitch)),samples-offset)
    at = np.arange(width)*float(pitch)
    for c in range(2):
        out[offset:offset+width,c] += (10**(float(gain)/20)*np.interp(at,np.arange(len(wave)),wave[:,c]))
    hits += 1
if not hits:
    raise SystemExit('Missing audio cues. Enable --events on the run.')
out[-2400:] *= np.linspace(1,0,2400)[:,None]
out *= min(1.,.92/np.max(np.abs(out)))
print(len(frames), 'frames and',hits,'event sounds;',len(out)/rate,'seconds')
subprocess.run(['ffmpeg','-v','error','-n','-framerate','20','-start_number','0',
                '-i',str(opts.frames/'%05d.png'),'-f','f32le','-ar',str(rate),'-ac','2','-i','pipe:0',
                '-c:v','libx264','-threads','3','-pix_fmt','yuv420p','-preset','medium','-crf','14',
                '-c:a','aac','-b:a','192k','-movflags','+faststart',str(opts.movie)],
                input=out.astype('<f4').tobytes(),check=True)

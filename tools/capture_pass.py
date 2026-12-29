"""Run FirstLight in a clean standalone UE game on a private NVIDIA host."""
import argparse
import csv
import hashlib
import json
import math
import os
from pathlib import Path
import re
import shutil
import statistics
import subprocess
import sys
import time
import pass_audio

ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT, FPS, SECONDS = 1920, 1080, 30, 30
FRAMES = FPS * SECONDS
FRAME_BYTES = WIDTH * HEIGHT * 4


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(*args):
    return subprocess.check_output(args, text=True, cwd=ROOT, timeout=120).strip()


def commands(ue, out, windows, voyager=False):
    engine = ue / 'Engine'
    stage = out / 'Unreal'
    project = str(stage / 'Sahyadri.uproject')
    target = 'Win64' if windows else 'Linux'
    build = engine / 'Build/BatchFiles' / ('Build.bat' if windows else 'Linux/Build.sh')
    exe = engine / 'Binaries' / target / ('UnrealEditor.exe' if windows else 'UnrealEditor')
    common = ['-unattended', '-nop4', '-nosplash', '-nosound', '-RenderOffscreen',
              '-NoVSync', '-d3d12' if windows else '-vulkan', '-sm6', '-NoScreenMessages']
    # Use the provider's shader cache and avoid starting Zen in the GPU box.
    editor = ['/usr/local/bin/ue', 'editor'] if voyager else [str(exe)]
    if voyager:
        common.append('-corelimit=8')
    yield 'build', [str(build), 'SahyadriEditor', target, 'Development', '-Project=' + project,
                    '-WaitMutex', '-NoHotReloadFromIDE']
    yield 'import', [*editor, project, *common, '-abslog=' + str(out / 'import.log'),
                     '-ExecutePythonScript=' + str(stage / 'Content/Python/build_pass.py')]
    for mode in ['Benchmark', 'Capture']:
        name = mode.lower()
        yield name, [*editor, project, '/Game/Pass/FirstLight', '-game', *common, '-windowed',
                     '-ForceRes', f'-ResX={WIDTH}', f'-ResY={HEIGHT}', '-Pass' + mode,
                     '-ExecCmds=r.ScreenPercentage 100,r.ScreenshotDelegate 1',
                     '-abslog=' + str(out / (name + '.log'))]


def check_log(text, mode):
    require(not re.search(r'PASS_FAILED|Fatal error:|Failed to compile Material|Unmatched material|'
                          r'LogPython: Error:|LogShaderCompilers: Error:', text, re.I),
            'Engine reported a failure. Check ' + mode + '.log')
    if mode == 'import':
        require('FirstLight saved.' in text, 'No level save confirmation')
        return
    device = re.search(r'PASS_DEVICE rhi=(D3D12|Vulkan) gpu=([^\r\n]+)', text, re.I)
    require(device and not re.search('llvmpipe|software|warp|swiftshader', device[2], re.I),
            'Missing hardware RHI confirmation')
    match = re.search(r'PASS_COMPLETE frames=(\d+) steps=(\d+) tick=(\d+) hp=(\d+) parries=(\d+) yielded=(\d+)', text)
    require(match, 'No successful ' + mode + ' end marker')
    return (device[1], device[2].strip()), tuple(map(int, match.groups()))


def trace(path, totals, fixed):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        rows = list(csv.DictReader(stream))
    require(len(rows) == totals[0] and len(rows) >= 2, 'Trace length mismatch')
    last = tuple(int(rows[-1][field]) for field in ('steps', 'tick', 'hp', 'parries', 'yielded'))
    require(last == totals[1:] and last[0] == 1800 and min(last) > 0, 'Incomplete combat trace')
    require(not fixed or len(rows) == FRAMES, 'Wrong capture length')
    times = []
    steps = tick = 0
    for i, row in enumerate(rows, 1):
        ms = float(row['wall_ms'])
        require(int(row['frame']) == i and math.isfinite(ms) and ms > 0, 'Bad frame time or index')
        current = int(row['steps'])
        current_tick = int(row['tick'])
        require(steps <= current <= steps + 9 and tick <= current_tick <= tick + current - steps,
                'Invalid simulation progress')
        require(not fixed or current == 2*i, 'Lost fixed step')
        steps, tick = current, current_tick
        times.append(ms)
    if fixed:
        return {'frames': len(rows), 'playback_fps': FPS}
    ordered = sorted(times)
    return {'frames': len(rows), 'average_fps': round(1000/statistics.mean(times), 2),
            'wall_seconds': round(sum(times)/1000, 3), 'median_ms': statistics.median(times),
            'p95_ms': ordered[math.ceil(.95*len(times))-1], 'worst_ms': max(times),
            'frames_over_33ms': sum(t > 1000/30 for t in times)}


def verify_pixels(raw):
    require(raw.stat().st_size == FRAMES * FRAME_BYTES, 'Incomplete BGRA stream')
    # Sample the central region, avoiding status text and bars.
    signatures = set()
    with raw.open('rb') as stream:
        for frame in range(FPS//2, FRAMES, FPS):
            stream.seek(frame*FRAME_BYTES)
            pixels = stream.read(FRAME_BYTES)
            green = bytes(pixels[(y*WIDTH + x)*4 + 1] for y in range(HEIGHT//4, HEIGHT*3//4, 17)
                          for x in range(WIDTH//4, WIDTH*3//4, 17))
            require(max(green) - min(green) > 12, f'Blank or uniform frame at {frame}')
            signatures.add(hashlib.sha256(green).digest())
    require(len(signatures) >= SECONDS * .9, 'Viewport appears frozen')


def encode(raw, movie, audio):
    verify_pixels(raw)
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-n', '-f', 'rawvideo', '-pixel_format', 'bgra',
                    '-video_size', f'{WIDTH}x{HEIGHT}', '-framerate', str(FPS), '-i', str(raw),
                    '-i', str(audio), '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '224k',
                    '-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-pix_fmt', 'yuv420p',
                    '-movflags', '+faststart', str(movie)], check=True, timeout=900)
    video = json.loads(read('ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_frames',
                            '-show_streams', '-of', 'json', str(movie)))['streams'][0]
    require((video['width'], video['height'], int(video['nb_read_frames'])) == (WIDTH, HEIGHT, FRAMES)
            and abs(float(video['duration']) - SECONDS) < .01, 'Encoded video disagrees with raw frames')
    tracks = json.loads(read('ffprobe', '-v', 'error', '-select_streams', 'a',
                             '-show_streams', '-of', 'json', str(movie)))['streams']
    require(len(tracks) == 1 and tracks[0]['channels'] == 2 and int(tracks[0]['sample_rate']) == pass_audio.RATE
            and abs(float(tracks[0]['start_time']) - float(video['start_time'])) < .001
            and abs(float(tracks[0]['duration']) - SECONDS) < .01, 'Sound and picture timing disagree')
    with movie.open('rb') as stream:
        digest = hashlib.sha256()
        for block in iter(lambda: stream.read(1 << 20), b''):
            digest.update(block)
    return digest.hexdigest()


def check_engine(version, voyager):
    expected = (5, 9, 0) if voyager else (5, 5)
    actual = tuple(version.get(k) for k in ('MajorVersion', 'MinorVersion', 'PatchVersion'))
    require(actual[:len(expected)] == expected, 'Expected UE ' + '.'.join(map(str, expected)))


def prepare_voyager(project):
    """Apply beta compatibility settings only to the isolated build copy."""
    descriptor = project / 'Sahyadri.uproject'
    config = json.loads(descriptor.read_text())
    require(config['EngineAssociation'] == '5.5', 'Unexpected source project version')
    config['EngineAssociation'] = '5.9'
    descriptor.write_text(json.dumps(config, indent=2) + '\n')
    for name in ('Sahyadri', 'SahyadriEditor'):
        target = project / 'Source' / (name + '.Target.cs')
        source = target.read_text()
        require(source.count('BuildSettingsVersion.V5;') == 1, 'Check target settings for ' + name)
        target.write_text(source.replace('BuildSettingsVersion.V5;', 'BuildSettingsVersion.Latest;'))
    # The provider currently disables Nanite for its packaged Linux games
    # after GPU hangs. Use fallback geometry for the first editor run too.
    with (project / 'Config/DefaultEngine.ini').open('a') as ini:
        ini.write('\n[SystemSettings]\nr.Nanite=0\n')


def run(ue, out, plan, voyager=False):
    version = json.loads((ue / 'Engine/Build/Build.version').read_text(encoding='utf-8-sig'))
    check_engine(version, voyager)
    for name, args in plan:
        require(Path(args[0]).is_file(), f'Missing {name} executable {args[0]}')
    for utility in ['ffmpeg', 'ffprobe', 'nvidia-smi', 'git']:
        require(shutil.which(utility), 'Missing ' + utility)
    codecs = read('ffmpeg', '-v', 'error', '-encoders')
    require('libx264' in codecs and ' aac ' in codecs, 'Install FFmpeg with libx264 and AAC')
    gpu = read('nvidia-smi', '--query-gpu=name,driver_version,memory.total', '--format=csv')
    require(len(gpu.splitlines()) > 1, 'No NVIDIA hardware reported')
    revision = read('git', 'rev-parse', 'HEAD')
    require(not read('git', 'status', '--porcelain', '--', 'Unreal', 'tools/capture_pass.py', 'tools/pass_audio.py'),
            'Commit changes to the engine project and runner for reproducible captures')
    require(not out.exists(), 'Choose a fresh output folder to preserve previous runs')
    out.mkdir(parents=True)
    require(shutil.disk_usage(out).free > 30 * 2**30, 'Reserve 30 GiB for build, cache and raw capture')
    tracked = read('git', 'ls-files', '-z', '--', 'Unreal/Source', 'Unreal/Config', 'Unreal/Import',
                   'Unreal/Content/Python', 'Unreal/Sahyadri.uproject').strip('\0').split('\0')
    for path in tracked:
        (out / path).parent.mkdir(exist_ok=True, parents=True)
        shutil.copy2(ROOT / path, out / path)
    if voyager:
        prepare_voyager(out / 'Unreal')
    info = {'revision': revision, 'engine': version, 'nvidia_smi': gpu.splitlines(),
            'profile': 'voyager-5.9.0-beta-nanite-off' if voyager else 'native-5.5',
            'mode': 'UE standalone game (-game), automated player, 112 opponents, audio device disabled',
            'elapsed_seconds': {}}
    evidence = {}
    for name, args in plan:
        print('Starting', name, flush=True)
        started = time.monotonic()
        with (out / (name + '-console.log')).open('wb') as log:
            subprocess.run(args, cwd=out, stdout=log, stderr=subprocess.STDOUT, check=True, timeout=3600)
        info['elapsed_seconds'][name] = round(time.monotonic() - started, 2)
        if name == 'build':
            continue
        log = (out / (name + '.log')).read_text(encoding='utf-8-sig', errors='replace')
        result = check_log(log, name)
        if name == 'import':
            require((out / 'Unreal/Content/Pass/FirstLight.umap').is_file(), 'Missing map')
            continue
        device, totals = result
        evidence[name] = device, totals[1:]
        csv_path = out / 'Unreal/Saved' / (name + '.csv')
        info[name] = trace(csv_path, totals, name == 'capture')
        shutil.copy2(csv_path, out / csv_path.name)
        print(name, info[name], flush=True)
    require(evidence['benchmark'] == evidence['capture'], 'GPU or combat results changed between runs')
    info['rhi'], info['gpu'] = device
    info['simulation'] = dict(zip(['steps', 'ticks', 'health', 'parries', 'surrenders'], totals[1:]))
    shutil.copy2(out / 'Unreal/Saved/foley.csv', out / 'foley.csv')
    audio = out / 'foley.wav'
    info['audio'] = pass_audio.mix(out / 'Unreal/Import/Audio', out / 'foley.csv', audio, SECONDS)
    info['video_sha256'] = encode(out / 'Unreal/Saved/Pass.bgra', out / 'FirstLight.mp4', audio)
    (out / 'evidence.json').write_text(json.dumps(info, indent=2) + '\n', encoding='utf-8')
    print(out / 'FirstLight.mp4')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ue', required=True, type=Path, help='UE root containing Engine')
    parser.add_argument('--out', required=True, type=Path, help='New private working folder')
    parser.add_argument('--dry-run', action='store_true', help='Print commands only, without checking hardware')
    parser.add_argument('--voyager-beta', action='store_true',
                        help='Try UE 5.9.0 on Linux in the disposable project copy only')
    args = parser.parse_args()
    require(not args.voyager_beta or sys.platform == 'linux', 'Voyager beta requires Linux')
    ue, out = args.ue.resolve(), args.out.resolve()
    plan = list(commands(ue, out, os.name == 'nt', args.voyager_beta))
    if args.dry_run:
        if args.voyager_beta:
            print('Linux UE 5.9.0 beta, latest target settings, Nanite off in the build copy')
        for name, argv in plan:
            print(name, json.dumps(argv))
        return
    require(os.name == 'nt' or sys.platform == 'linux', 'Requires Win64 or Linux')
    run(ue, out, plan, args.voyager_beta)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        sys.exit(f'Capture failed: {error}')

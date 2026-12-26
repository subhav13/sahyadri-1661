"""Offline regression checks. Fixtures never enter the game's evidence folder."""
import tempfile
from pathlib import Path
import unittest
from unittest.mock import patch
import shutil
import capture_pass as cap


class CaptureTests(unittest.TestCase):
    def test_launch_commands(self):
        for windows, driver in [(True, '-d3d12'), (False, '-vulkan')]:
            commands = dict(cap.commands(Path('Engine Location'), Path('Run 1'), windows))
            self.assertEqual(list(commands), ['build', 'import', 'benchmark', 'capture'])
            self.assertTrue(any(x.startswith('-ExecutePythonScript=') for x in commands['import']))
            for mode in ['benchmark', 'capture']:
                launch = commands[mode]
                self.assertIn('-game', launch)
                self.assertIn(driver, launch)
                self.assertNotIn('-nullrhi', launch)
                self.assertIn('/Game/Pass/FirstLight', launch)
                self.assertIn('-Pass' + mode.title(), launch)
                self.assertIn('-RenderOffscreen', launch)

    def test_fail_closed(self):
        done = 'PASS_COMPLETE frames=900 steps=1800 tick=1500 hp=50 parries=10 yielded=80'
        gpu = 'PASS_DEVICE rhi=Vulkan gpu=Test Device\n'
        self.assertEqual(cap.check_log(gpu + done, 'capture')[1][0], 900)
        for text in [done, gpu, gpu.replace('Vulkan', 'Null') + done, gpu + 'PASS_FAILED\n' + done,
                     gpu.replace('Test Device', 'llvmpipe') + done, 'Unmatched material x\n' + gpu + done,
                     'Failed to compile Material\n' + gpu + done]:
            with self.assertRaises(ValueError):
                cap.check_log(text, 'capture')
        with self.assertRaises(ValueError):
            cap.check_log('LogPython: Error: X\nFirstLight saved.', 'import')

    def test_trace(self):
        with tempfile.TemporaryDirectory() as tmp:
            csv = Path(tmp) / 'capture.csv'
            text = 'frame,wall_ms,steps,tick,hp,parries,yielded,x,y,yaw\n' + ''.join(
                f'{i},20,{i*2},{i*2},50,2,5,0,0,0\n' for i in range(1, 901))
            csv.write_text(text)
            end = (900, 1800, 1800, 50, 2, 5)
            self.assertEqual(cap.trace(csv, end, False)['average_fps'], 50)
            self.assertNotIn('average_fps', cap.trace(csv, end, True))
            for bad in [text.replace('1,20,2,2,', '1,20,0,0,'), text.replace('20,2,2,', 'nan,2,2,'),
                        text.replace('900,20,1800,1800,', '900,20,1799,1799,')]:
                csv.write_text(bad)
                with self.assertRaises(ValueError):
                    cap.trace(csv, end, True)

    @patch.multiple(cap, WIDTH=96, HEIGHT=80, FPS=4, SECONDS=3, FRAMES=12, FRAME_BYTES=96*80*4)
    def test_pixels(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'test.bgra'
            pattern = bytes(range(256)) * (cap.FRAME_BYTES // 256)
            for source in [bytes(3), bytes(cap.FRAME_BYTES*cap.FRAMES), pattern*cap.FRAMES]:
                path.write_bytes(source)
                with self.assertRaises(ValueError):
                    cap.verify_pixels(path)
            path.write_bytes(b''.join(pattern[i:] + pattern[:i] for i in range(cap.FRAMES)))
            cap.verify_pixels(path)
            if shutil.which('ffmpeg') and shutil.which('ffprobe'):
                self.assertEqual(len(cap.encode(path, Path(tmp) / 'test.mp4')), 64)


if __name__ == '__main__':
    unittest.main()

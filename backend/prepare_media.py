"""Generate short synthetic samples and compress them with FFmpeg."""
import shutil
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parent.parent
out = root / 'media'
out.mkdir(exist_ok=True)
ffmpeg = shutil.which('ffmpeg')
if not ffmpeg:
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        ffmpeg = get_ffmpeg_exe()
    except ImportError:
        raise SystemExit('FFmpeg was not found. Install the project requirements; see README.md.')

def run(*args):
    subprocess.run([ffmpeg, '-hide_banner', '-y', *args], check=True)

# Generated test pattern and tone mean no downloaded media or licensing is needed.
for quality, scale, bitrate, audio in [('best', '1280:720', '2500k', '128k'), ('save', '640:360', '500k', '64k')]:
    run('-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '30',
        '-vf', f'scale={scale}', '-c:v', 'libx264', '-preset', 'fast', '-b:v', bitrate,
        '-c:a', 'aac', '-b:a', audio, '-movflags', '+faststart', str(out / f'video-{quality}.mp4'))
for quality, bitrate in [('best', '192k'), ('save', '48k')]:
    run('-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100', '-t', '30',
        '-c:a', 'aac', '-b:a', bitrate, '-movflags', '+faststart', str(out / f'audio-{quality}.m4a'))
print('Demo media created in', out)

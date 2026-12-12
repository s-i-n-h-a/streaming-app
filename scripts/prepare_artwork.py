"""Generate catalogue artwork variants from the credited source images."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from prepare_media import ffmpeg_executable, run

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'artwork'
# Spritesheet geometry: columns, frame width, frame height, selected frame.
ART = {
    'big-buck-bunny.jpg': None, 'sintel.jpg': None,
    'caminandes.webp': (4, 320, 178, 2), 'coffee-run.webp': (5, 320, 134, 7),
    'tears-of-steel.webp': (110, 144, 81, 37), 'daily-dweebs.webp': (3, 320, 180, 4),
    'spring.webp': (7, 320, 132, 5), 'color-and-motion.jpg': None,
    'preserve-this-podcast.jpg': None, 'plain-txt-podcast.png': None,
}


def prepare_artwork(ffmpeg, names=None, missing_only=False):
    output = ROOT / 'optimized'
    output.mkdir(exist_ok=True)
    for name in (names if names is not None else ART):
        sprite = ART[name]
        filters = []
        if sprite:
            columns, width, height, frame = sprite
            filters.append(f'crop={width}:{height}:{(frame % columns) * width}:{(frame // columns) * height}')
        for variant, limit, quality in [('low', 240, 55), ('standard', 960, 78)]:
            target = output / f'{Path(name).stem}-{variant}.webp'
            if missing_only and target.is_file():
                continue
            scale = f"scale=w='min({limit},iw)':h=-1"
            run(ffmpeg, '-i', ROOT / name, '-vf', ','.join([*filters, scale]),
                '-frames:v', '1', '-c:v', 'libwebp', '-quality', str(quality),
                target)


def main():
    prepare_artwork(ffmpeg_executable())


if __name__ == '__main__':
    main()

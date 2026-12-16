"""Prepare local video and audio for HLS and progressive playback with FFmpeg."""
import argparse
import errno
import filecmp
import math
import os
import re
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from media_library import (
    COVERS, DEMOS, EXTENSIONS, MEDIA, PROCESSED, SOURCE_FOLDERS, cover_revision, hls_segments, is_cover, progressive_name,
    source_from_file, sources,
)

# Adapted from tcm_project/backend/src/transcoder.js. Keep the 360p video and
# low-rate audio profiles from streaming-app for the low-bandwidth demo.
VIDEO_PROFILES = {
    '1080p': (1920, 1080, '5000k', '192k'),
    '720p': (1280, 720, '2800k', '128k'),
    '480p': (854, 480, '1400k', '96k'),
    '360p': (640, 360, '500k', '64k'),
}
AUDIO_PROFILES = {'best': '128k', 'save-data': '48k'}
SEGMENT_SECONDS = 6
AUDIO_LANGUAGES = {
    'eng': ('en', 'English'), 'por': ('pt', 'Português'), 'spa': ('es', 'Español'),
    'fra': ('fr', 'Français'), 'fre': ('fr', 'Français'), 'deu': ('de', 'Deutsch'),
    'ger': ('de', 'Deutsch'), 'ita': ('it', 'Italiano'),
}


def ffmpeg_executable():
    executable = os.environ.get('FFMPEG_PATH') or shutil.which('ffmpeg')
    if executable:
        return executable
    local_executable = MEDIA.parent / '.tools' / ('ffmpeg.exe' if os.name == 'nt' else 'ffmpeg')
    if local_executable.is_file():
        return local_executable
    try:
        from imageio_ffmpeg import get_ffmpeg_exe
        return get_ffmpeg_exe()
    except (ImportError, RuntimeError) as error:
        raise RuntimeError('Install FFmpeg or the project requirements. See README.md.') from error


def run(ffmpeg, *args):
    subprocess.run([ffmpeg, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', *args], check=True)


def demo_input(ffmpeg, kind, output):
    tone = ['-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100']
    if kind == 'video':
        path = output / 'demo.mp4'
        run(ffmpeg, '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25', *tone,
            '-t', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16',
            '-c:a', 'aac', '-b:a', '192k', path)
    else:
        path = output / 'demo.wav'
        run(ffmpeg, *tone, '-t', '30', path)
    return path


def encode(ffmpeg, source, kind, profile, folder):
    folder.mkdir()
    output = folder / progressive_name(kind)
    if kind == 'video':
        width, height, bitrate, audio_bitrate = VIDEO_PROFILES[profile]
        # A fixed output canvas makes the advertised HLS resolutions accurate.
        scale = (f"scale=w='2*max(1,trunc(min({width},{height}*dar)/2))':"
                 f"h='2*max(1,trunc(min({height},{width}/dar)/2))',"
                 f'pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1')
        run(ffmpeg, '-i', source, '-map', '0:v:0', '-map', '0:a:0?',
            '-vf', scale, '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'veryfast',
            '-crf', '21', '-maxrate', bitrate, '-bufsize', f'{2 * int(bitrate[:-1])}k',
            '-sc_threshold', '0',
            '-force_key_frames', f'expr:gte(t,n_forced*{SEGMENT_SECONDS})',
            '-c:a', 'aac', '-b:a', audio_bitrate, '-ac', '2', '-movflags', '+faststart', output)
    else:
        run(ffmpeg, '-i', source, '-map', '0:a:0', '-vn', '-c:a', 'aac',
            '-b:a', AUDIO_PROFILES[profile], '-ac', '2', '-movflags', '+faststart', output)

    # Package the already compressed streams without encoding a second time.
    package_hls(ffmpeg, output, folder, '-map', '0', '-c', 'copy')


def package_hls(ffmpeg, source, folder, *options):
    run(ffmpeg, '-i', source, *options,
        '-f', 'hls', '-hls_time', str(SEGMENT_SECONDS), '-hls_playlist_type', 'vod',
        '-hls_flags', 'independent_segments',
        '-hls_segment_filename', folder / 'segment_%03d.ts', folder / 'index.m3u8')


def peak_bandwidth(folder):
    return math.ceil(max(size * 8 / duration for duration, size in hls_segments(folder / 'index.m3u8')))


def prepare_audio_group(ffmpeg, source, bundle):
    probe = subprocess.run([ffmpeg, '-nostdin', '-hide_banner', '-i', source],
                           capture_output=True, text=True, errors='replace')
    languages = re.findall(r'^\s*Stream #0:\d+(?:\[[^\]]+\])?(?:\(([\w-]+)\))?: Audio:',
                           probe.stderr, re.MULTILINE)
    if len(languages) < 2:
        return [], 0
    renditions = []
    labels = set()
    extra_bandwidth = 0
    for index, code in enumerate(languages):
        language, name = AUDIO_LANGUAGES.get(code, (code.lower(), ''))
        if not name or name in labels:
            name = 'Original audio' if index == 0 else f'Track {index + 1}'
            if language and language != 'und' and language.isascii():
                name = f'{language.upper()} ({index + 1})'
        labels.add(name)
        default = 'YES' if index == 0 else 'NO'
        rendition = f'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="audio",NAME="{name}",DEFAULT={default},AUTOSELECT=YES'
        if re.fullmatch(r'[a-z]{2,3}(?:-[a-z0-9]{2,8})*', language) and language != 'und':
            rendition += f',LANGUAGE="{language}"'
        if index:
            folder = bundle / f'audio-{index}'
            folder.mkdir()
            package_hls(ffmpeg, source, folder, '-map', f'0:a:{index}', '-c:a', 'aac', '-b:a', '128k', '-ac', '2')
            extra_bandwidth = max(extra_bandwidth, peak_bandwidth(folder))
            rendition += f',URI="{folder.name}/index.m3u8"'
        renditions.append(rendition)
    return renditions, extra_bandwidth


def write_playlist(path, lines):
    path.write_text('\n'.join(lines) + '\n', encoding='utf-8')


def prepare(ffmpeg, source):
    generation = source.generation()
    destination = PROCESSED / generation
    if destination.is_dir():
        return
    PROCESSED.mkdir(parents=True, exist_ok=True)
    print(f'Preparing {source.title} ({source.kind})', flush=True)
    with TemporaryDirectory(prefix='.prepare-', dir=PROCESSED) as temp:
        work = Path(temp)
        input_path = demo_input(ffmpeg, source.kind, work) if source.demo else source.path
        bundle = work / 'bundle'
        bundle.mkdir()
        profiles = VIDEO_PROFILES if source.kind == 'video' else AUDIO_PROFILES
        for profile in profiles:
            print(f'  Encoding {profile}...', flush=True)
            encode(ffmpeg, input_path, source.kind, profile, bundle / profile)
        if source.kind == 'video':
            audio_group, extra_bandwidth = prepare_audio_group(ffmpeg, input_path, bundle)
            header = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-INDEPENDENT-SEGMENTS', *audio_group]
            master = header.copy()
            for profile, (width, height, *_rates) in reversed(VIDEO_PROFILES.items()):
                bandwidth = peak_bandwidth(bundle / profile) + extra_bandwidth
                audio_attribute = ',AUDIO="audio"' if audio_group else ''
                rendition = [
                    f'#EXT-X-STREAM-INF:BANDWIDTH={bandwidth},RESOLUTION={width}x{height}{audio_attribute}',
                    f'{profile}/index.m3u8',
                ]
                master.extend(rendition)
                if audio_group:
                    write_playlist(bundle / f'{profile}.m3u8', [*header, *rendition])
            write_playlist(bundle / 'master.m3u8', master)
        if source.generation() != generation:
            raise RuntimeError(f'{source.path.name} changed during preparation. Run the command again.')
        try:
            bundle.rename(destination)
        except OSError as error:
            if error.errno not in (errno.EEXIST, errno.ENOTEMPTY) or not destination.is_dir():
                raise


def copy_into_library(source, destination):
    if not destination.exists() and not destination.is_symlink():
        with TemporaryDirectory(prefix='.import-', dir=destination.parent) as temp:
            staged = Path(temp) / destination.name
            shutil.copy2(source, staged)
            try:
                # Publish a complete copy while preserving any concurrent import.
                os.link(staged, destination)
                return
            except FileExistsError:
                pass
    if destination.is_symlink() or not destination.is_file() or not filecmp.cmp(source, destination, shallow=False):
        raise FileExistsError(f'A different file already exists at {destination}. Choose a different filename.')


def import_source(path):
    path = path.expanduser().absolute()
    kind = next((name for name, extensions in EXTENSIONS.items() if path.suffix.lower() in extensions), None)
    if kind is None or path.name.startswith('.') or not path.is_file():
        raise ValueError(f'Choose a supported video or audio file: {path}')
    folder = MEDIA / 'library' / SOURCE_FOLDERS[kind]
    folder.mkdir(parents=True, exist_ok=True)
    destination = folder / path.name
    copy_into_library(path, destination)
    captions = path.with_suffix('.vtt')
    if kind == 'video' and captions.is_file():
        copy_into_library(captions, destination.with_suffix('.vtt'))
    return source_from_file(kind, destination)


def prepare_covers(ffmpeg):
    if not COVERS.is_dir():
        return
    root = PROCESSED / 'covers'
    root.mkdir(parents=True, exist_ok=True)
    for path in sorted(COVERS.iterdir()):
        if not is_cover(path):
            continue
        revision = cover_revision(path)
        destination = root / revision
        if all((destination / f'{size}.webp').is_file() for size in ('low', 'standard')):
            continue
        print(f'Preparing cover {path.name}', flush=True)
        with TemporaryDirectory(prefix='.cover-', dir=root) as temp:
            work = Path(temp)
            for size, limit, quality in (('low', 240, 55), ('standard', 960, 78)):
                run(ffmpeg, '-i', path, '-vf', f"scale=w='min({limit},iw)':h=-1", '-frames:v', '1',
                    '-c:v', 'libwebp', '-quality', str(quality), work / f'{size}.webp')
            if cover_revision(path) != revision:
                raise RuntimeError(f'{path.name} changed during preparation. Run the command again.')
            destination.mkdir(exist_ok=True)
            for size in ('low', 'standard'):
                (work / f'{size}.webp').replace(destination / f'{size}.webp')


def main():
    parser = argparse.ArgumentParser(description='Import and prepare media for the local streaming catalogue.')
    parser.add_argument('files', nargs='*', type=Path,
                        help='video or audio files to import; omit to prepare the existing library and samples')
    args = parser.parse_args()
    try:
        ffmpeg = ffmpeg_executable()
    except RuntimeError as error:
        raise SystemExit(str(error)) from error
    failed = False
    inputs = args.files if args.files else (*DEMOS.values(), *sources())
    for item in inputs:
        try:
            source = import_source(item) if isinstance(item, Path) else item
            prepare(ffmpeg, source)
        except (OSError, RuntimeError, ValueError, subprocess.CalledProcessError) as error:
            name = item.name if isinstance(item, Path) else item.title
            print(f'Could not prepare {name}: {error}', flush=True)
            failed = True
    try:
        prepare_covers(ffmpeg)
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f'Could not prepare covers: {error}', flush=True)
        failed = True
    if failed:
        raise SystemExit(1)
    print('Prepared media is available in', PROCESSED)


if __name__ == '__main__':
    main()

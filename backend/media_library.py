"""Discover local source files and describe the prepared assets served to the player."""
import hashlib
import json
import math
import re
from dataclasses import dataclass
from os import fsencode
from pathlib import Path
from urllib.parse import quote

MEDIA = Path(__file__).resolve().parent.parent / 'media'
PROCESSED = MEDIA / 'processed'
COVERS = MEDIA / 'imagens'
COVER_EXTENSIONS = {'.avif', '.gif', '.jpeg', '.jpg', '.png', '.webp'}
SOURCE_FOLDERS = {'video': 'videos', 'audio': 'audio'}
EXTENSIONS = {
    'video': {'.mp4', '.mov', '.mkv', '.webm', '.m4v'},
    'audio': {'.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac'},
}
PROFILES = {'video': ('1080p', '720p', '480p', '360p'), 'audio': ('best', 'save-data')}
LEGACY_FILES = {
    'video': {'best': 'video-best.mp4', 'save-data': 'video-save.mp4'},
    'audio': {'best': 'audio-best.m4a', 'save-data': 'audio-save.m4a'},
}
LEGACY_PROFILES = {
    'video': {'best': '1080p', 'save-data': '360p'},
    'audio': {'best': 'best', 'save-data': 'save-data'},
}
FORMAT_VERSION = '1'
VIDEO_FORMAT_VERSION = '2'


@dataclass(frozen=True)
class Source:
    id: str
    kind: str
    title: str
    path: Path
    demo: bool = False

    def generation(self, previous=False):
        version = VIDEO_FORMAT_VERSION if self.kind == 'video' and not previous else FORMAT_VERSION
        if self.demo:
            return f'{self.id}-{version}'
        stat = self.path.stat()
        revision = f'{version}:{stat.st_size}:{stat.st_mtime_ns}'
        return f'{self.id}-{hashlib.sha256(revision.encode()).hexdigest()[:12]}'


def prepared_generation(source):
    current = source.generation()
    return current if (PROCESSED / current).is_dir() else source.generation(previous=True)


DEMOS = {
    'video': Source('demo-video', 'video', 'Sample video', MEDIA / 'demo-source.mp4', True),
    'audio': Source('demo-audio', 'audio', 'Sample audio', MEDIA / 'demo-source.wav', True),
}


def sources():
    for kind, folder in SOURCE_FOLDERS.items():
        root = MEDIA / 'library' / folder
        if not root.is_dir():
            continue
        for path in sorted(root.iterdir(), key=lambda entry: (entry.name.casefold(), entry.name)):
            if path.name.startswith('.') or path.is_symlink() or not path.is_file() or path.suffix.lower() not in EXTENSIONS[kind]:
                continue
            yield source_from_file(kind, path)


def source_from_file(kind, path):
    key = hashlib.sha256(fsencode(path.name)).hexdigest()[:24]
    title = re.sub(r'[._-]+', ' ', path.stem).strip() or path.stem
    return Source(f'local-{kind}-{key}', kind, title, path)


def find_source(source_id):
    return next((source for source in sources() if source.id == source_id), None)


def caption_file(source, language=None):
    if source.kind != 'video' or source.demo:
        return None
    if language is not None and language not in ('en', 'pt'):
        return None
    path = source.path.with_suffix(f'.{language}.vtt' if language else '.vtt')
    return path if path.is_file() and not path.is_symlink() else None


def is_cover(path):
    return (
        not path.name.startswith('.') and path.suffix.lower() in COVER_EXTENSIONS
        and not path.is_symlink() and path.is_file()
    )


def cover_revision(path):
    stat = path.stat()
    revision = f'{path.name}:{stat.st_size}:{stat.st_mtime_ns}'
    return hashlib.sha256(fsencode(revision)).hexdigest()[:24]


def cover_variants(path):
    revision = cover_revision(path)
    directory = PROCESSED / 'covers' / revision
    variants = {size: f'/media/cover-variants/{revision}/{size}.webp'
                for size in ('low', 'standard') if (directory / f'{size}.webp').is_file()}
    return variants if len(variants) == 2 else None


def cover_urls():
    if not COVERS.is_dir():
        return {}
    covers = {}
    for path in sorted(COVERS.iterdir()):
        if is_cover(path):
            covers.setdefault(path.stem.casefold(), {
                'original': f'/media/covers/{quote(path.name)}', 'variants': cover_variants(path),
            })
    return covers


def progressive_name(kind):
    return 'stream.mp4' if kind == 'video' else 'stream.m4a'


def hls_segments(playlist):
    duration = None
    for line in playlist.read_text(encoding='utf-8').splitlines():
        if line.startswith('#EXTINF:'):
            duration = float(line.removeprefix('#EXTINF:').split(',')[0])
        elif line and not line.startswith('#') and duration:
            yield duration, (playlist.parent / line).stat().st_size
            duration = None


def video_metadata(source, generation):
    metadata = {}
    sidecar = source.path.with_suffix('.metadata.json')
    if not sidecar.is_symlink():
        try:
            data = json.loads(sidecar.read_text(encoding='utf-8'))
        except (OSError, ValueError):
            data = None
        if isinstance(data, dict):
            year = data.get('year')
            if type(year) is int and 1000 <= year <= 9999:
                metadata['year'] = year
            for key, limit in (('genre', 60), ('description', 2000)):
                value = data.get(key)
                if isinstance(value, str) and 0 < len(value.strip()) <= limit:
                    metadata[key] = value.strip()
    for profile in PROFILES['video']:
        try:
            duration = sum(seconds for seconds, _ in hls_segments(PROCESSED / generation / profile / 'index.m3u8'))
        except (OSError, ValueError):
            continue
        if math.isfinite(duration) and duration > 0:
            metadata['durationSeconds'] = round(duration, 2)
            break
    return metadata


def compression_stats(source):
    directory = PROCESSED / prepared_generation(source)
    original_size = source.path.stat().st_size
    if not directory.is_dir() or not original_size:
        return None

    renditions = []
    duration_seconds = None
    for profile in PROFILES[source.kind]:
        try:
            segments = list(hls_segments(directory / profile / 'index.m3u8'))
        except FileNotFoundError:
            continue
        if not segments:
            continue
        duration = sum(seconds for seconds, _ in segments)
        size = sum(size for _, size in segments)
        if duration_seconds is None:
            duration_seconds = duration
        renditions.append({
            'profile': profile,
            'bytes': size,
            'averageBitrate': round(size * 8 / duration),
            'reductionPercent': round(100 * (1 - size / original_size), 1),
        })
    if duration_seconds is None:
        return None
    return {
        'originalBytes': original_size,
        'originalAverageBitrate': round(original_size * 8 / duration_seconds),
        'renditions': renditions,
    }


def file_size(path):
    try:
        return path.stat().st_size
    except FileNotFoundError:
        return None


def legacy_file(kind, quality):
    name = LEGACY_FILES.get(kind, {}).get(quality)
    if not name:
        return None
    profile = LEGACY_PROFILES[kind][quality]
    prepared = PROCESSED / prepared_generation(DEMOS[kind]) / profile / progressive_name(kind)
    return prepared if prepared.is_file() else MEDIA / name


def variants(source, generation):
    base = f'/media/hls/{generation}'
    bundle = PROCESSED / generation
    entries = {}
    for profile in PROFILES[source.kind]:
        filename = progressive_name(source.kind)
        size = file_size(bundle / profile / filename)
        if size is not None:
            playlist = f'{profile}.m3u8' if (bundle / f'{profile}.m3u8').is_file() else f'{profile}/index.m3u8'
            entries[profile] = {
                'playlist': f'{base}/{playlist}',
                'file': f'{base}/{profile}/{filename}',
                'bytes': size,
            }
    return entries


def describe(source, include_metadata=False):
    try:
        generation = prepared_generation(source)
    except FileNotFoundError:
        return None
    renditions = variants(source, generation)
    if not source.demo and not renditions:
        return None
    entry = {
        'id': source.id, 'kind': source.kind, 'title': source.title, 'demo': source.demo,
        'renditions': renditions,
        'adaptive': f'/media/hls/{generation}/master.m3u8'
        if (PROCESSED / generation / 'master.m3u8').is_file() else None,
    }
    if source.kind == 'video' and (PROCESSED / generation / 'audio-1' / 'index.m3u8').is_file():
        entry['alternateAudio'] = True
    if source.demo:
        entry['versions'] = {}
        for quality in LEGACY_FILES[source.kind]:
            size = file_size(legacy_file(source.kind, quality))
            entry['versions'][quality] = {'available': size is not None, 'bytes': size}
    else:
        if include_metadata and source.kind == 'video':
            entry.update(video_metadata(source, generation))
        tracks = [
            {'language': lang, 'label': label, 'url': f'/media/captions/{source.id}/{lang}.vtt'}
            for lang, label in (('en', 'English'), ('pt', 'Português')) if caption_file(source, lang)
        ]
        if caption_file(source):
            entry['captions'] = f'/media/captions/{source.id}.vtt'
        if tracks:
            entry['captionTracks'] = tracks
    return entry


def is_library_title(title_id):
    source = find_source(title_id) if title_id.startswith('local-') else None
    return source is not None and describe(source) is not None

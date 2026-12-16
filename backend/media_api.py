"""HTTP catalog and streaming routes shared by the browser and VLC servers."""
import re

from flask import Blueprint, abort, current_app, jsonify, request, send_file, send_from_directory

from media_library import (
    COVERS, DEMOS, PROCESSED, caption_file, compression_stats, cover_urls, describe, find_source, is_cover,
    legacy_file, sources,
)

media_api = Blueprint('media', __name__)
MEDIA_TYPES = {
    '.m3u8': 'application/vnd.apple.mpegurl',
    '.ts': 'video/mp2t',
    '.mp4': 'video/mp4',
    '.m4a': 'audio/mp4',
}
GENERATION = re.compile(r'(?:demo-(?:video|audio)-\d+|local-(?:video|audio)-[0-9a-f]{24}-[0-9a-f]{12})')
ASSET = re.compile(
    r'(?:(?:master|1080p|720p|480p|360p)\.m3u8'
    r'|(?:1080p|720p|480p|360p|best|save-data)/(?:index\.m3u8|segment_\d+\.ts|stream\.(?:mp4|m4a))'
    r'|audio-\d+/(?:index\.m3u8|segment_\d+\.ts))'
)


@media_api.get('/api/catalog')
def catalog():
    video_only = current_app.config.get('VIDEO_ONLY')
    entries = [describe(source) for source in DEMOS.values() if not video_only or source.kind == 'video']
    if request.args.get('include') == 'library':
        covers = cover_urls()
        for source in sources():
            if video_only and source.kind != 'video':
                continue
            entry = describe(source, include_metadata=True)
            if entry is not None:
                cover = covers.get(source.path.stem.casefold())
                entry['coverImage'] = cover['original'] if cover else None
                if cover and cover['variants']:
                    entry['coverImages'] = cover['variants']
                entries.append(entry)
    return jsonify(entries)


@media_api.get('/api/stats/<source_id>')
def stats(source_id):
    if current_app.config.get('VIDEO_ONLY') and source_id.startswith('local-audio-'):
        abort(404)
    source = find_source(source_id)
    try:
        result = compression_stats(source) if source is not None else None
    except FileNotFoundError:
        result = None
    if result is None:
        return jsonify(error='Compression stats are unavailable for this title.'), 404
    return jsonify(result)


@media_api.get('/media/covers/<filename>')
def cover(filename):
    if not is_cover(COVERS / filename):
        abort(404)
    return send_from_directory(COVERS, filename, conditional=True)


@media_api.get('/media/cover-variants/<revision>/<size>.webp')
def cover_variant(revision, size):
    if not re.fullmatch(r'[0-9a-f]{24}', revision) or size not in ('low', 'standard'):
        abort(404)
    path = PROCESSED / 'covers' / revision / f'{size}.webp'
    if path.is_symlink() or not path.is_file():
        abort(404)
    return send_file(path, mimetype='image/webp', conditional=True, max_age=31536000)


@media_api.get('/media/captions/<source_id>.vtt', defaults={'language': None})
@media_api.get('/media/captions/<source_id>/<language>.vtt')
def captions(source_id, language):
    source = find_source(source_id)
    path = caption_file(source, language) if source is not None else None
    if path is None:
        abort(404)
    return send_file(path, mimetype='text/vtt', conditional=True)


@media_api.get('/media/<kind>/<quality>')
def media(kind, quality):
    if current_app.config.get('VIDEO_ONLY') and kind != 'video':
        abort(404)
    path = legacy_file(kind, quality)
    if path is None or not path.is_file():
        return jsonify(error='Media not found. Run the media preparation script first.'), 404
    return send_file(path, conditional=True, mimetype=MEDIA_TYPES[path.suffix])


@media_api.get('/media/hls/<generation>/<path:asset>')
def hls_asset(generation, asset):
    if not GENERATION.fullmatch(generation) or not ASSET.fullmatch(asset):
        abort(404)
    if current_app.config.get('VIDEO_ONLY') and generation.startswith(('demo-audio-', 'local-audio-')):
        abort(404)
    extension = '.' + asset.rsplit('.', 1)[1]
    return send_from_directory(PROCESSED / generation, asset, mimetype=MEDIA_TYPES[extension], conditional=True)

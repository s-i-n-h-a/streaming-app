"""Local teaching prototype: Flask media server and python-vlc streaming client."""
from pathlib import Path
from threading import RLock

from flask import Flask, jsonify, request, send_file
import vlc
from collections_api import collections_api
from discussion_api import discussion_api

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / 'media'
app = Flask(__name__)
app.config['COLLECTIONS_DB'] = ROOT / 'data' / 'collections.sqlite3'
app.register_blueprint(collections_api)
app.register_blueprint(discussion_api)
instance = vlc.Instance('--no-video-title-show')
player = instance.media_player_new()
lock = RLock()
current = {'kind': None, 'quality': None}
video_window = None
FILES = {
    'video': {'best': 'video-best.mp4', 'save-data': 'video-save.mp4'},
    'audio': {'best': 'audio-best.m4a', 'save-data': 'audio-save.m4a'},
}
LABELS = {'video': 'Sample video', 'audio': 'Sample audio'}

@app.get('/api/catalog')
def catalog():
    return jsonify([{'kind': kind, 'title': LABELS[kind], 'versions': {
        q: {'available': (MEDIA / name).is_file(), 'bytes': (MEDIA / name).stat().st_size if (MEDIA / name).is_file() else None}
        for q, name in variants.items()}} for kind, variants in FILES.items()])

@app.get('/media/<kind>/<quality>')
def media(kind, quality):
    name = FILES.get(kind, {}).get(quality)
    if not name or not (MEDIA / name).is_file():
        return jsonify(error='Media not found. Run the media preparation script first.'), 404
    # Flask handles conditional and byte-range requests, used by VLC when seeking.
    return send_file(MEDIA / name, conditional=True)

@app.get('/api/player')
def status():
    with lock:
        return jsonify(**current, state=str(player.get_state()).split('.')[-1],
                       time=max(0, player.get_time()), duration=max(0, player.get_length()),
                       volume=player.audio_get_volume())

@app.post('/api/player')
def control():
    data = request.get_json(silent=True) or {}
    action = data.get('action')
    with lock:
        if action in ('play', 'quality'):
            kind = data.get('kind') if action == 'play' else current['kind']
            quality = data.get('quality')
            name = FILES.get(kind, {}).get(quality)
            if not name or not (MEDIA / name).is_file():
                return jsonify(error='Media is missing. Run the media preparation script first.'), 400
            position = max(0, player.get_time()) if action == 'quality' else 0
            # VLC handles HTTP streaming, decoding, buffering and playback.
            url = f'http://127.0.0.1:5001/media/{kind}/{quality}'
            if video_window:
                if kind == 'video':
                    video_window.show()
                else:
                    video_window.hide()
            player.set_media(instance.media_new(url))
            if player.play() == -1:
                return jsonify(error='VLC could not start playback.'), 500
            if position:
                # VLC may not be seekable immediately after opening the new stream.
                import threading
                def restore():
                    import time
                    for _ in range(50):
                        time.sleep(0.1)
                        with lock:
                            if current['kind'] != kind or current['quality'] != quality:
                                return
                            if player.is_seekable():
                                player.set_time(position)
                                return
                threading.Thread(target=restore, daemon=True).start()
            current.update(kind=kind, quality=quality)
        elif action == 'pause':
            player.set_pause(1)
        elif action == 'resume':
            if video_window and current['kind'] == 'video':
                video_window.show()
            player.set_pause(0)
        elif action == 'stop':
            player.stop()
            if video_window:
                video_window.hide()
            current.update(kind=None, quality=None)
        elif action == 'seek':
            try:
                position = max(0, int(data['time']))
            except (KeyError, TypeError, ValueError):
                return jsonify(error='Invalid seek position.'), 400
            if player.get_length() > 0:
                player.set_time(min(position, player.get_length()))
        elif action == 'speed':
            try:
                speed = float(data['speed'])
                if speed not in (0.75, 1, 1.25, 1.5, 2):
                    raise ValueError()
                player.set_rate(speed)
            except (KeyError, TypeError, ValueError):
                return jsonify(error='Invalid playback speed.'), 400
        elif action == 'volume':
            try:
                player.audio_set_volume(max(0, min(100, int(data['volume']))))
            except (KeyError, TypeError, ValueError):
                return jsonify(error='Invalid volume.'), 400
        else:
            return jsonify(error='Unknown action.'), 400
    return jsonify(ok=True)

if __name__ == '__main__':
    # Local prototype only: no authentication or remote access.
    from video_window import VideoWindow
    video_window = VideoWindow(player)
    video_window.run(lambda: app.run(host='127.0.0.1', port=5001, threaded=True, use_reloader=False))

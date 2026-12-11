"""Local media and community server for browser-based playback.

The development server binds to localhost only. Community endpoints are still
prototype endpoints and must not be exposed publicly before access controls are added.
"""
from pathlib import Path
from flask import Flask, abort, jsonify, send_file, send_from_directory
from collections_api import collections_api
from discussion_api import discussion_api

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / 'media'
DIST = ROOT / 'dist'
app = Flask(__name__, static_folder=None)
app.config['COLLECTIONS_DB'] = ROOT / 'data' / 'collections.sqlite3'
app.register_blueprint(collections_api)
app.register_blueprint(discussion_api)
FILES = {
    'video': {'best': 'video-best.mp4', 'save-data': 'video-save.mp4'},
    'audio': {'best': 'audio-best.m4a', 'save-data': 'audio-save.m4a'},
}
LABELS = {'video': 'Sample video', 'audio': 'Sample audio'}

@app.get('/api/catalog')
def catalog():
    return jsonify([{'kind': kind, 'title': LABELS[kind], 'versions': {
        quality: {'available': (MEDIA / name).is_file(), 'bytes': (MEDIA / name).stat().st_size if (MEDIA / name).is_file() else None}
        for quality, name in variants.items()}} for kind, variants in FILES.items()])

@app.get('/media/<kind>/<quality>')
def media(kind, quality):
    name = FILES.get(kind, {}).get(quality)
    if not name or not (MEDIA / name).is_file():
        return jsonify(error='Media not found. Run the media preparation script first.'), 404
    return send_file(MEDIA / name, conditional=True)

@app.get('/')
@app.get('/<path:path>')
def frontend(path=''):
    if path.startswith(('api/', 'media/')):
        abort(404)
    if path and (DIST / path).is_file():
        return send_from_directory(DIST, path)
    if (DIST / 'index.html').is_file():
        return send_from_directory(DIST, 'index.html')
    return 'Build the frontend or run the Vite development server; see README.md.', 503

if __name__ == '__main__':
    app.run(host='127.0.0.1', port=5001, threaded=True)

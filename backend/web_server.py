"""Local media and community server for browser-based playback.

The built-in development launcher binds to localhost. Hosted installations
should use a production WSGI server behind HTTPS.
"""
from os import environ
from pathlib import Path
from flask import Flask, abort, send_from_directory
from collections_api import collections_api
from accounts import accounts_api, register_user_commands
from discussion_api import discussion_api
from media_api import media_api
from watch_together_api import watch_together_api

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'
app = Flask(__name__, static_folder=None)
app.config['VIDEO_ONLY'] = True
app.config['COLLECTIONS_DB'] = Path(environ.get('FLOPPY_DATABASE', str(ROOT / 'data' / 'collections.sqlite3')))
app.register_blueprint(collections_api)
app.register_blueprint(accounts_api)
register_user_commands(app)
app.register_blueprint(discussion_api)
app.register_blueprint(media_api)
app.register_blueprint(watch_together_api)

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
    from demo_setup import setup_demo
    setup_demo()
    app.run(host='127.0.0.1', port=5001, threaded=True)

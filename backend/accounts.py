"""Accounts and persistent viewing data for one Floppy installation."""
import base64
import binascii
import hashlib
import io
import subprocess
import re
import secrets
import time
from datetime import datetime, timezone

import click
from flask import Blueprint, jsonify, request, send_file
from werkzeug.security import check_password_hash, generate_password_hash

accounts_api = Blueprint('accounts', __name__)
COOKIE = 'floppy_session'
SESSION_AGE = 30 * 24 * 60 * 60
USERNAME = re.compile(r'[a-z0-9][a-z0-9_-]{2,31}')
PREFERENCES = {'autoplay', 'autoCaptions', 'marketing'}


def session_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_account():
    token = request.cookies.get(COOKIE, '')
    if not re.fullmatch(r'[0-9a-f]{64}', token):
        return None
    from collections_api import db
    with db() as conn:
        return conn.execute('''SELECT a.id, a.name, u.username, picture.revision FROM accounts a
            LEFT JOIN account_pictures picture ON picture.account = a.id
            JOIN account_sessions s ON a.id = s.account LEFT JOIN login_users u ON a.id = u.account
            WHERE s.token = ? AND s.expires > ?''', (session_hash(token), time.time())).fetchone()


def account_owner():
    user = current_account()
    return 'account:' + user['id'] if user else None


def error(message, status=400):
    return jsonify(error=message), status


@accounts_api.after_request
def no_cache(response):
    response.headers['Cache-Control'] = 'no-store'
    return response


@accounts_api.before_request
def check_origin():
    if request.method != 'GET' and request.headers.get('Sec-Fetch-Site') == 'cross-site':
        return error('Open Floppy directly to connect your profile.', 403)


@accounts_api.get('/api/account')
def account():
    user = current_account()
    return jsonify(account=public_profile(user) if user else None)


def public_profile(row):
    profile = {'id': row['id'], 'name': row['name']}
    if 'username' in row.keys() and row['username']:
        profile['username'] = row['username']
    profile['picture'] = picture_url(row['id'], row['revision'])
    return profile


def remember_profile(conn, account_id):
    token = secrets.token_hex(32)
    conn.execute('DELETE FROM account_sessions WHERE expires <= ? OR token = ?',
                 (time.time(), session_hash(request.cookies.get(COOKIE, ''))))
    conn.execute('INSERT INTO account_sessions VALUES (?, ?, ?)',
                 (session_hash(token), account_id, time.time() + SESSION_AGE))
    return token


def profile_response(data, token):
    response = jsonify(data)
    if token:
        response.set_cookie(COOKIE, token, max_age=SESSION_AGE, httponly=True, samesite='Lax', secure=request.is_secure)
    return response


@accounts_api.post('/api/account/login')
def login():
    from collections_api import db
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error('Invalid sign-in request.')
    username, password = data.get('username'), data.get('password')
    username = username.strip().lower() if isinstance(username, str) else ''
    if not USERNAME.fullmatch(username) or not isinstance(password, str) or not 1 <= len(password) <= 128:
        return error('Incorrect username or password.', 401)

    # Count attempts before hashing, so concurrent requests also share the limit.
    address = request.remote_addr or 'local'
    now = time.time()
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        conn.execute('DELETE FROM login_attempts WHERE expires <= ?', (now,))
        attempts = conn.execute('SELECT attempts FROM login_attempts WHERE address = ?', (address,)).fetchone()
        if attempts and attempts['attempts'] >= 12:
            return error('Too many sign-in attempts. Try again in a minute.', 429)
        conn.execute('INSERT INTO login_attempts VALUES (?, 1, ?) ON CONFLICT(address) DO UPDATE SET attempts = attempts + 1',
                     (address, now + 60))
        row = conn.execute("""SELECT a.id, a.name, u.username, u.password, picture.revision FROM login_users u
            JOIN accounts a ON u.account = a.id LEFT JOIN account_pictures picture ON picture.account = a.id WHERE u.username = ?""", (username,)).fetchone()
    if not row or not check_password_hash(row['password'], password):
        return error('Incorrect username or password.', 401)
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        session = remember_profile(conn, row['id'])
    return profile_response({'account': public_profile(row)}, session)


@accounts_api.post('/api/account/register')
def register():
    from collections_api import db

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error('Invalid sign-up request.')
    username = data.get('username')
    name = data.get('name')
    password = data.get('password')
    if isinstance(username, str):
        username = username.strip().lower()
    if not isinstance(username, str) or not USERNAME.fullmatch(username):
        return error('Use a username of 3–32 letters, digits, underscores or hyphens.')
    if not isinstance(name, str) or not 1 <= len(name.strip()) <= 40:
        return error('Enter a display name of 1–40 characters.')
    if not isinstance(password, str) or not 1 <= len(password) <= 128:
        return error('Choose a password of 1–128 characters.')

    address = request.remote_addr or 'local'
    now = time.time()
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        conn.execute('DELETE FROM login_attempts WHERE expires <= ?', (now,))
        attempts = conn.execute('SELECT attempts FROM login_attempts WHERE address = ?', (address,)).fetchone()
        if attempts and attempts['attempts'] >= 12:
            return error('Too many sign-up attempts. Try again in a minute.', 429)
        conn.execute('INSERT INTO login_attempts VALUES (?, 1, ?) ON CONFLICT(address) DO UPDATE SET attempts = attempts + 1',
                     (address, now + 60))

    try:
        profile_id = provision_user(username, name, password)
    except ValueError as failure:
        status = 409 if str(failure) == 'This username already exists.' else 400
        return error(str(failure), status)
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        row = conn.execute('''SELECT a.id, a.name, u.username, picture.revision FROM accounts a
            JOIN login_users u ON a.id = u.account LEFT JOIN account_pictures picture ON picture.account = a.id
            WHERE a.id = ?''', (profile_id,)).fetchone()
        session = remember_profile(conn, profile_id)
    return profile_response({'account': public_profile(row)}, session), 201


@accounts_api.post('/api/account/logout')
def logout():
    from collections_api import db
    token = request.cookies.get(COOKIE, '')
    with db() as conn:
        conn.execute('DELETE FROM account_sessions WHERE token = ?', (session_hash(token),))
    response = jsonify(account=None)
    response.delete_cookie(COOKIE)
    return response


def provision_user(username, name, password):
    """Create a fresh profile with its own username and password."""
    from collections_api import db
    if (not isinstance(username, str) or not USERNAME.fullmatch(username)
            or not isinstance(password, str) or not 1 <= len(password) <= 128
            or not isinstance(name, str) or not 1 <= len(name.strip()) <= 40):
        raise ValueError('Use a username of 3–32 letters, digits, underscores or hyphens, a display name, and a password of 1–128 characters.')
    password_hash = generate_password_hash(password)
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        if conn.execute('SELECT 1 FROM login_users WHERE username = ?', (username,)).fetchone():
            raise ValueError('This username already exists.')
        profile_id = secrets.token_hex(16)
        conn.execute('INSERT INTO accounts VALUES (?, ?, ?, ?)', (profile_id, profile_id + '@profile.invalid', name.strip(), ''))
        conn.execute('INSERT INTO login_users VALUES (?, ?, ?)', (username, profile_id, password_hash))
        conn.execute('DELETE FROM account_sessions WHERE account = ?', (profile_id,))
    return profile_id


def register_user_commands(app):
    @app.cli.group('users')
    def users_group():
        """Manage local Floppy usernames."""

    @users_group.command('list')
    def list_users():
        from collections_api import db
        with db() as conn:
            for row in conn.execute('SELECT a.id, a.name, u.username FROM accounts a LEFT JOIN login_users u ON a.id = u.account ORDER BY a.name, a.id'):
                click.echo(f"{row['id']}  {row['name']}  {row['username'] or '(no username)'}")

    @users_group.command('add')
    @click.argument('username')
    @click.option('--name', help='Display name, defaults to the username.')
    @click.password_option()
    def add_user(username, name, password):
        try:
            provision_user(username.lower(), name or username, password)
        except ValueError as failure:
            raise click.ClickException(str(failure)) from failure
        click.echo(f'Username {username.lower()} is ready.')


def picture_url(account_id, revision):
    return f'/api/profile-pictures/{account_id}/{revision}.jpg' if revision else None


@accounts_api.put('/api/account/picture')
def update_picture():
    from collections_api import db
    from prepare_media import ffmpeg_executable

    user = current_account()
    if not user:
        return error('Sign in to change your profile picture.', 401)
    if request.headers.get('X-Floppy-Account') != user['id']:
        return error('Your account has changed. Refresh and try again.', 409)
    if request.content_length is None or request.content_length > 200_000:
        return error('The picture is too large.', 413)
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or 'picture' not in data:
        return error('Choose a profile picture.')
    picture = data['picture']
    encoded = None
    if picture is not None:
        prefix = 'data:image/jpeg;base64,'
        if not isinstance(picture, str) or not picture.startswith(prefix):
            return error('Choose a JPG, PNG or WebP picture.')
        try:
            raw = base64.b64decode(picture[len(prefix):], validate=True)
            encoded = subprocess.run([
                ffmpeg_executable(), '-nostdin', '-hide_banner', '-loglevel', 'error',
                '-f', 'mjpeg', '-max_pixels', '262144', '-i', 'pipe:0', '-frames:v', '1',
                '-vf', 'scale=256:256', '-c:v', 'mjpeg', '-f', 'image2pipe', 'pipe:1',
            ], input=raw, capture_output=True, timeout=5, check=True).stdout
            if not encoded or len(encoded) > 160_000:
                return error('Could not process this picture.')
        except (binascii.Error, OSError, RuntimeError, subprocess.SubprocessError):
            return error('Could not process this picture.')
    with db() as conn:
        if encoded:
            revision = hashlib.sha256(encoded).hexdigest()[:24]
            conn.execute('INSERT OR REPLACE INTO account_pictures VALUES (?, ?, ?)', (user['id'], revision, encoded))
        else:
            revision = None
            conn.execute('DELETE FROM account_pictures WHERE account = ?', (user['id'],))
    return jsonify(picture=picture_url(user['id'], revision))


@accounts_api.get('/api/profile-pictures/<account_id>/<revision>.jpg')
def get_picture(account_id, revision):
    from collections_api import db
    if not re.fullmatch(r'[0-9a-f]{32}', account_id) or not re.fullmatch(r'[0-9a-f]{24}', revision):
        return error('Picture not found.', 404)
    with db() as conn:
        row = conn.execute('SELECT jpeg FROM account_pictures WHERE account = ? AND revision = ?', (account_id, revision)).fetchone()
    if not row:
        return error('Picture not found.', 404)
    response = send_file(io.BytesIO(row['jpeg']), mimetype='image/jpeg', etag=revision, conditional=True)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response


def viewing_state(conn, user):
    history = conn.execute('SELECT title, episode, name, category, genre, played FROM account_history WHERE account = ? ORDER BY played DESC LIMIT 200', (user,)).fetchall()
    progress = conn.execute('SELECT title, episode, position, duration FROM account_progress WHERE account = ?', (user,)).fetchall()
    saved = conn.execute('SELECT title FROM account_library WHERE account = ? ORDER BY rowid', (user,)).fetchall()
    preferences = conn.execute('SELECT name, value FROM account_preferences WHERE account = ?', (user,)).fetchall()
    family = conn.execute('SELECT name, child FROM account_family WHERE account = ? ORDER BY rowid', (user,)).fetchall()
    return dict(
        family=[dict(name=row['name'], child=bool(row['child'])) for row in family],
        preferences={r['name']: bool(r['value']) for r in preferences},
        activity=[dict(id=r['title'], episode=r['episode'] or None, title=r['name'], category=r['category'], genre=r['genre'], playedAt=r['played']) for r in history],
        positions={position_key(r['title'], r['episode']): dict(time=r['position'], duration=r['duration']) for r in progress},
        library=[r['title'] for r in saved],
    )


def valid_position(position, duration):
    return (type(position) in (int, float) and type(duration) in (int, float)
            and 0 <= position <= duration <= 86400 and duration > 0)


def position_key(title, episode):
    return f'{title}:{episode}' if episode else title


@accounts_api.get('/api/viewer')
def get_viewer():
    from collections_api import db
    user = current_account()
    if not user:
        return error('Connect your profile to sync your library.', 401)
    with db() as conn:
        return jsonify(viewing_state(conn, user['id']))


@accounts_api.put('/api/viewer/<kind>')
def update_viewer(kind):
    from collections_api import db, valid_title
    user = current_account()
    if not user:
        return error('Connect your profile to sync your library.', 401)
    if request.headers.get('X-Floppy-Account', user['id']) != user['id']:
        return error('Your account has changed.', 409)
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error('Invalid viewing data.')
    account_id = user['id']
    with db() as conn:
        if kind == 'clear-history':
            conn.execute('DELETE FROM account_history WHERE account = ?', (account_id,))
            return '', 204
        if kind == 'preferences':
            name, value = data.get('name'), data.get('value')
            if not isinstance(name, str) or name not in PREFERENCES or type(value) is not bool:
                return error('Invalid preference.')
            conn.execute('INSERT OR REPLACE INTO account_preferences VALUES (?, ?, ?)', (account_id, name, value))
            return '', 204
        title = data.get('id')
        episode = data.get('episode', 0)
        if not isinstance(title, str) or not valid_title(title) or type(episode) is not int or not 0 <= episode <= 10000:
            return error('Invalid title or episode.')
        if kind == 'library':
            if type(data.get('saved')) is not bool:
                return error('Invalid library action.')
            if data['saved']:
                conn.execute('INSERT OR IGNORE INTO account_library VALUES (?, ?)', (account_id, title))
            else:
                conn.execute('DELETE FROM account_library WHERE account = ? AND title = ?', (account_id, title))
        elif kind == 'history':
            fields = [data.get(key) for key in ('title', 'category', 'genre')]
            if any(not isinstance(value, str) or len(value) > 200 for value in fields):
                return error('Invalid title details.')
            stamp = datetime.now(timezone.utc).isoformat()
            conn.execute('INSERT OR REPLACE INTO account_history VALUES (?, ?, ?, ?, ?, ?, ?)',
                         (account_id, title, episode, *fields, stamp))
            conn.execute('''DELETE FROM account_history WHERE account = ? AND rowid NOT IN
                (SELECT rowid FROM account_history WHERE account = ? ORDER BY played DESC LIMIT 200)''', (account_id, account_id))
        elif kind == 'progress':
            if data.get('finished') is True:
                conn.execute('DELETE FROM account_progress WHERE account = ? AND title = ? AND episode = ?', (account_id, title, episode))
            else:
                position, duration = data.get('time'), data.get('duration')
                if not valid_position(position, duration):
                    return error('Invalid playback position.')
                conn.execute('INSERT OR REPLACE INTO account_progress VALUES (?, ?, ?, ?, ?)',
                             (account_id, title, episode, position, duration))
        else:
            return error('Unknown action.', 404)
    return '', 204


@accounts_api.post('/api/viewer/recommendations')
def recommendations():
    from collections_api import db
    user = current_account()
    if not user:
        return error('Connect your profile to sync recommendations.', 401)
    entries = request.get_json(silent=True)
    if not isinstance(entries, list) or len(entries) > 5000 or any(
        not isinstance(item, dict) or not isinstance(item.get('id'), str) or
        not isinstance(item.get('genre'), str) or len(item['id']) > 100 or len(item['genre']) > 200
        for item in entries
    ):
        return error('Invalid catalogue.')
    genres = {item['id']: item['genre'].strip().lower() for item in entries}
    seen, weights = set(), {}
    with db() as conn:
        rows = conn.execute('SELECT title FROM account_history WHERE account = ? ORDER BY played DESC LIMIT 200', (user['id'],)).fetchall()
    for row in rows:
        title = row['title']
        if title in seen or title not in genres:
            continue
        seen.add(title)
        genre = genres[title]
        if genre:
            weights[genre] = weights.get(genre, 0) + 1 / len(seen)
    return jsonify(sorted((title for title in genres if title not in seen), key=lambda title: -weights.get(genres[title], 0)))

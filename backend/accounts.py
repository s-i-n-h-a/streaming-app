"""Accounts and persistent viewing data for one Floppy installation."""
import hashlib
import re
import secrets
import time
from datetime import datetime, timezone

from flask import Blueprint, jsonify, request

accounts_api = Blueprint('accounts', __name__)
COOKIE = 'floppy_session'
SESSION_AGE = 30 * 24 * 60 * 60
CONNECT_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'


def session_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


def current_account():
    token = request.cookies.get(COOKIE, '')
    if not re.fullmatch(r'[0-9a-f]{64}', token):
        return None
    from collections_api import db
    with db() as conn:
        return conn.execute('''SELECT a.id, a.email, a.name FROM accounts a
            JOIN account_sessions s ON a.id = s.account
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
    return {'id': row['id'], 'name': row['name']}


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


def browser_hash(data, key):
    token = data.get(key)
    return session_hash(token) if isinstance(token, str) and re.fullmatch(r'[0-9a-f]{64}', token) else None


@accounts_api.post('/api/profile/link')
def create_profile_link():
    from collections_api import db, valid_title
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return error('Invalid profile request.')
    discussion = browser_hash(data, 'discussionToken')
    collections = browser_hash(data, 'collectionToken')
    if not discussion:
        return error('Enable browser storage before connecting another browser.')
    user = current_account()
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        mapped = conn.execute('SELECT account FROM profile_browser_keys WHERE token = ?', (discussion,)).fetchone()
        if user and mapped and mapped['account'] != user['id']:
            return error('This browser is already linked to a different profile.', 409)
        account_id = user['id'] if user else mapped['account'] if mapped else secrets.token_hex(16)
        owner = 'account:' + account_id
        if not user and not mapped:
            name = data.get('name')
            name = name.strip()[:40] if isinstance(name, str) else ''
            conn.execute('INSERT INTO accounts VALUES (?, ?, ?, ?)', (account_id, account_id + '@profile.invalid', name or 'Alex', ''))
            saved = data.get('savedTitles')
            if isinstance(saved, list):
                conn.executemany('INSERT OR IGNORE INTO account_library VALUES (?, ?)', (
                    (account_id, title) for title in saved[:500] if isinstance(title, str) and valid_title(title)
                ))
        profile = conn.execute('SELECT id, name FROM accounts WHERE id = ?', (account_id,)).fetchone()
        conn.execute('INSERT OR IGNORE INTO profile_browser_keys VALUES (?, ?)', (discussion, account_id))
        conn.execute('INSERT OR IGNORE INTO discussion_profiles VALUES (?, ?)', (owner, profile['name']))
        conn.execute('UPDATE discussion_comments SET owner_hash = ? WHERE owner_hash = ?', (owner, discussion))
        conn.execute('INSERT OR IGNORE INTO discussion_likes SELECT comment_id, ? FROM discussion_likes WHERE voter_hash = ?', (owner, discussion))
        conn.execute('DELETE FROM discussion_likes WHERE voter_hash = ?', (discussion,))
        if collections:
            conn.execute('UPDATE collections SET owner_hash = ? WHERE owner_hash = ?', (owner, collections))
            conn.execute('INSERT OR IGNORE INTO collection_visibility SELECT ?, is_public FROM collection_visibility WHERE owner_hash = ?', (owner, collections))
        code = ''.join(secrets.choice(CONNECT_ALPHABET) for _ in range(12))
        conn.execute('DELETE FROM profile_links WHERE expires <= ? OR account = ?', (time.time(), account_id))
        conn.execute('INSERT INTO profile_links VALUES (?, ?, ?)', (session_hash(code), account_id, time.time() + 600))
        session = remember_profile(conn, account_id)
    return profile_response({'account': public_profile(profile), 'code': code}, session)


@accounts_api.post('/api/profile/connect')
def connect_profile():
    from collections_api import db
    data = request.get_json(silent=True)
    code = data.get('code') if isinstance(data, dict) else None
    if isinstance(code, str):
        code = code.replace('-', '').strip().upper()
    if not isinstance(code, str) or not re.fullmatch(f'[{CONNECT_ALPHABET}]{{12}}', code):
        return error('Enter the 12-character connection code.', 400)
    key = session_hash(code)
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        profile = conn.execute("""SELECT a.id, a.name FROM accounts a JOIN profile_links link
            ON link.account = a.id WHERE link.token = ? AND link.expires > ?""", (key, time.time())).fetchone()
        if not profile:
            return error('This connection code is invalid or expired.', 404)
        conn.execute('DELETE FROM profile_links WHERE token = ?', (key,))
        session = remember_profile(conn, profile['id'])
    return profile_response({'account': public_profile(profile)}, session)


def viewing_state(conn, user):
    history = conn.execute('SELECT title, episode, name, category, genre, played FROM account_history WHERE account = ? ORDER BY played DESC LIMIT 200', (user,)).fetchall()
    progress = conn.execute('SELECT title, episode, position, duration FROM account_progress WHERE account = ?', (user,)).fetchall()
    saved = conn.execute('SELECT title FROM account_library WHERE account = ? ORDER BY rowid', (user,)).fetchall()
    return dict(
        activity=[dict(id=r['title'], episode=r['episode'] or None, title=r['name'], category=r['category'], genre=r['genre'], playedAt=r['played']) for r in history],
        positions={position_key(r['title'], r['episode']): dict(time=r['position'], duration=r['duration']) for r in progress},
        library=[r['title'] for r in saved],
    )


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
                if any(type(value) not in (int, float) for value in (position, duration)) or not 0 <= position <= duration <= 86400 or duration == 0:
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

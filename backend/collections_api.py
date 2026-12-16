"""Small shared collections store for the local prototype."""
import hashlib
import re
import sqlite3
import uuid
from contextlib import contextmanager
from threading import Lock
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request
from media_library import is_library_title

collections_api = Blueprint('collections', __name__)
_schema_lock = Lock()
VALID_TITLES = {'vid-01', 'vid-02', 'vid-03', 'vid-04', 'vid-05', 'vid-06', 'vid-07'}


def is_podcast(title_id):
    return title_id in {'aud-01', 'aud-02', 'aud-03'} or title_id.startswith('local-audio-')


def valid_title(title_id):
    return title_id in VALID_TITLES or (not is_podcast(title_id) and is_library_title(title_id))


@contextmanager
def db():
    path = Path(current_app.config['COLLECTIONS_DB'])
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute('PRAGMA foreign_keys = ON')
    with _schema_lock:
        conn.executescript('''
        CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS account_sessions (token TEXT PRIMARY KEY, account TEXT REFERENCES accounts(id) ON DELETE CASCADE, expires REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS login_users (username TEXT PRIMARY KEY, account TEXT UNIQUE NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, password TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS login_attempts (address TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS account_preferences (account TEXT REFERENCES accounts(id) ON DELETE CASCADE, name TEXT NOT NULL, value INTEGER NOT NULL, PRIMARY KEY(account, name));
        CREATE TABLE IF NOT EXISTS account_family (account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, name TEXT NOT NULL, child INTEGER NOT NULL, PRIMARY KEY(account, name));
        CREATE TABLE IF NOT EXISTS account_pictures (account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE, revision TEXT NOT NULL, jpeg BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS account_library (account TEXT REFERENCES accounts(id) ON DELETE CASCADE, title TEXT NOT NULL, PRIMARY KEY(account, title));
        CREATE TABLE IF NOT EXISTS account_history (account TEXT REFERENCES accounts(id) ON DELETE CASCADE, title TEXT NOT NULL, episode INTEGER NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, genre TEXT NOT NULL, played TEXT NOT NULL, PRIMARY KEY(account, title, episode));
        CREATE TABLE IF NOT EXISTS account_progress (account TEXT REFERENCES accounts(id) ON DELETE CASCADE, title TEXT NOT NULL, episode INTEGER NOT NULL, position REAL NOT NULL, duration REAL NOT NULL, PRIMARY KEY(account, title, episode));
        CREATE TABLE IF NOT EXISTS collections (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        );
        CREATE TABLE IF NOT EXISTS discussion_comments (
            id TEXT PRIMARY KEY, title_id TEXT NOT NULL, display_name TEXT NOT NULL,
            body TEXT NOT NULL, spoiler INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
        );
        CREATE INDEX IF NOT EXISTS comments_by_title ON discussion_comments(title_id, created_at);
        CREATE TABLE IF NOT EXISTS collection_items (
            collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
            title_id TEXT NOT NULL,
            added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
            PRIMARY KEY (collection_id, title_id)
        );
        ''')
        collection_columns = {row['name'] for row in conn.execute('PRAGMA table_info(collections)')}
        if 'owner_hash' not in collection_columns:
            conn.execute('ALTER TABLE collections ADD COLUMN owner_hash TEXT')
        columns = {row['name'] for row in conn.execute('PRAGMA table_info(discussion_comments)')}
        for name, declaration in [('owner_hash', 'TEXT'), ('parent_id', 'TEXT'), ('deleted', 'INTEGER NOT NULL DEFAULT 0')]:
            if name not in columns:
                conn.execute(f'ALTER TABLE discussion_comments ADD COLUMN {name} {declaration}')
        conn.execute('CREATE TABLE IF NOT EXISTS discussion_likes (comment_id TEXT NOT NULL REFERENCES discussion_comments(id) ON DELETE CASCADE, voter_hash TEXT NOT NULL, PRIMARY KEY(comment_id, voter_hash))')
        conn.execute('CREATE TABLE IF NOT EXISTS discussion_profiles (owner_hash TEXT PRIMARY KEY, display_name TEXT NOT NULL)')
        conn.execute('CREATE TABLE IF NOT EXISTS collection_visibility (owner_hash TEXT PRIMARY KEY, is_public INTEGER NOT NULL DEFAULT 1 CHECK(is_public IN (0, 1)))')
        conn.commit()
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def browser_identity():
    from accounts import account_owner
    owner = account_owner()
    if owner:
        return owner
    token = request.headers.get('X-Collection-Token', '')
    if not re.fullmatch(r'[0-9a-f]{64}', token):
        return None
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def can_edit(row, identity):
    # Collections predating browser ownership remain editable in the local prototype.
    return bool(identity and (row['owner_hash'] is None or row['owner_hash'] == identity))


def serialize(conn, row, identity):
    items = conn.execute('SELECT title_id FROM collection_items WHERE collection_id = ? ORDER BY added_at, title_id', (row['id'],)).fetchall()
    return {'id': row['id'], 'name': row['name'], 'description': row['description'], 'createdAt': row['created_at'], 'items': [item['title_id'] for item in items if not is_podcast(item['title_id'])], 'isMine': bool(identity and row['owner_hash'] == identity), 'ownerKnown': row['owner_hash'] is not None}


@collections_api.get('/api/collections')
def list_collections():
    with db() as conn:
        identity = browser_identity()
        rows = conn.execute('''SELECT c.* FROM collections c
            LEFT JOIN collection_visibility v ON v.owner_hash = c.owner_hash
            WHERE c.owner_hash IS NULL OR c.owner_hash = ? OR COALESCE(v.is_public, 1) = 1
            ORDER BY c.created_at DESC, c.id DESC''', (identity,)).fetchall()
        return jsonify([serialize(conn, row, identity) for row in rows])


@collections_api.route('/api/collections/privacy', methods=['GET', 'PUT'])
def collection_privacy():
    identity = browser_identity()
    if not identity:
        return jsonify(error='Browser storage is required.'), 400
    with db() as conn:
        if request.method == 'PUT':
            data = request.get_json(silent=True)
            if not isinstance(data, dict) or not isinstance(data.get('public'), bool):
                return jsonify(error='Invalid privacy setting.'), 400
            conn.execute('INSERT INTO collection_visibility (owner_hash, is_public) VALUES (?, ?) ON CONFLICT(owner_hash) DO UPDATE SET is_public = excluded.is_public', (identity, int(data['public'])))
        row = conn.execute('SELECT is_public FROM collection_visibility WHERE owner_hash = ?', (identity,)).fetchone()
        return jsonify(public=bool(row['is_public']) if row else True)


@collections_api.post('/api/collections')
def create_collection():
    identity = browser_identity()
    if not identity:
        return jsonify(error='Browser storage is required to create collections.'), 400
    data = request.get_json(silent=True) or {}
    if not isinstance(data, dict):
        return jsonify(error='Invalid request.'), 400
    name = data.get('name', '')
    description = data.get('description', '')
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 60:
        return jsonify(error='Enter a collection name between 1 and 60 characters.'), 400
    if not isinstance(description, str) or len(description.strip()) > 200:
        return jsonify(error='Description must be at most 200 characters.'), 400
    collection_id = uuid.uuid4().hex
    with db() as conn:
        conn.execute('INSERT INTO collections (id, name, description, owner_hash) VALUES (?, ?, ?, ?)', (collection_id, name.strip(), description.strip(), identity))
        row = conn.execute('SELECT * FROM collections WHERE id = ?', (collection_id,)).fetchone()
        return jsonify(serialize(conn, row, identity)), 201


@collections_api.route('/api/collections/<collection_id>/items/<title_id>', methods=['PUT', 'DELETE'])
def update_item(collection_id, title_id):
    removing_local_title = request.method == 'DELETE' and re.fullmatch(r'local-(?:video|audio)-[0-9a-f]{24}', title_id)
    if not removing_local_title and not valid_title(title_id):
        return jsonify(error='Title not found.'), 404
    with db() as conn:
        row = conn.execute('SELECT * FROM collections WHERE id = ?', (collection_id,)).fetchone()
        if row is None:
            return jsonify(error='Collection not found.'), 404
        identity = browser_identity()
        if not can_edit(row, identity):
            return jsonify(error='Only the collection creator can change it.'), 403
        if request.method == 'PUT':
            conn.execute('INSERT OR IGNORE INTO collection_items (collection_id, title_id) VALUES (?, ?)', (collection_id, title_id))
        else:
            conn.execute('DELETE FROM collection_items WHERE collection_id = ? AND title_id = ?', (collection_id, title_id))
        return jsonify(serialize(conn, row, identity))


@collections_api.route('/api/collections/<collection_id>', methods=['PATCH', 'DELETE'])
def change_collection(collection_id):
    with db() as conn:
        row = conn.execute('SELECT * FROM collections WHERE id = ?', (collection_id,)).fetchone()
        if row is None:
            return jsonify(error='Collection not found.'), 404
        identity = browser_identity()
        if not can_edit(row, identity):
            return jsonify(error='Only the collection creator can change it.'), 403
        if request.method == 'DELETE':
            conn.execute('DELETE FROM collections WHERE id = ?', (collection_id,))
            return jsonify(ok=True)
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify(error='Invalid request.'), 400
        name, description = data.get('name', ''), data.get('description', '')
        if not isinstance(name, str) or not name.strip() or len(name.strip()) > 60:
            return jsonify(error='Enter a collection name between 1 and 60 characters.'), 400
        if not isinstance(description, str) or len(description.strip()) > 200:
            return jsonify(error='Description must be at most 200 characters.'), 400
        conn.execute('UPDATE collections SET name = ?, description = ? WHERE id = ?',
                     (name.strip(), description.strip(), collection_id))
        row = conn.execute('SELECT * FROM collections WHERE id = ?', (collection_id,)).fetchone()
        return jsonify(serialize(conn, row, identity))

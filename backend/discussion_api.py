"""Comments, replies and likes attached to catalogue titles."""
import hashlib
import re
import uuid
from flask import Blueprint, jsonify, request
from collections_api import db, valid_title

discussion_api = Blueprint('discussion', __name__)


def browser_identity():
    from accounts import account_owner
    owner = account_owner()
    if owner:
        return owner
    token = request.headers.get('X-Discussion-Token', '')
    if not re.fullmatch(r'[0-9a-f]{64}', token):
        return None
    return hashlib.sha256(token.encode('ascii')).hexdigest()


def comment_data(conn, row, identity):
    deleted = bool(row['deleted'])
    profile = conn.execute('SELECT display_name FROM discussion_profiles WHERE owner_hash = ?', (row['owner_hash'],)).fetchone() if row['owner_hash'] else None
    picture = None
    owner = row['owner_hash'] or ''
    if owner.startswith('account:') and not deleted:
        from accounts import picture_url
        account_id = owner.removeprefix('account:')
        avatar = conn.execute('SELECT revision FROM account_pictures WHERE account = ?', (account_id,)).fetchone()
        if avatar:
            picture = picture_url(account_id, avatar['revision'])
    likes = conn.execute('SELECT COUNT(*) AS count, MAX(voter_hash = ?) AS liked FROM discussion_likes WHERE comment_id = ?', (identity, row['id'])).fetchone()
    return {'id': row['id'], 'name': profile['display_name'] if profile else row['display_name'], 'body': '' if deleted else row['body'],
            'spoiler': bool(row['spoiler']) and not deleted, 'createdAt': row['created_at'],
            'parentId': row['parent_id'], 'deleted': deleted,
            'mine': bool(identity and not deleted and row['owner_hash'] == identity),
            'picture': picture, 'likeCount': likes['count'] if not deleted else 0,
            'liked': bool(likes['liked']) if not deleted else False}


@discussion_api.route('/api/discussion/profile', methods=['GET', 'PUT'])
def profile():
    identity = browser_identity()
    if not identity:
        return jsonify(error='Browser identifier missing.'), 400
    with db() as conn:
        if request.method == 'PUT':
            data = request.get_json(silent=True)
            from accounts import current_account
            user = current_account()
            name = user['name'] if user else data.get('name') if isinstance(data, dict) else None
            if not isinstance(name, str) or not 1 <= len(name.strip()) <= 40:
                return jsonify(error='Enter a profile name between 1 and 40 characters.'), 400
            conn.execute('INSERT INTO discussion_profiles (owner_hash, display_name) VALUES (?, ?) ON CONFLICT(owner_hash) DO UPDATE SET display_name = excluded.display_name', (identity, name.strip()))
        row = conn.execute('SELECT display_name FROM discussion_profiles WHERE owner_hash = ?', (identity,)).fetchone()
        return jsonify(name=row['display_name'] if row else None)


@discussion_api.route('/api/titles/<title_id>/comments', methods=['GET', 'POST'])
def comments(title_id):
    if not valid_title(title_id):
        return jsonify(error='Title not found.'), 404
    identity = browser_identity()
    if request.method == 'GET':
        with db() as conn:
            rows = conn.execute('SELECT * FROM discussion_comments WHERE title_id = ? ORDER BY created_at DESC, rowid DESC', (title_id,)).fetchall()
            return jsonify([comment_data(conn, row, identity) for row in rows])
    from accounts import account_owner
    if not account_owner():
        return jsonify(error='Sign in to post a comment.'), 401
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Invalid request.'), 400
    body, spoiler, parent_id = data.get('body'), data.get('spoiler', False), data.get('parentId')
    if not isinstance(body, str) or not 1 <= len(body.strip()) <= 1500:
        return jsonify(error='Enter a comment between 1 and 1500 characters.'), 400
    if not isinstance(spoiler, bool) or (parent_id is not None and not isinstance(parent_id, str)):
        return jsonify(error='Invalid comment settings.'), 400
    with db() as conn:
        profile_row = conn.execute('SELECT display_name FROM discussion_profiles WHERE owner_hash = ?', (identity,)).fetchone()
        if not profile_row:
            return jsonify(error='Choose a profile name before posting.'), 400
        if parent_id is not None:
            parent = conn.execute('SELECT * FROM discussion_comments WHERE id = ? AND title_id = ?', (parent_id, title_id)).fetchone()
            if not parent or parent['deleted'] or parent['parent_id'] is not None:
                return jsonify(error='Comment not found or cannot be replied to.'), 404
        comment_id = uuid.uuid4().hex
        conn.execute('INSERT INTO discussion_comments (id, title_id, display_name, body, spoiler, owner_hash, parent_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
                     (comment_id, title_id, profile_row['display_name'], body.strip(), int(spoiler), identity, parent_id))
        row = conn.execute('SELECT * FROM discussion_comments WHERE id = ?', (comment_id,)).fetchone()
        return jsonify(comment_data(conn, row, identity)), 201


@discussion_api.delete('/api/titles/<title_id>/comments/<comment_id>')
def delete_comment(title_id, comment_id):
    identity = browser_identity()
    if not identity:
        return jsonify(error='Browser identifier missing.'), 400
    with db() as conn:
        row = conn.execute('SELECT * FROM discussion_comments WHERE id = ? AND title_id = ?', (comment_id, title_id)).fetchone()
        if not row or row['deleted']:
            return jsonify(error='Comment not found.'), 404
        if row['owner_hash'] != identity:
            return jsonify(error='You can only remove your own comments.'), 403
        # Keep a placeholder so replies remain in their original conversation.
        conn.execute("UPDATE discussion_comments SET body = '', deleted = 1 WHERE id = ?", (comment_id,))
        conn.execute('DELETE FROM discussion_likes WHERE comment_id = ?', (comment_id,))
        row = conn.execute('SELECT * FROM discussion_comments WHERE id = ?', (comment_id,)).fetchone()
        return jsonify(comment_data(conn, row, identity))


@discussion_api.route('/api/titles/<title_id>/comments/<comment_id>/like', methods=['PUT', 'DELETE'])
def like_comment(title_id, comment_id):
    identity = browser_identity()
    if not identity:
        return jsonify(error='Browser identifier missing.'), 400
    with db() as conn:
        row = conn.execute('SELECT * FROM discussion_comments WHERE id = ? AND title_id = ?', (comment_id, title_id)).fetchone()
        if not row or row['deleted']:
            return jsonify(error='Comment not found.'), 404
        if request.method == 'PUT':
            conn.execute('INSERT OR IGNORE INTO discussion_likes (comment_id, voter_hash) VALUES (?, ?)', (comment_id, identity))
        else:
            conn.execute('DELETE FROM discussion_likes WHERE comment_id = ? AND voter_hash = ?', (comment_id, identity))
        return jsonify(comment_data(conn, row, identity))

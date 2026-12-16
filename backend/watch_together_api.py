"""Ephemeral watch-together rooms for synchronized local playback."""
import math
import re
import secrets
import time
from threading import Lock

from flask import Blueprint, jsonify, request
from accounts import current_account

watch_together_api = Blueprint('watch_together', __name__)

ROOM_ID = re.compile(r'[0-9a-f]{10}')
SESSION_ID = re.compile(r'[a-zA-Z0-9_-]{8,64}')
EVENT_TYPES = {'play', 'pause', 'seek'}
PRESENCE_MS = 15_000
ROOM_TTL_SECONDS = 2 * 60 * 60
MAX_EVENTS = 800

_lock = Lock()
_rooms = {}


def now_ms():
    return round(time.time() * 1000)


def require_account():
    if current_account() is None:
        return jsonify(error='Sign in to use Watch Together.'), 401
    return None


def clamp_position(value):
    if type(value) not in (int, float) or not 0 <= value <= 86400 or not math.isfinite(value):
        return None
    return float(value)


def participant(current):
    account = current_account()
    name = account['name']
    return {'name': name.strip()[:40] or 'Viewer',
            'account': account['id'], 'seen': current, 'id': secrets.token_hex(8)}


def can_use(member):
    account = current_account()
    if member is None or account is None:
        return False
    return member['account'] == account['id']


def cleanup(current):
    expiry = current - ROOM_TTL_SECONDS * 1000
    stale = [room_id for room_id, room in _rooms.items() if room['updatedAt'] < expiry]
    for room_id in stale:
        _rooms.pop(room_id, None)


def snapshot(room, viewer=None):
    state = room['state']
    current = now_ms()
    viewers = [{'id': member['id'], 'name': member['name'], 'you': key == viewer}
               for key, member in room['participants'].items() if member['seen'] >= current - PRESENCE_MS]
    return {
        'roomId': room['id'],
        'titleId': room['titleId'],
        'playing': state['playing'],
        'position': state['position'],
        'updatedAt': state['updatedAt'],
        'serverTime': current,
        'participants': len(viewers),
        'viewers': viewers,
    }


def require_session(data):
    session_id = data.get('sessionId') if isinstance(data, dict) else None
    if isinstance(session_id, str) and SESSION_ID.fullmatch(session_id):
        return session_id
    return None


@watch_together_api.post('/api/watch-together/rooms')
def create_room():
    denied = require_account()
    if denied:
        return denied
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Invalid request.'), 400
    title_id = data.get('titleId')
    session_id = require_session(data)
    position = clamp_position(data.get('position', 0))
    if not isinstance(title_id, str) or not title_id or position is None or session_id is None:
        return jsonify(error='Invalid room payload.'), 400
    playing = bool(data.get('playing'))
    current = now_ms()
    with _lock:
        cleanup(current)
        room_id = secrets.token_hex(5)
        while room_id in _rooms:
            room_id = secrets.token_hex(5)
        host_token = secrets.token_hex(16)
        _rooms[room_id] = {
            'id': room_id,
            'hostToken': host_token,
            'titleId': title_id,
            'state': {'playing': playing, 'position': position, 'updatedAt': current},
            'participants': {session_id: participant(current)},
            'events': [],
            'nextSeq': 1,
            'updatedAt': current,
        }
        room = _rooms[room_id]
        return jsonify(hostToken=host_token, state=snapshot(room, session_id), lastSeq=0), 201


@watch_together_api.get('/api/watch-together/rooms/<room_id>')
def room_details(room_id):
    denied = require_account()
    if denied:
        return denied
    if not ROOM_ID.fullmatch(room_id):
        return jsonify(error='Room not found.'), 404
    with _lock:
        cleanup(now_ms())
        room = _rooms.get(room_id)
        if room is None:
            return jsonify(error='Room not found.'), 404
        return jsonify(state=snapshot(room), lastSeq=room['nextSeq'] - 1)


@watch_together_api.post('/api/watch-together/rooms/<room_id>/join')
def join_room(room_id):
    denied = require_account()
    if denied:
        return denied
    if not ROOM_ID.fullmatch(room_id):
        return jsonify(error='Room not found.'), 404
    data = request.get_json(silent=True)
    session_id = require_session(data if isinstance(data, dict) else None)
    if session_id is None:
        return jsonify(error='Invalid session id.'), 400
    with _lock:
        cleanup(now_ms())
        room = _rooms.get(room_id)
        if room is None:
            return jsonify(error='Room not found.'), 404
        current = now_ms()
        requested_title = data.get('titleId') if isinstance(data, dict) else None
        if isinstance(requested_title, str) and requested_title and requested_title != room['titleId']:
            return jsonify(error='This room is playing a different title.', titleId=room['titleId']), 409
        previous = room['participants'].get(session_id)
        if previous is not None and not can_use(previous):
            return jsonify(error='Join with your own browser session.'), 403
        room['participants'][session_id] = participant(current)
        room['updatedAt'] = current
        return jsonify(state=snapshot(room, session_id), lastSeq=room['nextSeq'] - 1)


@watch_together_api.get('/api/watch-together/rooms/<room_id>/events')
def list_events(room_id):
    denied = require_account()
    if denied:
        return denied
    if not ROOM_ID.fullmatch(room_id):
        return jsonify(error='Room not found.'), 404
    session_id = request.headers.get('X-Watch-Session') or request.args.get('sessionId', '')
    if not SESSION_ID.fullmatch(session_id):
        return jsonify(error='Invalid session id.'), 400
    try:
        since = max(0, int(request.args.get('since', '0')))
    except ValueError:
        return jsonify(error='Invalid sequence.'), 400
    with _lock:
        cleanup(now_ms())
        room = _rooms.get(room_id)
        if room is None:
            return jsonify(error='Room not found.'), 404
        current = now_ms()
        member = room['participants'].get(session_id)
        if not can_use(member):
            return jsonify(error='Join this room first.'), 403
        member['seen'] = current
        room['updatedAt'] = current
        events = [event for event in room['events'] if event['seq'] > since]
        return jsonify(state=snapshot(room, session_id), events=events, lastSeq=room['nextSeq'] - 1)


@watch_together_api.post('/api/watch-together/rooms/<room_id>/events')
def publish_event(room_id):
    denied = require_account()
    if denied:
        return denied
    if not ROOM_ID.fullmatch(room_id):
        return jsonify(error='Room not found.'), 404
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error='Invalid request.'), 400
    session_id = require_session(data)
    event_type = data.get('type')
    position = clamp_position(data.get('position'))
    if session_id is None or not isinstance(event_type, str) or event_type not in EVENT_TYPES or position is None:
        return jsonify(error='Invalid event payload.'), 400
    with _lock:
        cleanup(now_ms())
        room = _rooms.get(room_id)
        if room is None:
            return jsonify(error='Room not found.'), 404
        current = now_ms()
        member = room['participants'].get(session_id)
        if not can_use(member):
            return jsonify(error='Join this room first.'), 403
        member['seen'] = current
        state = room['state']
        if event_type == 'play':
            state['playing'] = True
        elif event_type == 'pause':
            state['playing'] = False
        state['position'] = position
        state['updatedAt'] = current
        event = {
            'seq': room['nextSeq'],
            'origin': session_id,
            'type': event_type,
            'position': position,
            'playing': state['playing'],
            'updatedAt': current,
        }
        room['nextSeq'] += 1
        room['events'].append(event)
        if len(room['events']) > MAX_EVENTS:
            del room['events'][:-MAX_EVENTS]
        room['updatedAt'] = current
        return jsonify(ok=True, seq=event['seq'], state=snapshot(room, session_id), lastSeq=event['seq'])


@watch_together_api.post('/api/watch-together/rooms/<room_id>/leave')
def leave_room(room_id):
    denied = require_account()
    if denied:
        return denied
    if not ROOM_ID.fullmatch(room_id):
        return jsonify(error='Room not found.'), 404
    data = request.get_json(silent=True)
    session_id = require_session(data if isinstance(data, dict) else None)
    if session_id is None:
        return jsonify(error='Invalid session id.'), 400
    with _lock:
        cleanup(now_ms())
        room = _rooms.get(room_id)
        if room is None:
            return jsonify(ok=True)
        if not can_use(room['participants'].get(session_id)):
            return jsonify(error='Join this room first.'), 403
        room['participants'].pop(session_id, None)
        room['updatedAt'] = now_ms()
        if not any(member['seen'] >= now_ms() - PRESENCE_MS for member in room['participants'].values()):
            _rooms.pop(room_id, None)
    return jsonify(ok=True)

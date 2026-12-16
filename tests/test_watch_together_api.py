import sys
import unittest
from unittest.mock import patch
from pathlib import Path

from flask import Flask

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from watch_together_api import watch_together_api


class WatchTogetherApiTests(unittest.TestCase):
    def setUp(self):
        app = Flask(__name__)
        app.register_blueprint(watch_together_api)
        self.client = app.test_client()
        self.account = patch('watch_together_api.current_account', return_value={'id': 'test-account', 'name': 'Test Viewer'})
        self.account.start()
        self.addCleanup(self.account.stop)

    def test_create_join_and_sync_events(self):
        created = self.client.post('/api/watch-together/rooms', json={
            'sessionId': 'session_aaaaaaaaaaaaaaaa',
            'titleId': 'vid-01',
            'position': 12,
            'playing': True,
        })
        self.assertEqual(created.status_code, 201)
        room = created.get_json()['state']
        room_id = room['roomId']

        joined = self.client.post(f'/api/watch-together/rooms/{room_id}/join', json={
            'sessionId': 'session_bbbbbbbbbbbbbbbb',
            'titleId': 'vid-01',
        })
        self.assertEqual(joined.status_code, 200)

        published = self.client.post(f'/api/watch-together/rooms/{room_id}/events', json={
            'sessionId': 'session_aaaaaaaaaaaaaaaa',
            'type': 'seek',
            'position': 25,
        })
        self.assertEqual(published.status_code, 200)

        listed = self.client.get(f'/api/watch-together/rooms/{room_id}/events?sessionId=session_bbbbbbbbbbbbbbbb&since=0')
        self.assertEqual(listed.status_code, 200)
        data = listed.get_json()
        self.assertEqual(len(data['events']), 1)
        self.assertEqual(data['events'][0]['type'], 'seek')
        self.assertEqual(data['events'][0]['position'], 25)

    def test_roster_lists_profile_names_without_membership_credentials(self):
        with patch('watch_together_api.now_ms', return_value=100_000) as clock:
            host, guest, outsider = 'session_host123', 'session_guest123', 'session_outsider123'
            response = self.client.post('/api/watch-together/rooms', json={
                'sessionId': host, 'displayName': 'Sam', 'titleId': 'vid-01',
            })
            path = '/api/watch-together/rooms/' + response.get_json()['state']['roomId']
            joined = self.client.post(path + '/join', json={'sessionId': guest, 'displayName': 'Jordan'})
            viewers = joined.get_json()['state']['viewers']
            self.assertEqual([(member['name'], member['you']) for member in viewers], [('Test Viewer', False), ('Test Viewer', True)])
            self.assertNotIn(host, joined.get_data(as_text=True))
            self.assertNotIn(guest, joined.get_data(as_text=True))
            denied = self.client.post(path + '/events', json={'sessionId': outsider, 'type': 'pause', 'position': 1})
            self.assertEqual(denied.status_code, 403)
            clock.return_value += 16_000
            active = self.client.get(path + '/events', headers={'X-Watch-Session': host})
            self.assertEqual([member['name'] for member in active.get_json()['state']['viewers']], ['Test Viewer'])

    def test_guest_cannot_use_watch_together(self):
        with patch('watch_together_api.current_account', return_value=None):
            created = self.client.post('/api/watch-together/rooms', json={
                'sessionId': 'session_aaaaaaaaaaaaaaaa',
                'titleId': 'vid-01',
            })
        self.assertEqual(created.status_code, 401)

    def test_join_rejects_mismatched_title(self):
        created = self.client.post('/api/watch-together/rooms', json={
            'sessionId': 'session_aaaaaaaaaaaaaaaa',
            'titleId': 'vid-01',
            'position': 0,
            'playing': False,
        })
        room_id = created.get_json()['state']['roomId']
        mismatch = self.client.post(f'/api/watch-together/rooms/{room_id}/join', json={
            'sessionId': 'session_cccccccccccccccc',
            'titleId': 'vid-02',
        })
        self.assertEqual(mismatch.status_code, 409)


if __name__ == '__main__':
    unittest.main()

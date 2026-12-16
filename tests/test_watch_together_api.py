import sys
import unittest
from pathlib import Path

from flask import Flask

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
from watch_together_api import watch_together_api


class WatchTogetherApiTests(unittest.TestCase):
    def setUp(self):
        app = Flask(__name__)
        app.register_blueprint(watch_together_api)
        self.client = app.test_client()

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

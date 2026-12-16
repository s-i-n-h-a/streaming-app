from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from web_server import app


class AccountTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        configuration = patch.dict(app.config, {'COLLECTIONS_DB': Path(directory.name) / 'floppy.sqlite3'})
        configuration.start()
        self.addCleanup(configuration.stop)
        self.host = app.test_client()
        self.guest = app.test_client()

    def connect_link(self, client, name, key):
        response = client.post('/api/profile/link', json={'name': name, 'discussionToken': key})
        self.assertEqual(response.status_code, 200)
        return response.get_json()['code']

    def connect(self, client, code):
        return client.post('/api/profile/connect', json={'code': code})

    def test_account_data_and_recommendations_are_shared_across_sessions(self):
        code = self.connect_link(self.host, 'Alex', 'a' * 64)
        for episode, time in ((1, 12), (2, 24)):
            response = self.host.put('/api/viewer/progress', json={'id': 'vid-02', 'episode': episode, 'time': time, 'duration': 60})
            self.assertEqual(response.status_code, 204)
        self.assertEqual(self.host.put('/api/viewer/library', json={'id': 'vid-02', 'saved': True}).status_code, 204)
        self.assertEqual(self.host.put('/api/viewer/history', json={
            'id': 'vid-02', 'episode': 2, 'title': 'Sintel', 'category': 'Series', 'genre': 'Fantasy',
        }).status_code, 204)
        self.assertEqual(self.guest.get('/api/viewer').status_code, 401)
        self.assertEqual(self.connect(self.guest, code).status_code, 200)
        state = self.guest.get('/api/viewer').get_json()
        self.assertEqual(state['library'], ['vid-02'])
        self.assertEqual(state['positions'], {'vid-02:1': {'time': 12, 'duration': 60}, 'vid-02:2': {'time': 24, 'duration': 60}})
        self.assertEqual(state['activity'][0]['episode'], 2)
        ranking = self.guest.post('/api/viewer/recommendations', json=[
            {'id': 'vid-01', 'genre': 'Animation'}, {'id': 'vid-07', 'genre': 'Fantasy'}, {'id': 'vid-02', 'genre': 'Fantasy'},
        ])
        self.assertEqual(ranking.get_json(), ['vid-07', 'vid-01'])

    def test_existing_guest_comments_transfer_and_link_works_once(self):
        token = 'a' * 64
        headers = {'X-Discussion-Token': token}
        self.host.put('/api/discussion/profile', json={'name': 'Alex'}, headers=headers)
        posted = self.host.post('/api/titles/vid-01/comments', json={'body': 'Already here'}, headers=headers)
        self.assertEqual(posted.status_code, 201)
        code = self.connect_link(self.host, 'Alex', token)
        self.assertEqual(self.connect(self.guest, code).status_code, 200)
        [comment] = self.guest.get('/api/titles/vid-01/comments').get_json()
        self.assertEqual(comment['name'], 'Alex')
        self.assertTrue(comment['mine'])
        self.assertEqual(self.connect(app.test_client(), code).status_code, 404)
        self.assertEqual(self.host.post('/api/account', json={'create': True}).status_code, 405)

    def test_collection_ownership_survives_sign_in_from_a_second_browser(self):
        code = self.connect_link(self.host, 'Alex', 'a' * 64)
        result = self.host.post('/api/collections', json={'name': 'For later'})
        self.assertEqual(result.status_code, 201)
        route = '/api/collections/' + result.get_json()['id']
        self.connect_link(self.guest, 'Jordan', 'b' * 64)
        self.assertEqual(self.guest.delete(route).status_code, 403)
        self.assertEqual(self.connect(self.guest, code).status_code, 200)
        self.assertEqual(self.guest.delete(route).status_code, 200)

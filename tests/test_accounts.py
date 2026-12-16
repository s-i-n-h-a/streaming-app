from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from web_server import app
from accounts import provision_user


class AccountTests(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        configuration = patch.dict(app.config, {'COLLECTIONS_DB': Path(directory.name) / 'floppy.sqlite3'})
        configuration.start()
        self.addCleanup(configuration.stop)
        self.host = app.test_client()
        self.guest = app.test_client()

    def create(self, name):
        with app.app_context():
            from collections_api import db
            with db() as conn:
                conn.execute('DELETE FROM login_users WHERE username = ?', (name,))
            provision_user(name, name.capitalize(), 'test-password-123')

    def login(self, client, name='alex', **extra):
        return client.post('/api/account/login', json={'username': name, 'password': 'test-password-123', **extra})

    def test_user_can_be_provisioned_with_password_shorter_than_ten_characters(self):
        with app.app_context():
            provision_user('sam', 'Sam', 'short')
        response = self.host.post('/api/account/login', json={'username': 'sam', 'password': 'short'})
        self.assertEqual(response.status_code, 200)

    def test_public_registration_creates_and_signs_in_account(self):
        response = self.host.post('/api/account/register', json={
            'username': '  New_User ', 'name': ' Sam ', 'password': 'short',
        })
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()['account']['name'], 'Sam')
        self.assertEqual(response.get_json()['account']['username'], 'new_user')
        self.assertEqual(self.host.get('/api/viewer').status_code, 200)
        duplicate = self.guest.post('/api/account/register', json={
            'username': 'new_user', 'name': 'Someone else', 'password': 'password',
        })
        self.assertEqual(duplicate.status_code, 409)

    def test_public_registration_rejects_invalid_fields(self):
        response = self.host.post('/api/account/register', json={
            'username': 'ab', 'name': 'Sam', 'password': 'password',
        })
        self.assertEqual(response.status_code, 400)
        self.assertIn('username', response.get_json()['error'])

    def test_account_data_and_recommendations_are_shared_across_sessions(self):
        self.create('alex')
        with app.app_context():
            from collections_api import db
            with db() as conn: conn.execute("DELETE FROM login_users WHERE username = 'alex'")
        result = app.test_cli_runner().invoke(args=['users', 'add', 'alex'], input='test-password-123\ntest-password-123\n')
        self.assertEqual(result.exit_code, 0, result.output)
        self.assertEqual(self.login(self.host).status_code, 200)
        for episode, time in ((1, 12), (2, 24)):
            response = self.host.put('/api/viewer/progress', json={'id': 'vid-02', 'episode': episode, 'time': time, 'duration': 60})
            self.assertEqual(response.status_code, 204)
        self.assertEqual(self.host.put('/api/viewer/library', json={'id': 'vid-02', 'saved': True}).status_code, 204)
        self.assertEqual(self.host.put('/api/viewer/history', json={
            'id': 'vid-02', 'episode': 2, 'title': 'Sintel', 'category': 'Series', 'genre': 'Fantasy',
        }).status_code, 204)
        self.assertEqual(self.host.put('/api/viewer/preferences', json={'name': 'autoCaptions', 'value': True}).status_code, 204)
        self.assertEqual(self.guest.get('/api/viewer').status_code, 401)
        self.assertEqual(self.login(self.guest).status_code, 200)
        state = self.guest.get('/api/viewer').get_json()
        self.assertEqual(state['library'], ['vid-02'])
        self.assertEqual(state['positions'], {'vid-02:1': {'time': 12, 'duration': 60}, 'vid-02:2': {'time': 24, 'duration': 60}})
        self.assertEqual(state['activity'][0]['episode'], 2)
        self.assertTrue(state['preferences']['autoCaptions'])
        ranking = self.guest.post('/api/viewer/recommendations', json=[
            {'id': 'vid-01', 'genre': 'Animation'}, {'id': 'vid-07', 'genre': 'Fantasy'}, {'id': 'vid-02', 'genre': 'Fantasy'},
        ])
        self.assertEqual(ranking.get_json(), ['vid-07', 'vid-01'])

    def test_guest_objects_are_never_transferred_on_sign_in(self):
        self.create('alex')
        token = 'e' * 64
        browser = {'X-Discussion-Token': token, 'X-Collection-Token': token}
        self.assertEqual(self.host.put('/api/discussion/profile', json={'name': 'Alex'}, headers=browser).status_code, 401)
        self.assertEqual(self.host.post('/api/titles/vid-01/comments', json={'body': 'Guest only'}, headers=browser).status_code, 401)
        collection = self.host.post('/api/collections', json={'name': 'Guest collection'}, headers=browser)
        self.assertEqual(collection.status_code, 401)
        self.assertEqual(self.host.get('/api/collections', headers=browser).status_code, 401)
        signed = self.login(self.host, importBrowser=True, discussionToken=token, collectionToken=token, savedTitles=['vid-01'])
        self.assertEqual(signed.status_code, 200)
        self.assertEqual(self.host.get('/api/viewer').get_json()['library'], [])
        self.assertEqual(self.host.get('/api/titles/vid-01/comments', headers=browser).get_json(), [])
        self.assertEqual(self.host.get('/api/collections', headers=browser).get_json(), [])
        self.assertEqual(self.host.post('/api/profile/link', json={'discussionToken': token}).status_code, 405)

    def test_account_ownership_and_room_identity(self):
        self.create('alex')
        self.create('jordan')
        self.assertEqual(self.login(self.host).status_code, 200)
        self.host.put('/api/discussion/profile', json={'name': 'Fake name'})
        self.assertEqual(self.host.post('/api/titles/vid-01/comments', json={'body': 'Alex owns this'}).status_code, 201)
        item = self.host.post('/api/collections', json={'name': 'For Alex'}).get_json()
        room = self.host.post('/api/watch-together/rooms', json={
            'titleId': 'vid-01', 'sessionId': 'session_alex123', 'displayName': 'Different name',
        }).get_json()['state']
        self.assertEqual(room['viewers'][0]['name'], 'Alex')
        endpoint = f"/api/watch-together/rooms/{room['roomId']}/events?sessionId=session_alex123"
        self.assertEqual(self.guest.get(endpoint).status_code, 401)
        self.assertEqual(self.login(self.guest).status_code, 200)
        self.assertTrue(self.guest.get('/api/titles/vid-01/comments').get_json()[0]['mine'])
        self.assertTrue(self.guest.get('/api/collections').get_json()[0]['isMine'])
        self.assertEqual(self.login(self.guest, 'jordan').status_code, 200)
        self.assertEqual(self.guest.delete('/api/collections/' + item['id']).status_code, 403)
        self.assertFalse(self.guest.get('/api/titles/vid-01/comments').get_json()[0]['mine'])
        self.guest.post('/api/account/logout')
        self.assertEqual(self.guest.get('/api/viewer').status_code, 401)

    def test_picture_mutation_requires_current_account_and_valid_image(self):
        self.create('alex')
        self.assertEqual(self.host.put('/api/account/picture', json={'picture': None}).status_code, 401)
        user = self.login(self.host).get_json()['account']['id']
        self.assertEqual(self.host.put('/api/account/picture', json={'picture': None}, headers={'X-Floppy-Account': 'other'}).status_code, 409)
        self.assertEqual(self.host.put('/api/account/picture', json={'picture': 'data:image/jpeg;base64,abcd'}, headers={'X-Floppy-Account': user}).status_code, 400)

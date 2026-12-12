import hashlib
import io
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'backend'))
import demo_setup


class DemoSetupTests(unittest.TestCase):
    def test_existing_media_does_not_prompt(self):
        bunny = object()
        with patch.object(demo_setup, 'missing_artwork', return_value=[]), \
             patch.object(demo_setup, 'bunny_source', return_value=bunny), \
             patch.object(demo_setup, 'describe', return_value={'renditions': {'720p': {}}}), \
             patch('builtins.input') as prompt:
            demo_setup.setup_demo()
            prompt.assert_not_called()

    def test_declining_or_noninteractive_never_downloads(self):
        for interactive in (True, False):
            with self.subTest(interactive=interactive), \
                 patch.object(demo_setup, 'missing_artwork', return_value=['sintel.jpg']), \
                 patch.object(demo_setup, 'bunny_source', return_value=None), \
                 patch.object(demo_setup, 'describe', return_value={'renditions': {}}), \
                 patch.object(sys.stdin, 'isatty', return_value=interactive), \
                 patch('builtins.input', return_value='no'), \
                 patch.object(demo_setup, 'download') as download, redirect_stdout(io.StringIO()):
                demo_setup.setup_demo()
                download.assert_not_called()

    def test_download_checks_checksum_and_never_overwrites(self):
        body = b'test media bytes'
        digest = hashlib.sha256(body).hexdigest()
        with tempfile.TemporaryDirectory() as temp:
            target = Path(temp) / 'video.webm'
            with patch('urllib.request.urlopen', side_effect=lambda *args, **kwargs: io.BytesIO(body)):
                with self.assertRaises(ValueError):
                    demo_setup.download('https://example.test/video', target, 'wrong')
                self.assertFalse(target.exists())
                demo_setup.download('https://example.test/video', target, digest)
                self.assertEqual(target.read_bytes(), body)
                with self.assertRaises(FileExistsError):
                    demo_setup.download('https://example.test/video', target, digest)

    def test_macos_uses_system_certificates_when_python_has_no_bundle(self):
        body = b'test media bytes'
        with tempfile.TemporaryDirectory() as temp, \
             patch.object(sys, 'platform', 'darwin'), \
             patch.dict(demo_setup.os.environ, clear=True), \
             patch.object(Path, 'is_file', return_value=True), \
             patch.object(demo_setup.ssl, 'get_default_verify_paths', return_value=SimpleNamespace(cafile=None)), \
             patch.object(demo_setup.ssl, 'create_default_context') as context, \
             patch('urllib.request.urlopen', return_value=io.BytesIO(body)) as urlopen:
            demo_setup.download('https://example.test/video', Path(temp) / 'video.webm', hashlib.sha256(body).hexdigest())
            context.assert_called_once_with(cafile='/etc/ssl/cert.pem')
            self.assertIs(urlopen.call_args.kwargs['context'], context.return_value)

    def test_explicit_setup_downloads_missing_sources_and_prepares_without_prompt(self):
        source = type('Source', (), {'path': Path('/example/Big Buck Bunny.webm')})()
        with patch.object(demo_setup, 'missing_artwork', return_value=['sintel.jpg']), \
             patch.object(demo_setup, 'bunny_source', side_effect=[None, source]), \
             patch.object(demo_setup, 'describe', return_value={'renditions': {}}), \
             patch.object(sys.stdin, 'isatty', return_value=False), \
             patch('builtins.input') as prompt, \
             patch.object(demo_setup, 'ffmpeg_executable', return_value='ffmpeg'), \
             patch.object(demo_setup, 'download') as download, \
             patch.object(demo_setup, 'prepare') as prepare, \
             patch.object(demo_setup, 'prepare_artwork') as prepare_artwork, \
             patch.object(Path, 'is_file', return_value=False), redirect_stdout(io.StringIO()):
            self.assertTrue(demo_setup.setup_demo(assume_yes=True))
            prompt.assert_not_called()
            self.assertEqual(download.call_count, 2)
            self.assertEqual(download.call_args_list[0].args[0], demo_setup.BUNNY_URL)
            self.assertEqual([call.args[1] for call in prepare.call_args_list], [source, demo_setup.DEMOS['video']])
            prepare_artwork.assert_called_once_with('ffmpeg', ['sintel.jpg'], missing_only=True)

    def test_artwork_failure_keeps_bunny_and_reports_retry(self):
        source = type('Source', (), {'path': Path('/example/Big Buck Bunny.webm')})()
        errors = io.StringIO()
        with patch.object(demo_setup, 'missing_artwork', return_value=['sintel.jpg']), \
             patch.object(demo_setup, 'bunny_source', side_effect=[None, source]), \
             patch.object(demo_setup, 'describe', return_value={'renditions': {'720p': {}}}), \
             patch.object(demo_setup, 'ffmpeg_executable', return_value='ffmpeg'), \
             patch.object(demo_setup, 'download', side_effect=[None, OSError('connection timed out')]), \
             patch.object(demo_setup, 'prepare') as prepare, \
             patch.object(Path, 'is_file', return_value=False), \
             redirect_stdout(io.StringIO()), redirect_stderr(errors):
            self.assertFalse(demo_setup.setup_demo(assume_yes=True))
            prepare.assert_called_once_with('ffmpeg', source)
        self.assertIn('downloading artwork sintel.jpg: connection timed out', errors.getvalue())
        self.assertIn('./start-server.command --setup-demo', errors.getvalue())


if __name__ == '__main__':
    unittest.main()

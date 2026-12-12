import hashlib
import io
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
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

    def test_accept_downloads_missing_sources_and_prepares(self):
        source = type('Source', (), {'path': Path('/example/Big Buck Bunny.webm')})()
        with patch.object(demo_setup, 'missing_artwork', return_value=['sintel.jpg']), \
             patch.object(demo_setup, 'bunny_source', side_effect=[None, source]), \
             patch.object(demo_setup, 'describe', return_value={'renditions': {}}), \
             patch.object(sys.stdin, 'isatty', return_value=True), \
             patch('builtins.input', return_value='y'), \
             patch.object(demo_setup, 'ffmpeg_executable', return_value='ffmpeg'), \
             patch.object(demo_setup, 'download') as download, \
             patch.object(demo_setup, 'prepare') as prepare, \
             patch.object(demo_setup, 'prepare_artwork') as prepare_artwork, \
             patch.object(Path, 'is_file', return_value=False), redirect_stdout(io.StringIO()):
            demo_setup.setup_demo()
            self.assertEqual(download.call_count, 2)
            self.assertEqual(prepare.call_count, len(demo_setup.DEMOS) + 1)
            prepare_artwork.assert_called_once_with('ffmpeg', ['sintel.jpg'], missing_only=True)


if __name__ == '__main__':
    unittest.main()

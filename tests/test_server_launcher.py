import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path


class ServerLauncherTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.project = Path(self.temp.name) / 'project with spaces'
        self.project.mkdir()
        shutil.copy(Path(__file__).resolve().parents[1] / 'start-server.command', self.project)
        (self.project / 'backend').mkdir()
        (self.project / 'backend' / 'web_server.py').touch()
        self.python = self.project / '.venv' / 'bin' / 'python3'
        self.python.parent.mkdir(parents=True)
        self.capture = self.project / 'arguments.txt'

    def launcher(self, *args, **env):
        environment = dict(os.environ, CAPTURE=str(self.capture), **env)
        return subprocess.run(['/bin/bash', str(self.project / 'start-server.command'), *args],
                              cwd='/', env=environment, text=True, capture_output=True)

    def fake_python(self, requires_deps=False):
        check = 'case "$PYTHONPATH" in *"/.deps"*) exit 0;; *) exit 1;; esac' if requires_deps else 'exit 0'
        self.python.write_text(f'#!/bin/bash\nif [ "$1" = -c ]; then {check}; fi\nprintf "%s\\n%s\\n%s\\n" "$1" "$PYTHONPATH" "${{2:-}}" > "$CAPTURE"\n')
        self.python.chmod(0o755)

    def test_selects_project_venv_from_another_directory_and_preserves_spaces(self):
        self.fake_python()
        result = self.launcher()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.capture.read_text().splitlines()[0], str(self.project / 'backend' / 'web_server.py'))

    def test_falls_back_to_local_deps_if_needed(self):
        self.fake_python(requires_deps=True)
        (self.project / '.deps').mkdir()
        result = self.launcher(PYTHONPATH='')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.capture.read_text().splitlines()[1], str(self.project / '.deps'))

    def test_explicit_bad_python_fails_with_explanation(self):
        result = self.launcher(PYTHON=str(self.project / 'missing-python'))
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('specified by PYTHON', result.stderr)
        self.assertFalse(self.capture.exists())

    def test_check_does_not_launch_server(self):
        self.fake_python()
        result = self.launcher('--check')
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn(str(self.python), result.stdout)
        self.assertFalse(self.capture.exists())

    def test_setup_demo_uses_selected_python_without_starting_server(self):
        self.fake_python()
        result = self.launcher('--setup-demo')
        self.assertEqual(result.returncode, 0, result.stderr)
        arguments = self.capture.read_text().splitlines()
        self.assertEqual(arguments[0], str(self.project / 'backend' / 'demo_setup.py'))
        self.assertEqual(arguments[2], '--yes')


if __name__ == '__main__':
    unittest.main()

"""Start the local server with a working Python environment on Windows, macOS or Linux."""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
CHECK = ('import sys; assert sys.version_info >= (3, 10); import flask, werkzeug; '
         'from importlib.metadata import version; version("flask"); version("werkzeug")')


def candidates():
    if os.environ.get('PYTHON'):
        return [(os.environ['PYTHON'],)]
    venv = ROOT / '.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python3')
    result = [(str(venv),)] if venv.is_file() else []
    result.append((sys.executable,))
    for name in ('python3', 'python', 'python3.15', 'python3.14', 'python3.13', 'python3.12', 'python3.11', 'python3.10'):
        executable = shutil.which(name)
        if executable and (executable,) not in result:
            result.append((executable,))
    if os.name == 'nt':
        launcher = shutil.which('py')
        if launcher:
            result.extend((launcher, version) for version in ('-3', '-3.15', '-3.14', '-3.13', '-3.12', '-3.11', '-3.10'))
    else:
        for path in ('/opt/homebrew/bin/python3', '/usr/local/bin/python3',
                     '/Library/Frameworks/Python.framework/Versions/Current/bin/python3', '/usr/bin/python3'):
            if Path(path).is_file() and (path,) not in result:
                result.append((path,))
    return result


def find_python():
    original = os.environ.get('PYTHONPATH', '')
    paths = [original]
    deps = ROOT / '.deps'
    if deps.is_dir():
        paths.append(str(deps) + (os.pathsep + original if original else ''))
    for command in candidates():
        for pythonpath in paths:
            environment = dict(os.environ, PYTHONPATH=pythonpath)
            try:
                result = subprocess.run([*command, '-c', CHECK], env=environment,
                                        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
            except OSError:
                continue
            if result.returncode == 0:
                return command, environment
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument('--check', action='store_true', help='check dependencies without starting the server')
    modes.add_argument('--setup-demo', action='store_true', help='prepare missing demo media without starting the server')
    args = parser.parse_args()
    selected = find_python()
    if selected is None:
        if os.environ.get('PYTHON'):
            print('The Python specified by PYTHON cannot load Flask and Werkzeug with package metadata (Python 3.10+ is required): ' + os.environ['PYTHON'], file=sys.stderr)
        else:
            print('Could not find Python 3.10+ with working Flask and Werkzeug. Create a .venv and install backend/requirements.txt; see README.md.', file=sys.stderr)
        return 1
    command, environment = selected
    if args.check:
        print('Server dependencies are available using ' + ' '.join(command))
        return 0
    script = 'demo_setup.py' if args.setup_demo else 'web_server.py'
    script_args = ['--yes'] if args.setup_demo else []
    if not args.setup_demo:
        print('Starting server using ' + ' '.join(command), flush=True)
    try:
        return subprocess.call([*command, str(ROOT / 'backend' / script), *script_args], cwd=ROOT, env=environment)
    except KeyboardInterrupt:
        return 130


if __name__ == '__main__':
    sys.exit(main())

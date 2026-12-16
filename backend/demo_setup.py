"""Optional first-run preparation of the demonstration media for the local server."""
import argparse
import hashlib
import os
import shutil
import ssl
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

from media_library import DEMOS, MEDIA, describe, sources
from prepare_media import ffmpeg_executable, prepare

ROOT = Path(__file__).resolve().parent.parent
SETUP_COMMAND = './start-server.command --setup-demo'
sys.path.insert(0, str(ROOT / 'scripts'))
from prepare_artwork import ART, prepare_artwork

BUNNY_URL = 'https://upload.wikimedia.org/wikipedia/commons/8/88/Big_Buck_Bunny_alt.webm'
BUNNY_SHA256 = '100e34bb8d9354526836e42b6a040abdb2f1b5c7a595864953c0c0ef4c024eee'
ART_BASE = 'https://raw.githubusercontent.com/s-i-n-h-a/streaming-app/ac8998b/public/artwork/'
ART_HASHES = {
    'big-buck-bunny.jpg': '1190ad50604e4c8547ed91b3cb5d3537601242dbcbf773f7b209e41a5945edbf',
    'sintel.jpg': '3d6d2626958c6ca81626535706878175628e407ebd0d38d63221728851d2fcb6',
    'caminandes.webp': 'a30bea5d100fcb90a6b5abaaeae823d81560c11bb24e3baad3f3734ca5f6a394',
    'coffee-run.webp': 'c0cdfcd245436374ea85e465f6bf20582e591bb460255429af9fd3c52bec50a6',
    'tears-of-steel.webp': '6b11f19092ac56e434f9c2554c3a98275e03df63067f1120afb2246efcc5459b',
    'daily-dweebs.webp': '7444c09f141673a577a07fee9b2d975849b342c1efad8d88d53535c62cf5ec68',
    'spring.webp': 'ffd8bc740edda28f2a4a01328548e86f4b0af36aaeaba7f6e05e5c4850049ad4',
}


def missing_artwork():
    root = ROOT / 'public' / 'artwork' / 'optimized'
    built_root = ROOT / 'dist' / 'artwork' / 'optimized'
    check_build = (ROOT / 'dist' / 'index.html').is_file()
    return [name for name in ART if any(
        not (root / f'{Path(name).stem}-{quality}.webp').is_file() or
        (check_build and not (built_root / f'{Path(name).stem}-{quality}.webp').is_file())
        for quality in ('low', 'standard'))]


def bunny_source():
    return next((source for source in sources() if source.kind == 'video' and source.title.casefold() == 'big buck bunny'), None)


def download(url, destination, expected_sha256):
    """Download to a temporary file, validate its content, then publish without overwriting."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    if destination.exists() or destination.is_symlink():
        raise FileExistsError(f'{destination} already exists')
    with tempfile.TemporaryDirectory(prefix='.demo-', dir=destination.parent) as temp:
        temporary = Path(temp) / 'download'
        digest = hashlib.sha256()
        request = urllib.request.Request(url, headers={'User-Agent': 'StreamLibraryDemo/1.0 (local educational project)'})
        options = {}
        system_certificates = Path('/etc/ssl/cert.pem')
        if (sys.platform == 'darwin' and not os.environ.get('SSL_CERT_FILE')
                and ssl.get_default_verify_paths().cafile is None and system_certificates.is_file()):
            options['context'] = ssl.create_default_context(cafile=str(system_certificates))
        with urllib.request.urlopen(request, timeout=60, **options) as response, temporary.open('wb') as output:
            while chunk := response.read(1024 * 1024):
                digest.update(chunk)
                output.write(chunk)
        if digest.hexdigest() != expected_sha256:
            raise ValueError(f'Checksum failed for {destination.name}; the file was not installed')
        os.link(temporary, destination)


def setup_error(step, error):
    reason = getattr(error, 'reason', error)
    if isinstance(reason, ssl.SSLCertVerificationError):
        error = f'{error}. Check Python’s trusted certificates and any SSL_CERT_FILE override.'
    elif isinstance(error, subprocess.CalledProcessError):
        error = f'FFmpeg exited with status {error.returncode}. See the FFmpeg output above.'
    print(f'Demo setup failed while {step}: {error}', file=sys.stderr)


def setup_demo(assume_yes=False):
    artwork = missing_artwork()
    bunny = bunny_source()
    sample = DEMOS['video']
    sample_pending = not describe(sample)['renditions']
    bunny_unprepared = bunny is not None and describe(bunny) is None
    if not artwork and bunny and not bunny_unprepared and not sample_pending:
        if assume_yes:
            print('Demo media is already ready.')
        return True
    print('\nOptional demo media setup:')
    if artwork:
        print(f'  {len(artwork)} catalogue artwork image(s) need preparation; missing source files will be downloaded.')
    if bunny is None:
        print('  Big Buck Bunny is missing: download about 89 MiB from Wikimedia Commons and prepare it with FFmpeg.')
    elif bunny_unprepared:
        print('  Big Buck Bunny is present but needs FFmpeg preparation (no video download).')
    if sample_pending:
        print('  Generate the included video sample locally with FFmpeg.')
    print('  Preparation can take several minutes and requires additional disk space.')
    if not assume_yes:
        answer = ''
        if sys.stdin.isatty():
            try:
                answer = input('Set up the missing demo media now? [y/N] ').strip().lower()
            except (EOFError, KeyboardInterrupt):
                print()
        if answer not in ('y', 'yes'):
            print(f'Demo setup skipped. Run {SETUP_COMMAND} to prepare the missing media.')
            return False
    try:
        ffmpeg = ffmpeg_executable()
    except RuntimeError as error:
        setup_error('locating FFmpeg', error)
        print(f'Run {SETUP_COMMAND} after installing the dependencies.', file=sys.stderr)
        return False

    try:
        if bunny is None:
            step = 'downloading Big Buck Bunny from Wikimedia Commons'
            path = MEDIA / 'library' / 'videos' / 'Big Buck Bunny.webm'
            print('Downloading Big Buck Bunny (89 MiB)...', flush=True)
            download(BUNNY_URL, path, BUNNY_SHA256)
            bunny = bunny_source()
            if bunny is None:
                raise RuntimeError(f'The downloaded file was not found in the media library: {path}')
            bunny_unprepared = True
        if bunny_unprepared:
            step = 'installing Big Buck Bunny subtitles'
            for language in ('en', 'pt'):
                original = ROOT / 'assets' / 'demo-captions' / f'Big Buck Bunny.{language}.vtt'
                target = bunny.path.with_suffix(f'.{language}.vtt')
                if original.is_file() and not target.exists() and not target.is_symlink():
                    shutil.copyfile(original, target, follow_symlinks=False)
            step = 'encoding Big Buck Bunny'
            prepare(ffmpeg, bunny)
            print('Big Buck Bunny is ready for local playback.', flush=True)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
        setup_error(step, error)
        bunny_ready = False
    else:
        bunny_ready = True

    other_media_ready = True
    try:
        if artwork:
            step = 'preparing catalogue artwork'
            folder = ROOT / 'public' / 'artwork'
            for name in artwork:
                needs_generation = any(not (folder / 'optimized' / f'{Path(name).stem}-{quality}.webp').is_file()
                                       for quality in ('low', 'standard'))
                if needs_generation and not (folder / name).is_file():
                    step = f'downloading artwork {name}'
                    print(f'Downloading artwork: {name}', flush=True)
                    download(ART_BASE + name, folder / name, ART_HASHES[name])
            step = 'generating catalogue artwork'
            prepare_artwork(ffmpeg, artwork, missing_only=True)
            built_art = ROOT / 'dist' / 'artwork' / 'optimized'
            if (ROOT / 'dist' / 'index.html').is_file():
                built_art.mkdir(parents=True, exist_ok=True)
                for name in artwork:
                    for quality in ('low', 'standard'):
                        filename = f'{Path(name).stem}-{quality}.webp'
                        shutil.copyfile(folder / 'optimized' / filename, built_art / filename)
        if sample_pending:
            step = f'encoding {sample.title}'
            prepare(ffmpeg, sample)
    except (OSError, RuntimeError, ValueError, subprocess.SubprocessError) as error:
        setup_error(step, error)
        other_media_ready = False

    if bunny_ready and other_media_ready:
        print('Demo media is ready.')
        return True
    print(f'Run {SETUP_COMMAND} to retry. Completed media is kept.', file=sys.stderr)
    return False


def setup_demo_family():
    """Create the local demo login and its family without replacing existing data."""
    from werkzeug.security import generate_password_hash
    from uuid import uuid4

    from collections_api import db
    from web_server import app

    with app.app_context(), db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        existing = conn.execute("SELECT account FROM login_users WHERE username = 'alex'").fetchone()
        if existing:
            account_id = existing['account']
        else:
            account_id = uuid4().hex
            conn.execute('INSERT INTO accounts VALUES (?, ?, ?, ?)',
                         (account_id, account_id + '@profile.invalid', 'Alex', ''))
            conn.execute('INSERT INTO login_users VALUES (?, ?, ?)',
                         ('alex', account_id, generate_password_hash('floppy1234')))
        conn.executemany('INSERT OR IGNORE INTO account_family VALUES (?, ?, ?)',
                         [(account_id, 'Mia', True), (account_id, 'Leo', True)])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--yes', action='store_true', help='Prepare missing demo media without prompting')
    options = parser.parse_args()
    if options.yes:
        setup_demo_family()
    sys.exit(0 if setup_demo(options.yes) else 1)

# Floppy

The React interface plays video from a local Flask media server. The FFmpeg workflow adapts the HLS transcoder in `tcm_project` to prepare the media before playback.

## Setup

Install Python 3.10 or newer and a Node.js release supported by Vite 8 (Node 20.19+ or 22.12+). From the repository root, run:

```sh
python3 -m pip install --target .deps -r backend/requirements.txt
npm install
```

Demo setup uses FFmpeg from `FFMPEG_PATH`, the system PATH, a local `.tools/ffmpeg` executable, or the `imageio-ffmpeg` package. It generates a 30-second test pattern with a tone for testing video playback.

## Run

For a single-server demo, build the frontend and start Flask:

```sh
npm run build
python3 start_server.py  --setup-demo #(to set up the demo account, fetch the videos and compress them)
```

Open **http://127.0.0.1:5001**. For frontend development, leave Flask running, use `npm run dev -- --host 127.0.0.1` in another terminal, and open **http://127.0.0.1:8443**. On macOS, `start-server.command` and `start-app.command` also start those two processes.

The Python server launcher works on Windows, macOS and Linux, including when started from another working directory. It checks Python 3.10+, Flask, Werkzeug and their package metadata; it tries the project's `.venv`, available Python installations and the local `.deps` folder. Set `PYTHON` to an executable to choose one explicitly. Run `python3 start_server.py --check` (or `py -3 start_server.py --check` on Windows) to check dependencies without starting the server. Install dependencies on the target machine rather than copying platform-specific packages from another operating system.

On Windows, install Python 3.10+ and Node.js, then run these commands from PowerShell in the project directory:

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm install
npm run build
py -3 start_server.py
```

Use `py -3 start_server.py --check` to check dependencies or `py -3 start_server.py --setup-demo` to prepare missing demo media. Install dependencies on Windows instead of copying `.deps` or `.venv` from another operating system.

On first launch, the server offers to download and prepare Big Buck Bunny, generate the sample streams, and prepare any missing catalogue artwork. Answer **y** to set them up. The Bunny download is about 89 MiB, and encoding the playback versions can take several minutes. If you skip setup, start the server without an interactive terminal, or need to retry a failed setup, run the following command from the project directory:

```sh
python3 start_server.py --setup-demo
```

On Windows, use `py -3 start_server.py --setup-demo`. This command prepares missing media without starting another server. After setup finishes, refresh the app.

The Bunny video is by the Blender Foundation, [CC BY 3.0](https://commons.wikimedia.org/wiki/File:Big_Buck_Bunny_alt.webm); English and Portuguese caption credits are in `assets/demo-captions`.

## Test playback and compression

- Open **Big Buck Bunny** to compare playback settings after preparing the demo media. Other featured films can link to their publisher pages. Their credited artwork is included locally.
- The video uses H.264 and, when the source includes audio, AAC. In **Playback settings**, choose **Auto (adaptive)** or compare 1080p, 720p, 480p and 360p. Auto selects a rendition based on observed throughput when HLS is supported. The player can fall back to a compressed MP4 when segmented playback is unavailable. Use browser network throttling during Big Buck Bunny to demonstrate switching across six-second segments.
- Catalogue artwork is stored as two compressed WebP variants, up to 240 and 960 pixels wide. Browsers exposing the Network Information API select the smaller image for data saver, 2G/3G, or estimated downlink below 1.5 Mbps; other browsers use the standard image. Artwork already displayed keeps its selected version when the connection changes; newly displayed artwork uses the current estimate. This is a browser estimate, not the throughput measurement used by adaptive video playback.
- For a short real-world smoke test, use MDN's [CC0 Flower clip](https://github.com/mdn/interactive-examples/blob/main/live-examples/media/cc0-videos/flower.mp4). Its five-second duration fits in a single segment, so use Big Buck Bunny for the adaptive playback test.

### Subtitles

Open **Subtitle and accessibility settings** in the video player to enable captions manually or opt in to **Noise-based subtitle suggestions**. Suggestions are off by default. After you grant microphone access, the browser checks the sound level during playback. Around two seconds of sustained noise prompts you to turn subtitles on or dismiss the suggestion. Microphone samples stay in the browser, and the player stops listening after the prompt, when you pause, or when you close the player.

### Watch together

Open the two-person **Watch together** icon at the bottom right of the player. Start a room and copy its invite link. The room panel lists the viewers by their Floppy profile names. Play, pause, and seek apply to everyone in the room. Audio, captions, and video quality are individual settings. Use the same Floppy server and prepared media for all viewers. Rooms are kept in server memory and expire after inactivity.

### Browser playback checks

After completing setup and preparing the generated samples, install Playwright's Chromium browser with `npx playwright install chromium`, then run `npm run test:e2e`. The tests build the frontend, start Flask on port 5017, and use Chromium to compare playback on slow and fast connections. Set `PYTHON` to a Python executable if `python3` is unavailable. The Python environment needs Flask and the project dependencies.

**Big Buck Bunny** has English and Portuguese captions. **Flower** has timed captions when installed with its caption file. To add captions for another local video, place a matching WebVTT file beside the original in `media/library/videos`, such as `example.vtt` next to `example.mp4`, and refresh the catalogue. For selectable English and Portuguese tracks, use `example.en.vtt` and `example.pt.vtt`; choose the language in the player's accessibility settings.

### Publish media from the server

From the server checkout, import and encode one or more files:

```sh
PYTHONPATH=.deps python3 backend/prepare_media.py "/path/to/Film.mp4"
```

The command copies media to the local library, imports a matching `.vtt` beside a video if present, and publishes playback files after encoding succeeds. The title appears in the catalogue after viewers refresh. Running the command again with the same file reuses its prepared streams. If different content has the same filename, the command retains the existing file. Run the command with no file arguments to prepare the existing library and the bundled samples. This workflow requires terminal access to the server checkout.

Floppy reads the runtime from the prepared stream. To add a release year, genre, or synopsis for an imported film, place a matching file such as `Film.metadata.json` next to `Film.mp4` in `media/library/videos`. For example, use `{"year": 2024, "genre": "Animation", "description": "A short film about a lighthouse keeper."}`.

- Add cover artwork to `media/imagens/` with the same base name as the original file, such as `Flower.jpg` for `Flower.mp4`. Run `PYTHONPATH=.deps python3 backend/prepare_media.py` to generate both cover variants, then refresh the browser. Until prepared, the original cover is used. To regenerate the included catalogue artwork from its credited source files, run `python3 scripts/prepare_artwork.py` with FFmpeg available.
- Open a prepared title and expand **Compression stats** to compare its original file with the HLS renditions. The average bitrates are calculated from size and playback duration. The size change can be an increase for a source that was already compressed.

Flask serves the catalogue, playlists, segments, subtitle tracks and byte-range file requests. It also stores collections and discussion in SQLite. A shareable prototype link requires hosting the built frontend, Flask and the prepared media together. Paid memberships are interface previews.

## Username and password

Floppy supports local usernames. Viewers can create an account from **Sign up** in the account screen or the discussion section. Usernames are 3–32 letters, digits, underscores or hyphens; passwords can be 1–128 characters. Running `python3 start_server.py --setup-demo` adds Alex and his demo family profiles, Mia and Leo. Sign in with username `alex` and password `floppy1234`. Administrators can also create users from the project directory using the same Python environment as the server. With the project virtual environment activated, run:

```sh
python3 -m flask --app backend/web_server.py users add alex --name Alex
```

The command prompts for a password without showing it. For installations using `.deps`, prefix the command with `PYTHONPATH=.deps:backend`.

Use **Account settings** to sign in and choose a profile picture. Pictures, saved titles, history, resume positions, recommendations, collections, comments, and playback preferences follow the username. Browser-only guest data stays separate. Volume and settings for the current video remain personal to that player. On a shared computer, sign out when done.

## Shared collections

Use Explore collections on Home to browse collections shared on this server. Create, edit, or remove collections in My Library. Guest collections stay tied to the browser. Account collections belong to the username that created them. Collection links work for visitors who can reach the same server and have permission to view the collection.

## Discussion

Guests can post on the same Floppy server. Comments and likes belong to the browser or connected profile that created them. Comments posted while signed in use the account’s display name and picture.

To demo with two different guest names, open Floppy in a separate browser or private window. In each browser, go to **Account settings → Profile & family** and choose **Use profile** beside a different profile (for example, Alex in one browser and Mia in the other). The selected profile is stored per browser and appears in comments and Watch Together. Use **Edit** to rename a profile if desired. Do not connect the browsers if you want them to remain separate participants.

## Viewing activity and data

Browsers signed in to the same username on the same Floppy server share saved titles, viewing history, episode resume positions, and recommendations. Privacy settings can export the current profile’s viewing data. Guest activity stays in the browser.

Re-run `PYTHONPATH=.deps python3 backend/prepare_media.py` to rebuild your existing video library with the new encoder. Existing prepared files remain playable while the new bundle is generated.

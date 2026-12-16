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
python3 start_server.py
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

Flask serves the catalogue, playlists, segments, subtitle tracks and byte-range file requests. It also stores collections and discussion in SQLite. A shareable prototype link requires hosting the built frontend, Flask and the prepared media together. Account sign-in and paid memberships are interface placeholders.

## Shared collections

Use Explore collections on Home to browse the collections on this server. Under My Library, create a named collection, edit or remove it, add or remove catalogue titles, and copy its link. New collections use a browser-specific identifier so Explore excludes collections created in the current browser. Existing collections from before this feature have no recorded owner: they remain in My Library and are omitted from Explore. This is a local prototype rather than account-based ownership; clearing browser storage or switching browsers changes the identity. The Public collections switch controls collections created under the current browser identity; earlier collections without a recorded owner are unaffected. Saved titles are shown below collections and are stored in the browser. Saving a movie or series offers to add it to an existing or new collection. Collections are stored in `data/collections.sqlite3` on the Python server and survive restarts. Links work between visitors who can reach the same running server. The current localhost address is only accessible from this Mac, so sharing with classmates requires a separately hosted instance. There are no user accounts or permissions yet: anyone who can access that server can add and remove titles. The current Flask setup is a local teaching prototype and needs a proper hosting and access design before being exposed publicly.

## Discussion

The prototype uses Alex as an example signed-in profile. The discussion does not require sign-up; comments and likes are stored locally on the Python server and ownership is identified by a browser token. Clearing browser storage or changing browsers loses that identity. The application is a local class prototype and its community endpoints are not suitable for public use without authentication and authorization.

## Viewing activity and data

Playback is recorded in this browser when video starts. The Privacy & preferences section can display or clear this local activity and download a JSON export of browser-associated prototype data, including the browser's own identifiable collections and comments. Older collections without recorded ownership are excluded. Export requires the local data server; browser identity tokens are never included in the exported file.

# Floppy

Floppy is a local streaming demo. One server serves the website, videos, and account data.

## Run the demo

Install **Python 3.10 or newer** (3.12 is a good choice), **Node.js 22.12 or newer** with npm, and use a modern browser. You’ll need internet access on first setup to install dependencies and download Big Buck Bunny (about 89 MiB). The Python dependencies usually supply FFmpeg for the video preparation step.

Download or clone the repository. Open a terminal in the folder containing `start_server.py` and follow the instructions for your operating system.

### macOS or Linux

Make sure `python3` and `npm` are available in Terminal. If your Linux distribution packages Python’s virtual environment support separately, install its venv package (for example, `python3-venv` on Ubuntu).

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
npm ci
npm run build
.venv/bin/python start_server.py --setup-demo
.venv/bin/python start_server.py
```

### Windows

Use PowerShell. Install Python with the `py` launcher and use `npm.cmd` to run npm from PowerShell.

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
npm.cmd ci
npm.cmd run build
.\.venv\Scripts\python.exe start_server.py --setup-demo
.\.venv\Scripts\python.exe start_server.py
```

Demo setup creates Alex’s account, downloads Big Buck Bunny, and prepares it and the sample clips for playback. Encoding can take several minutes. Wait for setup to finish before starting the server with the final command.

### Open Floppy

With the server running, go to **[http://127.0.0.1:5001](http://127.0.0.1:5001)** and select **Sign in**.

| Demo login | Value |
| --- | --- |
| Username | `alex` |
| Password | `floppy1234` |

Open **Big Buck Bunny** to try local playback, adaptive quality, and English or Portuguese subtitles. Sign in as Alex to save titles, create collections, and post in Discussion. Play part of the movie, then return to Home to try **Continue watching**.

To try **Watch together**, open the two-person icon in the player, start a room, and copy the invite link into a private window on the same computer. Play, pause, and seek sync between the two windows. Each viewer controls their own volume, subtitles, and quality.

Press **Ctrl+C** in the server terminal when you finish. To reopen the demo later, run only the final command for your operating system. Rebuild the frontend after pulling frontend changes.

### If setup gets stuck

- **Port 5001 is already in use** — If Floppy is already open at the address above, use the running server. To restart it, stop it with **Ctrl+C** in the terminal where it’s running, then launch it again.
- **Big Buck Bunny opens an external page or demo setup fails** — Run the command ending in `--setup-demo` from your operating system’s block, then refresh Floppy. If setup reports missing FFmpeg, install FFmpeg, make sure `ffmpeg` is on your PATH, and retry.
- **Python or Flask dependency error** — Check that Python is at least 3.10 and that the dependency install completed in the project’s `.venv`. Create that environment on the computer running the demo.

Big Buck Bunny is by the Blender Foundation. [Video and CC BY 3.0 license](https://commons.wikimedia.org/wiki/File:Big_Buck_Bunny_alt.webm)

## Development

- For frontend changes, leave Flask running and start Vite with `npm run dev -- --host 127.0.0.1` in a second terminal. Open `http://127.0.0.1:8443`. On Windows use `npm.cmd`.
- For browser tests, prepare the demo media first, install Chromium with `npx playwright install chromium`, set `PYTHON` to the project’s virtual environment interpreter, then run `npm run test:e2e`. Playwright builds the frontend and starts its own server on port 5017. On Windows use `npx.cmd` and `npm.cmd`.
- To import a local movie on macOS or Linux, run `.venv/bin/python backend/prepare_media.py "/path/to/Film.mp4"`. On Windows use `.\.venv\Scripts\python.exe` and your file path. Put matching WebVTT tracks beside the source before importing, such as `Film.en.vtt` and `Film.pt.vtt`. Imported sources live in `media/library/videos`. Add a matching `Film.metadata.json` there for year, genre, and description, or a matching `Film.jpg` in `media/imagens/` for cover art.
- For a compression demo, open a prepared title and expand **Compression stats**. In the player’s **Playback settings**, compare manual quality levels or choose **Auto (adaptive)** and throttle the connection in browser developer tools.

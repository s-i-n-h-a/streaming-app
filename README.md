# Local multimedia streaming prototype

This prototype uses the existing React/Figma interface and a Flask HTTP media server. The browser plays both video and audio on the viewer’s device. Flask serves byte ranges, and FFmpeg creates compressed files in advance. This is a local class demonstration, not a hosted service.

## Run on this Mac

The project currently contains the installed dependencies and generated sample media locally. In Finder, double-click `start-server.command` and leave its Terminal window open. Double-click `start-app.command`, leave that window open too, and open **http://127.0.0.1:8443**. Choose Play now to test video or choose Podcasts and select a title to test audio. The catalogue titles are placeholders: all video titles use the same video sample and all audio titles use the same audio sample. To stop, close the two Terminal windows.

Allow macOS to open the scripts if prompted. If either script reports missing dependencies, follow the setup steps below. These local installed dependencies, the temporary Node runtime and generated media are ignored by Git; they need to be recreated on another machine.

## Set up on another Mac

1. Install Python and a current Node.js version compatible with Vite 8 (Node 20.19+ or 22.12+).
2. In this directory, install Python dependencies and generate samples:

   ```sh
   python3 -m pip install --target .deps -r backend/requirements.txt
   PYTHONPATH=.deps python3 backend/prepare_media.py
   npm install
   ```

3. Run the two `.command` files, or run these in separate terminals:

   ```sh
   PYTHONPATH=.deps python3 backend/web_server.py
   ```

   ```sh
   npm run dev -- --host 127.0.0.1
   ```

The `imageio-ffmpeg` package supplies FFmpeg if it is not installed system-wide. Its H.264 encoder and AAC encoder create synthetic test media, so no download or third-party media rights are needed. You can later change the input in `backend/prepare_media.py` to a clip or recording you have permission to use.

## Demonstration

- Video: H.264 + AAC, 720p with a 2.5 Mbps target video bitrate, and 360p with a 0.5 Mbps target video bitrate.
- Audio: AAC, 192 kbps and 48 kbps target bitrates. The synthetic tone is useful for proving playback but is not a realistic listening-quality comparison; use an authorized voice or music recording for that.
- The playback settings show actual file sizes. Target bitrates are encoder settings, not measured average bitrates; the observed bitrate depends on the content.
- Choose a quality during playback. The player loads the other file and attempts to resume at the same time. This is manual switching, not automatic bandwidth adaptation. Seek and volume control the active player.
- The rest of the original account and catalogue interface remains a wireframe. Sign-in, downloads, real subtitles and adaptive streaming are not implemented.

The prototype currently binds the media server to localhost. To serve users on other devices, configure a shared service and host it after implementing authorization for community data.

## Shared collections

Use Explore collections on Home to browse the collections on this server. Under My Library, create a named collection, edit or remove it, add or remove catalogue titles, and copy its link. New collections use a browser-specific identifier so Explore excludes collections created in the current browser. Existing collections from before this feature have no recorded owner: they remain in My Library and are omitted from Explore. This is a local prototype rather than account-based ownership; clearing browser storage or switching browsers changes the identity. The Public collections switch controls collections created under the current browser identity; earlier collections without a recorded owner are unaffected. Saved titles are shown below collections and are stored in the browser. Saving a movie, series or podcast offers to add it to an existing or new collection. Collections are stored in `data/collections.sqlite3` on the Python server and survive restarts. Links work between visitors who can reach the same running server. The current localhost address is only accessible from this Mac, so sharing with classmates requires a separately hosted instance. There are no user accounts or permissions yet: anyone who can access that server can add and remove titles. The current Flask setup is a local teaching prototype and needs a proper hosting and access design before being exposed publicly.

## Discussion

The prototype uses Alex as an example signed-in profile. The discussion does not require sign-up; comments and likes are stored locally on the Python server and ownership is identified by a browser token. Clearing browser storage or changing browsers loses that identity. The application is a local class prototype and its community endpoints are not suitable for public use without authentication and authorization.

## Viewing activity and data

Playback is recorded in this browser when video or audio starts. The Privacy & preferences section can display or clear this local activity and download a JSON export of browser-associated prototype data, including the browser's own identifiable collections and comments. Older collections without recorded ownership are excluded. Export requires the local data server; browser identity tokens are never included in the exported file.

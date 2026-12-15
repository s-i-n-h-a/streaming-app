# Floppy follow-ups

## Playback and media

- [ ] Add surround sound support. The current encoder downmixes audio to stereo. Preserve multichannel audio for compatible sources and players, and verify stereo fallback.
- [ ] Correct the Family plan’s 4K and spatial audio claim. The current playback profiles top out at 720p stereo.
- [ ] Tune video encoding for sources that are already compressed. Big Buck Bunny’s 720p HLS output was about 220 MB from a 93 MB source. Check quality as well as file size before changing the profiles.
- [ ] Verify imported cover compression with a real cover file. Built-in artwork variants passed, but the audit checkout had no imported covers. Check that preparation generates both WebP sizes and that the browser loads them.

## Accounts and viewing

- [ ] Add account-based backend storage for viewing history, resume positions, and saved titles. They currently live in browser storage, so they cannot sync across devices. Track series progress per episode.
- [ ] Back personalised recommendations with the viewer’s stored history. The current genre and recency ranking works in one browser.
- [ ] Decide which account and membership features to implement. Sign-in, billing, and membership enforcement are prototype screens today.

## Sharing and discussion

- [ ] Add account-based ownership for shared collections and comments. The current API is backed by SQLite and uses browser tokens for ownership.
- [ ] Verify two people can post, reply, and see each other’s comments on the same hosted instance. The local API passed the audit, but the demo binds to localhost and a separately hosted deployment was unverified.

## Tests

- [ ] Make launcher tests tolerate macOS temporary directory aliases. They passed with `TMPDIR=/private/tmp`, but raw path comparisons failed with the default `/var` alias.

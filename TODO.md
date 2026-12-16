# Floppy follow-ups

## Playback and media

- [x] Correct the Family plan’s playback claim. Prepared video supports up to 1080p with stereo audio.
- [x] Tune encoding for already compressed sources. Big Buck Bunny’s full 720p HLS output fell from 227 MB to 126 MB. On an 18-second sample, measured structural similarity to the source changed from 0.987 to 0.981. Existing media stays playable until reprocessed.
- [x] Verify imported cover compression. The browser test checks that Flask serves both prepared WebP sizes from a real cover and the browser picks the expected version.

## Accounts and viewing

- [x] Store viewing history, episode resume positions, and saved titles on the server for connected browsers.
- [x] Rank recommendations on the server using the connected viewer’s stored history.

## Sharing and discussion

- [x] Keep collection and comment ownership across browsers connected to the same profile.
- [x] Verify that two browsers can post and reply on the same local Floppy server.
- [ ] Repeat the comment test on a shared HTTPS deployment. No deployment URL has been configured or verified.

## Tests

- [x] Normalize macOS temporary directory paths in launcher tests.

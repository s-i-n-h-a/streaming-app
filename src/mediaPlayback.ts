import type Hls from 'hls.js';
import { useEffect } from 'react';
import type { RefObject } from 'react';

export type CatalogEntry = {
  id: string;
  kind: 'video' | 'audio';
  title: string;
  demo: boolean;
  year?: number;
  genre?: string;
  description?: string;
  durationSeconds?: number;
  coverImage?: string | null;
  coverImages?: { low: string; standard: string };
  captions?: string;
  captionTracks?: { language: string; label: string; url: string }[];
  adaptive: string | null;
  renditions: Record<string, { bytes: number; file: string; playlist: string } | undefined>;
  versions?: Record<string, { bytes: number | null }>;
};

export type ResumePosition = { time: number; playing: boolean };

export function useMediaPlayback(
  mediaRef: RefObject<HTMLMediaElement | null>,
  playlist: string | null,
  file: string | null,
  resume: RefObject<ResumePosition | null>,
  setNotice: (message: string) => void,
  setPlaying: (playing: boolean) => void,
) {
  useEffect(() => {
    const media = mediaRef.current;
    if (!media || !file) return;

    let hls: Hls | undefined;
    let disposed = false;
    let usingHls = Boolean(playlist);
    const useFile = () => {
      if (usingHls && media.readyState >= HTMLMediaElement.HAVE_METADATA) {
        resume.current ??= { time: media.currentTime, playing: !media.paused };
      }
      usingHls = false;
      hls?.destroy();
      hls = undefined;
      media.src = file;
      media.load();
    };
    const fallback = () => {
      if (!usingHls) return;
      useFile();
      setNotice('Segmented playback is unavailable. Switched to the compressed file.');
    };
    const onError = () => {
      if (usingHls) {
        fallback();
      } else {
        setPlaying(false);
        setNotice('Media could not be loaded. Check that the server is running and prepare the media files.');
      }
    };
    media.addEventListener('error', onError);

    if (playlist) {
      const useNativeHls = () => {
        if (media.canPlayType('application/vnd.apple.mpegurl')) media.src = playlist;
        else fallback();
      };
      void import('hls.js/light').then(({ default: HlsPlayer }) => {
        if (disposed || !usingHls) return;
        if (!HlsPlayer.isSupported()) {
          useNativeHls();
          return;
        }
        hls = new HlsPlayer();
        hls.on(HlsPlayer.Events.ERROR, (_event, error) => {
          if (error.fatal) fallback();
        });
        hls.loadSource(playlist);
        hls.attachMedia(media);
      }).catch(() => { if (!disposed && usingHls) useNativeHls(); });
    } else useFile();

    return () => {
      disposed = true;
      media.removeEventListener('error', onError);
      hls?.destroy();
      media.removeAttribute('src');
      media.load();
    };
  }, [mediaRef, playlist, file, resume, setNotice, setPlaying]);
}

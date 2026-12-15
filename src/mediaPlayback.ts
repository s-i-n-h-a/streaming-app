import type Hls from 'hls.js';
import { useEffect, useRef, useState } from 'react';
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
  alternateAudio?: boolean;
  coverImage?: string | null;
  coverImages?: { low: string; standard: string };
  captions?: string;
  captionTracks?: { language: string; label: string; url: string }[];
  adaptive: string | null;
  renditions: Record<string, { bytes: number; file: string; playlist: string } | undefined>;
  versions?: Record<string, { bytes: number | null }>;
};

export type ResumePosition = { time: number; playing: boolean };
type NativeAudioTrack = { label: string; language: string; enabled: boolean };
type NativeAudioTracks = EventTarget & ArrayLike<NativeAudioTrack>;

const languageNames = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });

function trackLabel(name: string | undefined, language: string | undefined, index: number) {
  if (name) return name;
  try {
    if (language && language !== 'und') {
      const label = languageNames.of(language);
      if (label) return label;
    }
  } catch { /* Use the track number for an invalid language tag. */ }
  return index === 0 ? 'Original audio' : `Track ${index + 1}`;
}

export function useMediaPlayback(
  mediaRef: RefObject<HTMLMediaElement | null>,
  playlist: string | null,
  file: string | null,
  resume: RefObject<ResumePosition | null>,
  setNotice: (message: string) => void,
  setPlaying: (playing: boolean) => void,
  titleId: string,
  alternateAudio: boolean,
) {
  const [audioTracks, setAudioTracks] = useState<string[]>([]);
  const [audioTrack, setAudioTrack] = useState(0);
  const preferredTrack = useRef<number | null>(null);
  const applyTrack = useRef<(index: number) => void>(() => {});
  useEffect(() => { preferredTrack.current = null; }, [titleId]);

  useEffect(() => {
    setAudioTracks([]);
    setAudioTrack(0);
    const media = mediaRef.current;
    if (!media || !file) return;

    let hls: Hls | undefined;
    let disposed = false;
    let usingHls = Boolean(playlist);
    const nativeTracks = (media as HTMLMediaElement & { audioTracks?: NativeAudioTracks }).audioTracks;
    const selectNativeTrack = (index: number) => {
      if (!nativeTracks?.[index]) return false;
      Array.from(nativeTracks).forEach((track, position) => {
        track.enabled = position === index;
      });
      return true;
    };
    const updateNativeTracks = () => {
      if (hls || !nativeTracks) return;
      const tracks = Array.from(nativeTracks);
      setAudioTracks(tracks.map((track, index) => trackLabel(track.label, track.language, index)));
      const active = tracks.findIndex(track => track.enabled);
      setAudioTrack(Math.max(0, active));
    };
    const restoreNativeTrack = () => {
      const index = preferredTrack.current;
      if (!hls && index != null) selectNativeTrack(index);
      updateNativeTracks();
    };
    applyTrack.current = index => {
      if (hls?.audioTracks[index]) hls.audioTrack = index;
      else if (!selectNativeTrack(index)) return;
      preferredTrack.current = index;
      setAudioTrack(index);
    };
    nativeTracks?.addEventListener('change', updateNativeTracks);
    nativeTracks?.addEventListener('addtrack', restoreNativeTrack);
    nativeTracks?.addEventListener('removetrack', updateNativeTracks);
    media.addEventListener('loadedmetadata', restoreNativeTrack);
    const useFile = () => {
      if (usingHls && media.readyState >= HTMLMediaElement.HAVE_METADATA) {
        resume.current ??= { time: media.currentTime, playing: !media.paused };
      }
      usingHls = false;
      hls?.destroy();
      hls = undefined;
      setAudioTracks([]);
      setAudioTrack(0);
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
      const loadHls = alternateAudio ? import('hls.js') : import('hls.js/light');
      void loadHls.then(({ default: HlsPlayer }) => {
        if (disposed || !usingHls) return;
        if (!HlsPlayer.isSupported()) {
          useNativeHls();
          return;
        }
        hls = new HlsPlayer();
        hls.on(HlsPlayer.Events.AUDIO_TRACKS_UPDATED, (_event, { audioTracks: tracks }) => {
          setAudioTracks(tracks.map((track, index) => trackLabel(track.name, track.lang, index)));
          const index = preferredTrack.current;
          if (hls && index != null && tracks[index]) hls.audioTrack = index;
          setAudioTrack(Math.max(0, hls?.audioTrack ?? 0));
        });
        hls.on(HlsPlayer.Events.AUDIO_TRACK_SWITCHING, (_event, track) => setAudioTrack(track.id));
        hls.on(HlsPlayer.Events.ERROR, (_event, error) => {
          if (error.fatal) fallback();
        });
        hls.loadSource(playlist);
        hls.attachMedia(media);
      }).catch(() => { if (!disposed && usingHls) useNativeHls(); });
    } else useFile();

    return () => {
      disposed = true;
      applyTrack.current = () => {};
      nativeTracks?.removeEventListener('change', updateNativeTracks);
      nativeTracks?.removeEventListener('addtrack', restoreNativeTrack);
      nativeTracks?.removeEventListener('removetrack', updateNativeTracks);
      media.removeEventListener('loadedmetadata', restoreNativeTrack);
      media.removeEventListener('error', onError);
      hls?.destroy();
      media.removeAttribute('src');
      media.load();
    };
  }, [mediaRef, playlist, file, resume, setNotice, setPlaying, alternateAudio]);

  return { audioTracks, audioTrack, selectAudioTrack: (index: number) => applyTrack.current(index) };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

type RoomState = {
  roomId: string;
  titleId: string;
  playing: boolean;
  position: number;
  updatedAt: number;
  serverTime: number;
  participants: number;
  viewers: { id: string; name: string; you: boolean }[];
};

type RoomResponse = { state: RoomState; lastSeq: number };
type Command = 'play' | 'pause' | 'seek';

function watchRoomFromUrl() {
  const value = new URLSearchParams(location.search).get('watch');
  return value && /^[0-9a-f]{10}$/.test(value) ? value : null;
}

function setRoomInUrl(room: RoomState | null) {
  const url = new URL(location.href);
  if (room) {
    url.searchParams.set('watch', room.roomId);
    url.searchParams.set('watchTitle', room.titleId);
  } else {
    url.searchParams.delete('watch');
    url.searchParams.delete('watchTitle');
  }
  window.history.replaceState(null, '', url);
}

class RoomError extends Error {
  constructor(readonly status: number) { super('Watch room request failed'); }
}

async function request(path: string, options?: RequestInit): Promise<RoomResponse> {
  const response = await fetch('/api/watch-together/rooms' + path, { ...options, cache: 'no-store' });
  if (!response.ok) throw new RoomError(response.status);
  return response.json();
}

export function useWatchTogether(
  mediaRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  titleId: string,
  displayName: string,
  setNotice: (message: string) => void,
  authenticated: boolean,
) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [sessionId] = useState(() => {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  });
  const active = useRef<string | null>(null);
  const attempted = useRef<string | null>(null);
  const sample = useRef<{ update: RoomResponse; midpoint: number } | null>(null);
  const pending = useRef(false);
  const blockedRef = useRef(false);
  const roomId = room?.roomId;

  const sync = useCallback((force = false) => {
    const media = mediaRef.current;
    const current = sample.current;
    if (!media || !current || media.readyState < 1 || !Number.isFinite(media.duration)) return;
    const { state } = current.update;
    const elapsed = Math.max(0, state.serverTime - state.updatedAt + performance.now() - current.midpoint);
    const target = Math.min(media.duration, state.position + (state.playing ? elapsed / 1000 : 0));
    const drift = target - media.currentTime;
    const shouldPlay = state.playing && target < media.duration - 0.05;
    if (force || (Math.abs(drift) > (shouldPlay ? 0.65 : 0.12) && !media.seeking)) media.currentTime = target;
    media.playbackRate = shouldPlay && Math.abs(drift) > 0.2 && Math.abs(drift) <= 0.65
      ? (drift > 0 ? 1.05 : 0.95) : 1;
    if (!shouldPlay) {
      media.pause();
      blockedRef.current = false;
      setBlocked(false);
    } else if (media.paused && (!blockedRef.current || force)) {
      void media.play().then(() => {
        blockedRef.current = false;
        setBlocked(false);
      }).catch((failure: DOMException) => {
        if (failure.name === 'NotAllowedError' && active.current) {
          blockedRef.current = true;
          setBlocked(true);
        }
      });
    }
  }, [mediaRef]);

  const accept = useCallback((update: RoomResponse, sent: number) => {
    const previous = sample.current?.update;
    if (previous && (update.lastSeq < previous.lastSeq ||
        (update.lastSeq === previous.lastSeq && update.state.serverTime < previous.state.serverTime))) return;
    sample.current = { update, midpoint: (sent + performance.now()) / 2 };
    setRoom(update.state);
    sync();
  }, [sync]);

  const clear = useCallback(() => {
    active.current = null;
    sample.current = null;
    blockedRef.current = false;
    setRoom(null);
    setBlocked(false);
    setReconnecting(false);
    if (mediaRef.current) mediaRef.current.playbackRate = 1;
    setRoomInUrl(null);
  }, [mediaRef]);

  useEffect(() => {
    if (!enabled || !roomId) return;
    const abort = new AbortController();
    let next: number;
    let lastResponse = performance.now();
    const poll = async () => {
      const sent = performance.now();
      try {
        const update = await request(`/${roomId}/events?since=${sample.current?.update.lastSeq ?? 0}`, {
          signal: abort.signal, headers: { 'X-Watch-Session': sessionId },
        });
        if (abort.signal.aborted || active.current !== roomId) return;
        lastResponse = performance.now();
        setReconnecting(false);
        accept(update, sent);
      } catch (failure) {
        if (abort.signal.aborted || active.current !== roomId) return;
        if (failure instanceof RoomError && [403, 404].includes(failure.status)) {
          mediaRef.current?.pause();
          clear();
          setNotice('This watch room has ended or expired.');
          return;
        }
        setReconnecting(true);
        if (performance.now() - lastResponse > 2500) {
          sample.current = null;
          mediaRef.current?.pause();
        }
      }
      next = window.setTimeout(poll, 500);
    };
    void poll();
    return () => { abort.abort(); window.clearTimeout(next); };
  }, [accept, clear, enabled, mediaRef, roomId, sessionId, setNotice]);

  const enter = useCallback(async (invite?: string) => {
    if (!authenticated) {
      setNotice('Sign in to use Watch Together.');
      return;
    }
    if (pending.current || active.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const media = mediaRef.current;
      const sent = performance.now();
      const update = await request(invite ? `/${invite}/join` : '', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, titleId, displayName,
          position: media?.currentTime ?? 0, playing: Boolean(media && !media.paused) }),
      });
      active.current = update.state.roomId;
      setRoomInUrl(update.state);
      accept(update, sent);
    } catch (failure) {
      setNotice(failure instanceof RoomError && failure.status === 404
        ? 'This watch room has ended or expired.'
        : 'Could not connect to watch together. Check that the Floppy server is running.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [accept, authenticated, displayName, mediaRef, sessionId, setNotice, titleId]);

  useEffect(() => {
    const invite = watchRoomFromUrl();
    if (!authenticated || !enabled || !invite || attempted.current === invite || active.current) return;
    attempted.current = invite;
    void enter(invite);
  }, [authenticated, enabled, enter]);

  async function command(type: Command, position: number) {
    const id = active.current;
    if (!id || pending.current || reconnecting) return;
    pending.current = true;
    try {
      const sent = performance.now();
      const update = await request(`/${id}/events`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, type, position }),
      });
      if (active.current === id) accept(update, sent);
    } catch {
      setNotice('Playback update failed. Try again.');
    } finally { pending.current = false; }
  }

  function leaveRoom() {
    const id = active.current;
    clear();
    attempted.current = null;
    if (!id) return;
    void request(`/${id}/leave`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }), keepalive: true,
    }).catch(() => {});
  }

  return { room, busy, blocked, reconnecting, sync, command, leaveRoom, startRoom: () => enter() };
}

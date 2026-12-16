import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';

type RoomState = {
  roomId: string;
  titleId: string;
  playing: boolean;
  position: number;
  updatedAt: number;
  participants: number;
};

type RoomResponse = { state: RoomState; lastSeq: number };
type EventPayload = {
  seq: number;
  origin: string;
  type: 'play' | 'pause' | 'seek' | 'sync';
  position: number;
  playing: boolean;
  updatedAt: number;
};

const POLL_MS = 1000;
const SYNC_MS = 2500;

function createSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `session_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `session_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function watchRoomFromUrl() {
  const value = new URLSearchParams(window.location.search).get('watch');
  return value && /^[0-9a-f]{10}$/.test(value) ? value : null;
}

function setWatchRoomInUrl(roomId: string | null, titleId?: string) {
  const url = new URL(window.location.href);
  if (roomId) {
    url.searchParams.set('watch', roomId);
    if (titleId) url.searchParams.set('watchTitle', titleId);
  } else {
    url.searchParams.delete('watch');
    url.searchParams.delete('watchTitle');
  }
  window.history.replaceState(null, '', url);
}

export function useWatchTogether(
  mediaRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
  titleId: string,
  setNotice: (message: string) => void,
) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [busy, setBusy] = useState(false);
  const sessionId = useRef(createSessionId());
  const hostToken = useRef<string | null>(null);
  const pollTimer = useRef<number | null>(null);
  const syncTimer = useRef<number | null>(null);
  const lastSeq = useRef(0);
  const applyingRemote = useRef(false);
  const attemptedRoom = useRef<string | null>(null);
  const latestState = useRef<RoomState | null>(null);

  const roomId = room?.roomId ?? null;

  const stopTimers = useCallback(() => {
    if (pollTimer.current != null) {
      window.clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
    if (syncTimer.current != null) {
      window.clearInterval(syncTimer.current);
      syncTimer.current = null;
    }
  }, []);

  const effectivePosition = useCallback((state: RoomState) => {
    if (!state.playing) return state.position;
    const elapsed = Math.max(0, (Date.now() - state.updatedAt) / 1000);
    return state.position + elapsed;
  }, []);

  const applyRemoteState = useCallback(async (state: RoomState) => {
    const media = mediaRef.current;
    latestState.current = state;
    setRoom(state);
    if (!media) return;
    const targetPosition = effectivePosition(state);
    const delta = Math.abs(media.currentTime - targetPosition);
    if (delta > 1.5) media.currentTime = targetPosition;
    applyingRemote.current = true;
    try {
      if (state.playing && media.paused) await media.play();
      if (!state.playing && !media.paused) media.pause();
    } catch {
      setNotice('Watch together needs user interaction to continue playback.');
    } finally {
      window.setTimeout(() => { applyingRemote.current = false; }, 0);
    }
  }, [effectivePosition, mediaRef, setNotice]);

  const sendEvent = useCallback(async (type: EventPayload['type'], payload?: { position?: number; playing?: boolean }) => {
    if (!roomId) return;
    const media = mediaRef.current;
    const position = payload?.position ?? media?.currentTime ?? 0;
    const body: Record<string, unknown> = {
      sessionId: sessionId.current,
      type,
      position,
    };
    if (payload?.playing != null) body.playing = payload.playing;
    if (hostToken.current) body.hostToken = hostToken.current;
    try {
      await fetch(`/api/watch-together/rooms/${roomId}/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      setNotice('Watch together update failed. Retrying...');
    }
  }, [mediaRef, roomId, setNotice]);

  const startPolling = useCallback((activeRoomId: string) => {
    if (pollTimer.current != null) return;
    pollTimer.current = window.setInterval(() => {
      void fetch(`/api/watch-together/rooms/${activeRoomId}/events?sessionId=${encodeURIComponent(sessionId.current)}&since=${lastSeq.current}`)
        .then(response => response.ok ? response.json() : Promise.reject())
        .then(async ({ events, lastSeq: seq, state }: { events: EventPayload[]; lastSeq: number; state: RoomState }) => {
          lastSeq.current = Math.max(lastSeq.current, seq || 0);
          for (const event of events ?? []) {
            if (event.origin === sessionId.current) continue;
            await applyRemoteState({
              roomId: state.roomId,
              titleId: state.titleId,
              participants: state.participants,
              playing: event.playing,
              position: event.position,
              updatedAt: event.updatedAt,
            });
          }
          latestState.current = state;
          setRoom(state);
        })
        .catch(() => {});
    }, POLL_MS);
  }, [applyRemoteState]);

  const startSync = useCallback(() => {
    if (syncTimer.current != null) return;
    syncTimer.current = window.setInterval(() => {
      const media = mediaRef.current;
      if (!media || media.readyState < HTMLMediaElement.HAVE_METADATA) return;
      void sendEvent('sync', { position: media.currentTime, playing: !media.paused });
    }, SYNC_MS);
  }, [mediaRef, sendEvent]);

  const joinRoom = useCallback(async (joinId: string) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/watch-together/rooms/${joinId}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionId.current, titleId }),
      });
      if (response.status === 409) {
        const mismatch = await response.json();
        setNotice('This room is playing another title.');
        return mismatch;
      }
      if (!response.ok) throw new Error('join failed');
      const data = await response.json() as RoomResponse;
      lastSeq.current = data.lastSeq;
      setWatchRoomInUrl(joinId, data.state.titleId);
      await applyRemoteState(data.state);
      startPolling(joinId);
      startSync();
      return data;
    } catch {
      setNotice('Could not join watch together room.');
      return null;
    } finally {
      setBusy(false);
    }
  }, [applyRemoteState, setNotice, startPolling, startSync, titleId]);

  const startRoom = useCallback(async () => {
    const media = mediaRef.current;
    setBusy(true);
    try {
      const response = await fetch('/api/watch-together/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId.current,
          titleId,
          position: media?.currentTime ?? 0,
          playing: media ? !media.paused : false,
        }),
      });
      if (!response.ok) throw new Error('create failed');
      const data = await response.json() as { hostToken: string; state: RoomState };
      hostToken.current = data.hostToken;
      lastSeq.current = 0;
      setRoom(data.state);
      setWatchRoomInUrl(data.state.roomId, data.state.titleId);
      startPolling(data.state.roomId);
      startSync();
      try {
        await navigator.clipboard.writeText(window.location.href);
        setNotice('Watch together room started. Invite link copied.');
      } catch {
        setNotice('Watch together room started. Share this page URL.');
      }
    } catch {
      setNotice('Could not start watch together room.');
    } finally {
      setBusy(false);
    }
  }, [mediaRef, setNotice, startPolling, startSync, titleId]);

  const leaveRoom = useCallback(async () => {
    const currentRoom = roomId;
    stopTimers();
    setRoom(null);
    hostToken.current = null;
    attemptedRoom.current = null;
    if (watchRoomFromUrl()) setWatchRoomInUrl(null);
    if (!currentRoom) return;
    try {
      await fetch(`/api/watch-together/rooms/${currentRoom}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionId.current }),
      });
    } catch {
      // Local cleanup already happened.
    }
  }, [roomId, stopTimers]);

  useEffect(() => {
    if (!enabled || !roomId) return;
    const media = mediaRef.current;
    if (!media) return;
    const onPlay = () => {
      if (applyingRemote.current) return;
      const state = latestState.current;
      if (state?.playing) {
        const targetPosition = effectivePosition(state);
        if (Math.abs(media.currentTime - targetPosition) > 1.5) {
          applyingRemote.current = true;
          media.currentTime = targetPosition;
          window.setTimeout(() => { applyingRemote.current = false; }, 0);
        }
        return;
      }
      void sendEvent('play');
    };
    const onPause = () => {
      if (applyingRemote.current) return;
      if (latestState.current?.playing === false) return;
      void sendEvent('pause');
    };
    const onSeek = () => { if (!applyingRemote.current) void sendEvent('seek'); };
    media.addEventListener('play', onPlay);
    media.addEventListener('pause', onPause);
    media.addEventListener('seeked', onSeek);
    return () => {
      media.removeEventListener('play', onPlay);
      media.removeEventListener('pause', onPause);
      media.removeEventListener('seeked', onSeek);
    };
  }, [effectivePosition, enabled, mediaRef, roomId, sendEvent]);

  useEffect(() => {
    if (!enabled || !roomId) return;
    const media = mediaRef.current;
    if (!media) return;
    const alignOnMetadata = () => {
      const state = latestState.current;
      if (!state) return;
      const targetPosition = effectivePosition(state);
      if (Math.abs(media.currentTime - targetPosition) > 1.5) media.currentTime = targetPosition;
    };
    media.addEventListener('loadedmetadata', alignOnMetadata);
    return () => media.removeEventListener('loadedmetadata', alignOnMetadata);
  }, [effectivePosition, enabled, mediaRef, roomId]);

  useEffect(() => {
    if (!enabled || roomId) return;
    const queued = watchRoomFromUrl();
    if (!queued || attemptedRoom.current === queued) return;
    attemptedRoom.current = queued;
    void joinRoom(queued);
  }, [enabled, joinRoom, roomId]);

  useEffect(() => {
    if (room && room.titleId !== titleId) {
      setNotice('You switched titles and left the watch together room.');
      void leaveRoom();
    }
  }, [leaveRoom, room, setNotice, titleId]);

  useEffect(() => () => { stopTimers(); }, [stopTimers]);

  const roomLabel = useMemo(() => roomId ? `Room ${roomId}` : '', [roomId]);

  return {
    busy,
    room,
    roomLabel,
    connected: room != null,
    startRoom,
    joinRoom,
    leaveRoom,
  };
}

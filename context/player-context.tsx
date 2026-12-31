import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

import { OfficialPlaybackHost } from '@/components/official-playback-host';
import { getTrackById } from '@/data/catalog';
import { useLibrary } from '@/context/library-context';
import { isOfficialPlayback } from '@/lib/full-playback';
import { officialPause, officialPlay, officialSeek as seekOfficialPlayer } from '@/lib/official-controls';
import { getPlayerClock, setPlayerClock } from '@/lib/player-clock';
import type { Track } from '@/types/music';

type OfficialStatus = {
  playing: boolean;
  currentTime: number;
  duration: number;
  ended: boolean;
};

type PlayerContextValue = {
  queue: Track[];
  queueIndex: number;
  current: Track | null;
  playing: boolean;
  shuffle: boolean;
  repeat: 'off' | 'all' | 'one';
  officialSeek: number | null;
  playQueue: (tracks: Track[], startIndex?: number, source?: string) => void;
  appendQueue: (tracks: Track[], source?: string) => void;
  playNext: (track: Track, source?: string) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (from: number, to: number) => void;
  reorderQueueTo: (ids: string[]) => void;
  clearQueue: () => void;
  toggle: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
  playAt: (index: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  reportOfficialStatus: (status: OfficialStatus) => void;
};

const PlayerContext = createContext<PlayerContextValue | null>(null);

const idlePlayer: PlayerContextValue = {
  queue: [],
  queueIndex: 0,
  current: null,
  playing: false,
  shuffle: false,
  repeat: 'off',
  officialSeek: null,
  playQueue: () => undefined,
  appendQueue: () => undefined,
  playNext: () => undefined,
  removeFromQueue: () => undefined,
  reorderQueue: () => undefined,
  reorderQueueTo: () => undefined,
  clearQueue: () => undefined,
  toggle: () => undefined,
  next: () => undefined,
  previous: () => undefined,
  seek: () => undefined,
  playAt: () => undefined,
  toggleShuffle: () => undefined,
  cycleRepeat: () => undefined,
  reportOfficialStatus: () => undefined,
};

function useIsClient() {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

function canPlay(track: Track) {
  return Boolean(track.audioUrl || track.youtubeId || track.soundcloudId);
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const isClient = useIsClient();

  if (!isClient) {
    return <PlayerContext.Provider value={idlePlayer}>{children}</PlayerContext.Provider>;
  }

  return <ActivePlayerProvider>{children}</ActivePlayerProvider>;
}

function ActivePlayerProvider({ children }: { children: ReactNode }) {
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const { rememberPlay } = useLibrary();
  const [queue, setQueue] = useState<Track[]>([]);
  const [index, setIndex] = useState(0);
  const [officialMeta, setOfficialMeta] = useState({ id: '', playing: true, duration: 0 });
  const [officialSeek, setOfficialSeek] = useState<{ id: string; seconds: number } | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<'off' | 'all' | 'one'>('off');
  const finishedRef = useRef(false);
  const rememberPlayRef = useRef(rememberPlay);
  const current = queue[index] ?? null;
  const official = isOfficialPlayback(current);
  const officialActive = officialMeta.id === current?.id;
  const officialPlaying = officialActive ? officialMeta.playing : true;
  const officialDuration = officialActive ? officialMeta.duration : (current?.duration ?? 0);
  const seekValue = officialSeek && officialSeek.id === current?.id ? officialSeek.seconds : null;

  useEffect(() => {
    rememberPlayRef.current = rememberPlay;
  }, [rememberPlay]);

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: 'doNotMix',
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!current) return;
    rememberPlayRef.current(current.id).catch(() => undefined);
    finishedRef.current = false;
    if (isOfficialPlayback(current)) {
      player.pause();
      return;
    }
    player.replace(current.audioUrl);
    player.play();
    player.setActiveForLockScreen(
      true,
      {
        title: current.title,
        artist: current.artist,
        albumTitle: current.album,
      },
      { showNextTrack: true, showPreviousTrack: true },
    );
  }, [current, player]);

  useEffect(() => {
    if (!current) {
      setPlayerClock({ currentTime: 0, duration: 0 });
      return;
    }
    if (official) {
      const clock = getPlayerClock();
      setPlayerClock({
        currentTime: officialActive ? clock.currentTime : 0,
        duration: officialDuration || current.duration || 0,
      });
      return;
    }
    setPlayerClock({
      currentTime: status.currentTime ?? 0,
      duration: status.duration || current.duration || 0,
    });
  }, [current, official, officialActive, officialDuration, status.currentTime, status.duration]);

  useEffect(() => {
    if (official) return;
    if (!status.didJustFinish) {
      finishedRef.current = false;
      return;
    }
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (repeat === 'one') {
      player.seekTo(0);
      player.play();
      return;
    }
    const timer = setTimeout(() => {
      if (shuffle && queue.length > 1) {
        setIndex((value) => {
          let nextIndex = value;
          while (nextIndex === value) nextIndex = Math.floor(Math.random() * queue.length);
          return nextIndex;
        });
      } else {
        setIndex((value) => (value + 1 < queue.length ? value + 1 : repeat === 'all' ? 0 : value));
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [official, player, queue.length, repeat, shuffle, status.didJustFinish]);

  const value = useMemo<PlayerContextValue>(
    () => ({
      queue,
      queueIndex: index,
      current,
      playing: official ? officialPlaying : status.playing,
      shuffle,
      repeat,
      officialSeek: seekValue,
      playQueue: (tracks, startIndex = 0, source) => {
        const playable = tracks.filter(canPlay).map((track) => ({ ...track, queueSource: source ?? track.queueSource }));
        if (playable.length === 0) return;
        const safeIndex = Math.min(Math.max(startIndex, 0), playable.length - 1);
        setQueue(playable);
        setIndex(safeIndex);
        if (queue[index]?.id === playable[safeIndex]?.id) {
          if (isOfficialPlayback(playable[safeIndex])) {
            setOfficialSeek({ id: playable[safeIndex].id, seconds: 0 });
            setOfficialMeta((meta) => ({ ...meta, id: playable[safeIndex].id, playing: true }));
          } else {
            player.seekTo(0);
            player.play();
          }
        }
      },
      appendQueue: (tracks, source) => {
        const playable = tracks.filter(canPlay).map((track) => ({ ...track, queueSource: source ?? track.queueSource }));
        if (playable.length === 0) return;
        setQueue((currentQueue) => {
          const known = new Set(currentQueue.map((track) => track.id));
          return [...currentQueue, ...playable.filter((track) => !known.has(track.id))];
        });
      },
      playNext: (track, source) => {
        if (!canPlay(track)) return;
        const nextTrack = { ...track, queueSource: source ?? track.queueSource ?? 'À suivre' };
        setQueue((currentQueue) => {
          if (currentQueue.length === 0) return [nextTrack];
          const without = currentQueue.filter((item, itemIndex) => item.id !== nextTrack.id || itemIndex === index);
          const insertAt = Math.min(index + 1, without.length);
          return [...without.slice(0, insertAt), nextTrack, ...without.slice(insertAt)];
        });
      },
      removeFromQueue: (target) => {
        setQueue((currentQueue) => {
          if (target < 0 || target >= currentQueue.length) return currentQueue;
          const nextQueue = currentQueue.filter((_, itemIndex) => itemIndex !== target);
          setIndex((currentIndex) => {
            if (nextQueue.length === 0) return 0;
            if (target < currentIndex) return currentIndex - 1;
            if (target === currentIndex) return Math.min(currentIndex, nextQueue.length - 1);
            return currentIndex;
          });
          return nextQueue;
        });
      },
      reorderQueue: (from, to) => {
        setQueue((currentQueue) => {
          if (from === to || from < 0 || to < 0 || from >= currentQueue.length || to >= currentQueue.length) return currentQueue;
          const nextQueue = [...currentQueue];
          const [moved] = nextQueue.splice(from, 1);
          nextQueue.splice(to, 0, moved);
          setIndex((currentIndex) => {
            if (currentIndex === from) return to;
            if (from < currentIndex && to >= currentIndex) return currentIndex - 1;
            if (from > currentIndex && to <= currentIndex) return currentIndex + 1;
            return currentIndex;
          });
          return nextQueue;
        });
      },
      reorderQueueTo: (ids) => {
        setQueue((currentQueue) => {
          const byId = new Map(currentQueue.map((track) => [track.id, track]));
          const nextQueue = ids.map((id) => byId.get(id)).filter((track): track is Track => Boolean(track));
          const leftover = currentQueue.filter((track) => !ids.includes(track.id));
          const ordered = [...nextQueue, ...leftover];
          const currentId = currentQueue[index]?.id;
          setIndex(Math.max(0, ordered.findIndex((track) => track.id === currentId)));
          return ordered;
        });
      },
      clearQueue: () => {
        setQueue((currentQueue) => {
          const currentTrack = currentQueue[index];
          return currentTrack ? [currentTrack] : [];
        });
        setIndex(0);
      },
      toggle: () => {
        if (!current) return;
        if (official) {
          const nextPlaying = !officialPlaying;
          if (nextPlaying) officialPlay();
          else officialPause();
          setOfficialMeta((meta) => ({
            id: current.id,
            playing: nextPlaying,
            duration: meta.id === current.id ? meta.duration : current.duration,
          }));
          return;
        }
        if (status.playing) player.pause();
        else player.play();
      },
      next: () => {
        if (shuffle && queue.length > 1) {
          setIndex((value) => {
            let nextIndex = value;
            while (nextIndex === value) nextIndex = Math.floor(Math.random() * queue.length);
            return nextIndex;
          });
          return;
        }
        setIndex((value) => (value + 1 < queue.length ? value + 1 : repeat === 'all' ? 0 : value));
      },
      previous: () => {
        const time = getPlayerClock().currentTime;
        if (time > 3) {
          if (official && current) setOfficialSeek({ id: current.id, seconds: 0 });
          else player.seekTo(0);
          return;
        }
        setIndex((value) => (value > 0 ? value - 1 : value));
      },
      playAt: (nextIndex) => {
        if (nextIndex < 0 || nextIndex >= queue.length) return;
        setIndex(nextIndex);
      },
      toggleShuffle: () => setShuffle((value) => !value),
      cycleRepeat: () => setRepeat((value) => (value === 'off' ? 'all' : value === 'all' ? 'one' : 'off')),
      seek: (seconds) => {
        const duration = getPlayerClock().duration || current?.duration || 0;
        setPlayerClock({ currentTime: seconds, duration });
        if (official && current) {
          seekOfficialPlayer(seconds);
          setOfficialSeek({ id: current.id, seconds });
          if (officialPlaying) officialPlay();
        } else player.seekTo(seconds);
      },
      reportOfficialStatus: (nextStatus) => {
        if (!current) return;
        setPlayerClock({
          currentTime: nextStatus.currentTime,
          duration: nextStatus.duration || current.duration,
        });
        setOfficialMeta((meta) => {
          const duration = nextStatus.duration || current.duration;
          if (meta.id === current.id && meta.playing === nextStatus.playing && meta.duration === duration) return meta;
          return {
            id: current.id,
            playing: nextStatus.playing,
            duration,
          };
        });
        if (nextStatus.ended && !finishedRef.current) {
          finishedRef.current = true;
          if (repeat === 'one' && current) {
            seekOfficialPlayer(0);
            setOfficialSeek({ id: current.id, seconds: 0 });
            officialPlay();
          } else if (shuffle && queue.length > 1) {
            setIndex((value) => {
              let nextIndex = value;
              while (nextIndex === value) nextIndex = Math.floor(Math.random() * queue.length);
              return nextIndex;
            });
          } else {
            setIndex((value) => (value + 1 < queue.length ? value + 1 : repeat === 'all' ? 0 : value));
          }
        }
      },
    }),
    [
      current,
      index,
      official,
      officialPlaying,
      repeat,
      shuffle,
      seekValue,
      player,
      queue,
      status.playing,
    ],
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <OfficialPlaybackHost />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayer must be used within PlayerProvider');
  }
  return context;
}

export function tracksFromCatalogIds(ids: (string | undefined)[]) {
  return ids.map((id) => (id ? getTrackById(id) : undefined)).filter((track): track is Track => Boolean(track));
}

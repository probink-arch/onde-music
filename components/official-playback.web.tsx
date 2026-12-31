import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { setOfficialControls } from '@/lib/official-controls';
import type { Track } from '@/types/music';

type OfficialStatus = {
  playing: boolean;
  currentTime: number;
  duration: number;
  ended: boolean;
};

type OfficialPlaybackProps = {
  track: Track;
  playing: boolean;
  seekTo: number | null;
  height: number;
  onStatus: (status: OfficialStatus) => void;
  onError?: (message: string) => void;
};

type YoutubePlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string) => void;
  destroy: () => void;
};

type SoundCloudWidget = {
  play: () => void;
  pause: () => void;
  seekTo: (ms: number) => void;
  getPosition: (callback: (ms: number) => void) => void;
  getDuration: (callback: (ms: number) => void) => void;
  bind: (event: string, listener: () => void) => void;
};

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          videoId?: string;
          width?: string | number;
          height?: string | number;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
          };
        },
      ) => YoutubePlayer;
      PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
    SC?: { Widget: (iframe: HTMLIFrameElement) => SoundCloudWidget };
  }
}

function loadScript(src: string, ready: () => boolean) {
  if (ready()) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Lecteur officiel indisponible.')), 12000);
    const finish = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    const fail = () => {
      window.clearTimeout(timeout);
      reject(new Error('Lecteur officiel indisponible.'));
    };
    const waitUntilReady = () => {
      const timer = window.setInterval(() => {
        if (ready()) {
          window.clearInterval(timer);
          finish();
        }
      }, 50);
      window.setTimeout(() => window.clearInterval(timer), 12000);
    };
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      existing.addEventListener('load', waitUntilReady);
      waitUntilReady();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = waitUntilReady;
    script.onerror = fail;
    document.body.appendChild(script);
  });
}

function loadYoutubeApi() {
  if (window.YT?.Player) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => reject(new Error('Lecteur officiel indisponible.')), 12000);
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      window.clearTimeout(timeout);
      resolve();
    };
    loadScript('https://www.youtube.com/iframe_api', () => Boolean(window.YT?.Player))
      .then(() => {
        window.clearTimeout(timeout);
        resolve();
      })
      .catch((error: unknown) => {
        window.clearTimeout(timeout);
        reject(error);
      });
  });
}

export function OfficialPlayback({ track, playing, seekTo, height, onStatus, onError }: OfficialPlaybackProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const youtubeRef = useRef<YoutubePlayer | null>(null);
  const soundcloudRef = useRef<SoundCloudWidget | null>(null);
  const onStatusRef = useRef(onStatus);
  const onErrorRef = useRef(onError);
  const playingRef = useRef(playing);

  useEffect(() => {
    onStatusRef.current = onStatus;
  }, [onStatus]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const host = hostRef.current;
    if (!host) return;

    host.innerHTML = '';
    youtubeRef.current = null;
    soundcloudRef.current = null;

    async function mountYoutube() {
      await loadYoutubeApi();
      if (cancelled || !host || !window.YT || !track.youtubeId) return;
      const mount = document.createElement('div');
      host.appendChild(mount);
      const player = new window.YT.Player(mount, {
        videoId: track.youtubeId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
        events: {
          onReady: () => {
            youtubeRef.current = player;
            setOfficialControls({
              play: () => player.playVideo(),
              pause: () => player.pauseVideo(),
              seek: (seconds) => player.seekTo(seconds, true),
            });
            if (playingRef.current) player.playVideo();
            else player.pauseVideo();
          },
          onStateChange: (event) => {
            const ended = event.data === window.YT?.PlayerState.ENDED;
            if (!ended && playingRef.current && event.data !== window.YT?.PlayerState.PLAYING) {
              player.playVideo();
            }
            onStatusRef.current({
              playing: ended ? false : playingRef.current,
              currentTime: youtubeRef.current?.getCurrentTime() ?? 0,
              duration: youtubeRef.current?.getDuration() || track.duration,
              ended,
            });
          },
        },
      });
    }

    async function mountSoundCloud() {
      if (!track.soundcloudId) return;
      await loadScript('https://w.soundcloud.com/player/api.js', () => Boolean(window.SC?.Widget));
      if (cancelled || !host || !window.SC) return;
      const iframe = document.createElement('iframe');
      iframe.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://api.soundcloud.com/tracks/${track.soundcloudId}`)}&auto_play=true&hide_related=true&show_comments=false&visual=false`;
      iframe.allow = 'autoplay';
      iframe.style.width = '100%';
      iframe.style.height = '100%';
      iframe.style.border = '0';
      host.appendChild(iframe);
      const widget = window.SC.Widget(iframe);
      soundcloudRef.current = widget;
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error('Lecteur officiel indisponible.')), 12000);
        widget.bind('ready', () => {
          window.clearTimeout(timeout);
          if (cancelled) {
            resolve();
            return;
          }
          setOfficialControls({
            play: () => widget.play(),
            pause: () => widget.pause(),
            seek: (seconds) => widget.seekTo(seconds * 1000),
          });
          if (playingRef.current) widget.play();
          resolve();
        });
        widget.bind('finish', () => {
          widget.getDuration((duration) => {
            onStatusRef.current({
              playing: false,
              currentTime: duration / 1000,
              duration: duration / 1000,
              ended: true,
            });
          });
        });
      });
    }

    const start = track.soundcloudId ? mountSoundCloud() : mountYoutube();
    start.catch(() => {
      if (cancelled) return;
      onErrorRef.current?.('Le lecteur officiel ne répond pas.');
      onStatusRef.current({ playing: false, currentTime: 0, duration: track.duration, ended: false });
    });

    timer = window.setInterval(() => {
      try {
      host.querySelectorAll('iframe').forEach((frame) => {
        frame.style.pointerEvents = 'none';
      });
      const youtube = youtubeRef.current;
      if (youtube && typeof youtube.getCurrentTime === 'function') {
        const state = typeof youtube.getPlayerState === 'function' ? youtube.getPlayerState() : -1;
        if (playingRef.current && (state === 2 || state === 5 || state === -1)) youtube.playVideo();
        onStatusRef.current({
          playing: playingRef.current,
          currentTime: youtube.getCurrentTime() || 0,
          duration: youtube.getDuration() || track.duration,
          ended: state === 0,
        });
        return;
      }
      const widget = soundcloudRef.current;
      if (!widget) return;
      widget.getPosition((position) => {
        widget.getDuration((duration) => {
          onStatusRef.current({
            playing: playingRef.current,
            currentTime: position / 1000,
            duration: duration / 1000 || track.duration,
            ended: false,
          });
        });
      });
      } catch {
        // The official player is not ready yet.
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (typeof youtubeRef.current?.destroy === 'function') youtubeRef.current.destroy();
      youtubeRef.current = null;
      soundcloudRef.current = null;
      setOfficialControls(null);
      host.innerHTML = '';
    };
  }, [track.duration, track.id, track.soundcloudId, track.youtubeId]);

  useEffect(() => {
    if (track.soundcloudId) {
      if (playing) soundcloudRef.current?.play();
      else soundcloudRef.current?.pause();
      return;
    }
    if (typeof youtubeRef.current?.playVideo !== 'function') return;
    if (playing) youtubeRef.current.playVideo();
    else youtubeRef.current.pauseVideo();
  }, [playing, track.soundcloudId]);

  useEffect(() => {
    if (seekTo == null) return;
    if (track.soundcloudId) soundcloudRef.current?.seekTo(seekTo * 1000);
    else if (typeof youtubeRef.current?.seekTo === 'function') youtubeRef.current.seekTo(seekTo, true);
    window.setTimeout(() => {
      if (!playingRef.current) return;
      if (track.soundcloudId) soundcloudRef.current?.play();
      else if (typeof youtubeRef.current?.playVideo === 'function') youtubeRef.current.playVideo();
    }, 250);
  }, [seekTo, track.soundcloudId]);

  return (
    <View style={[styles.frame, { height }]}>
      <div ref={hostRef} style={{ width: '100%', height: '100%', pointerEvents: 'none' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#000',
    borderRadius: 16,
  },
});

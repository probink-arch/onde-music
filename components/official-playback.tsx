import { useEffect, useRef, type ComponentProps, type ForwardRefExoticComponent, type RefAttributes } from 'react';
import { StyleSheet, View } from 'react-native';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';

import { setOfficialControls } from '@/lib/official-controls';
import type { Track } from '@/types/music';

type InjectableWebView = {
  injectJavaScript: (script: string) => void;
};

const ControllableWebView = WebView as unknown as ForwardRefExoticComponent<
  ComponentProps<typeof WebView> & RefAttributes<InjectableWebView>
>;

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

function youtubeHtml(videoId: string) {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>html,body,#player{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden}</style>
  </head>
  <body>
    <div id="player"></div>
    <script src="https://www.youtube.com/iframe_api"></script>
    <script>
      var player;
      function post(payload) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
      function report(ended) {
        if (!player || !player.getCurrentTime) return;
        var state = player.getPlayerState();
        post({
          type: 'status',
          playing: state === 1,
          currentTime: player.getCurrentTime() || 0,
          duration: player.getDuration() || 0,
          ended: Boolean(ended) || state === 0,
          stalled: state === 2 || state === 5 || state === -1
        });
      }
      function onYouTubeIframeAPIReady() {
        player = new YT.Player('player', {
          videoId: ${JSON.stringify(videoId)},
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: 1 },
          events: {
            onReady: function () { post({ type: 'ready' }); report(false); },
            onStateChange: function (event) { report(event.data === 0); }
          }
        });
      }
      function play() { if (player && player.playVideo) player.playVideo(); }
      function pause() { if (player && player.pauseVideo) player.pauseVideo(); }
      function seek(seconds) { if (player && player.seekTo) player.seekTo(seconds, true); }
      setInterval(function () { report(false); }, 500);
    </script>
  </body>
</html>`;
}

function soundcloudHtml(soundcloudId: string) {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>html,body,iframe{margin:0;padding:0;width:100%;height:100%;background:#000;border:0}</style>
  </head>
  <body>
    <iframe id="sc" allow="autoplay" src="https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://api.soundcloud.com/tracks/${soundcloudId}`)}&auto_play=true&hide_related=true&show_comments=false&visual=false"></iframe>
    <script src="https://w.soundcloud.com/player/api.js"></script>
    <script>
      var widget;
      function post(payload) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
      function boot() {
        if (!window.SC || !window.SC.Widget) {
          setTimeout(boot, 40);
          return;
        }
        widget = SC.Widget(document.getElementById('sc'));
        widget.bind(SC.Widget.Events.READY, function () { post({ type: 'ready' }); });
        widget.bind(SC.Widget.Events.FINISH, function () {
          widget.getDuration(function (duration) {
            post({ type: 'status', playing: false, currentTime: duration / 1000, duration: duration / 1000, ended: true });
          });
        });
      }
      function play() { if (widget) widget.play(); }
      function pause() { if (widget) widget.pause(); }
      function seek(seconds) { if (widget) widget.seekTo(seconds * 1000); }
      setInterval(function () {
        if (!widget) return;
        widget.getPosition(function (position) {
          widget.getDuration(function (duration) {
            widget.isPaused(function (paused) {
              post({
                type: 'status',
                playing: !paused,
                currentTime: position / 1000,
                duration: duration / 1000,
                ended: false
              });
            });
          });
        });
      }, 500);
      boot();
    </script>
  </body>
</html>`;
}

export function OfficialPlayback({ track, playing, seekTo, height, onStatus, onError }: OfficialPlaybackProps) {
  const webRef = useRef<InjectableWebView>(null);
  const ready = useRef(false);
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
    ready.current = false;
    setOfficialControls(null);
    const timer = setTimeout(() => {
      if (!ready.current) {
        onErrorRef.current?.('Le lecteur officiel ne répond pas.');
        onStatusRef.current({ playing: false, currentTime: 0, duration: track.duration, ended: false });
      }
    }, 12000);
    return () => {
      clearTimeout(timer);
      setOfficialControls(null);
    };
  }, [track.duration, track.id]);

  useEffect(() => {
    if (!ready.current) return;
    webRef.current?.injectJavaScript(playing ? 'play(); true;' : 'pause(); true;');
  }, [playing]);

  useEffect(() => {
    if (!ready.current || seekTo == null) return;
    webRef.current?.injectJavaScript(`seek(${seekTo}); true;`);
  }, [seekTo]);

  function onMessage(event: WebViewMessageEvent) {
    let payload: {
      type: string;
      playing?: boolean;
      currentTime?: number;
      duration?: number;
      ended?: boolean;
      stalled?: boolean;
    };
    try {
      payload = JSON.parse(event.nativeEvent.data) as {
        type: string;
        playing?: boolean;
        currentTime?: number;
        duration?: number;
        ended?: boolean;
        stalled?: boolean;
      };
    } catch {
      return;
    }
    if (payload.type === 'ready') {
      ready.current = true;
      setOfficialControls({
        play: () => webRef.current?.injectJavaScript('play(); true;'),
        pause: () => webRef.current?.injectJavaScript('pause(); true;'),
        seek: (seconds) => webRef.current?.injectJavaScript(`seek(${seconds}); true;`),
      });
      webRef.current?.injectJavaScript(playing ? 'play(); true;' : 'pause(); true;');
      return;
    }
    if (payload.type === 'status') {
      if (!payload.ended && playingRef.current && (payload.stalled || payload.playing === false)) {
        webRef.current?.injectJavaScript('play(); true;');
      }
      onStatusRef.current({
        playing: payload.ended ? false : playingRef.current,
        currentTime: payload.currentTime ?? 0,
        duration: payload.duration || track.duration,
        ended: Boolean(payload.ended),
      });
    }
  }

  const html = track.soundcloudId ? soundcloudHtml(track.soundcloudId) : youtubeHtml(track.youtubeId ?? '');

  return (
    <View style={[styles.frame, { height }]}>
      <ControllableWebView
        ref={webRef}
        key={track.id}
        originWhitelist={['*']}
        source={{ html, baseUrl: track.soundcloudId ? 'https://w.soundcloud.com' : 'https://www.youtube.com' }}
        style={styles.webview}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        onMessage={onMessage}
        onError={() => {
          onErrorRef.current?.('Le lecteur officiel ne répond pas.');
          onStatusRef.current({ playing: false, currentTime: 0, duration: track.duration, ended: false });
        }}
      />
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
  webview: {
    flex: 1,
    backgroundColor: '#000',
  },
});

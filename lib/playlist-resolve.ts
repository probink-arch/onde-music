import { fillMissingArtwork, largestArtwork, upgradeArtworkUrl } from '@/lib/artwork';
import { matchCatalogTrack } from '@/lib/import-playlist';
import { normalize } from '@/lib/text';
import type { ImportDraft, LibraryTrack, ServiceId } from '@/types/music';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/json',
  'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
};

const YOUTUBE_HEADERS = {
  ...BROWSER_HEADERS,
  Cookie:
    'CONSENT=YES+; SOCS=CAISNQgDEitib3FfaWRlbnRpdHlmcm9udGVuZHVpc2VydmVyXzIwMjQwMzE3LjA4X3AwGgJlbiACGgYIgJnSsgY',
};

const SPOTIFY_FALLBACK_EMBED = 'https://open.spotify.com/embed/playlist/37i9dQZF1DX0XUsuxWHRQd';
const SPOTIFY_PLAYLIST_HASH = '91d4c2bc3e0cd1bc672281c4f1f59f43ff55ba726ca04a45810d99bd091f3f0e';

export class PlaylistImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlaylistImportError';
  }
}

export type ResolvedPlaylist = {
  name: string;
  source: ServiceId;
  sourceUrl: string;
  tracks: LibraryTrack[];
};

function toLibraryTrack(
  title: string,
  artist: string,
  album?: string,
  extra?: Pick<LibraryTrack, 'duration' | 'sourceId' | 'youtubeId' | 'soundcloudId' | 'artworkUrl' | 'isrc'>,
): LibraryTrack {
  const catalog = matchCatalogTrack(title, artist);
  const artworkUrl = extra?.artworkUrl || catalog?.artworkUrl;
  return {
    id: `${normalize(artist)}-${normalize(title)}-${Math.random().toString(36).slice(2, 8)}`,
    title: catalog?.title ?? title,
    artist: catalog?.artist ?? artist,
    album: catalog?.album ?? album,
    genre: catalog?.genre,
    catalogId: catalog?.id,
    duration: extra?.duration ?? catalog?.duration,
    sourceId: extra?.sourceId,
    youtubeId: extra?.youtubeId,
    soundcloudId: extra?.soundcloudId,
    artworkUrl: artworkUrl ? upgradeArtworkUrl(artworkUrl) : undefined,
    isrc: extra?.isrc ?? catalog?.isrc,
  };
}

async function fetchResponse(url: string, headers: Record<string, string> = {}, init: RequestInit = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    return await fetch(url, {
      ...init,
      headers: { ...BROWSER_HEADERS, ...headers },
      redirect: 'follow',
      signal: controller.signal,
    });
  } catch {
    throw new PlaylistImportError('Le service met trop de temps à répondre. Réessaie dans un instant.');
  } finally {
    clearTimeout(timer);
  }
}

async function fetchText(url: string, headers: Record<string, string> = {}) {
  const response = await fetchResponse(url, headers);
  if (!response.ok) {
    throw new PlaylistImportError(`Impossible de lire ce lien (${response.status}).`);
  }
  return response.text();
}

async function fetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
  const response = await fetchResponse(url, headers);
  if (!response.ok) {
    throw new PlaylistImportError(`Le service a refusé la lecture de cette playlist (${response.status}).`);
  }
  return (await response.json()) as T;
}

function extractJsonAfter(html: string, marker: string) {
  const idx = html.indexOf(marker);
  if (idx < 0) return null;
  const start = html.indexOf('{', idx);
  const arrayStart = html.indexOf('[', idx);
  const begin =
    start >= 0 && (arrayStart < 0 || start < arrayStart) ? start : arrayStart >= 0 ? arrayStart : -1;
  if (begin < 0) return null;
  const open = html[begin];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = begin; i < html.length; i += 1) {
    const char = html[i];
    if (inStr) {
      if (esc) esc = false;
      else if (char === '\\') esc = true;
      else if (char === '"') inStr = false;
      continue;
    }
    if (char === '"') inStr = true;
    else if (char === open) depth += 1;
    else if (char === close) {
      depth -= 1;
      if (depth === 0) return html.slice(begin, i + 1);
    }
  }
  return null;
}

function extractSpotifyId(url: string) {
  const match = url.match(/playlist[/:]([a-zA-Z0-9]+)/);
  return match?.[1] ?? null;
}

function parseSpotifyEmbed(html: string) {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]) as {
      props?: {
        pageProps?: {
          status?: number;
          state?: { data?: { entity?: Record<string, unknown> }; settings?: { session?: { accessToken?: string } } };
        };
      };
    };
    const page = data.props?.pageProps;
    return {
      unavailable: page?.status === 500 || page?.status === 404,
      entity: page?.state?.data?.entity ?? null,
      token: page?.state?.settings?.session?.accessToken ?? '',
    };
  } catch {
    return null;
  }
}

async function resolveSpotify(url: string): Promise<ResolvedPlaylist> {
  const id = extractSpotifyId(url);
  if (!id) {
    throw new PlaylistImportError('Lien Spotify invalide. Utilise un lien de playlist publique.');
  }

  const embedResponse = await fetchResponse(`https://open.spotify.com/embed/playlist/${id}`);
  const embedHtml = embedResponse.ok ? await embedResponse.text() : '';
  const embed = embedHtml ? parseSpotifyEmbed(embedHtml) : null;
  const entity = embed?.entity as
    | {
        name?: string;
        title?: string;
        trackList?: {
          title?: string;
          subtitle?: string;
          duration?: number;
          uri?: string;
        }[];
        coverArt?: { sources?: { url?: string; width?: number | null; height?: number | null }[] };
      }
    | null;
  const embedTracks = (entity?.trackList ?? [])
    .filter((track) => track.title)
    .map((track) =>
      toLibraryTrack(track.title ?? '', track.subtitle || 'Artiste inconnu', undefined, {
        duration: track.duration ? Math.round(track.duration / 1000) : undefined,
        sourceId: track.uri?.split(':').pop(),
      }),
    );

  if (embedTracks.length > 0) {
    return {
      name: entity?.name || entity?.title || 'Playlist Spotify',
      source: 'spotify',
      sourceUrl: url,
      tracks: embedTracks,
    };
  }

  let token = embed?.token ?? '';
  if (!token) {
    const fallbackHtml = await fetchText(SPOTIFY_FALLBACK_EMBED);
    token = parseSpotifyEmbed(fallbackHtml)?.token ?? '';
  }
  if (!token) {
    throw new PlaylistImportError('Spotify n’a pas renvoyé cette playlist. Vérifie qu’elle est publique.');
  }

  const tracks: LibraryTrack[] = [];
  let name = 'Playlist Spotify';
  let offset = 0;
  let total = Infinity;

  while (offset < total && offset < 200) {
    const variables = JSON.stringify({
      uri: `spotify:playlist:${id}`,
      offset,
      limit: 50,
      enableWatchFeedEntrypoint: false,
    });
    const query = new URLSearchParams({
      operationName: 'fetchPlaylist',
      variables,
      extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: SPOTIFY_PLAYLIST_HASH } }),
    });
    const payload = await fetchJson<{
      data?: {
        playlistV2?: {
          __typename?: string;
          name?: string;
          content?: {
            totalCount?: number;
            items?: {
              itemV2?: {
                data?: {
                  name?: string;
                  artists?: { items?: { profile?: { name?: string } }[] };
                  albumOfTrack?: {
                    name?: string;
                    coverArt?: { sources?: { url?: string; width?: number | null; height?: number | null }[] };
                  };
                };
              };
            }[];
          };
        };
      };
    }>(`https://api-partner.spotify.com/pathfinder/v1/query?${query.toString()}`, {
      Authorization: `Bearer ${token}`,
      'App-Platform': 'WebPlayer',
      Accept: 'application/json',
    });

    const playlist = payload.data?.playlistV2;
    if (!playlist || playlist.__typename === 'GenericError') {
      throw new PlaylistImportError(
        'Spotify n’affiche pas cette playlist. Le lien est peut-être expiré, privé, ou la playlist n’est plus disponible.',
      );
    }
    name = playlist.name || name;
    const items = playlist.content?.items ?? [];
    total = playlist.content?.totalCount ?? items.length;
    for (const item of items) {
      const track = item.itemV2?.data;
      if (!track?.name) continue;
      const artist = (track.artists?.items ?? [])
        .map((entry) => entry.profile?.name)
        .filter(Boolean)
        .join(', ');
      tracks.push(
        toLibraryTrack(track.name, artist || 'Artiste inconnu', track.albumOfTrack?.name, {
          artworkUrl: largestArtwork(track.albumOfTrack?.coverArt?.sources),
        }),
      );
    }
    if (items.length === 0) break;
    offset += items.length;
  }

  if (tracks.length === 0) {
    throw new PlaylistImportError(
      embed?.unavailable
        ? 'Spotify n’affiche pas cette playlist. Le lien est peut-être expiré, privé, ou la playlist n’est plus disponible.'
        : 'Aucun titre trouvé dans cette playlist Spotify.',
    );
  }

  return { name, source: 'spotify', sourceUrl: url, tracks };
}

async function resolveDeezer(url: string): Promise<ResolvedPlaylist> {
  const resolvedUrl = (await fetchResponse(url)).url || url;
  const match = resolvedUrl.match(/playlist\/(\d+)/) ?? url.match(/playlist\/(\d+)/);
  if (!match) {
    throw new PlaylistImportError('Lien Deezer invalide. Utilise un lien de playlist publique.');
  }

  const playlist = await fetchJson<{ title?: string; error?: { message?: string } }>(
    `https://api.deezer.com/playlist/${match[1]}`,
  );
  if (playlist.error) {
    throw new PlaylistImportError(playlist.error.message || 'Playlist Deezer introuvable.');
  }

  const tracks: LibraryTrack[] = [];
  let next: string | null = `https://api.deezer.com/playlist/${match[1]}/tracks?limit=100`;
  while (next && tracks.length < 300) {
    const page: {
      data?: {
        id?: number;
        title?: string;
        duration?: number;
        isrc?: string;
        artist?: { name?: string };
        album?: { title?: string; cover_xl?: string; cover_big?: string };
      }[];
      next?: string;
      error?: { message?: string };
    } = await fetchJson(next);
    if (page.error) {
      throw new PlaylistImportError(page.error.message || 'Impossible de lire les titres Deezer.');
    }
    for (const track of page.data ?? []) {
      if (!track.title) continue;
      tracks.push(
        toLibraryTrack(track.title, track.artist?.name || 'Artiste inconnu', track.album?.title, {
          duration: track.duration,
          sourceId: track.id ? `deezer:${track.id}` : undefined,
          artworkUrl: track.album?.cover_xl || track.album?.cover_big,
          isrc: track.isrc,
        }),
      );
    }
    next = page.next ?? null;
  }

  if (tracks.length === 0) {
    throw new PlaylistImportError('Aucun titre trouvé dans cette playlist Deezer.');
  }

  return {
    name: playlist.title || 'Playlist Deezer',
    source: 'deezer',
    sourceUrl: url,
    tracks,
  };
}

function walkApple(node: unknown, tracks: LibraryTrack[], names: string[]) {
  if (Array.isArray(node)) {
    for (const item of node) walkApple(item, tracks, names);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const record = node as Record<string, unknown>;
  if (record.itemKind === 'containerDetailHeaderLockup' && Array.isArray(record.items)) {
    const title = (record.items[0] as { title?: string } | undefined)?.title;
    if (title) names.push(title);
  }
  if (typeof record.title === 'string' && typeof record.artistName === 'string') {
    const appleId = typeof record.id === 'string' ? record.id.match(/(\d+)$/)?.[1] : undefined;
    const artwork = record.artwork as { dictionary?: { url?: string }; url?: string } | undefined;
    const album = Array.isArray(record.tertiaryLinks)
      ? (record.tertiaryLinks[0] as { title?: string } | undefined)?.title
      : undefined;
    tracks.push(
      toLibraryTrack(record.title, record.artistName, album, {
        sourceId: appleId ? `apple:${appleId}` : undefined,
        artworkUrl: artwork?.dictionary?.url || artwork?.url,
        duration: typeof record.duration === 'number' ? Math.round(record.duration / 1000) : undefined,
      }),
    );
  }
  for (const value of Object.values(record)) walkApple(value, tracks, names);
}

async function resolveApple(url: string): Promise<ResolvedPlaylist> {
  if (url.includes('/library/playlist/')) {
    throw new PlaylistImportError('Les playlists Apple Music de bibliothèque ne sont pas publiques. Partage un lien public.');
  }
  const html = await fetchText(url);
  const raw = extractJsonAfter(html, 'serialized-server-data');
  if (!raw) {
    throw new PlaylistImportError('Apple Music n’a pas renvoyé la liste des titres. Vérifie que la playlist est publique.');
  }
  const tracks: LibraryTrack[] = [];
  const names: string[] = [];
  walkApple(JSON.parse(raw), tracks, names);
  const unique = tracks.filter(
    (track, index) => tracks.findIndex((item) => item.title === track.title && item.artist === track.artist) === index,
  );
  if (unique.length === 0) {
    throw new PlaylistImportError('Aucun titre trouvé dans cette playlist Apple Music.');
  }
  return {
    name: names[0] || 'Playlist Apple Music',
    source: 'apple',
    sourceUrl: url,
    tracks: unique,
  };
}

async function soundCloudClientId(html: string) {
  const fromHtml = html.match(/client_id\s*[:=]\s*"([a-zA-Z0-9]{16,})"/)?.[1];
  if (fromHtml) return fromHtml;
  const scripts = [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)].map((match) => match[1]);
  for (const src of scripts) {
    try {
      const js = await fetchText(src);
      const match = js.match(/client_id\s*[:=]\s*"([a-zA-Z0-9]{16,})"/) || js.match(/client_id=([a-zA-Z0-9]{16,})/);
      if (match?.[1]) return match[1];
    } catch {
      // Try the next public bundle.
    }
  }
  return '';
}

async function resolveSoundCloud(url: string): Promise<ResolvedPlaylist> {
  const html = await fetchText(url);
  const raw = extractJsonAfter(html, 'window.__sc_hydration');
  if (!raw) {
    throw new PlaylistImportError('SoundCloud n’a pas renvoyé cette playlist. Vérifie que le lien est public.');
  }
  const hydration = JSON.parse(raw) as { hydratable?: string; data?: Record<string, unknown> }[];
  const playlist = hydration.find((item) => item.hydratable === 'playlist')?.data as
    | {
        title?: string;
        tracks?: {
          id?: number;
          title?: string;
          duration?: number;
          artwork_url?: string;
          user?: { username?: string };
          publisher_metadata?: { artist?: string };
        }[];
      }
    | undefined;
  const rawTracks = playlist?.tracks ?? [];
  const missingIds = rawTracks.filter((track) => !track.title && track.id).map((track) => track.id as number);
  const resolved = new Map<
    number,
    {
      title?: string;
      duration?: number;
      artwork_url?: string;
      user?: { username?: string };
      publisher_metadata?: { artist?: string };
    }
  >();

  if (missingIds.length > 0) {
    const clientId = await soundCloudClientId(html);
    if (clientId) {
      for (let index = 0; index < missingIds.length; index += 50) {
        const ids = missingIds.slice(index, index + 50).join(',');
        try {
          const page = await fetchJson<
            {
              id?: number;
              title?: string;
              duration?: number;
              artwork_url?: string;
              user?: { username?: string };
              publisher_metadata?: { artist?: string };
            }[]
          >(`https://api-v2.soundcloud.com/tracks?ids=${ids}&client_id=${clientId}`);
          for (const track of page) {
            if (track.id) resolved.set(track.id, track);
          }
        } catch {
          break;
        }
      }
    }
  }

  const tracks = rawTracks
    .map((track) => {
      const details = track.title ? track : track.id ? resolved.get(track.id) : undefined;
      if (!details?.title) return null;
      return { ...details, id: track.id };
    })
    .filter((track): track is NonNullable<typeof track> => Boolean(track))
    .map((track) =>
      toLibraryTrack(track.title ?? '', track.publisher_metadata?.artist || track.user?.username || 'Artiste inconnu', undefined, {
        duration: track.duration ? Math.round(track.duration / 1000) : undefined,
        soundcloudId: track.id ? String(track.id) : undefined,
        sourceId: track.id ? `soundcloud:${track.id}` : undefined,
        artworkUrl: track.artwork_url,
      }),
    );
  if (tracks.length === 0) {
    throw new PlaylistImportError('Aucun titre trouvé dans cette playlist SoundCloud.');
  }
  return {
    name: playlist?.title || 'Playlist SoundCloud',
    source: 'soundcloud',
    sourceUrl: url,
    tracks,
  };
}

function cleanYoutubeTitle(title: string, channel: string) {
  const separators = [' - ', ' – ', ' — '];
  for (const separator of separators) {
    if (title.includes(separator)) {
      const [left, right] = title.split(separator);
      if (left?.trim() && right?.trim()) {
        return {
          artist: left.trim(),
          title: right
            .replace(/\s*[\(\[][^)\]]*(official|video|audio|lyrics|clip|visuali[sz]er)[^)\]]*[\)\]]\s*$/i, '')
            .trim(),
        };
      }
    }
  }
  return { artist: channel || 'Artiste inconnu', title };
}

function walkYoutube(node: unknown, tracks: LibraryTrack[], names: string[]) {
  if (Array.isArray(node)) {
    for (const item of node) walkYoutube(item, tracks, names);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const record = node as Record<string, unknown>;

  const video = record.playlistVideoRenderer as
    | {
        videoId?: string;
        title?: { runs?: { text?: string }[]; simpleText?: string };
        shortBylineText?: { runs?: { text?: string }[] };
        lengthText?: { simpleText?: string };
      }
    | undefined;
  if (video) {
    const rawTitle = video.title?.simpleText || video.title?.runs?.[0]?.text;
    const channel = video.shortBylineText?.runs?.[0]?.text || 'Artiste inconnu';
    if (rawTitle) {
      const parsed = cleanYoutubeTitle(rawTitle, channel);
      const parts = (video.lengthText?.simpleText ?? '').split(':').map((part) => Number(part));
      const duration = parts.length > 0 && parts.every((part) => !Number.isNaN(part))
        ? parts.reduce((total, part) => total * 60 + part, 0)
        : undefined;
      tracks.push(
        toLibraryTrack(parsed.title, parsed.artist, undefined, {
          duration,
          youtubeId: video.videoId,
          sourceId: video.videoId ? `youtube:${video.videoId}` : undefined,
        }),
      );
    }
  }

  const lockup = record.lockupViewModel as
    | {
        metadata?: {
          lockupMetadataViewModel?: {
            title?: { content?: string };
            metadata?: {
              contentMetadataViewModel?: {
                metadataRows?: { metadataParts?: { text?: { content?: string } }[] }[];
              };
            };
          };
        };
      }
    | undefined;
  const lockupTitle = lockup?.metadata?.lockupMetadataViewModel?.title?.content;
  if (lockupTitle) {
    const channel =
      lockup?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows?.[0]
        ?.metadataParts?.[0]?.text?.content || 'Artiste inconnu';
    const parsed = cleanYoutubeTitle(lockupTitle, channel);
    tracks.push(toLibraryTrack(parsed.title, parsed.artist));
  }

  const music = record.musicResponsiveListItemRenderer as
    | {
        flexColumns?: { musicResponsiveListItemFlexColumnRenderer?: { text?: { runs?: { text?: string }[] } } }[];
      }
    | undefined;
  if (music?.flexColumns) {
    const title = music.flexColumns[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.text;
    const artist = music.flexColumns[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.text;
    if (title) tracks.push(toLibraryTrack(title, artist || 'Artiste inconnu'));
  }

  const playlistMeta = record.playlistMetadataRenderer as { title?: string } | undefined;
  if (playlistMeta?.title) names.push(playlistMeta.title);

  const header = record.musicDetailHeaderRenderer as { title?: { runs?: { text?: string }[] } } | undefined;
  const headerTitle = header?.title?.runs?.[0]?.text;
  if (headerTitle) names.push(headerTitle);

  for (const value of Object.values(record)) walkYoutube(value, tracks, names);
}

async function resolveYoutube(url: string): Promise<ResolvedPlaylist> {
  let listId: string | null = null;
  try {
    listId = new URL(url).searchParams.get('list');
  } catch {
    listId = null;
  }
  if (!listId) {
    const match = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    listId = match?.[1] ?? null;
  }
  if (!listId) {
    throw new PlaylistImportError('Lien YouTube invalide. Utilise un lien de playlist.');
  }

  const tracks: LibraryTrack[] = [];
  const names: string[] = [];
  const pages = [
    `https://www.youtube.com/playlist?list=${listId}`,
    `https://music.youtube.com/playlist?list=${listId}`,
  ];
  for (const page of pages) {
    try {
      const html = await fetchText(page, YOUTUBE_HEADERS);
      const raw = extractJsonAfter(html, 'ytInitialData');
      if (raw) walkYoutube(JSON.parse(raw), tracks, names);
    } catch {
      // Try the next public page.
    }
    if (tracks.length > 0) break;
  }

  const unique = tracks.filter(
    (track, index) => tracks.findIndex((item) => item.title === track.title && item.artist === track.artist) === index,
  );
  if (unique.length === 0) {
    throw new PlaylistImportError('YouTube n’a pas renvoyé les titres de cette playlist. Vérifie qu’elle est publique.');
  }
  return {
    name: names[0] || 'Playlist YouTube Music',
    source: 'youtube',
    sourceUrl: url,
    tracks: unique,
  };
}

export async function resolvePlaylistDirect(url: string): Promise<ResolvedPlaylist> {
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  })();

  const playlist = await (async () => {
    if (host.includes('spotify.com') || url.startsWith('spotify:playlist:')) return resolveSpotify(url);
    if (host.includes('deezer.com') || host.includes('deezer.page.link')) return resolveDeezer(url);
    if (host.includes('apple.com')) return resolveApple(url);
    if (host.includes('soundcloud.com')) return resolveSoundCloud(url);
    if (host.includes('youtube.com') || host.includes('youtu.be')) return resolveYoutube(url);
    throw new PlaylistImportError('Service non reconnu. Utilise Spotify, Apple Music, YouTube Music, SoundCloud ou Deezer.');
  })();

  return {
    ...playlist,
    tracks: await fillMissingArtwork(playlist.tracks),
  };
}

export function draftFromResolved(resolved: ResolvedPlaylist, customName?: string): ImportDraft {
  return {
    name: customName?.trim() || resolved.name,
    source: resolved.source,
    sourceUrl: resolved.sourceUrl,
    tracks: resolved.tracks,
  };
}

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src', 'data', 'catalog-data.json');
const REPORT = path.join(ROOT, 'src', 'data', 'catalog-report.json');

const HEADERS = {
  'User-Agent': 'OndeMusic/1.0 (catalog builder; metadata only)',
  Accept: 'application/json',
};

const LEGACY = [
  { id: 't1', title: 'Get Lucky', artist: 'Daft Punk', album: 'Get Lucky', isrc: 'USQX91300809', genre: 'electro', color: '#6D4AFF' },
  { id: 't2', title: 'The Less I Know The Better', artist: 'Tame Impala', album: 'Currents', isrc: 'AUUM71500303', genre: 'indie', color: '#2BB8A8' },
  { id: 't3', title: 'HUMBLE.', artist: 'Kendrick Lamar', album: 'DAMN.', isrc: 'USUM71703085', genre: 'rap-us', color: '#E85D4C' },
  { id: 't4', title: 'Levitating', artist: 'Dua Lipa', album: 'Future Nostalgia', isrc: 'GBAHT1901299', genre: 'pop', color: '#FF5C8A' },
  { id: 't5', title: 'Bohemian Rhapsody', artist: 'Queen', album: 'A Night At The Opera', isrc: 'GBUM71029604', genre: 'rock', color: '#C9842A' },
  { id: 't6', title: "Don't Know Why", artist: 'Norah Jones', album: "Don't Know Why", isrc: 'USBN20100529', genre: 'jazz', color: '#3D6BFF' },
  { id: 't7', title: 'Clair de lune', artist: 'Claude Debussy', album: 'Claude Debussy - The Essential Collection', isrc: 'TCABT1446752', genre: 'classique', color: '#8A7A62' },
  { id: 't8', title: 'One More Time', artist: 'Daft Punk', album: 'Discovery', isrc: 'GBDUW0000053', genre: 'electro', color: '#9B6BFF' },
  { id: 't9', title: "La femme d'argent", artist: 'Air', album: 'Moon Safari', isrc: 'FRS639700550', genre: 'chill', color: '#1FA38A' },
  { id: 't10', title: "God's Plan", artist: 'Drake', album: 'Scorpion', isrc: 'USCM51800004', genre: 'rap-us', color: '#D4483A' },
  { id: 't11', title: 'Blinding Lights', artist: 'The Weeknd', album: 'After Hours', isrc: 'USUG11904206', genre: 'pop', color: '#FF7AA2' },
  { id: 't12', title: 'Do I Wanna Know?', artist: 'Arctic Monkeys', album: 'AM', isrc: 'GBCEL1300362', genre: 'rock', color: '#B8732A' },
  { id: 't13', title: 'So What', artist: 'Miles Davis', album: 'Kind Of Blue (Legacy Edition)', isrc: 'USSM15900113', genre: 'jazz', color: '#4C78FF' },
  { id: 't14', title: 'Für Elise', artist: 'Ludwig van Beethoven', album: 'Classical Best Of', isrc: 'USA560970798', genre: 'classique', color: '#A09078' },
  { id: 't15', title: 'bad guy', artist: 'Billie Eilish', album: 'WHEN WE ALL FALL ASLEEP, WHERE DO WE GO?', isrc: 'USUM71900764', genre: 'pop', color: '#7A58FF' },
  { id: 't16', title: 'Smells Like Teen Spirit', artist: 'Nirvana', album: 'Nevermind (Remastered)', isrc: 'USGF19942501', genre: 'rock', color: '#27C4A4' },
];

const EXTRA = [
  { name: 'Naps', query: 'Naps', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 12 },
  { name: 'Lomepal', query: 'Lomepal', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'conscious'], limit: 12 },
  { name: 'Freeze Corleone', query: 'Freeze Corleone', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'underground', 'drill'], limit: 12 },
  { name: 'Hamza', query: 'Hamza', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'melodic'], limit: 12 },
  { name: 'Gambi', query: 'Gambi', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 10 },
  { name: 'Frédéric Chopin', query: 'Frederic Chopin', genre: 'classique', tags: ['classique'], limit: 8 },
  { name: 'Claude Debussy', query: 'Claude Debussy', genre: 'classique', tags: ['classique'], limit: 8 },
  { name: 'Ludwig van Beethoven', query: 'Ludwig van Beethoven', genre: 'classique', tags: ['classique'], limit: 8 },
  { name: 'Wolfgang Amadeus Mozart', query: 'Wolfgang Amadeus Mozart', genre: 'classique', tags: ['classique'], limit: 8 },
  { name: 'J Balvin', query: 'J Balvin', genre: 'reggaeton', tags: ['reggaeton'], limit: 8 },
  { name: 'Burna Boy', query: 'Burna Boy', genre: 'afrobeat', tags: ['afrobeat'], limit: 8 },
];

function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function hslToHex(h, s, l) {
  const sat = s / 100;
  const light = l / 100;
  const a = sat * Math.min(light, 1 - light);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = light - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function upgradeCover(url) {
  if (!url) return undefined;
  return url.replace(/\/\d+x\d+-000000-80-0-0\.jpg/, '/1000x1000-000000-80-0-0.jpg');
}

async function deezer(pathname) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await fetch(`https://api.deezer.com${pathname}`, { headers: HEADERS });
    if (response.status === 429) {
      await sleep(800 * (attempt + 1));
      continue;
    }
    if (!response.ok) {
      await sleep(250 * (attempt + 1));
      continue;
    }
    const payload = await response.json();
    if (payload?.error?.code === 4) {
      await sleep(1200 * (attempt + 1));
      continue;
    }
    await sleep(70);
    return payload;
  }
  throw new Error(`Deezer indisponible: ${pathname}`);
}

function artistMatches(wanted, found) {
  const a = normalize(wanted);
  const b = normalize(found);
  if (!a || !b) return false;
  if (a === b) return true;
  return b.startsWith(`${a} `) || a.startsWith(`${b} `);
}

function belongsToArtist(detail, artistName, seedName) {
  const names = [detail.artist?.name, ...(detail.contributors ?? []).map((item) => item?.name)].filter(Boolean);
  return names.some((name) => artistMatches(artistName, name) || artistMatches(seedName, name));
}

function featuredFrom(track, mainArtist) {
  return [
    ...new Set(
      (track.contributors ?? [])
        .map((item) => item?.name)
        .filter((name) => name && normalize(name) !== normalize(mainArtist)),
    ),
  ];
}

function toTrack(detail, seed, artistName) {
  const cover = upgradeCover(detail.album?.cover_xl || detail.album?.cover_big || detail.album?.cover_medium);
  if (!detail?.id || !detail.title || !cover) return null;
  const mainName = detail.artist?.name || artistName;
  const featuredArtists = featuredFrom(detail, mainName);
  if (!artistMatches(mainName, artistName) && !featuredArtists.some((name) => artistMatches(name, artistName))) {
    featuredArtists.push(artistName);
  }
  let hash = 0;
  const key = `${mainName}|${detail.album?.title ?? detail.title}`;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return {
    id: `dz-${detail.id}`,
    title: detail.title,
    artist: mainName,
    featuredArtists: featuredArtists.length ? featuredArtists : undefined,
    album: detail.album?.title || 'Album inconnu',
    albumId: detail.album?.id ? String(detail.album.id) : undefined,
    genre: seed.genre,
    tags: seed.tags,
    duration: Number(detail.duration) || 0,
    audioUrl: '',
    color: hslToHex(hash % 360, 48, 46),
    artworkUrl: cover,
    isrc: detail.isrc || undefined,
    releaseDate: detail.release_date || detail.album?.release_date || undefined,
    providerId: String(detail.id),
    source: 'deezer',
    playback: 'resolve',
    previewUrl: detail.preview || undefined,
    rank: typeof detail.rank === 'number' ? detail.rank : undefined,
    artistPicture: upgradeCover(detail.artist?.picture_xl || detail.artist?.picture_big),
  };
}

async function findArtist(seed) {
  const payload = await deezer(`/search/artist?q=${encodeURIComponent(seed.query)}&limit=8`);
  const hits = Array.isArray(payload?.data) ? payload.data : [];
  const exact = hits
    .filter((item) => artistMatches(seed.name, item.name) || artistMatches(seed.query, item.name))
    .sort((a, b) => (b.nb_fan ?? 0) - (a.nb_fan ?? 0))[0];
  return exact ?? hits.find((item) => normalize(item.name).includes(normalize(seed.query))) ?? null;
}

function reportFor(tracks) {
  const rapCount = tracks.filter((track) => (track.tags ?? []).includes('rap') || String(track.genre).startsWith('rap')).length;
  const artists = new Set(tracks.flatMap((track) => [track.artist, ...(track.featuredArtists ?? [])]));
  const albums = new Set(tracks.map((track) => `${track.artist}|${track.album}`));
  const genres = {};
  for (const track of tracks) genres[track.genre] = (genres[track.genre] ?? 0) + 1;
  return {
    builtAt: new Date().toISOString(),
    source: 'Deezer public API',
    tracks: tracks.length,
    artists: artists.size,
    albums: albums.size,
    covers: tracks.filter((track) => track.artworkUrl).length,
    rapTracks: rapCount,
    rapShare: tracks.length ? Number((rapCount / tracks.length).toFixed(3)) : 0,
    metadataOnly: tracks.filter((track) => track.playback !== 'resolve').length,
    playableAfterResolve: tracks.filter((track) => track.playback === 'resolve').length,
    genres,
  };
}

async function main() {
  const tracks = JSON.parse(await readFile(OUT, 'utf8'));
  const seenIds = new Set(tracks.map((track) => track.providerId).filter(Boolean));
  const seenIsrc = new Set(tracks.map((track) => track.isrc).filter(Boolean));
  const seenTitle = new Set(tracks.map((track) => `${normalize(track.artist)}|${normalize(track.title)}`));

  for (const legacy of LEGACY) {
    let current = tracks.find((track) => track.id === legacy.id);
    if (!current) {
      const detail = await deezer(`/track/isrc:${legacy.isrc}`);
      if (detail?.id && !detail.error) {
        current = toTrack(detail, { genre: legacy.genre, tags: [legacy.genre] }, legacy.artist);
        if (current) {
          current.id = legacy.id;
          current.genre = legacy.genre;
          current.color = legacy.color;
          tracks.unshift(current);
        }
      }
    }
    if (!current) continue;
    current.title = legacy.title;
    current.artist = legacy.artist;
    current.album = legacy.album;
    current.genre = legacy.genre;
    current.color = legacy.color;
    current.isrc = current.isrc || legacy.isrc;
  }

  for (const seed of EXTRA) {
    const artist = await findArtist(seed);
    if (!artist?.id) {
      console.log(`UNMATCHED ${seed.name}`);
      continue;
    }
    const top = await deezer(`/artist/${artist.id}/top?limit=${seed.limit}`);
    let added = 0;
    for (const row of top?.data ?? []) {
      if (!row?.id || seenIds.has(String(row.id))) continue;
      const detail = await deezer(`/track/${row.id}`);
      if (!detail?.id || detail.error) continue;
      if (!belongsToArtist(detail, artist.name, seed.name)) continue;
      const track = toTrack(detail, seed, artist.name);
      if (!track) continue;
      const titleKey = `${normalize(track.artist)}|${normalize(track.title)}`;
      if (track.isrc && seenIsrc.has(track.isrc)) continue;
      if (seenTitle.has(titleKey)) continue;
      seenIds.add(String(row.id));
      if (track.isrc) seenIsrc.add(track.isrc);
      seenTitle.add(titleKey);
      tracks.push(track);
      added += 1;
    }
    console.log(`ENRICH ${seed.name} +${added}`);
  }

  const report = reportFor(tracks);
  await writeFile(OUT, `${JSON.stringify(tracks, null, 2)}\n`);
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

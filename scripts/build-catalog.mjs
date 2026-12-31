import { mkdir, writeFile } from 'node:fs/promises';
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
  { id: 't1', title: 'Get Lucky', artist: 'Daft Punk', isrc: 'USQX91300809', genre: 'electro', color: '#6D4AFF' },
  { id: 't2', title: 'The Less I Know The Better', artist: 'Tame Impala', isrc: 'AUUM71500303', genre: 'indie', color: '#2BB8A8' },
  { id: 't3', title: 'HUMBLE.', artist: 'Kendrick Lamar', isrc: 'USUM71703085', genre: 'rap-us', color: '#E85D4C' },
  { id: 't4', title: 'Levitating', artist: 'Dua Lipa', isrc: 'GBAHT1901299', genre: 'pop', color: '#FF5C8A' },
  { id: 't5', title: 'Bohemian Rhapsody', artist: 'Queen', isrc: 'GBUM71029604', genre: 'rock', color: '#C9842A' },
  { id: 't6', title: "Don't Know Why", artist: 'Norah Jones', isrc: 'USBN20100529', genre: 'jazz', color: '#3D6BFF' },
  { id: 't7', title: 'Clair de lune', artist: 'Claude Debussy', isrc: 'TCABT1446752', genre: 'classique', color: '#8A7A62' },
  { id: 't8', title: 'One More Time', artist: 'Daft Punk', isrc: 'GBDUW0000053', genre: 'electro', color: '#9B6BFF' },
  { id: 't9', title: "La femme d'argent", artist: 'Air', isrc: 'FRS639700550', genre: 'chill', color: '#1FA38A' },
  { id: 't10', title: "God's Plan", artist: 'Drake', isrc: 'USCM51800004', genre: 'rap-us', color: '#D4483A' },
  { id: 't11', title: 'Blinding Lights', artist: 'The Weeknd', isrc: 'USUG11904206', genre: 'pop', color: '#FF7AA2' },
  { id: 't12', title: 'Do I Wanna Know?', artist: 'Arctic Monkeys', isrc: 'GBCEL1300362', genre: 'rock', color: '#B8732A' },
  { id: 't13', title: 'So What', artist: 'Miles Davis', isrc: 'USSM15900113', genre: 'jazz', color: '#4C78FF' },
  { id: 't14', title: 'Für Elise', artist: 'Ludwig van Beethoven', isrc: 'USA560970798', genre: 'classique', color: '#A09078' },
  { id: 't15', title: 'bad guy', artist: 'Billie Eilish', isrc: 'USUM71900764', genre: 'pop', color: '#7A58FF' },
  { id: 't16', title: 'Smells Like Teen Spirit', artist: 'Nirvana', isrc: 'USGF19942501', genre: 'rock', color: '#27C4A4' },
];

const ARTISTS = [
  { name: 'Jul', query: 'Jul', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 18 },
  { name: 'Ninho', query: 'Ninho', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'trap'], limit: 16 },
  { name: 'PNL', query: 'PNL', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'cloud'], limit: 16 },
  { name: 'Gazo', query: 'Gazo', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'drill'], limit: 16 },
  { name: 'SDM', query: 'SDM', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 14 },
  { name: 'Niska', query: 'Niska', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'trap'], limit: 14 },
  { name: 'SCH', query: 'SCH', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 16 },
  { name: 'GIMS', query: 'GIMS', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 14 },
  { name: 'Tiakola', query: 'Tiakola', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'melodic'], limit: 14 },
  { name: 'Werenoi', query: 'Werenoi', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 14 },
  { name: 'Dinos', query: 'Dinos', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'conscious'], limit: 12 },
  { name: 'Hamza', query: 'Hamza', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'melodic'], limit: 12 },
  { name: 'Damso', query: 'Damso', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 16 },
  { name: 'Booba', query: 'Booba', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 16 },
  { name: 'Koba LaD', query: 'Koba LaD', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'trap'], limit: 12 },
  { name: 'Zola', query: 'Zola', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 12 },
  { name: 'PLK', query: 'PLK', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 14 },
  { name: 'La Fouine', query: 'La Fouine', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 12 },
  { name: 'Orelsan', query: 'Orelsan', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'conscious'], limit: 16 },
  { name: 'Nekfeu', query: 'Nekfeu', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'conscious'], limit: 14 },
  { name: 'Vald', query: 'Vald', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 14 },
  { name: 'Lacrim', query: 'Lacrim', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 12 },
  { name: 'Gambi', query: 'Gambi', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 10 },
  { name: 'Freeze Corleone', query: 'Freeze Corleone', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'underground', 'drill'], limit: 12 },
  { name: 'Laylow', query: 'Laylow', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'cloud'], limit: 12 },
  { name: 'Leto', query: 'Leto', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'trap'], limit: 12 },
  { name: 'Naps', query: 'Naps', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 12 },
  { name: 'Soolking', query: 'Soolking', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'melodic'], limit: 12 },
  { name: 'Josman', query: 'Josman', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 12 },
  { name: 'Kerchak', query: 'Kerchak', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'drill'], limit: 10 },
  { name: 'Heuss L\'enfoiré', query: 'Heuss L\'enfoire', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 10 },
  { name: 'Maes', query: 'Maes', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 10 },
  { name: 'Kaaris', query: 'Kaaris', genre: 'rap-fr', tags: ['rap-fr', 'rap'], limit: 10 },
  { name: 'Lomepal', query: 'Lomepal', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'conscious'], limit: 10 },
  { name: 'Alpha Wann', query: 'Alpha Wann', genre: 'rap-fr', tags: ['rap-fr', 'rap', 'underground'], limit: 8 },
  { name: 'Travis Scott', query: 'Travis Scott', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 16 },
  { name: 'Drake', query: 'Drake', genre: 'rap-us', tags: ['rap-us', 'rap', 'melodic'], limit: 16 },
  { name: 'Kendrick Lamar', query: 'Kendrick Lamar', genre: 'rap-us', tags: ['rap-us', 'rap', 'conscious'], limit: 16 },
  { name: 'Eminem', query: 'Eminem', genre: 'rap-us', tags: ['rap-us', 'rap'], limit: 16 },
  { name: 'Kanye West', query: 'Kanye West', genre: 'rap-us', tags: ['rap-us', 'rap'], limit: 14 },
  { name: 'Future', query: 'Future', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 14 },
  { name: '21 Savage', query: '21 Savage', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 12 },
  { name: 'Metro Boomin', query: 'Metro Boomin', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 12 },
  { name: 'Lil Baby', query: 'Lil Baby', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 12 },
  { name: 'Gunna', query: 'Gunna', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 12 },
  { name: 'Playboi Carti', query: 'Playboi Carti', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 12 },
  { name: '50 Cent', query: '50 Cent', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool'], limit: 12 },
  { name: 'J. Cole', query: 'J. Cole', genre: 'rap-us', tags: ['rap-us', 'rap', 'conscious'], limit: 14 },
  { name: 'Tyler, The Creator', query: 'Tyler The Creator', genre: 'rap-us', tags: ['rap-us', 'rap'], limit: 12 },
  { name: 'Don Toliver', query: 'Don Toliver', genre: 'rap-us', tags: ['rap-us', 'rap', 'melodic'], limit: 10 },
  { name: 'Central Cee', query: 'Central Cee', genre: 'rap-us', tags: ['rap-us', 'rap', 'drill'], limit: 12 },
  { name: 'Dave', query: 'Dave', genre: 'rap-us', tags: ['rap-us', 'rap', 'drill', 'conscious'], limit: 12 },
  { name: 'Pop Smoke', query: 'Pop Smoke', genre: 'rap-us', tags: ['rap-us', 'rap', 'drill'], limit: 12 },
  { name: 'Juice WRLD', query: 'Juice WRLD', genre: 'rap-us', tags: ['rap-us', 'rap', 'melodic'], limit: 12 },
  { name: 'XXXTENTACION', query: 'XXXTENTACION', genre: 'rap-us', tags: ['rap-us', 'rap', 'melodic'], limit: 12 },
  { name: 'A$AP Rocky', query: 'ASAP Rocky', genre: 'rap-us', tags: ['rap-us', 'rap'], limit: 12 },
  { name: 'Nicki Minaj', query: 'Nicki Minaj', genre: 'rap-us', tags: ['rap-us', 'rap'], limit: 12 },
  { name: 'Cardi B', query: 'Cardi B', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 10 },
  { name: 'Jay-Z', query: 'Jay-Z', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool'], limit: 12 },
  { name: 'Nas', query: 'Nas', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool', 'conscious'], limit: 10 },
  { name: '2Pac', query: '2Pac', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool'], limit: 10 },
  { name: 'The Notorious B.I.G.', query: 'The Notorious B.I.G.', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool'], limit: 10 },
  { name: 'Dr. Dre', query: 'Dr. Dre', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool'], limit: 10 },
  { name: 'Snoop Dogg', query: 'Snoop Dogg', genre: 'rap-us', tags: ['rap-us', 'rap', 'oldschool'], limit: 10 },
  { name: 'Lil Wayne', query: 'Lil Wayne', genre: 'rap-us', tags: ['rap-us', 'rap'], limit: 10 },
  { name: 'Young Thug', query: 'Young Thug', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 10 },
  { name: 'Lil Uzi Vert', query: 'Lil Uzi Vert', genre: 'rap-us', tags: ['rap-us', 'rap', 'trap'], limit: 10 },
  { name: 'Dua Lipa', query: 'Dua Lipa', genre: 'pop', tags: ['pop'], limit: 10 },
  { name: 'The Weeknd', query: 'The Weeknd', genre: 'pop', tags: ['pop', 'rnb'], limit: 10 },
  { name: 'Billie Eilish', query: 'Billie Eilish', genre: 'pop', tags: ['pop'], limit: 10 },
  { name: 'Taylor Swift', query: 'Taylor Swift', genre: 'pop', tags: ['pop'], limit: 10 },
  { name: 'Ariana Grande', query: 'Ariana Grande', genre: 'pop', tags: ['pop'], limit: 8 },
  { name: 'Ed Sheeran', query: 'Ed Sheeran', genre: 'pop', tags: ['pop'], limit: 8 },
  { name: 'Bruno Mars', query: 'Bruno Mars', genre: 'pop', tags: ['pop'], limit: 8 },
  { name: 'Adele', query: 'Adele', genre: 'pop', tags: ['pop'], limit: 8 },
  { name: 'Daft Punk', query: 'Daft Punk', genre: 'electro', tags: ['electro', 'house'], limit: 12 },
  { name: 'Justice', query: 'Justice', genre: 'electro', tags: ['electro'], limit: 8 },
  { name: 'Gesaffelstein', query: 'Gesaffelstein', genre: 'electro', tags: ['electro', 'techno'], limit: 8 },
  { name: 'Kavinsky', query: 'Kavinsky', genre: 'electro', tags: ['electro'], limit: 6 },
  { name: 'Madeon', query: 'Madeon', genre: 'electro', tags: ['electro'], limit: 6 },
  { name: 'Disclosure', query: 'Disclosure', genre: 'house', tags: ['house'], limit: 8 },
  { name: 'Kygo', query: 'Kygo', genre: 'house', tags: ['house'], limit: 8 },
  { name: 'Calvin Harris', query: 'Calvin Harris', genre: 'house', tags: ['house'], limit: 8 },
  { name: 'David Guetta', query: 'David Guetta', genre: 'house', tags: ['house'], limit: 8 },
  { name: 'Charlotte de Witte', query: 'Charlotte de Witte', genre: 'techno', tags: ['techno'], limit: 8 },
  { name: 'Amelie Lens', query: 'Amelie Lens', genre: 'techno', tags: ['techno'], limit: 6 },
  { name: 'Carl Cox', query: 'Carl Cox', genre: 'techno', tags: ['techno'], limit: 6 },
  { name: 'SZA', query: 'SZA', genre: 'rnb', tags: ['rnb'], limit: 8 },
  { name: 'Frank Ocean', query: 'Frank Ocean', genre: 'rnb', tags: ['rnb'], limit: 8 },
  { name: 'Usher', query: 'Usher', genre: 'rnb', tags: ['rnb'], limit: 8 },
  { name: 'Alicia Keys', query: 'Alicia Keys', genre: 'rnb', tags: ['rnb'], limit: 6 },
  { name: 'Queen', query: 'Queen', genre: 'rock', tags: ['rock'], limit: 10 },
  { name: 'Nirvana', query: 'Nirvana', genre: 'rock', tags: ['rock'], limit: 8 },
  { name: 'Arctic Monkeys', query: 'Arctic Monkeys', genre: 'rock', tags: ['rock', 'indie'], limit: 8 },
  { name: 'Foo Fighters', query: 'Foo Fighters', genre: 'rock', tags: ['rock'], limit: 8 },
  { name: 'Red Hot Chili Peppers', query: 'Red Hot Chili Peppers', genre: 'rock', tags: ['rock'], limit: 8 },
  { name: 'Muse', query: 'Muse', genre: 'rock', tags: ['rock'], limit: 8 },
  { name: 'Miles Davis', query: 'Miles Davis', genre: 'jazz', tags: ['jazz'], limit: 8 },
  { name: 'Norah Jones', query: 'Norah Jones', genre: 'jazz', tags: ['jazz'], limit: 8 },
  { name: 'Nina Simone', query: 'Nina Simone', genre: 'jazz', tags: ['jazz'], limit: 6 },
  { name: 'John Coltrane', query: 'John Coltrane', genre: 'jazz', tags: ['jazz'], limit: 6 },
  { name: 'Bad Bunny', query: 'Bad Bunny', genre: 'reggaeton', tags: ['reggaeton'], limit: 10 },
  { name: 'J Balvin', query: 'J Balvin', genre: 'reggaeton', tags: ['reggaeton'], limit: 8 },
  { name: 'Karol G', query: 'Karol G', genre: 'reggaeton', tags: ['reggaeton'], limit: 8 },
  { name: 'Daddy Yankee', query: 'Daddy Yankee', genre: 'reggaeton', tags: ['reggaeton'], limit: 8 },
  { name: 'Ozuna', query: 'Ozuna', genre: 'reggaeton', tags: ['reggaeton'], limit: 6 },
  { name: 'Burna Boy', query: 'Burna Boy', genre: 'afrobeat', tags: ['afrobeat'], limit: 8 },
  { name: 'Wizkid', query: 'Wizkid', genre: 'afrobeat', tags: ['afrobeat'], limit: 8 },
  { name: 'Tems', query: 'Tems', genre: 'afrobeat', tags: ['afrobeat'], limit: 6 },
  { name: 'Rema', query: 'Rema', genre: 'afrobeat', tags: ['afrobeat'], limit: 6 },
  { name: 'Davido', query: 'Davido', genre: 'afrobeat', tags: ['afrobeat'], limit: 6 },
  { name: 'Sean Paul', query: 'Sean Paul', genre: 'dancehall', tags: ['dancehall'], limit: 8 },
  { name: 'Shenseea', query: 'Shenseea', genre: 'dancehall', tags: ['dancehall'], limit: 6 },
  { name: 'Claude Debussy', query: 'Claude Debussy', genre: 'classique', tags: ['classique'], limit: 6 },
  { name: 'Ludwig van Beethoven', query: 'Ludwig van Beethoven', genre: 'classique', tags: ['classique'], limit: 6 },
  { name: 'Wolfgang Amadeus Mozart', query: 'Wolfgang Amadeus Mozart', genre: 'classique', tags: ['classique'], limit: 6 },
  { name: 'Frédéric Chopin', query: 'Frederic Chopin', genre: 'classique', tags: ['classique'], limit: 6 },
  { name: 'Nujabes', query: 'Nujabes', genre: 'lofi', tags: ['lofi'], limit: 8 },
  { name: 'Jinsang', query: 'Jinsang', genre: 'lofi', tags: ['lofi'], limit: 6 },
  { name: 'Tame Impala', query: 'Tame Impala', genre: 'indie', tags: ['indie'], limit: 8 },
  { name: 'Phoenix', query: 'Phoenix', genre: 'indie', tags: ['indie'], limit: 6 },
  { name: 'Bon Iver', query: 'Bon Iver', genre: 'indie', tags: ['indie'], limit: 6 },
  { name: 'The 1975', query: 'The 1975', genre: 'indie', tags: ['indie'], limit: 6 },
  { name: 'Air', query: 'Air', genre: 'chill', tags: ['chill', 'electro'], limit: 6 },
  { name: 'Stromae', query: 'Stromae', genre: 'chanson', tags: ['chanson'], limit: 10 },
  { name: 'Angèle', query: 'Angele', genre: 'chanson', tags: ['chanson'], limit: 8 },
  { name: 'Clara Luciani', query: 'Clara Luciani', genre: 'chanson', tags: ['chanson'], limit: 6 },
  { name: 'Indochine', query: 'Indochine', genre: 'chanson', tags: ['chanson', 'rock'], limit: 8 },
  { name: 'Johnny Hallyday', query: 'Johnny Hallyday', genre: 'chanson', tags: ['chanson'], limit: 8 },
  { name: 'Mylène Farmer', query: 'Mylene Farmer', genre: 'chanson', tags: ['chanson'], limit: 6 },
  { name: 'Zaz', query: 'Zaz', genre: 'chanson', tags: ['chanson'], limit: 6 },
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

function colorFromKey(key) {
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const hue = hash % 360;
  const sat = 42 + (hash % 18);
  const light = 42 + (hash % 10);
  return hslToHex(hue, sat, light);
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
  if (b.startsWith(`${a} `) || a.startsWith(`${b} `)) return true;
  return false;
}

async function findArtist(seed) {
  const payload = await deezer(`/search/artist?q=${encodeURIComponent(seed.query)}&limit=8`);
  const hits = Array.isArray(payload?.data) ? payload.data : [];
  const exact = hits
    .filter((item) => artistMatches(seed.name, item.name) || artistMatches(seed.query, item.name))
    .sort((a, b) => (b.nb_fan ?? 0) - (a.nb_fan ?? 0))[0];
  if (exact) return exact;
  return hits.find((item) => normalize(item.name).includes(normalize(seed.query))) ?? null;
}

function featuredFrom(track, mainArtist) {
  const names = (track.contributors ?? [])
    .map((item) => item?.name)
    .filter((name) => name && normalize(name) !== normalize(mainArtist));
  return [...new Set(names)];
}

function belongsToArtist(detail, artistName, seedName) {
  const names = [detail.artist?.name, ...(detail.contributors ?? []).map((item) => item?.name)].filter(Boolean);
  return names.some((name) => artistMatches(artistName, name) || artistMatches(seedName, name));
}

function toTrack(detail, seed, artistName) {
  const cover = upgradeCover(detail.album?.cover_xl || detail.album?.cover_big || detail.album?.cover_medium);
  if (!detail?.id || !detail.title || !cover) return null;
  const mainName = detail.artist?.name || artistName;
  const featuredArtists = featuredFrom(detail, mainName);
  if (!artistMatches(mainName, artistName) && !featuredArtists.some((name) => artistMatches(name, artistName))) {
    featuredArtists.push(artistName);
  }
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
    color: colorFromKey(`${artistName}|${detail.album?.title ?? detail.title}`),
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

async function main() {
  const started = Date.now();
  const unmatched = [];
  const collected = [];
  const seenIds = new Set();
  const seenIsrc = new Set();
  const seenTitle = new Set();

  for (const seed of ARTISTS) {
    try {
      const artist = await findArtist(seed);
      if (!artist?.id) {
        unmatched.push(seed.name);
        console.log(`UNMATCHED ${seed.name}`);
        continue;
      }
      const top = await deezer(`/artist/${artist.id}/top?limit=${seed.limit}`);
      const rows = Array.isArray(top?.data) ? top.data : [];
      let added = 0;
      for (const row of rows) {
        if (!row?.id || seenIds.has(row.id)) continue;
        const detail = await deezer(`/track/${row.id}`);
        if (!detail?.id || detail.error) continue;
        if (!belongsToArtist(detail, artist.name, seed.name)) continue;
        const track = toTrack(detail, seed, artist.name);
        if (!track) continue;
        const titleKey = `${normalize(track.artist)}|${normalize(track.title)}`;
        if (!track.featuredArtists?.length) delete track.featuredArtists;
        if (track.isrc && seenIsrc.has(track.isrc)) continue;
        if (seenTitle.has(titleKey)) continue;
        seenIds.add(row.id);
        if (track.isrc) seenIsrc.add(track.isrc);
        seenTitle.add(titleKey);
        collected.push(track);
        added += 1;
      }
      console.log(`OK ${seed.name} -> ${artist.name} (${added})`);
    } catch (error) {
      unmatched.push(seed.name);
      console.log(`FAIL ${seed.name}: ${error instanceof Error ? error.message : error}`);
    }
  }

  const tracks = [];
  const used = new Set();

  for (const legacy of LEGACY) {
    const match =
      collected.find((track) => track.isrc && track.isrc === legacy.isrc) ||
      collected.find(
        (track) => normalize(track.title) === normalize(legacy.title) && normalize(track.artist) === normalize(legacy.artist),
      );
    if (match) {
      tracks.push({ ...match, id: legacy.id, genre: legacy.genre, color: legacy.color });
      used.add(match.providerId);
    }
  }

  for (const track of collected) {
    if (used.has(track.providerId)) continue;
    tracks.push(track);
  }

  const rapCount = tracks.filter((track) => (track.tags ?? []).includes('rap') || String(track.genre).startsWith('rap')).length;
  const artists = new Set(tracks.map((track) => track.artist));
  const albums = new Set(tracks.map((track) => `${track.artist}|${track.album}`));
  const covers = tracks.filter((track) => track.artworkUrl).length;
  const genres = {};
  for (const track of tracks) {
    genres[track.genre] = (genres[track.genre] ?? 0) + 1;
  }

  const report = {
    builtAt: new Date().toISOString(),
    elapsedMs: Date.now() - started,
    source: 'Deezer public API',
    tracks: tracks.length,
    artists: artists.size,
    albums: albums.size,
    covers,
    rapTracks: rapCount,
    rapShare: tracks.length ? Number((rapCount / tracks.length).toFixed(3)) : 0,
    metadataOnly: tracks.filter((track) => track.playback !== 'resolve').length,
    playableAfterResolve: tracks.filter((track) => track.playback === 'resolve').length,
    unmatchedArtists: unmatched,
    genres,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(tracks, null, 2)}\n`);
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

import { replaceCatalogTracks } from '@/data/catalog';
import homeCatalog from '@/data/catalog-home.json';
import { rebuildAlbumLookups } from '@/lib/album-meta';
import { rebuildCatalogIndex } from '@/lib/catalog-index';
import { rebuildCatalogQuery } from '@/lib/catalog-query';
import { rebuildRecommendations } from '@/lib/recommendations';
import type { Track } from '@/types/music';

export type CatalogPhase = 'empty' | 'home' | 'search' | 'full';

type Manifest = {
  version: string;
  tracks: { file: string };
  search: { file: string };
  home: { file: string };
};

let phase: CatalogPhase = 'empty';
let version = 0;
const listeners = new Set<() => void>();
const inflight = new Map<string, Promise<unknown>>();
let manifestPromise: Promise<Manifest> | null = null;
let homePromise: Promise<CatalogPhase> | null = null;
let searchPromise: Promise<CatalogPhase> | null = null;
let fullPromise: Promise<CatalogPhase> | null = null;

function emit() {
  version += 1;
  for (const listener of listeners) listener();
}

function applyTracks(tracks: Track[], next: CatalogPhase) {
  replaceCatalogTracks(tracks);
  rebuildCatalogIndex();
  rebuildCatalogQuery();
  rebuildRecommendations();
  rebuildAlbumLookups();
  phase = next;
  emit();
}

async function fetchJson<T>(url: string, priority: 'high' | 'low' = 'high'): Promise<T> {
  const pending = inflight.get(url);
  if (pending) return pending as Promise<T>;
  const task = fetch(url, { cache: 'force-cache', priority })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Catalogue indisponible (${response.status})`);
      return (await response.json()) as T;
    })
    .finally(() => {
      inflight.delete(url);
    });
  inflight.set(url, task);
  return task;
}

async function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = fetchJson<Manifest>('/data/catalog-manifest.json');
  }
  return manifestPromise;
}

export function getCatalogPhase() {
  return phase;
}

export function getCatalogVersion() {
  return version;
}

export function subscribeCatalog(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function loadHomeCatalog() {
  if (phase === 'home' || phase === 'search' || phase === 'full') return phase;
  if (!homePromise) {
    homePromise = (async () => {
      const manifest = await loadManifest();
      const home = await fetchJson<{ tracks: Track[] }>(`/data/${manifest.home.file}`);
      if (phase === 'empty') applyTracks(home.tracks, 'home');
      return phase;
    })().catch((error) => {
      homePromise = null;
      throw error;
    });
  }
  return homePromise;
}

export async function loadSearchCatalog(priority: 'high' | 'low' = 'high') {
  if (phase === 'search' || phase === 'full') return phase;
  if (!searchPromise) {
    searchPromise = (async () => {
      await loadHomeCatalog();
      if (getCatalogPhase() === 'full') return getCatalogPhase();
      const manifest = await loadManifest();
      const search = await fetchJson<Track[]>(`/data/${manifest.search.file}`, priority);
      if (getCatalogPhase() !== 'full') {
        applyTracks(
          search.map((track) => ({
            ...track,
            audioUrl: track.audioUrl ?? '',
          })),
          'search',
        );
      }
      return phase;
    })().catch((error) => {
      searchPromise = null;
      throw error;
    });
  }
  return searchPromise;
}

export async function loadFullCatalog() {
  if (phase === 'full') return phase;
  if (!fullPromise) {
    fullPromise = (async () => {
      await loadHomeCatalog();
      const manifest = await loadManifest();
      const tracks = await fetchJson<Track[]>(`/data/${manifest.tracks.file}`, 'low');
      applyTracks(tracks, 'full');
      return phase;
    })().catch((error) => {
      fullPromise = null;
      throw error;
    });
  }
  return fullPromise;
}

applyTracks(homeCatalog.tracks as Track[], 'home');

export function prefetchCatalogWhenIdle() {
  const start = () => {
    loadSearchCatalog('low').catch(() => undefined);
  };
  const scheduleIdle = () => {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => start(), { timeout: 6000 });
      return;
    }
    setTimeout(start, 2200);
  };
  if (typeof window === 'undefined') return;
  if (document.readyState === 'complete') {
    scheduleIdle();
    return;
  }
  window.addEventListener('load', scheduleIdle, { once: true });
}

import catalogData from '@/data/catalog-data.json';
import { replaceCatalogTracks } from '@/data/catalog';
import { rebuildAlbumLookups } from '@/lib/album-meta';
import { rebuildCatalogIndex } from '@/lib/catalog-index';
import { rebuildCatalogQuery } from '@/lib/catalog-query';
import { rebuildRecommendations } from '@/lib/recommendations';
import type { Track } from '@/types/music';

export type CatalogPhase = 'empty' | 'home' | 'search' | 'full';

let phase: CatalogPhase = 'empty';
let version = 0;
const listeners = new Set<() => void>();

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

applyTracks(catalogData as Track[], 'full');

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
  return phase;
}

export async function loadSearchCatalog(_priority?: 'high' | 'low') {
  return phase;
}

export async function loadFullCatalog() {
  return phase;
}

export function prefetchCatalogWhenIdle() {
  return undefined;
}

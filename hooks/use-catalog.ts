import { useSyncExternalStore } from 'react';

import { getCatalogPhase, getCatalogVersion, subscribeCatalog } from '@/data/catalog-runtime';

export function useCatalog() {
  'use no memo';
  const version = useSyncExternalStore(subscribeCatalog, getCatalogVersion, getCatalogVersion);
  const phase = getCatalogPhase();
  return {
    version,
    phase,
    homeReady: phase !== 'empty',
    searchReady: phase === 'search' || phase === 'full',
    fullReady: phase === 'full',
  };
}

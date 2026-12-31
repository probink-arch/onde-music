import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';

import homeCatalog from '@/data/catalog-home.json';

function cover256(url: string) {
  return url.replace(/\/\d+x\d+-/, '/256x256-');
}

const lcpCover = homeCatalog.tracks.find((track) => track.genre === 'rap-fr' || track.tags?.includes('rap-fr'));
const lcpHref = lcpCover ? cover256(lcpCover.artworkUrl) : null;

export default function Root({ children }: { children: ReactNode }) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();

  return (
    <html lang="fr" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />
        {lcpHref ? <link rel="preload" href={lcpHref} as="image" fetchPriority="high" /> : null}
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

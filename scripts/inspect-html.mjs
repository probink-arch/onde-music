const url = process.argv[2] || 'http://127.0.0.1:8085/';
const html = await (await fetch(url)).text();
const scripts = [...new Set([...html.matchAll(/_expo\/static\/js\/web\/[^"']+\.js/g)].map((match) => match[0]))];
console.log(
  JSON.stringify(
    {
      url,
      len: html.length,
      scripts,
      img: (html.match(/<img/g) || []).length,
      preload: (html.match(/rel="preload"/g) || []).length,
      catalogTracks: html.includes('catalog-tracks'),
      fullId: html.includes('dz-410780162'),
      t1: html.includes('Get Lucky') || html.includes('t1'),
    },
    null,
    2,
  ),
);

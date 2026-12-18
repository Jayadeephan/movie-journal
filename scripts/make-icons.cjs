/* Draws the app icon: a handwritten "J" with a small coral heart on maroon.
   Run after `npm run build` is not needed: node scripts/make-icons.cjs
   Needs Playwright (preinstalled in the dev container) and network for the
   Great Vibes font from Google Fonts (SIL Open Font License). */
const { chromium } = require('playwright');
const path = require('path');

const HEART = 'M12 21s-7-4.5-9.3-9C1 8.5 3 5 6.5 5c2 0 3.6 1.2 4.5 2.6.9-1.4 2.5-2.6 4.5-2.6C19 5 21 8.5 21.3 12 19 16.5 12 21 12 21z';
const page = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Great+Vibes&display=block" rel="stylesheet">
<style>html,body{margin:0;background:transparent}</style></head><body>
<svg id="s" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><radialGradient id="gm" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#5a1a26"/><stop offset="1" stop-color="#2a0d12"/></radialGradient></defs>
<rect width="512" height="512" fill="url(#gm)"/>
<g id="art">
<text x="262" y="350" text-anchor="middle" font-family="Great Vibes" font-size="250" fill="#fbf3e6" stroke="#fbf3e6" stroke-width="STROKE" stroke-linejoin="round">J</text>
<path transform="translate(334 104) scale(2.6)" d="${HEART}" fill="#ff8a6b"/>
</g></svg></body></html>`;

// [file, size in px, share of the tile the art may fill, stroke added for small sizes]
const OUT = [
  ['public/icons/icon-512.png', 512, 0.72, 2],
  ['public/icons/icon-192.png', 192, 0.72, 4],
  ['public/icons/apple-touch-180.png', 180, 0.72, 4],
  ['public/icons/maskable-512.png', 512, 0.56, 2], // Android crops to a circle: keep the art in the middle
  ['public/favicon.png', 64, 0.86, 9],
];

(async () => {
  const b = await chromium.launch();
  for (const [file, size, fill, stroke] of OUT) {
    const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: size / 512 });
    await p.setContent(page.replace('STROKE', String(stroke)));
    await p.evaluate(() => document.fonts.load('250px "Great Vibes"', 'J'));
    await p.evaluate((fill) => {
      const art = document.getElementById('art');
      const bb = art.getBBox();
      const k = (512 * fill) / Math.max(bb.width, bb.height);
      art.setAttribute('transform', `translate(256 256) scale(${k}) translate(${-(bb.x + bb.width / 2)} ${-(bb.y + bb.height / 2)})`);
    }, fill);
    await p.locator('#s').screenshot({ path: path.resolve(file), omitBackground: true });
    await p.close();
  }
  await b.close();
  console.log('ok');
})();

// Bundles the viewer + model into one self-contained HTML file (opens offline by double-click).
import { readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const here = (p) => new URL(p, import.meta.url);

const result = await build({
  entryPoints: [here('src/main.js').pathname],
  bundle: true,
  minify: true,
  format: 'iife',
  write: false,
  legalComments: 'none',
});
const js = result.outputFiles[0].text.replace(/<\/script/g, '<\\/script');

const glb = readFileSync(here('../output/house.glb')).toString('base64');
const meta = readFileSync(here('../output/rooms.json'), 'utf8');
const data = `<script>window.HOUSE_GLB="${glb}";window.HOUSE_META=${meta};</script>`;

const html = readFileSync(here('src/index.html'), 'utf8')
  .replace('<!--DATA-->', () => data)
  .replace('<!--APP-->', () => `<script>${js}</script>`);

const out = here('../house_viewer.html');
writeFileSync(out, html);
console.log(`written ${out.pathname} (${(html.length / 1024).toFixed(0)} KB)`);

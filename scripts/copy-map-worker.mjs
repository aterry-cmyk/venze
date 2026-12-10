// MapLibre runs its tile work in a web worker that it looks for next to its own file, which the
// Next build doesn't ship. Copy the worker into public/ so the map can load it from our domain.
import { copyFileSync, mkdirSync } from 'fs';
import { createRequire } from 'module';
const req = createRequire(import.meta.url);
const dir = req.resolve('maplibre-gl/package.json').replace(/package\.json$/, 'dist/');
mkdirSync('public/vendor', { recursive: true });
copyFileSync(dir + 'maplibre-gl-worker.mjs', 'public/vendor/maplibre-gl-worker.mjs');
console.log('copied maplibre worker');

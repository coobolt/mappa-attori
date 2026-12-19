// Mappa dei 1000 attori più famosi, ognuno nel suo luogo di nascita.
import * as maplibregl from './vendor/maplibre-gl/maplibre-gl.mjs';

const STYLES = [
  'https://tiles.openfreemap.org/styles/dark',
  'https://tiles.openfreemap.org/styles/fiord', // riserva, se "dark" non esistesse
];

const $ = (id) => document.getElementById(id);
const status = $('status');

// Crea un elemento HTML in modo sicuro (il testo non viene mai interpretato come HTML).
function el(tag, attrs = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of children) if (c) e.append(c);
  return e;
}

async function pickStyle() {
  for (const url of STYLES) {
    try {
      const r = await fetch(url);
      if (r.ok) return url;
    } catch { /* prova il successivo */ }
  }
  return STYLES[0];
}

const fmt = new Intl.NumberFormat('it-IT');
const compact = new Intl.NumberFormat('it-IT', { notation: 'compact', maximumFractionDigits: 1 });
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

let actors = [];      // le feature del GeoJSON
let byId = new Map();

const map = new maplibregl.Map({
  container: 'map',
  style: await pickStyle(),
  center: [12, 30],
  zoom: window.innerWidth < 640 ? 0.9 : 1.6,
  maxPitch: 75,
  attributionControl: { compact: true },
});
map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
map.addControl(new maplibregl.ScaleControl(), 'bottom-left');

map.on('style.load', () => {
  // Globo 3D da lontano; MapLibre passa da solo alla mappa piatta quando zoommi.
  map.setProjection({ type: 'globe' });
  try {
    map.setSky({
      'sky-color': '#0b1020',
      'horizon-color': '#1d3b6e',
      'fog-color': '#0b1020',
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 1, 7, 0],
    });
  } catch { /* l'atmosfera è solo decorativa */ }
});

map.on('load', async () => {
  status.textContent = 'Caricamento degli attori…';
  let data;
  try {
    const r = await fetch('data/actors.geojson');
    data = await r.json();
  } catch {
    status.textContent = 'Non trovo data/actors.geojson: lancia prima scripts/fetch-actors.';
    return;
  }
  actors = data.features;
  byId = new Map(actors.map((f) => [f.properties.id, f]));

  map.addSource('actors', { type: 'geojson', data, promoteId: 'id' });

  // Punti: più grandi e luminosi per gli attori più famosi.
  map.addLayer({
    id: 'actors-glow',
    type: 'circle',
    source: 'actors',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['interpolate', ['linear'], ['get', 'rank'], 1, 8, 1000, 3],
        8, ['interpolate', ['linear'], ['get', 'rank'], 1, 18, 1000, 8]],
      'circle-color': '#ffc247',
      'circle-opacity': 0.18,
      'circle-blur': 0.6,
    },
  });
  map.addLayer({
    id: 'actors',
    type: 'circle',
    source: 'actors',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, ['interpolate', ['linear'], ['get', 'rank'], 1, 4, 1000, 1.6],
        8, ['interpolate', ['linear'], ['get', 'rank'], 1, 9, 1000, 4]],
      'circle-color': ['case', ['boolean', ['feature-state', 'selected'], false], '#ffffff', '#ffc247'],
      'circle-stroke-color': '#0b1020',
      'circle-stroke-width': 1,
    },
  });
  // Nomi: i più famosi vincono quando non c'è spazio per tutti.
  map.addLayer({
    id: 'actors-label',
    type: 'symbol',
    source: 'actors',
    minzoom: 2,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 2, 11, 10, 14],
      'text-offset': [0, 1.1],
      'text-anchor': 'top',
      'symbol-sort-key': ['get', 'rank'],
      'text-optional': true,
    },
    paint: {
      'text-color': '#ffe2a3',
      'text-halo-color': '#0b1020',
      'text-halo-width': 1.5,
    },
  });

  for (const layer of ['actors', 'actors-label']) {
    map.on('click', layer, onActorClick);
    map.on('mouseenter', layer, () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', layer, () => (map.getCanvas().style.cursor = ''));
  }
  status.textContent = '';
});

map.on('error', (e) => console.warn(e.error || e));

// ---------- Scheda ----------

let selected = null;
function select(id) {
  if (selected) map.setFeatureState({ source: 'actors', id: selected }, { selected: false });
  selected = id;
  if (id) map.setFeatureState({ source: 'actors', id }, { selected: true });
}

function onActorClick(e) {
  // Tanti attori nascono nella stessa città (stesse coordinate): li prendiamo tutti.
  const p = e.point;
  const hits = map.queryRenderedFeatures([[p.x - 8, p.y - 8], [p.x + 8, p.y + 8]], { layers: ['actors', 'actors-label'] });
  const ids = [...new Set(hits.map((f) => f.properties.id))]
    .map((id) => byId.get(id)).filter(Boolean)
    .sort((a, b) => a.properties.rank - b.properties.rank);
  if (ids.length === 1) showActor(ids[0]);
  else if (ids.length > 1) showGroup(ids);
}

function showGroup(list) {
  select(null);
  const body = $('card-body');
  body.replaceChildren(el('div', { class: 'group' },
    el('h2', {}, `${list.length} attori qui`),
    ...list.map((f) => el('button', { onclick: () => showActor(f) },
      el('span', {}, f.properties.name), el('small', {}, `#${f.properties.rank}`)))));
  $('card').hidden = false;
}

function years(p) {
  if (!p.born) return '';
  return p.died ? `${p.born} – ${p.died}` : `nato/a nel ${p.born}`;
}

function showActor(f) {
  const p = f.properties;
  select(p.id);
  const acting = typeof p.acting === 'string' ? JSON.parse(p.acting) : p.acting || [];
  const also = typeof p.also === 'string' ? JSON.parse(p.also) : p.also || [];
  const img = p.image && el('img', {
    src: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(p.image)}?width=320`,
    alt: p.name, loading: 'lazy', onerror: (e) => e.target.remove(),
  });
  const body = $('card-body');
  body.replaceChildren(...[
    img,
    el('h2', {}, p.name),
    el('p', { class: 'rank' }, `N° ${p.rank} su 1000 · punteggio ${p.score}`),
    el('p', { class: 'meta' }, [years(p), [p.place, p.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ')),
    acting.length ? el('ul', { class: 'tags' }, ...acting.map((t) => el('li', {}, t))) : null,
    also.length ? el('p', { class: 'meta' }, 'Anche:') : null,
    also.length ? el('ul', { class: 'tags also' }, ...also.map((t) => el('li', {}, t))) : null,
    el('div', { class: 'stats' },
      el('div', {}, el('b', {}, fmt.format(p.sitelinks)), el('span', {}, 'Wikipedia in cui ha una pagina')),
      p.views != null ? el('div', {}, el('b', {}, compact.format(p.views)), el('span', {}, 'visite su Wikipedia inglese in 12 mesi')) : null),
    el('p', { class: 'links' },
      p.itwiki ? el('a', { href: p.itwiki, target: '_blank', rel: 'noopener' }, 'Wikipedia IT') : null,
      p.enwiki ? el('a', { href: p.enwiki, target: '_blank', rel: 'noopener' }, 'Wikipedia EN') : null),
  ].filter(Boolean));
  $('card').hidden = false;
  $('card').scrollTop = 0;
}

$('close').addEventListener('click', () => { $('card').hidden = true; select(null); });

// ---------- Ricerca ----------

const q = $('q');
const results = $('results');
let current = [];
let active = -1;

function renderResults() {
  results.replaceChildren(...current.map((f, i) => el('li', {
    role: 'option', 'aria-selected': String(i === active),
    onmousedown: (e) => { e.preventDefault(); choose(f); },
  }, el('span', {}, f.properties.name), el('small', {}, f.properties.place || ''))));
  results.hidden = current.length === 0;
}

function choose(f) {
  q.value = f.properties.name;
  current = []; renderResults(); q.blur();
  map.flyTo({ center: f.geometry.coordinates, zoom: Math.max(map.getZoom(), 9), speed: 1.4 });
  showActor(f);
}

q.addEventListener('input', () => {
  const s = norm(q.value.trim());
  active = -1;
  current = s.length < 2 ? [] : actors.filter((f) => norm(f.properties.name).includes(s)).slice(0, 8);
  renderResults();
});
q.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { active = Math.min(active + 1, current.length - 1); renderResults(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { active = Math.max(active - 1, 0); renderResults(); e.preventDefault(); }
  else if (e.key === 'Enter' && current.length) choose(current[Math.max(active, 0)]);
  else if (e.key === 'Escape') { current = []; renderResults(); }
});
q.addEventListener('blur', () => setTimeout(() => { current = []; renderResults(); }, 150));

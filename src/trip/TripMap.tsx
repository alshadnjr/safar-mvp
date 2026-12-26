import { Map as MapGl, Marker, NavigationControl, Popup, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Charger, Point, RouteResponse, Stop } from '../../shared/types';
import { calm } from '../lib/motion';
import { useTheme } from '../lib/theme';
import { pathOf, type Coord } from './journey';
import { PinTags } from './PinTags';
import { houseStyle } from './mapStyle';

setWorkerUrl(workerUrl);

interface Props {
  stops: (Stop & Point)[];
  order: Stop[];
  route?: RouteResponse | undefined;
  centre: Point;
  selected?: string | undefined;
  wet?: Set<string>;
  onSelect: (id: string) => void;
  view?: 'map' | 'satellite';
  tilted?: boolean;
  traffic?: boolean;
  chargers?: Charger[];
  traveller?: { at: Coord; leg: number; share: number } | null;
  compact?: boolean;
  /** Photo tags beside the pins. */
  tags?: boolean;
}

const KEY = import.meta.env.VITE_TOMTOM_MAP_KEY as string | undefined;
const EMPTY: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': 'rgba(0,0,0,0)' } }] };
const esri = (layer: string): string => `https://server.arcgisonline.com/ArcGIS/rest/services/${layer}/MapServer/tile/{z}/{y}/{x}`;
/** Photographs from above with roads and names drawn over them. */
const SATELLITE: StyleSpecification = {
  version: 8,
  sources: {
    imagery: { type: 'raster', tiles: [esri('World_Imagery')], tileSize: 256, maxzoom: 18, attribution: 'Imagery &copy; Esri' },
    roads: { type: 'raster', tiles: [esri('Reference/World_Transportation')], tileSize: 256, maxzoom: 18 },
    names: { type: 'raster', tiles: [esri('Reference/World_Boundaries_and_Places')], tileSize: 256, maxzoom: 18 },
  },
  layers: [{ id: 'imagery', type: 'raster', source: 'imagery' }, { id: 'roads', type: 'raster', source: 'roads', paint: { 'raster-opacity': 0.75 } }, { id: 'names', type: 'raster', source: 'names' }],
};
const styleUrl = (theme: 'light' | 'dark'): string => `https://tiles.openfreemap.org/styles/${theme === 'dark' ? 'fiord' : 'liberty'}`;
const token = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const none: Set<string> = new Set();
/** Phosphor's lightning bolt. Markers live outside React, so it is written out here. */
const BOLT = '<svg viewBox="0 0 256 256" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M213.85 125.46l-112 120a8 8 0 0 1-13.69-7l14.66-73.33-57.63-21.64a8 8 0 0 1-3-13l112-120a8 8 0 0 1 13.69 7l-14.7 73.41 57.63 21.61a8 8 0 0 1 3 12.95Z"/></svg>';

export const TripMap = ({ stops, order, route, centre, selected, wet = none, onSelect, view = 'map', tilted = false, traffic = false, chargers = [], traveller, compact = false, tags = false }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapGl | null>(null);
  const theme = useTheme();
  const [problem, setProblem] = useState<'' | 'tiles' | 'webgl'>('');
  /** Goes up each time a style has loaded, because a new style drops the layers we added. */
  const [ready, setReady] = useState(0);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);

  useEffect(() => {
    if (!box.current) return;
    let m: MapGl;
    try {
      m = new MapGl({ container: box.current, style: EMPTY, center: [centre.lon, centre.lat], zoom: 11.5, cooperativeGestures: compact, attributionControl: { compact: true }, fadeDuration: calm() ? 0 : 200 });
    } catch {
      queueMicrotask(() => setProblem('webgl'));
      return;
    }
    map.current = m;
    m.addControl(new NavigationControl({ visualizePitch: true, showCompass: box.current.clientWidth >= 600 }), 'top-right');
    return () => { map.current = null; m.remove(); };
  }, [centre.lat, centre.lon, compact]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const stop = new AbortController();
    const use = (style: StyleSpecification): void => {
      if (stop.signal.aborted) return;
      m.once('styledata', () => { if (!stop.signal.aborted) setReady((n) => n + 1); });
      m.setStyle(style, { diff: false });
    };
    if (view === 'satellite') use(SATELLITE);
    else {
      fetch(styleUrl(theme), { signal: stop.signal })
        .then((r) => (r.ok ? (r.json() as Promise<StyleSpecification>) : Promise.reject(new Error('style'))))
        .then((style) => { setProblem(''); use(houseStyle(style, theme)); })
        .catch(() => { if (!stop.signal.aborted) { setProblem('tiles'); use(EMPTY); } });
    }
    let failures = 0;
    const onError = (): void => { if (++failures === 4) setProblem('tiles'); };
    m.on('error', onError);
    return () => { stop.abort(); m.off('error', onError); };
  }, [view, theme, centre.lat, centre.lon, compact]);

  const legs = useMemo(() => stops.slice(1).map((s, i) => pathOf(route?.legs[i], stops[i] as Stop & Point, s)), [stops, route]);

  // Route: a casing, a solid line, and a dash that runs along it in the direction of travel.
  useEffect(() => {
    const m = map.current;
    if (!m || ready === 0) return;
    let frame = 0;
    const add = (): void => {
      if (m.getSource('route')) return;
      const line = (share: number) => ({
        type: 'FeatureCollection' as const,
        features: legs.flatMap((path, i) => {
          const grown = Math.min(1, Math.max(0, share * legs.length - i));
          const points = path.slice(0, Math.max(0, Math.ceil(path.length * grown)));
          const slow = Boolean(route?.traffic && (route.legs[i]?.delayMinutes ?? 0) >= 5);
          return points.length < 2 ? [] : [{ type: 'Feature' as const, properties: { slow, leg: i }, geometry: { type: 'LineString' as const, coordinates: points } }];
        }),
      });
      if (traffic && KEY) {
        m.addSource('traffic', { type: 'raster', tiles: [`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${KEY}`], tileSize: 256, attribution: 'Traffic &copy; TomTom' });
        m.addLayer({ id: 'traffic', type: 'raster', source: 'traffic', paint: { 'raster-opacity': 0.75 } });
      }
      m.addSource('route', { type: 'geojson', data: line(calm() ? 1 : 0) });
      const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
      const estimate = route?.source === 'estimate';
      m.addLayer({ id: 'route-case', type: 'line', source: 'route', layout, paint: { 'line-color': token('--panel'), 'line-width': 9 } });
      m.addLayer({ id: 'route-line', type: 'line', source: 'route', layout, paint: { 'line-color': ['case', ['get', 'slow'], token('--alert'), token('--teal')], 'line-width': 5, ...(estimate ? { 'line-dasharray': [0.2, 2.2] } : {}) } });
      if (!estimate) m.addLayer({ id: 'route-flow', type: 'line', source: 'route', paint: { 'line-color': token('--panel'), 'line-width': 1.6, 'line-dasharray': [0, 4, 3] } });
      if (calm()) return;
      const start = performance.now();
      const dashes: [number, ...number[]][] = Array.from({ length: 14 }, (_, i) => { const t = i / 2; return t < 4 ? [0, 0.01 + t, 3, 4 - t] : [t - 4, 4, 7 - t]; });
      let shown = -1;
      let drawn = false;
      const run = (now: number): void => {
        const share = Math.min(1, (now - start) / 1400);
        if (!drawn) (m.getSource('route') as GeoJSONSource | undefined)?.setData(line(1 - (1 - share) ** 3));
        if (share === 1) drawn = true;
        const next = Math.floor(now / 70) % dashes.length;
        if (drawn && !estimate && next !== shown && m.getLayer('route-flow')) {
          m.setPaintProperty('route-flow', 'line-dasharray', dashes[next]);
          shown = next;
        }
        if (!drawn || !estimate) frame = requestAnimationFrame(run);
      };
      frame = requestAnimationFrame(run);
    };
    if (m.isStyleLoaded()) add();
    else m.once('idle', add);
    const sure = setTimeout(() => { try { add(); } catch { /* Style still loading; idle will handle it. */ } }, 900);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(sure);
      m.off('idle', add);
      if (map.current !== m) return;
      for (const id of ['route-flow', 'route-line', 'route-case', 'traffic']) if (m.getLayer(id)) m.removeLayer(id);
      for (const id of ['route', 'traffic']) if (m.getSource(id)) m.removeSource(id);
    };
  }, [legs, route, ready, traffic]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const markers = [
      ...chargers.map((c) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'pin-charger';
        el.setAttribute('aria-label', `Charging point: ${c.name}`);
        el.innerHTML = BOLT;
        const words = document.createElement('div');
        words.className = 'charger-words';
        const title = document.createElement('b');
        title.textContent = c.name;
        const link = document.createElement('a');
        link.textContent = 'Directions';
        link.href = `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lon}`;
        link.target = '_blank';
        link.rel = 'noreferrer';
        words.append(title, link);
        return new Marker({ element: el }).setLngLat([c.lon, c.lat]).setPopup(new Popup({ offset: 16, closeButton: false, maxWidth: '240px' }).setDOMContent(words)).addTo(m);
      }),
      ...stops.map((s) => {
        const number = order.findIndex((o) => o.id === s.id) + 1;
        const el = document.createElement('button');
        el.type = 'button';
        el.className = `pin${selected === s.id ? ' on' : ''}${wet.has(s.id) ? ' wet' : ''}`;
        el.textContent = String(number);
        el.setAttribute('aria-label', `Stop ${number}: ${s.title}${wet.has(s.id) ? ', at risk of rain' : ''}`);
        el.addEventListener('click', () => select.current(s.id));
        const marker = new Marker({ element: el, anchor: 'center' }).setLngLat([s.lon, s.lat]).addTo(m);
        el.style.zIndex = selected === s.id ? '3' : '2';
        return marker;
      }),
    ];
    return () => markers.forEach((marker) => marker.remove());
  }, [stops, order, selected, wet, chargers, centre.lat, centre.lon, compact]);

  const walker = useRef<Marker | null>(null);
  useEffect(() => {
    const m = map.current;
    if (!m || !traveller) {
      walker.current?.remove();
      walker.current = null;
      return;
    }
    if (!walker.current) {
      const el = document.createElement('span');
      el.className = 'traveller';
      el.setAttribute('aria-hidden', 'true');
      walker.current = new Marker({ element: el }).setLngLat(traveller.at).addTo(m);
      el.style.zIndex = '4';
    }
    walker.current.setLngLat(traveller.at);
  }, [traveller]);

  const focus = useRef<Coord | null>(null);
  const bounds = stops.map((s) => `${s.lon},${s.lat}`).join(';');
  useEffect(() => {
    const m = map.current;
    if (!m || !bounds) return;
    const points = bounds.split(';').map((p) => p.split(',').map(Number) as Coord);
    const xs = points.map((p) => p[0]);
    const ys = points.map((p) => p[1]);
    // Buildings are only mapped in height close up, so 3D goes down to street level instead of tilting the whole city.
    if (tilted && !compact) return void m.easeTo({ center: focus.current ?? points[0] ?? [centre.lon, centre.lat], zoom: 16, pitch: 62, bearing: -28, animate: !calm(), duration: 1400 });
    m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { top: compact ? 48 : 72, bottom: compact ? 48 : 72, left: compact ? 40 : 60, right: 76 }, maxZoom: 14.5, pitch: tilted ? 52 : 0, bearing: tilted ? -18 : 0, animate: !calm(), duration: 900 });
  }, [bounds, tilted, centre.lat, centre.lon, compact]);

  const target = stops.find((s) => s.id === selected);
  const spot = target ? `${target.lon},${target.lat}` : '';
  useEffect(() => {
    focus.current = spot ? (spot.split(',').map(Number) as Coord) : null;
    if (!spot || compact) return;
    const [lon = 0, lat = 0] = spot.split(',').map(Number);
    // Leaves room for the card that opens on the left.
    const offset: [number, number] = (box.current?.clientWidth ?? 0) > 700 ? [130, 0] : [0, 90];
    map.current?.easeTo({ center: [lon, lat], offset, zoom: Math.max(map.current.getZoom(), 14.2), animate: !calm(), duration: 700 });
  }, [spot, compact]);

  return (
    <div className="map-frame">
      <div ref={box} className="map" role="region" aria-label="Map" />
      {tags && ready > 0 && <PinTags map={map} stops={stops} order={order} wet={wet} selected={selected} onSelect={onSelect} />}
      {problem && <p className="map-note" role="status">{problem === 'webgl' ? 'This browser cannot draw the map. The stops are listed below.' : 'The map background is not loading. Your stops and route are still drawn.'}</p>}
    </div>
  );
};

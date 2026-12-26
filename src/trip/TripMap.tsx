import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { Charger, Point, RouteResponse, Stop } from '../../shared/types';

interface Props {
  stops: (Stop & Point)[];
  order: Stop[];
  route?: RouteResponse | undefined;
  centre: Point;
  selected?: string | undefined;
  onSelect: (id: string) => void;
  view?: 'map' | 'satellite';
  traffic?: boolean;
  chargers?: Charger[];
  compact?: boolean;
}
const KEY = import.meta.env.VITE_TOMTOM_MAP_KEY as string | undefined;
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const street = (): L.TileLayer => KEY
  ? L.tileLayer(`https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?tileSize=512&key=${KEY}`, { maxZoom: 20, tileSize: 512, zoomOffset: -1, attribution: '&copy; TomTom' })
  : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM });
const satellite = (): L.TileLayer => L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18, attribution: 'Imagery &copy; Esri' });

export const TripMap = ({ stops, order, route, centre, selected, onSelect, view = 'map', traffic = false, chargers = [], compact = false }: Props) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const [broken, setBroken] = useState(false);
  const select = useRef(onSelect);
  useEffect(() => { select.current = onSelect; }, [onSelect]);

  useEffect(() => {
    if (!box.current) return;
    const m = L.map(box.current, { scrollWheelZoom: !compact, zoomAnimation: !matchMedia('(prefers-reduced-motion: reduce)').matches });
    m.setView([centre.lat, centre.lon], 12);
    m.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    map.current = m;
    const watch = new ResizeObserver(() => m.invalidateSize());
    watch.observe(box.current);
    return () => { watch.disconnect(); m.remove(); map.current = null; };
  }, [centre.lat, centre.lon, compact]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    let failed = 0;
    let fallback: L.TileLayer | undefined;
    const base = view === 'satellite' ? satellite() : street();
    base.on('tileload', () => setBroken(false));
    base.on('tileerror', () => {
      failed += 1;
      if (failed !== 3) return;
      // A bad or restricted TomTom key must not leave a blank map.
      if (KEY && view === 'map') {
        base.remove();
        fallback = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: OSM }).on('tileerror', () => setBroken(true)).addTo(m);
      } else setBroken(true);
    });
    base.addTo(m);
    const flow = traffic && KEY ? L.tileLayer(`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${KEY}`, { maxZoom: 20, opacity: 0.8 }).addTo(m) : undefined;
    return () => { base.remove(); fallback?.remove(); flow?.remove(); };
  }, [view, traffic, centre.lat, centre.lon, compact]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const layer = L.layerGroup().addTo(m);
    route?.legs.forEach((leg) => {
      const slow = route.traffic && leg.delayMinutes >= 5;
      L.polyline(leg.path, { className: 'route-case', weight: 8, interactive: false }).addTo(layer);
      L.polyline(leg.path, { className: slow ? 'route slow' : 'route', weight: 4, interactive: false, ...(route.source === 'estimate' ? { dashArray: '2 9' } : {}) }).addTo(layer);
    });
    for (const c of chargers) L.marker([c.lat, c.lon], { icon: L.divIcon({ className: 'pin-charger', html: '', iconSize: [14, 14] }), title: c.name, alt: `Charging point: ${c.name}` }).bindTooltip(c.name.replace(/[<>&]/g, ' ')).addTo(layer);
    for (const s of stops) {
      const number = order.findIndex((o) => o.id === s.id) + 1;
      L.marker([s.lat, s.lon], { icon: L.divIcon({ className: `pin ${selected === s.id ? 'on' : ''}`, html: String(number), iconSize: [30, 30] }), title: s.title, alt: `Stop ${number}: ${s.title}`, zIndexOffset: selected === s.id ? 1000 : 0 }).on('click', () => select.current(s.id)).addTo(layer);
    }
    return () => { layer.remove(); };
  }, [stops, order, route, selected, chargers, centre.lat, centre.lon, compact]);

  const bounds = stops.map((s) => `${s.lat},${s.lon}`).join(';');
  useEffect(() => {
    if (map.current && bounds) map.current.fitBounds(bounds.split(';').map((p) => p.split(',').map(Number) as [number, number]), { padding: [44, 44], maxZoom: 15, animate: false });
  }, [bounds, centre.lat, centre.lon, compact]);
  return (
    <div className="map-frame">
      <div ref={box} className={`map ${view}`} role="region" aria-label="Map" />
      {broken && <p className="map-note" role="status">The map background is not loading. Your stops and route are still drawn.</p>}
    </div>
  );
};

import { useEffect, useRef, useState } from 'react';
import { hasPoint, kmBetween } from '../../shared/geo';
import type { Destination, Kind, Photo as PhotoData, Point } from '../../shared/types';
import { useQuery } from '../lib/api';
import { FEATURED, SAMPLE_PHOTOS } from '../lib/featured';
import { photoOf } from '../lib/photos';
import { RainOverlay } from '../scene/RainOverlay';
import { KIND_ICON } from './bits';

const useSeen = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current || seen) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) setSeen(true); }, { rootMargin: '240px' });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [seen]);
  return { ref, seen };
};

/** Wikimedia serves any photo at a few fixed widths. */
export const sized = (photo: PhotoData, width: 330 | 960 | 1920): string => (photo.width > width ? photo.url.replace(/\/\d+px-(?=[^/]+$)/, `/${width}px-`) : photo.url);

/** The same spot from above. Used when nobody has published a photo of a place, and labelled so nobody mistakes it for one. */
const fromAbove = ({ lat, lon }: Point, wide: boolean): PhotoData => {
  const [across, width, height] = wide ? [0.036, 1600, 720] : [0.0062, 720, 480];
  const up = ((across * height) / width) * Math.cos((lat * Math.PI) / 180);
  const box = [lon - across / 2, lat - up / 2, lon + across / 2, lat + up / 2].map((n) => n.toFixed(5)).join(',');
  return {
    url: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${box}&bboxSR=4326&imageSR=3857&size=${width},${height}&format=jpg&f=image`,
    width, height, author: 'Seen from above', licence: 'Esri', source: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
  };
};

export interface Subject extends Partial<Point> { name: string; kind?: Kind; wikidata?: string | undefined }

/** Undefined while loading, null when there is nothing to show at all. Asked for only when it comes near the screen. */
export const usePhoto = (subject: Subject, { seen = true, wide = false } = {}): PhotoData | null | undefined => {
  const { name, kind, wikidata, lat, lon } = subject;
  const point = hasPoint(subject) ? { lat: subject.lat, lon: subject.lon } : null;
  const known = !point ? undefined : wide ? FEATURED.find((f) => kmBetween(f, point) < 20)?.photo : kmBetween(point, { lat: 12.3, lon: 76.65 }) < 15 ? SAMPLE_PHOTOS[name] : undefined;
  // A cafe or a hotel is rarely photographed by name, so those go straight to the view from above.
  const ask = seen && point && !known && kind !== 'food' && kind !== 'stay';
  const { data, error } = useQuery(ask ? `photo ${wide} ${name} ${lat?.toFixed(3)},${lon?.toFixed(3)}` : null, () => photoOf({ name, point: point as Point, wikidata, wide }));
  // A slow answer shows the view from above meanwhile, and the photo takes over when it comes.
  const waiting = Boolean(ask && !data && !error);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlow(true), 2500);
    return () => clearTimeout(timer);
  }, [waiting]);
  if (known) return known;
  if (!point) return null;
  if (waiting && !slow) return undefined;
  return seen ? (data?.photo ?? fromAbove(point, wide)) : undefined;
};

/** Every photo carries its author and licence, as Wikimedia's licences ask. */
export const Credit = ({ photo }: { photo: PhotoData }) => <a className="credit" href={photo.source} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{photo.author}, {photo.licence}</a>;
const describe = (name: string, photo: PhotoData): string => (photo.licence === 'Esri' ? `${name}, seen from above` : `${name}, photo by ${photo.author}`);

export const PlacePhoto = ({ subject, credit = true, small = false }: { subject: Subject; credit?: boolean; small?: boolean }) => {
  const { ref, seen } = useSeen();
  const found = usePhoto(subject, { seen });
  const [state, setState] = useState<{ url?: string; now: 'shown' | 'broken' }>({ now: 'shown' });
  // A photo that will not load gives way to the view from above, and that to a plain tile.
  const photo = found && state.url === found.url && state.now === 'broken' && found.licence !== 'Esri' && hasPoint(subject) ? fromAbove(subject, false) : found;
  const now = photo && state.url === photo.url ? state.now : 'loading';
  const Icon = KIND_ICON[subject.kind ?? 'sight'];
  const none = photo === null || (now === 'broken' && photo?.licence === 'Esri');
  return (
    <div ref={ref} className={`photo ${none ? 'none' : now}`}>
      {photo && !none && <img key={photo.url} src={sized(photo, small ? 330 : 960)} width={photo.width} height={photo.height} alt={describe(subject.name, photo)} decoding="async" onLoad={() => setState({ url: photo.url, now: 'shown' })} onError={() => setState({ url: photo.url, now: 'broken' })} />}
      {none && <Icon aria-hidden="true" weight="light" />}
      {photo && !none && now === 'shown' && credit && <Credit photo={photo} />}
    </div>
  );
};

/** The wide picture at the front of a page. Rain falls over it only when `rain` says so. */
export const Cover = ({ place, photo: given, rain = 0, className = '' }: { place: Destination; photo?: PhotoData | undefined; rain?: number; className?: string }) => {
  const asked = usePhoto(place, { wide: true, seen: !given });
  const photo = given ?? asked;
  const [shown, setShown] = useState('');
  return (
    <div className={`cover ${rain > 0 ? 'wet' : ''} ${className}`}>
      {photo && <img key={photo.url} className={shown === photo.url ? 'shown' : ''} src={photo.url} width={photo.width} height={photo.height} alt={describe(place.name, photo)} decoding="async" onLoad={() => setShown(photo.url)} />}
      <RainOverlay strength={rain} />
      {photo && <Credit photo={photo} />}
    </div>
  );
};

const CreditItem = ({ subject }: { subject: Subject }) => {
  const photo = usePhoto(subject);
  return photo && photo.licence !== 'Esri' ? <li>{subject.name}: <a href={photo.source} target="_blank" rel="noreferrer">{photo.author}, {photo.licence}</a></li> : null;
};
/** For places where the photos are too small to carry a caption. */
export const PhotoCredits = ({ subjects }: { subjects: Subject[] }) => (
  <details className="credits"><summary>Photo credits</summary><ul>{subjects.map((s, i) => <CreditItem key={`${s.name}${i}`} subject={s} />)}<li>Views from above: Esri World Imagery</li></ul></details>
);

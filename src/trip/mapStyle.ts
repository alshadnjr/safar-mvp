import type { StyleSpecification } from 'maplibre-gl';

type Hsla = [h: number, s: number, l: number, a: number];

/** Reads the colour formats used by the OpenFreeMap styles. Anything else is left alone. */
export const readColour = (text: string): Hsla | null => {
  const hsl = /^hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text);
  if (hsl) return [Number(hsl[1]), Number(hsl[2]), Number(hsl[3]), hsl[4] === undefined ? 1 : Number(hsl[4])];
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(text);
  const long = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(short ? `#${short.slice(1).map((c) => c + c).join('')}` : text);
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(text);
  const parts = long ? long.slice(1).map((c) => parseInt(c, 16)) : rgb ? rgb.slice(1, 4).map(Number) : null;
  if (!parts) return null;
  const [r = 0, g = 0, b = 0] = parts.map((n) => n / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100, rgb?.[4] === undefined ? 1 : Number(rgb[4])];
};

const recolour = (value: unknown, change: (c: Hsla) => Hsla): unknown => {
  if (Array.isArray(value)) return value.map((v) => recolour(v, change));
  if (typeof value !== 'string') return value;
  const colour = readColour(value);
  if (!colour) return value;
  const [h, s, l, a] = change(colour);
  return `hsla(${h.toFixed(0)},${s.toFixed(0)}%,${l.toFixed(0)}%,${a})`;
};

/** Pulls a base map towards SAFAR's own colours, so the route is the strongest thing on it. */
export const houseStyle = (style: StyleSpecification, theme: 'light' | 'dark'): StyleSpecification => ({
  ...style,
  layers: style.layers.map((layer) => {
    if (!('paint' in layer) || !layer.paint) return layer;
    const change = (key: string) => ([h, s, l, a]: Hsla): Hsla => {
      if (theme === 'light') return [h, s * 0.6, l, a];
      if (key === 'text-color') return [204, 16, Math.max(l, 72), a];
      if (key === 'text-halo-color') return [207, 28, 9, 0.9];
      return [206, 24, l * 0.48, a];
    };
    return { ...layer, paint: Object.fromEntries(Object.entries(layer.paint).map(([key, value]) => [key, key.endsWith('color') ? recolour(value, change(key)) : value])) } as typeof layer;
  }),
});

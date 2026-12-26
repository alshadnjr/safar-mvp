/** Flat shapes in layers: sky, sun, ridges, clouds, rain. No gradients; depth comes from tone. */
export interface SceneInput {
  /** Rain strength 0 to 1 at a horizontal position 0 to 1. */
  rainAt: (x: number) => number;
  /** Cloud cover 0 to 1 at a horizontal position. */
  cloudAt: (x: number) => number;
  /** 0 is deep night, 1 is full day. */
  light: number;
  /** 0 to 1 warmth near sunrise and sunset. */
  glow: number;
  sun: { x: number; y: number } | null;
  moon: boolean;
  thunder: boolean;
  /** Share of the height kept as empty sky at the top, for words. */
  clear?: number;
  dark: boolean;
}

type Rgb = readonly [number, number, number];
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: Rgb, alpha = 1): string => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;

const DAY = { sky: hex('#cfe5e6'), low: hex('#e3efec'), far: hex('#a9ccca'), mid: hex('#6fa8a3'), near: hex('#2f7770'), front: hex('#17504c'), cloud: hex('#ffffff'), rain: hex('#3e5fa8') };
const DIM = { sky: hex('#142430'), low: hex('#1a2f3b'), far: hex('#21404a'), mid: hex('#1d4a4c'), near: hex('#15393b'), front: hex('#0e2628'), cloud: hex('#50636f'), rain: hex('#9db9ef') };
const WET_DAY = hex('#aebdc4');
const WET_DIM = hex('#18222b');
const WARM = hex('#f3c79c');
const WARM_DIM = hex('#4a3a45');
const SUN = hex('#f6b04b');
const STORM_CLOUD = hex('#6d808c');
const STORM_CLOUD_DIM = hex('#34434f');

/** Repeatable noise, so the hills do not change shape between frames or visits. */
const noise = (n: number): number => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};
const LAYERS = [
  { base: 0.56, height: 0.2, step: 0.115, seed: 3, sharp: true },
  { base: 0.68, height: 0.17, step: 0.09, seed: 11, sharp: true },
  { base: 0.8, height: 0.11, step: 0.14, seed: 23, sharp: false },
  { base: 0.91, height: 0.07, step: 0.2, seed: 37, sharp: false },
] as const;

/** Height of a ridge, 0 top to 1 bottom. Also used to stand the stop pins on the hill. */
export const ridgeAt = (layer: 0 | 1 | 2 | 3, x: number): number => {
  const { base, height, step, seed, sharp } = LAYERS[layer];
  const at = x / step;
  const i = Math.floor(at);
  const t = sharp ? at - i : (1 - Math.cos((at - i) * Math.PI)) / 2;
  return base - height * (noise(i + seed) * (1 - t) + noise(i + 1 + seed) * t);
};

export interface Drop { x: number; y: number; speed: number; length: number }
export const makeDrops = (count: number): Drop[] => Array.from({ length: count }, (_, i) => ({ x: noise(i + 0.3), y: noise(i + 0.7), speed: 0.8 + noise(i + 0.9) * 0.6, length: 0.035 + noise(i + 0.1) * 0.03 }));

const cloudShape = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void => {
  ctx.beginPath();
  ctx.arc(x - size * 0.75, y, size * 0.42, Math.PI / 2, Math.PI * 1.5);
  ctx.arc(x - size * 0.3, y - size * 0.34, size * 0.46, Math.PI, Math.PI * 1.85);
  ctx.arc(x + size * 0.32, y - size * 0.24, size * 0.4, Math.PI * 1.25, Math.PI * 1.95);
  ctx.arc(x + size * 0.8, y + size * 0.06, size * 0.36, Math.PI * 1.5, Math.PI / 2);
  ctx.closePath();
  ctx.fill();
};

/** Draws one frame. `time` is in seconds; pass a constant for a still picture. */
export const drawScene = (ctx: CanvasRenderingContext2D, w: number, full: number, time: number, s: SceneInput, drops: Drop[]): void => {
  const light = s.dark ? s.light * 0.12 : s.light;
  const samples = 12;
  let wet = 0;
  for (let i = 0; i < samples; i++) wet += s.rainAt((i + 0.5) / samples) / samples;
  const tone = (key: keyof typeof DAY): Rgb => mix(DIM[key], DAY[key], light);
  const gloom = Math.min(1, wet * 1.3);
  const sky = mix(mix(tone('sky'), mix(WARM_DIM, WARM, light), s.glow * 0.75), mix(WET_DIM, WET_DAY, light), gloom * 0.85);
  const low = mix(mix(tone('low'), mix(WARM_DIM, WARM, light), s.glow), mix(WET_DIM, WET_DAY, light), gloom * 0.6);
  ctx.fillStyle = css(sky);
  ctx.fillRect(0, 0, w, full);
  const top = full * (s.clear ?? 0);
  const h = full - top;
  ctx.save();
  ctx.translate(0, top);
  ctx.fillStyle = css(mix(sky, low, 0.5));
  ctx.fillRect(0, h * 0.26, w, h);
  ctx.fillStyle = css(low);
  ctx.fillRect(0, h * 0.42, w, h);

  if (light < 0.35 && s.moon) {
    ctx.fillStyle = css(hex('#e9eef0'), 0.7 * (1 - gloom));
    for (let i = 0; i < 46; i++) {
      const twinkle = 0.7 + 0.5 * Math.sin(time * 1.2 + i);
      ctx.fillRect(noise(i + 5) * w, noise(i + 9) * h * 0.42, twinkle * 1.8, twinkle * 1.8);
    }
    ctx.fillStyle = css(hex('#e9eef0'), 1 - gloom * 0.85);
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.2, Math.min(w, h) * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.sun) {
    const hidden = Math.min(1, s.cloudAt(s.sun.x) * 0.5 + s.rainAt(s.sun.x));
    const r = Math.min(w, h * 1.6) * 0.055;
    const x = s.sun.x * w;
    const y = s.sun.y * h;
    ctx.fillStyle = css(SUN, 0.18 * (1 - hidden));
    ctx.beginPath();
    ctx.arc(x, y, r * (1.75 + 0.08 * Math.sin(time * 0.9)), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = css(SUN, 1 - hidden * 0.9);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  (['far', 'mid', 'near', 'front'] as const).forEach((key, layer) => {
    ctx.fillStyle = css(mix(tone(key), mix(WET_DIM, WET_DAY, light), gloom * (0.35 - layer * 0.08)));
    ctx.beginPath();
    ctx.moveTo(0, h);
    const step = Math.max(4, w / 260);
    for (let x = 0; x <= w + step; x += step) ctx.lineTo(x, ridgeAt(layer as 0 | 1 | 2 | 3, x / w) * h);
    ctx.lineTo(w, h);
    ctx.fill();
  });

  // Fair weather clouds drift everywhere, sized by cover at that spot. Rain clouds sit over their hours.
  const unit = Math.min(w / 14, h / 5);
  for (let i = 0; i < 6; i++) {
    const x = ((noise(i + 40) + time * (0.003 + noise(i) * 0.003)) % 1.2) - 0.1;
    const cover = s.cloudAt(Math.min(1, Math.max(0, x)));
    if (cover < 0.12) continue;
    ctx.fillStyle = css(tone('cloud'), 0.35 + cover * 0.45);
    cloudShape(ctx, x * w, h * (0.1 + noise(i + 60) * 0.18), unit * (0.45 + cover * 0.45));
  }
  const columns = Math.max(8, Math.round(w / (unit * 0.85)));
  for (let i = 0; i <= columns; i++) {
    const x = i / columns;
    const strength = s.rainAt(x);
    if (strength <= 0.15) continue;
    ctx.fillStyle = css(mix(mix(STORM_CLOUD_DIM, STORM_CLOUD, light), tone('cloud'), (1 - strength) * 0.4 + noise(i) * 0.12), 0.97);
    cloudShape(ctx, x * w + Math.sin(time * 0.5 + i) * 3, h * (0.15 + noise(i + 80) * 0.05), unit * (0.75 + strength * 0.4));
  }

  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, w / 900);
  const wind = 0.012;
  const colour = tone('rain');
  for (const drop of drops) {
    const strength = s.rainAt(drop.x);
    if (strength <= 0.15 || drop.y > 0.25 + strength) continue;
    const fall = (drop.y * 7.3 + time * drop.speed) % 1;
    const y = 0.2 + fall * 0.8;
    const ground = ridgeAt(2, drop.x) + noise(drop.speed) * 0.16;
    if (y < ground) {
      ctx.strokeStyle = css(colour, 0.5 + strength * 0.3);
      ctx.beginPath();
      ctx.moveTo(drop.x * w, y * h);
      ctx.lineTo((drop.x - wind) * w, (y + drop.length) * h);
      ctx.stroke();
    } else if (y < ground + 0.07) {
      const spread = (y - ground) * 90;
      ctx.strokeStyle = css(colour, 0.45);
      ctx.beginPath();
      ctx.ellipse(drop.x * w, ground * h, spread + 1, (spread + 1) * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // One soft bolt every eight seconds. Far below the three flashes a second that can cause seizures.
  if (s.thunder) {
    const beat = time % 8;
    if (beat < 0.5) {
      const alpha = 0.85 * (1 - beat / 0.5);
      const seed = Math.floor(time / 8);
      let x = (0.25 + noise(seed) * 0.5) * w;
      ctx.strokeStyle = css(hex('#fff3d6'), alpha);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, h * 0.2);
      for (let i = 1; i <= 5; i++) {
        x += (noise(seed + i) - 0.5) * w * 0.06;
        ctx.lineTo(x, h * (0.2 + i * 0.09));
      }
      ctx.stroke();
    }
  }
  ctx.restore();
};

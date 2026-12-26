export interface Box { x: number; y: number; w: number; h: number }
interface Pin { id: string; x: number; y: number; first: boolean }

const hits = (a: Box, b: Box): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Finds a side of each pin where its tag fits. Stops at risk of rain choose first.
 * `last` remembers the side used before, so tags do not jump about while the map moves.
 */
export const arrange = (pins: Pin[], size: { w: number; h: number }, view: { w: number; h: number }, taken: Box[], last: Map<string, number> = new Map()): Map<string, Box> => {
  const used: Box[] = [...taken, ...pins.map((p) => ({ x: p.x - 19, y: p.y - 19, w: 38, h: 38 }))];
  const placed = new Map<string, Box>();
  for (const pin of [...pins].sort((a, b) => Number(b.first) - Number(a.first))) {
    const sides: [number, number][] = [[-size.w / 2, -size.h - 26], [26, -size.h / 2], [-size.w - 26, -size.h / 2], [-size.w / 2, 26], [-20, -size.h - 26], [20 - size.w, -size.h - 26], [-20, 26], [20 - size.w, 26]];
    const before = last.get(pin.id) ?? 0;
    for (const side of [before, 0, 1, 2, 3, 4, 5, 6, 7]) {
      const [dx, dy] = sides[side] as [number, number];
      const box = { x: pin.x + dx, y: pin.y + dy, ...size };
      if (box.x < 6 || box.y < 6 || box.x + box.w > view.w - 6 || box.y + box.h > view.h - 6 || used.some((u) => hits(u, box))) continue;
      used.push(box);
      placed.set(pin.id, box);
      last.set(pin.id, side);
      break;
    }
  }
  return placed;
};

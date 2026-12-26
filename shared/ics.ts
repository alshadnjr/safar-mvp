import { endOf, toMinutes } from './time.js';
import type { Trip } from './types.js';

const escape = (text: string): string => text.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const stamp = (date: string, minutes: number): string => {
  const at = new Date(Date.parse(`${date}T00:00:00Z`) + minutes * 60_000).toISOString();
  return at.slice(0, 19).replace(/[-:]/g, '');
};
/** Lines longer than 75 bytes must be folded (RFC 5545). */
const fold = (line: string): string => {
  const encoder = new TextEncoder();
  let out = '';
  let width = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (width + size > 74) {
      out += '\r\n ';
      width = 1;
    }
    out += char;
    width += size;
  }
  return out;
};

/** Floating times: 09:00 stays 09:00 wherever the phone is. */
export const toIcs = (trip: Trip, now = new Date()): string => {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SAFAR//Trip//EN'];
  for (const day of trip.days) {
    for (const stop of day.stops) {
      lines.push('BEGIN:VEVENT', `UID:${trip.id}-${stop.id}@safar`, `DTSTAMP:${now.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`,
        `DTSTART:${stamp(day.date, toMinutes(stop.start))}`, `DTEND:${stamp(day.date, endOf(stop))}`, `SUMMARY:${escape(stop.title)}`);
      if (stop.address) lines.push(`LOCATION:${escape(stop.address)}`);
      if (stop.note) lines.push(`DESCRIPTION:${escape(stop.note)}`);
      lines.push('END:VEVENT');
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
};

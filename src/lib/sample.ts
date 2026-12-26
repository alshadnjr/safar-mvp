import { addDays, localToday } from '../../shared/time';
import type { Day, Place, Stop, Trip } from '../../shared/types';

const stop = (id: string, title: string, start: string, minutes: number, kind: Stop['kind'], setting: Stop['setting'], cost: number, lat: number, lon: number, note = ''): Stop => ({ id, title, start, minutes, kind, setting, cost, spent: null, lat, lon, note });

const DAYS: Stop[][] = [
  [
    stop('s1', 'Mysore Palace', '09:30', 120, 'sight', 'mixed', 600, 12.3052, 76.6552, 'Leave time for the Durbar Hall.'),
    stop('s2', 'Railway Museum', '11:45', 75, 'sight', 'indoor', 300, 12.3163, 76.6438),
    stop('s3', 'Lunch near Devaraja Market', '13:15', 60, 'food', 'indoor', 900, 12.3107, 76.6521),
    stop('s4', 'Karanji Lake', '15:00', 75, 'sight', 'outdoor', 300, 12.3025, 76.6735, 'Aviary and a short boat ride.'),
    stop('s5', 'Jaganmohan Palace gallery', '17:00', 75, 'sight', 'indoor', 450, 12.3069, 76.6498),
  ],
  [
    stop('s6', 'Chamundi Hill', '08:00', 120, 'sight', 'outdoor', 400, 12.2725, 76.6706, 'Walk down past the Nandi statue.'),
    stop('s7', 'Mysuru Zoo', '10:45', 135, 'sight', 'outdoor', 450, 12.3024, 76.6639),
    stop('s8', 'Lunch in Nazarbad', '13:30', 60, 'food', 'indoor', 900, 12.306, 76.666),
    stop('s9', "St. Philomena's Cathedral", '15:30', 60, 'sight', 'mixed', 0, 12.321, 76.6583),
    stop('s10', 'Devaraja Market', '17:00', 75, 'shop', 'mixed', 800, 12.3107, 76.6521, 'Flowers, spices and sandalwood.'),
  ],
];

export const sampleDays = (from = localToday()): Day[] => DAYS.map((stops, i) => ({ date: addDays(from, i), stops: stops.map((s) => ({ ...s })) }));

export const sampleTrip = (): Trip => {
  const now = new Date().toISOString();
  return {
    version: 2, id: 'sample', source: 'sample', destination: { name: 'Mysuru', region: 'Karnataka, India', lat: 12.2979, lon: 76.6393 },
    days: sampleDays(addDays(localToday(), 1)), people: 3, pace: 'steady', interests: ['history', 'nature', 'food'], budget: 12000, createdAt: now, updatedAt: now,
  };
};

/** Indoor places used by the landing demo, so it works with no network. */
export const samplePlaces: Place[] = [
  { id: 'd1', name: 'Regional Museum of Natural History', category: 'Museum', kind: 'sight', setting: 'indoor', interests: ['nature'], lat: 12.2985, lon: 76.6745, weight: 5 },
];

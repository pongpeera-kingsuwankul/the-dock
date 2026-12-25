// Places to fish. The goal of the game is to complete the fish book; new places unlock as you fill it in.
import { FISH } from './fish.js';

export const SCENES = [
  { id: 'lake', name: 'The Lake', icon: '🏞️', built: true, blurb: 'Calm water, reeds and fireflies.' },
  { id: 'beach', name: 'The Beach', icon: '🏖️', built: true, blurb: 'A pier over the sea: gulls, waves and things with tentacles.' },
  { id: 'river', name: 'Mountain River', icon: '🏔️', built: true, need: 10, blurb: 'A jetty on fast water, under snowy peaks and a waterfall.' },
  { id: 'marsh', name: 'Misty Marsh', icon: '🌲', built: true, need: 25, blurb: 'Fog, willows, glowing water and odd swamp creatures.' },
  { id: 'cove', name: 'Secret Cove', icon: '🌊', built: false, legends: true, blurb: 'Only the rarest fish swim here.' },
];

export const sceneFish = (id) => FISH.filter((f) => (f.scene || 'lake') === id);
export const foundCount = (book) => FISH.filter((f) => book[f.id]).length;
const legendsDone = (book) => SCENES.filter((s) => s.built).some((s) => { const L = sceneFish(s.id).filter((f) => f.r === 4); return L.length && L.every((f) => book[f.id]); });

export function isOpen(s, book) {
  if (s.legends) return legendsDone(book);
  return foundCount(book) >= (s.need || 0);
}
export function unlockHint(s, book) {
  if (s.legends) return 'Catch every legendary fish of one place to discover this';
  return `Catch ${s.need} different fish to discover this (${Math.min(foundCount(book), s.need)}/${s.need})`;
}

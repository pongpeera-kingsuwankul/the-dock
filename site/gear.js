// Coins, gear and bait. Shared by the big screen and the phone.
export const RODS = [
  { id: 'bamboo', name: 'Bamboo Rod', price: 0, zone: 0, tens: 0, window: 0, desc: 'Trusty and a bit wobbly.' },
  { id: 'glass', name: 'Fiberglass Rod', price: 150, zone: 0.12, tens: 0.15, window: 0.15, desc: 'Bigger green zone, calmer line.' },
  { id: 'carbon', name: 'Carbon Rod', price: 600, zone: 0.25, tens: 0.3, window: 0.3, desc: 'Light and forgiving.' },
  { id: 'willow', name: 'Old Willow Rod', price: 2000, zone: 0.4, tens: 0.45, window: 0.45, desc: 'Hums softly when a big one is near.' },
];
export const REELS = [
  { id: 'basic', name: 'Basic Reel', price: 0, speed: 0, desc: 'Click, click, click.' },
  { id: 'smooth', name: 'Smooth Reel', price: 200, speed: 0.2, desc: 'Reels in 20% faster.' },
  { id: 'swift', name: 'Swift Reel', price: 800, speed: 0.4, desc: 'Reels in 40% faster.' },
  { id: 'master', name: 'Master Reel', price: 2500, speed: 0.65, desc: 'Reels in 65% faster.' },
];
// Bait is used up one per cast; worms are free and endless.
export const BAITS = [
  { id: 'worm', name: 'Worms', price: 0, pack: 0, rare: 1, wait: 1, desc: 'Free and endless.' },
  { id: 'glow', name: 'Glow Worms', price: 60, pack: 10, rare: 1.6, wait: 0.7, desc: 'Faster bites, rarer fish. 10 casts.' },
  { id: 'gold', name: 'Golden Lure', price: 220, pack: 5, rare: 3, wait: 0.55, desc: 'Rare fish love it. 5 casts.' },
];
const BASE = [2, 10, 35, 120, 400]; // by rarity: junk, common, uncommon, rare, legendary
export function sellValue(fish, size) {
  const u = (size - fish.size[0]) / Math.max(1, fish.size[1] - fish.size[0]);
  return Math.round((fish.value || BASE[fish.r]) * (0.7 + 0.6 * Math.max(0, Math.min(1, u))));
}
export function newProfile(name) {
  return { name, coins: 0, book: {}, creel: [], rod: 'bamboo', reel: 'basic', owned: ['bamboo', 'basic'], bait: { glow: 0, gold: 0 }, baitSel: 'worm', total: 0, share: true, scene: 'lake', discovered: [] };
}

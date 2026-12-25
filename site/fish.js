// Fish catalogue + pixel sprites.
// where: shore (cast short), deep (cast far), any. times: morning/day/evening/night.
// weather: clear, cloudy, rain, fog (snow counts as rain). seasons: spring/summer/autumn/winter.
const ALL_T = ['morning', 'day', 'evening', 'night'];
const ALL_W = ['clear', 'cloudy', 'rain', 'fog'];
const ALL_S = ['spring', 'summer', 'autumn', 'winter'];

export const RARITY = ['Junk', 'Common', 'Uncommon', 'Rare', 'Legendary'];
export const RARITY_COL = ['#9a9a9a', '#e8e2cf', '#7fd49a', '#7fb6ff', '#ffcf5a'];

export const FISH = [
  { id: 'bluegill', name: 'Bluegill', r: 1, size: [12, 25], where: 'any', t: ['morning', 'day', 'evening'], w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.15, shape: 'round', col: ['#4f7fa8', '#e6c25a', '#2d4d6e', '#2a3f73'], desc: 'A friendly little panfish. Always happy to see you.' },
  { id: 'perch', name: 'Yellow Perch', r: 1, size: [15, 35], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.22, shape: 'long', col: ['#c9b44a', '#efe6b0', '#d0652e', '#4d5a2a'], stripes: true, desc: 'Striped and stubborn. Loves the reeds.' },
  { id: 'carp', name: 'Common Carp', r: 1, size: [30, 80], where: 'any', t: ALL_T, w: ['cloudy', 'rain', 'fog', 'clear'], s: ['spring', 'summer', 'autumn'], beh: 'sinker', diff: 0.3, shape: 'round', col: ['#9c7a3c', '#d8c58c', '#7a5a2a', '#5c4320'], desc: 'Heavy, slow and very patient.' },
  { id: 'minnow', name: 'Minnow', r: 1, size: [4, 9], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.1, shape: 'long', col: ['#a9b8b0', '#e6efe9', '#7f9088', '#56645e'], desc: 'Tiny! Maybe it was a bait thief.' },
  { id: 'sunfish', name: 'Pumpkinseed', r: 1, size: [10, 22], where: 'shore', t: ['day', 'evening'], w: ['clear', 'cloudy'], s: ['spring', 'summer'], beh: 'calm', diff: 0.18, shape: 'round', col: ['#5aa57a', '#f09a3a', '#2f6e4c', '#d84a3a'], desc: 'Shines like a sunset. Only out in warm months.' },
  { id: 'trout', name: 'Rainbow Trout', r: 2, size: [25, 60], where: 'any', t: ['morning', 'day'], w: ['clear', 'cloudy'], s: ['spring', 'summer', 'autumn'], beh: 'mixed', diff: 0.45, shape: 'long', col: ['#7f9fa0', '#f2d9d0', '#5a7778', '#e0708a'], band: true, desc: 'A pink stripe from nose to tail. Best in the morning.' },
  { id: 'bass', name: 'Largemouth Bass', r: 2, size: [25, 60], where: 'shore', t: ['morning', 'evening'], w: ALL_W, s: ['spring', 'summer', 'autumn'], beh: 'dart', diff: 0.48, shape: 'long', col: ['#5e7a3a', '#dfe3b8', '#3e5426', '#2a3a1c'], desc: 'Bites hard at dawn and dusk.' },
  { id: 'catfish', name: 'Channel Catfish', r: 2, size: [35, 90], where: 'deep', t: ['evening', 'night'], w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.5, shape: 'cat', col: ['#6c6a72', '#cfcac0', '#4a4850', '#2c2b30'], desc: 'Whiskers and opinions. Loves the dark and the rain.' },
  { id: 'pike', name: 'Northern Pike', r: 2, size: [45, 110], where: 'deep', t: ['morning', 'day', 'evening'], w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.58, shape: 'long', col: ['#5f7b4e', '#e3e0b4', '#3f5532', '#d9d57a'], spots: true, desc: 'All teeth and sudden decisions.' },
  { id: 'eel', name: 'Rain Eel', r: 3, size: [50, 120], where: 'any', t: ALL_T, w: ['rain'], s: ALL_S, beh: 'mixed', diff: 0.66, shape: 'eel', col: ['#3e4a5a', '#8fa3b5', '#2a3340', '#9fd2ff'], desc: 'Only comes up when it rains. Wriggly beyond belief.' },
  { id: 'char', name: 'Ice Char', r: 3, size: [30, 70], where: 'deep', t: ALL_T, w: ALL_W, s: ['winter'], beh: 'mixed', diff: 0.62, shape: 'long', col: ['#9cc6d6', '#f4f8fa', '#6c9fb4', '#f07a5a'], spots: true, desc: 'A cold-water beauty, only in winter.' },
  { id: 'ghost', name: 'Ghost Pike', r: 3, size: [60, 130], where: 'deep', t: ['night', 'morning'], w: ['fog'], s: ALL_S, beh: 'dart', diff: 0.72, shape: 'long', col: ['#cfd8de', '#f6f8f8', '#9fb0ba', '#8fe0d0'], desc: 'Pale as mist. Some say it is mist.' },
  { id: 'moon', name: 'Moonfish', r: 3, size: [20, 45], where: 'deep', t: ['night'], w: ['clear'], s: ALL_S, beh: 'floater', diff: 0.68, shape: 'flat', col: ['#c9c3e8', '#f3f0ff', '#8f86c4', '#fff3a8'], desc: 'Rises to look at the moon on clear nights.' },
  { id: 'sturgeon', name: 'Old Sturgeon', r: 4, size: [120, 250], where: 'deep', t: ['night', 'evening'], w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.82, shape: 'long', col: ['#6f6a5a', '#c9c1a6', '#4f4a3e', '#3a362c'], plates: true, desc: 'Older than the dock. Older than the lake, maybe.' },
  { id: 'koi', name: 'Golden Koi', r: 4, size: [40, 90], where: 'bubbles', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.85, shape: 'round', col: ['#f2a93a', '#fff0c8', '#e07a2a', '#ffffff'], desc: 'Only found where the bubbles rise. Lucky!' },
  { id: 'boot', name: 'Soggy Boot', r: 0, size: [26, 30], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'boot', col: ['#5a4030', '#7a5a40', '#3a2a20', '#b0a070'], desc: 'Not a fish. Still counts, emotionally.' },
  { id: 'can', name: 'Tin Can', r: 0, size: [11, 12], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'can', col: ['#9aa4aa', '#d0d8dc', '#c0443a', '#5a6268'], desc: 'Someone has been littering. You tidied up!' },
  // ---- The Beach ----
  { id: 'sardine', scene: 'beach', name: 'Sardine', r: 1, size: [10, 20], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.15, shape: 'long', col: ['#6f8fb0', '#dfe8ef', '#4f6f90', '#2f4f70'], desc: 'Travels in crowds. This one got lost.' },
  { id: 'seabass', scene: 'beach', name: 'Sea Bass', r: 1, size: [25, 60], where: 'any', t: ['morning', 'day', 'evening'], w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.28, shape: 'long', col: ['#8a96a0', '#e6e9ea', '#5f6a74', '#3a444c'], desc: 'Silver, sturdy, and a little smug.' },
  { id: 'flounder', scene: 'beach', name: 'Flounder', r: 1, size: [20, 45], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.22, shape: 'flat', col: ['#a08a62', '#e8dcc0', '#7a6644', '#5a4a30'], spots: true, desc: 'Both eyes on one side. Hides in the sand.' },
  { id: 'mackerel', scene: 'beach', name: 'Mackerel', r: 1, size: [20, 40], where: 'any', t: ['morning', 'day'], w: ['clear', 'cloudy'], s: ALL_S, beh: 'dart', diff: 0.3, shape: 'long', col: ['#3f7a8a', '#e8f0ee', '#2a5a68', '#1d3f4a'], stripes: true, desc: 'Fast, stripy, always in a hurry.' },
  { id: 'snapper', scene: 'beach', name: 'Red Snapper', r: 2, size: [30, 80], where: 'deep', t: ['morning', 'day'], w: ['clear', 'cloudy', 'rain'], s: ALL_S, beh: 'mixed', diff: 0.45, shape: 'round', col: ['#d8584a', '#f6c8b8', '#a83a30', '#7a2a22'], desc: 'Bright red and very proud of it.' },
  { id: 'puffer', scene: 'beach', name: 'Pufferfish', r: 2, size: [15, 35], where: 'shore', t: ['day'], w: ['clear'], s: ['spring', 'summer'], beh: 'floater', diff: 0.45, shape: 'round', col: ['#d8c27a', '#f6efd2', '#a89048', '#6a5a2a'], spots: true, desc: 'Puffs up when nervous. Please do not squeeze.' },
  { id: 'crab', scene: 'beach', name: 'Shore Crab', r: 2, size: [10, 25], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.4, shape: 'crab', col: ['#d8603a', '#f0a070', '#a8402a', '#1a1020'], desc: 'Walks sideways, pinches forwards.' },
  { id: 'squid', scene: 'beach', name: 'Squid', r: 2, size: [25, 60], where: 'deep', t: ['evening', 'night'], w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.5, shape: 'long', col: ['#e8d2dc', '#f8eef2', '#c8a0b4', '#a87890'], desc: 'Comes up at night to look at your lantern.' },
  { id: 'tuna', scene: 'beach', name: 'Bluefin Tuna', r: 2, size: [60, 150], where: 'deep', t: ['morning', 'day'], w: ['clear', 'cloudy'], s: ['spring', 'summer', 'autumn'], beh: 'mixed', diff: 0.6, shape: 'long', col: ['#3a5a8a', '#dfe6ee', '#253f66', '#e8c84a'], desc: 'Pure muscle. Your arms will remember this.' },
  { id: 'octopus', scene: 'beach', name: 'Octopus', r: 3, size: [40, 110], where: 'any', t: ['evening', 'night', 'morning'], w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.7, shape: 'octo', col: ['#b8506a', '#e88aa0', '#8a3a50', '#ffffff'], desc: 'Eight arms, three hearts, zero interest in being caught.' },
  { id: 'jelly', scene: 'beach', name: 'Moon Jelly', r: 3, size: [15, 40], where: 'any', t: ['night'], w: ['clear', 'fog'], s: ALL_S, beh: 'floater', diff: 0.6, shape: 'jelly', col: ['#b8a8f0', '#e8e0ff', '#8a78d0', '#f0d0ff'], desc: 'Drifts up on calm nights and glows a little.' },
  { id: 'swordfish', scene: 'beach', name: 'Swordfish', r: 3, size: [120, 300], where: 'deep', t: ['day'], w: ['clear'], s: ['summer'], beh: 'dart', diff: 0.78, shape: 'long', col: ['#4a6a9a', '#e0e8f0', '#2f4a72', '#1d2f4a'], desc: 'A summer legend of the open sea.' },
  { id: 'turtle', scene: 'beach', name: 'Sea Turtle', r: 4, size: [50, 120], where: 'bubbles', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.8, shape: 'turtle', col: ['#5a8a4a', '#c8d89a', '#3a6a32', '#a8c070'], desc: 'Found only where the bubbles rise. You let it go after a photo.' },
  { id: 'giantsquid', scene: 'beach', name: 'Giant Squid', r: 4, size: [300, 900], where: 'deep', t: ['night'], w: ['fog', 'rain'], s: ALL_S, beh: 'sinker', diff: 0.9, shape: 'octo', col: ['#a83a3a', '#e8a0a0', '#7a2828', '#f0d0d0'], desc: 'Sailors talk about it. Now you do too.' },
  { id: 'bottle', scene: 'beach', name: 'Message in a Bottle', r: 0, value: 60, size: [25, 30], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'bottle', col: ['#7ab8a0', '#cfe8dc', '#5a8a78', '#f0e6c8'], desc: 'The note says: "Whoever finds this, have a lovely day." Worth a few coins.' },
  { id: 'seaweed', scene: 'beach', name: 'Seaweed', r: 0, size: [30, 80], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'weed', col: ['#4f8a3a', '#7ab05a', '#2f5a22', '#9ad07a'], desc: 'Slimy. Strangely beautiful.' },
  // ---- Mountain River ----
  { id: 'brooktrout', scene: 'river', name: 'Brook Trout', r: 1, size: [15, 35], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.22, shape: 'long', col: ['#5a6a4a', '#f0d8b0', '#3f4f34', '#e07050'], spots: true, desc: 'Speckled like a forest floor.' },
  { id: 'grayling', scene: 'river', name: 'Grayling', r: 1, size: [20, 40], where: 'any', t: ['morning', 'day', 'evening'], w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.2, shape: 'long', col: ['#8a8fa0', '#e4e6ee', '#6a5a8a', '#3a3a4a'], desc: 'A sail-like fin and a faint smell of thyme.' },
  { id: 'chub', scene: 'river', name: 'Chub', r: 1, size: [20, 50], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.18, shape: 'round', col: ['#7a7a5a', '#e8e0c8', '#b05a3a', '#4a4a34'], desc: 'Eats anything. Absolutely anything.' },
  { id: 'loach', scene: 'river', name: 'Stone Loach', r: 1, size: [6, 12], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.15, shape: 'eel', col: ['#8a7a5a', '#d8ccb0', '#5a4a34', '#3a2e20'], desc: 'Lives under pebbles and has whiskers.' },
  { id: 'salmon', scene: 'river', name: 'Atlantic Salmon', r: 2, size: [50, 110], where: 'deep', t: ['morning', 'evening'], w: ALL_W, s: ['spring', 'autumn', 'winter'], beh: 'dart', diff: 0.55, shape: 'long', col: ['#7a8aa0', '#eef0f4', '#4f5f78', '#2f3f58'], desc: 'Swims home upstream, leaping all the way.' },
  { id: 'browntrout', scene: 'river', name: 'Brown Trout', r: 2, size: [25, 70], where: 'any', t: ['morning', 'evening', 'night'], w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.48, shape: 'long', col: ['#9a7a4a', '#f0e0b0', '#6a5030', '#c84a3a'], spots: true, desc: 'Wise and wary. Feeds in the half-light.' },
  { id: 'barbel', scene: 'river', name: 'Barbel', r: 2, size: [30, 80], where: 'deep', t: ['evening', 'night'], w: ['cloudy', 'rain', 'fog'], s: ALL_S, beh: 'sinker', diff: 0.5, shape: 'cat', col: ['#8a7a52', '#e8dcb8', '#c06a3a', '#4a3e28'], desc: 'Hugs the riverbed and pulls like a tractor.' },
  { id: 'lamprey', scene: 'river', name: 'River Lamprey', r: 2, size: [30, 50], where: 'any', t: ['night'], w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.45, shape: 'eel', col: ['#5a5a62', '#a8a8b0', '#3a3a42', '#c8c8d0'], desc: 'Older than the dinosaurs. Kind of rude.' },
  { id: 'steelhead', scene: 'river', name: 'Steelhead', r: 3, size: [50, 100], where: 'deep', t: ALL_T, w: ['rain'], s: ['winter', 'spring'], beh: 'dart', diff: 0.7, shape: 'long', col: ['#8a9aa8', '#f2f4f6', '#5a6a7a', '#e06a8a'], band: true, desc: 'A sea-run rainbow, back home in the rain.' },
  { id: 'goldtrout', scene: 'river', name: 'Golden Trout', r: 3, size: [20, 45], where: 'shore', t: ['morning'], w: ['clear'], s: ['spring', 'summer'], beh: 'mixed', diff: 0.66, shape: 'long', col: ['#e0b040', '#f8e8a0', '#c86a30', '#d84a3a'], band: true, desc: 'Glows like the first sunlight on the water.' },
  { id: 'kingfish', scene: 'river', name: 'Ghost Grayling', r: 3, size: [30, 55], where: 'any', t: ['night', 'morning'], w: ['fog'], s: ALL_S, beh: 'floater', diff: 0.68, shape: 'long', col: ['#d8dce8', '#f8f8fc', '#a8b0c8', '#b8f0e8'], desc: 'Seen only through river fog. Then gone.' },
  { id: 'huchen', scene: 'river', name: 'Ancient Huchen', r: 4, size: [100, 180], where: 'deep', t: ['evening', 'night'], w: ALL_W, s: ['autumn', 'winter'], beh: 'sinker', diff: 0.88, shape: 'long', col: ['#a86a5a', '#f0d8c8', '#7a4a3e', '#5a3428'], spots: true, desc: 'The river wolf. Grandparents tell stories about this one.' },
  { id: 'goldsalmon', scene: 'river', name: 'Golden Salmon', r: 4, size: [70, 120], where: 'bubbles', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.85, shape: 'long', col: ['#f0c040', '#fff4c0', '#e08a2a', '#ffffff'], band: true, desc: 'Leaps where the bubbles rise. Pure gold.' },
  { id: 'driftwood', scene: 'river', name: 'Driftwood', r: 0, size: [40, 90], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'log', col: ['#9a8468', '#c8b494', '#6a5a46', '#e0d0b0'], desc: 'Smooth as a pebble. Would look nice on a shelf.' },
  // ---- Misty Marsh ----
  { id: 'swampperch', scene: 'marsh', name: 'Swamp Perch', r: 1, size: [12, 28], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.2, shape: 'round', col: ['#6a7a44', '#d8d8a0', '#4a5a2e', '#3a4422'], stripes: true, desc: 'Greenish, grumpy, everywhere.' },
  { id: 'mudminnow', scene: 'marsh', name: 'Mudminnow', r: 1, size: [5, 12], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.14, shape: 'long', col: ['#6a5a3e', '#c8b88e', '#4a3e2a', '#2e2618'], desc: 'Can breathe air. Show-off.' },
  { id: 'bullhead', scene: 'marsh', name: 'Bullhead', r: 1, size: [15, 35], where: 'any', t: ['evening', 'night'], w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.24, shape: 'cat', col: ['#4a4a3a', '#b8b49a', '#32322a', '#1e1e18'], desc: 'A small catfish with a big attitude.' },
  { id: 'bullfrog', scene: 'marsh', name: 'Bullfrog', r: 1, size: [10, 20], where: 'shore', t: ['evening', 'night', 'morning'], w: ALL_W, s: ['spring', 'summer', 'autumn'], beh: 'floater', diff: 0.22, shape: 'frog', col: ['#5a8a3a', '#e0e0a8', '#3e6a28', '#ffffff'], desc: 'It was already croaking when you arrived.' },
  { id: 'gar', scene: 'marsh', name: 'Longnose Gar', r: 2, size: [50, 120], where: 'any', t: ['day', 'evening'], w: ALL_W, s: ALL_S, beh: 'dart', diff: 0.5, shape: 'eel', col: ['#7a7a52', '#e0dcb0', '#5a5a3a', '#3a3a24'], spots: true, desc: 'A living fossil with a needle nose.' },
  { id: 'snakehead', scene: 'marsh', name: 'Snakehead', r: 2, size: [30, 80], where: 'deep', t: ALL_T, w: ['cloudy', 'rain', 'fog'], s: ALL_S, beh: 'mixed', diff: 0.55, shape: 'long', col: ['#5a5a42', '#c8c4a0', '#3a3a2a', '#a89a5a'], spots: true, desc: 'Patterned like a python. Fights like one too.' },
  { id: 'mudeel', scene: 'marsh', name: 'Mud Eel', r: 2, size: [40, 90], where: 'shore', t: ['night'], w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.48, shape: 'eel', col: ['#4a3e2a', '#9a8a6a', '#32281a', '#6a5a3e'], desc: 'Slips out of your hands three times.' },
  { id: 'axolotl', scene: 'marsh', name: 'Axolotl', r: 3, size: [15, 30], where: 'shore', t: ['night', 'morning'], w: ['fog', 'rain', 'cloudy'], s: ALL_S, beh: 'floater', diff: 0.6, shape: 'axolotl', col: ['#f0a8b8', '#f8d8e0', '#d88098', '#e05a7a'], desc: 'Smiles at you. You smile back.' },
  { id: 'glowfin', scene: 'marsh', name: 'Glowfin', r: 3, size: [15, 35], where: 'any', t: ['night'], w: ['clear', 'cloudy'], s: ALL_S, beh: 'mixed', diff: 0.62, shape: 'long', col: ['#2a5a5a', '#9ff0e0', '#5ff0d0', '#c8fff4'], band: true, desc: 'Its fins light up the dark water like little lamps.' },
  { id: 'wisp', scene: 'marsh', name: "Will-o'-Fish", r: 3, size: [20, 40], where: 'deep', t: ['night'], w: ['fog'], s: ALL_S, beh: 'floater', diff: 0.72, shape: 'round', col: ['#c8f0d8', '#f4fff8', '#8ae0b0', '#e8ffa8'], desc: 'Leads lost anglers home. Or deeper into the fog.' },
  { id: 'oldcatfish', scene: 'marsh', name: 'Old Whiskers', r: 4, size: [120, 220], where: 'deep', t: ['night'], w: ALL_W, s: ALL_S, beh: 'sinker', diff: 0.88, shape: 'cat', col: ['#5a5a4a', '#c8c4a8', '#3a3a30', '#e8e4c8'], desc: 'The marsh grandfather. His whiskers touch both banks.' },
  { id: 'lanterneel', scene: 'marsh', name: 'Lantern Eel', r: 4, size: [60, 130], where: 'bubbles', t: ['evening', 'night'], w: ALL_W, s: ALL_S, beh: 'mixed', diff: 0.85, shape: 'eel', col: ['#2a3a5a', '#9fd8ff', '#ffe27a', '#fff4b0'], band: true, desc: 'Glows gold under the bubbles at dusk.' },
  { id: 'roots', scene: 'marsh', name: 'Tangled Roots', r: 0, size: [30, 70], where: 'shore', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'weed', col: ['#6a5a3e', '#8a7a5a', '#4a3e2a', '#a89a6a'], desc: 'Snagged. It happens to the best of us.' },
  { id: 'oldlantern', scene: 'marsh', name: 'Old Lantern', r: 0, value: 45, size: [20, 25], where: 'any', t: ALL_T, w: ALL_W, s: ALL_S, beh: 'calm', diff: 0.05, shape: 'lantern', col: ['#5a4a3a', '#8a7a62', '#3a3028', '#ffd27a'], desc: "Someone's lost lantern. Still has a little oil in it." },
];

const W_RARITY = [6, 60, 26, 9, 2.5];

export function timeOfDay(hour) {
  if (hour >= 5 && hour < 9) return 'morning';
  if (hour >= 9 && hour < 17) return 'day';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function available(fish, ctx) {
  const w = ctx.weather === 'snow' ? 'rain' : ctx.weather;
  return (fish.scene || 'lake') === (ctx.scene || 'lake') && fish.t.includes(ctx.tod) && fish.w.includes(w) && fish.s.includes(ctx.season);
}

// ctx: {tod, weather, season, spot: 'shore'|'deep', bubbles: bool, luck: 0..1}
export function pickFish(ctx) {
  const opts = [];
  for (const f of FISH) {
    if (!available(f, ctx)) continue; // (also filters by scene)
    if (f.where === 'bubbles' && !ctx.bubbles) continue;
    let wt = W_RARITY[f.r];
    if (f.where === 'shore' && ctx.spot !== 'shore') wt *= 0.25;
    if (f.where === 'deep' && ctx.spot !== 'deep') wt *= 0.15;
    if (ctx.bubbles && f.r >= 3) wt *= 4;
    if (ctx.bubbles && f.r === 0) wt *= 0.2;
    if (f.r >= 2) wt *= (1 + (ctx.luck || 0) * 0.4) * (ctx.rare || 1); // nice flicks + better bait: rarer fish
    if (f.r === 0) wt /= ctx.rare || 1;
    opts.push([f, wt]);
  }
  let sum = opts.reduce((a, b) => a + b[1], 0), x = Math.random() * sum;
  for (const [f, wt] of opts) { x -= wt; if (x <= 0) return f; }
  return opts[0][0];
}

export function rollSize(f) {
  const u = (Math.random() + Math.random() + Math.random()) / 3; // bell-ish
  return Math.round(f.size[0] + (f.size[1] - f.size[0]) * u);
}

// Draws a fish (or junk) as crisp pixel art into a small canvas and returns it.
export function fishSprite(f, W = 32, H = 16) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const [body, belly, fin, acc] = f.col;
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  const OUT = '#1a1020';
  const cells = new Map();
  const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) cells.set(x + ',' + y, col); };

  const box = (x0, y0, x1, y1, col) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, col); };
  const disc = (cx, cy, rx, ry, colFn) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) set(x, y, colFn(x, y)); };
  if (f.shape === 'crab') {
    disc(16, 9, 6.5, 3.2, (x, y) => (y > 10 ? belly : body));
    for (const lx of [10, 12, 20, 22]) { set(lx, 12, fin); set(lx + (lx < 16 ? -1 : 1), 13, fin); }
    box(6, 5, 8, 6, body); set(5, 4, body); set(8, 4, body); set(9, 7, body);
    box(24, 5, 26, 6, body); set(27, 4, body); set(24, 4, body); set(23, 7, body);
    set(14, 5, fin); set(18, 5, fin); set(14, 4, '#ffffff'); set(18, 4, '#ffffff');
  } else if (f.shape === 'octo') {
    disc(16, 5.5, 5, 4.5, (x, y) => (y > 7 ? belly : body));
    for (let k = 0; k < 6; k++) { const bx = 11 + k * 2; for (let y = 9; y <= 14; y++) set(bx + Math.round(Math.sin(y * 0.9 + k) * 0.8), y, k % 2 ? fin : body); }
    set(14, 5, '#ffffff'); set(18, 5, '#ffffff'); set(14, 6, OUT); set(18, 6, OUT);
  } else if (f.shape === 'jelly') {
    disc(16, 6, 6.5, 4.5, (x, y) => (y < 4 ? acc : y < 7 ? body : belly));
    for (let y = 2; y < 8; y++) if (y >= 6) for (let x = 9; x <= 23; x++) cells.delete(x + ',' + (y + 4));
    for (const tx of [12, 15, 18, 21]) for (let y = 10; y <= 15; y += 1) if ((y + tx) % 3) set(tx + Math.round(Math.sin(y + tx) * 0.7), y, fin);
  } else if (f.shape === 'turtle') {
    disc(16, 8, 7.5, 4, (x, y) => ((x + y) % 4 === 0 ? acc : body));
    disc(26, 8, 2, 1.6, () => belly); set(27, 7, OUT);
    box(10, 3, 12, 4, belly); box(19, 3, 21, 4, belly); box(10, 12, 12, 13, belly); box(19, 12, 21, 13, belly);
    set(7, 8, belly); set(6, 8, belly);
  } else if (f.shape === 'bottle') {
    box(7, 6, 21, 11, body); box(22, 7, 26, 10, body); box(27, 7, 28, 10, '#a07850');
    box(11, 8, 17, 9, acc); for (let x = 8; x < 21; x += 3) set(x, 6, belly);
  } else if (f.shape === 'weed') {
    for (const [sx, h] of [[11, 11], [15, 13], [19, 10], [22, 8]]) for (let y = 15; y >= 15 - h; y--) { const x = sx + Math.round(Math.sin(y * 0.7 + sx) * 1.2); set(x, y, y % 3 ? body : belly); if (y % 4 === 0) set(x + 1, y, acc); }
  } else if (f.shape === 'frog') {
    disc(16, 9, 6.5, 4, (x, y) => (y > 10 ? belly : body));
    disc(12, 5, 1.8, 1.6, () => body); disc(20, 5, 1.8, 1.6, () => body);
    set(12, 5, '#ffffff'); set(20, 5, '#ffffff'); set(12, 4, OUT); set(20, 4, OUT);
    box(7, 11, 10, 12, fin); box(22, 11, 25, 12, fin); set(6, 13, fin); set(26, 13, fin); set(13, 13, fin); set(19, 13, fin);
    for (let x = 13; x <= 19; x++) if (x % 2) set(x, 7, fin);
  } else if (f.shape === 'axolotl') {
    disc(15, 9, 8.5, 2.4, (x, y) => (y > 9 ? belly : body));
    disc(24, 8, 3, 2.6, () => body);
    for (const [gx, gy] of [[22, 4], [24, 4], [26, 4], [21, 5], [27, 5], [22, 12], [26, 12]]) set(gx, gy, acc);
    box(5, 8, 7, 10, fin); set(4, 9, fin);
    set(11, 12, belly); set(12, 13, belly); set(18, 12, belly); set(19, 13, belly);
    set(25, 7, OUT); set(26, 9, OUT); set(25, 9, OUT);
  } else if (f.shape === 'log') {
    box(5, 6, 25, 11, body);
    for (let x = 6; x < 25; x += 3) set(x, 7 + (x % 2) * 2, fin);
    disc(26, 8.5, 1.5, 2.6, (x, y) => ((x + y) % 2 ? belly : acc)); set(14, 5, body); set(15, 4, body); set(16, 3, fin);
  } else if (f.shape === 'lantern') {
    box(12, 4, 20, 13, fin); box(13, 5, 19, 12, acc); box(15, 7, 17, 10, '#fff4c8');
    box(14, 2, 18, 2, body); set(13, 3, body); set(19, 3, body); box(11, 13, 21, 14, body);
  } else if (f.shape === 'boot') {
    for (let y = 2; y < 13; y++) for (let x = 12; x < 20; x++) set(x, y, body);
    for (let y = 10; y < 14; y++) for (let x = 6; x < 20; x++) set(x, y, body);
    for (let x = 6; x < 20; x++) set(x, 14, fin);
    for (let x = 12; x < 20; x++) set(x, 2, acc);
    set(15, 5, acc); set(16, 7, acc); set(15, 9, acc);
  } else if (f.shape === 'can') {
    for (let y = 3; y < 14; y++) for (let x = 11; x < 21; x++) set(x, y, y > 5 && y < 11 ? acc : body);
    for (let x = 11; x < 21; x++) { set(x, 3, belly); set(x, 13, fin); }
  } else {
    const len = { round: 20, long: 24, eel: 28, cat: 24, flat: 18 }[f.shape];
    const ht = { round: 5.5, long: 3.6, eel: 2.0, cat: 4.0, flat: 6.5 }[f.shape];
    const x0 = Math.round((W - len) / 2) + 1, cy = H / 2;
    for (let i = 0; i < len; i++) {
      const u = i / (len - 1);
      let hh = ht * Math.sin(Math.PI * Math.pow(u, f.shape === 'eel' ? 0.9 : 0.75));
      if (f.shape === 'eel') hh = Math.max(hh, 1.2);
      for (let y = Math.floor(cy - hh); y <= Math.ceil(cy + hh - 1); y++) {
        let col = y >= cy + hh * 0.25 ? belly : body;
        if (f.band && Math.abs(y - cy + 0.5) < 1) col = acc;
        if (f.stripes && i % 5 === 2 && y < cy + 1) col = fin;
        if (f.spots && (i * 7 + y * 3) % 9 === 0 && y < cy) col = acc;
        if (f.plates && y === Math.floor(cy - hh) + 1 && i % 3 === 0) col = belly;
        set(x0 + i, y, col);
      }
    }
    // tail
    const tx = x0 - 1;
    for (let k = 0; k < 4; k++) for (let y = Math.round(cy - 1 - k * 1.2); y <= Math.round(cy + k * 1.2); y++) set(tx - k, y, fin);
    // dorsal + belly fin
    const mid = x0 + Math.round(len * 0.45);
    for (let k = 0; k < 4; k++) set(mid + k, Math.floor(cy - ht) - (k < 2 ? 1 : 0), fin);
    set(mid + 1, Math.ceil(cy + ht), fin);
    // eye
    const ex = x0 + len - 4, ey = Math.floor(cy - 1.2);
    set(ex, ey, '#ffffff'); set(ex + 1, ey, OUT);
    if (f.shape === 'cat') { set(x0 + len, cy, fin); set(x0 + len + 1, cy + 1, fin); set(x0 + len + 2, cy + 2, fin); }
    if (f.id === 'koi') { set(x0 + 8, cy - 2, acc); set(x0 + 9, cy - 2, acc); set(x0 + 9, cy - 1, acc); set(x0 + 14, cy, acc); }
  }
  // outline pass
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const k of cells.keys()) {
    const [x, y] = k.split(',').map(Number);
    for (const [dx, dy] of dirs) if (!cells.has((x + dx) + ',' + (y + dy))) px(x + dx, y + dy, OUT);
  }
  for (const [k, col] of cells) { const [x, y] = k.split(',').map(Number); px(x, y, col); }
  return c;
}

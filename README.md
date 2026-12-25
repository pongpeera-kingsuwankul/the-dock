# The Dock: a cozy fishing game with your phone as the rod

Static site, no build step and no server. The big screen (`index.html`) and the phone (`phone.html`) connect peer-to-peer with PeerJS (WebRTC). Join with a room code or the QR code.

## Put it online (phones need https for motion sensors)
This folder is a Netlify project: the game is in `site/`, and the friends feed is one small function in `netlify/functions/club.mjs` that saves data with Netlify Blobs.
- **With the friends feed**: deploy the whole folder with Netlify (connect it as a Git repo, or run `netlify deploy --prod` from this folder).
- **Game only, no friends feed**: drag the `site/` folder onto https://app.netlify.com/drop. Everything else works; the Friends panel just says it's offline.

Open the link on the PC/TV, click once to start (this turns on sound), and scan the QR code with your phone.

## How to play
1. **Cast**: hold the pad. A ring shows where you'll land. Tilt the phone (or slide your thumb) to move it near/far and left/right, then give a quick, deliberate **wrist flick** to cast (a meter on the phone shows how close you are). Letting go casts too, and Settings has an "only letting go" option. 🔊 on either screen (or M) mutes.
2. **Wait**: small buzzes are nibbles. Wait for the big buzz.
3. **Bite**: flick your wrist up (or tap the pad).
4. **Reel**: tilt to keep the green zone on the fish, and turn the phone in small circles (or draw circles on the pad with your thumb) to reel. Every catch looks the same while you reel, so a boot and a koi look alike. Cranking while the fish is outside the zone raises line tension.
5. **Sell and upgrade**: caught fish go into your creel. On the phone, open 🛒 Shop to sell them and buy rods (bigger zone, calmer line), reels (faster reeling) and bait (faster bites, rarer fish). Coins, gear and the fish book are saved per player name on the big-screen computer.
6. **Friends**: 👥 on the phone (or F) opens the Dock Club, with everyone's recent catches, fish book progress and pond records. Rare catches by friends pop up on screen. To play privately, open Settings and choose "Play privately"; that also removes you from the feed.

No phone? Space: aim and cast / hook / lift the zone, ←→ to aim, S: sell, B: book, F: friends.

## Files
`site/game.js` (big screen: fishing, minigame, shop, friends feed), `site/character.js` (sitting pose and arm IK), `site/world.js` (3D pond), `site/fish.js` (fish data and pixel sprites), `site/gear.js` (prices, gear, bait), `site/phone.js` (controller), `site/net.js`, `site/sound.js`, `netlify/functions/club.mjs` (friends feed). Character: "Adventurer" from Quaternius' Ultimate Modular Women pack (CC0, public domain; licence in site/models/License-Quaternius.txt). Thanks, Quaternius!

## Radio
A radio sits on the dock. Open 📻 Radio on the phone (or press R) to switch stations:
- **Lo-fi Waves** and **Night Owl**: music composed live in the browser (no audio files), muffled a little in the rain.
- **Dock FM**: lo-fi plus a host who, between songs, gives a fishing forecast for where you are, a weather forecast, shout-outs for friends' big catches and your progress. The host speaks with the computer's text-to-speech voice, or shows captions only (setting on the phone).
- **Off**: just the sounds of the place.

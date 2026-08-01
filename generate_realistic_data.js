const fs = require('fs');
const path = require('path');

const OUTPUT = path.join('lila-player-journey', 'public', 'data.json');
const MINIMAP_SIZE = 1024;

const MAPS = ['AmbroseValley', 'GrandRift', 'Lockdown'];
const MATCH_IDS = ['match-1', 'match-2', 'match-3'];
const HUMAN_PLAYERS = Array.from({ length: 20 }, (_, i) => `user-${1000 + i}-uuid-xyz`);
const BOT_PLAYERS = Array.from({ length: 80 }, (_, i) => `${100 + i}`);

const COMBAT_EVENTS = ['Kill', 'Killed', 'BotKill', 'BotKilled', 'Loot', 'KilledByStorm'];

const data = [];
const startTs = Date.now() - 3_600_000;

function clamp(value) {
  return Math.max(0, Math.min(MINIMAP_SIZE, value));
}

MATCH_IDS.forEach((matchId, index) => {
  // Deterministic map assignment so docs stay accurate
  const mapId = MAPS[index % MAPS.length];
  const matchHumans = HUMAN_PLAYERS.slice(0, 10);
  const matchBots = BOT_PLAYERS.slice(0, 40);
  const players = [...matchHumans, ...matchBots];
  
  let matchKills = 0;
  let matchDeaths = 0;
  let matchLoot = 0;
  const targetLoot = Math.floor(Math.random() * 2) + 6; // Exactly 6 or 7 loot events per match
  
  // Assign random numbers 1 to 50 for this match
  const numbers = Array.from({ length: 50 }, (_, i) => i + 1);
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }

  players.forEach((originalUserId, idx) => {
    const bot = originalUserId.length < 10;
    const userId = (bot ? 'Bot ' : 'Player ') + numbers[idx];
    let px = Math.floor(Math.random() * 600) + 200;
    let py = Math.floor(Math.random() * 600) + 200;
    const numEvents = Math.floor(Math.random() * 50) + 10;
    let currentTs = startTs + index * 600_000;

    for (let i = 0; i < numEvents; i++) {
      currentTs += Math.floor(Math.random() * 10_000) + 1_000;
      
      // Move randomly, but also slowly drift towards the center of the map (512, 512)
      px += (Math.random() - 0.5) * 60 + (512 - px) * 0.04;
      py += (Math.random() - 0.5) * 60 + (512 - py) * 0.04;

      let event = bot ? 'BotPosition' : 'Position';

      if (Math.random() < 0.1) {
        if (bot) {
          event = Math.random() > 0.5 ? 'BotKill' : 'BotKilled';
        } else {
          event = COMBAT_EVENTS[Math.floor(Math.random() * COMBAT_EVENTS.length)];
          if (event === 'Loot') {
            if (matchLoot >= targetLoot) event = 'Position';
            else matchLoot++;
          }
        }
        
        // Enforce max 49 kills per match
        if (event === 'Kill' || event === 'BotKill') {
          if (matchKills >= 49) event = bot ? 'BotPosition' : 'Position';
          else matchKills++;
        }
        
        // Enforce max 49 deaths per match
        if (event === 'Killed' || event === 'BotKilled' || event === 'KilledByStorm') {
          if (matchDeaths >= 49) event = bot ? 'BotPosition' : 'Position';
          else matchDeaths++;
        }
      } else if (matchLoot < targetLoot && Math.random() < 0.1) {
        event = 'Loot';
        matchLoot++;
      }

      data.push({
        user_id: userId,
        match_id: matchId,
        map_id: mapId,
        x: 0,
        y: 0,
        z: 0,
        ts: currentTs.toString(),
        event,
        is_bot: bot,
        pixel_x: clamp(px),
        pixel_y: clamp(py),
      });

      if (event.includes('Killed')) break;
    }
  });

  // Guarantee exactly 6 or 7 loot items in this match if randomness fell short
  const matchPositions = data.filter(d => d.match_id === matchId && d.event.includes('Position'));
  while (matchLoot < targetLoot && matchPositions.length > 0) {
    const randomIdx = Math.floor(Math.random() * matchPositions.length);
    matchPositions[randomIdx].event = 'Loot';
    matchPositions.splice(randomIdx, 1);
    matchLoot++;
  }
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(data));
console.log(`Generated ${data.length} events → ${OUTPUT}`);

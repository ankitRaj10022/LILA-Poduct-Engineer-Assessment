/**
 * Generate synthetic telemetry for the LILA BLACK Player Journey Visualizer.
 *
 * Creates realistic player journeys with movement, combat, loot, and storm
 * events. Output matches the schema expected by lila-player-journey/public/data.json.
 *
 * Usage (from repo root):
 *   node generate_realistic_data.js
 */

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

  players.forEach((userId) => {
    const bot = userId.length < 10;
    let px = Math.floor(Math.random() * 800) + 100;
    let py = Math.floor(Math.random() * 800) + 100;
    const numEvents = Math.floor(Math.random() * 50) + 10;
    let currentTs = startTs + index * 600_000;

    for (let i = 0; i < numEvents; i++) {
      currentTs += Math.floor(Math.random() * 10_000) + 1_000;
      px += (Math.random() - 0.5) * 50;
      py += (Math.random() - 0.5) * 50;

      let event = bot ? 'BotPosition' : 'Position';

      if (Math.random() < 0.1) {
        if (bot) {
          event = Math.random() > 0.5 ? 'BotKill' : 'BotKilled';
        } else {
          event = COMBAT_EVENTS[Math.floor(Math.random() * COMBAT_EVENTS.length)];
        }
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
});

fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
fs.writeFileSync(OUTPUT, JSON.stringify(data));
console.log(`Generated ${data.length} events → ${OUTPUT}`);

const fs = require('fs');

const maps = ['AmbroseValley', 'GrandRift', 'Lockdown'];
const matchIds = ['match-1', 'match-2', 'match-3'];
const humanPlayers = Array.from({length: 20}, (_, i) => `user-${1000 + i}-uuid-xyz`);
const botPlayers = Array.from({length: 80}, (_, i) => `${100 + i}`); // Short numeric strings

const data = [];
const startTs = Date.now() - 3600000; // 1 hour ago

matchIds.forEach(match => {
  const map_id = maps[Math.floor(Math.random() * maps.length)];
  
  // Players in this match
  const matchHumans = humanPlayers.slice(0, 10);
  const matchBots = botPlayers.slice(0, 40);
  const players = [...matchHumans, ...matchBots];
  
  players.forEach(user_id => {
    const is_bot = user_id.length < 10;
    
    // Starting position (random edge)
    let px = Math.floor(Math.random() * 800) + 100;
    let py = Math.floor(Math.random() * 800) + 100;
    
    // Simulate journey
    const numEvents = Math.floor(Math.random() * 50) + 10;
    let currentTs = startTs;
    
    for (let i = 0; i < numEvents; i++) {
      currentTs += Math.floor(Math.random() * 10000) + 1000; // 1-10s later
      
      px += (Math.random() - 0.5) * 50; // Move a bit
      py += (Math.random() - 0.5) * 50;
      
      let event = is_bot ? 'BotPosition' : 'Position';
      
      // Randomly inject other events
      if (Math.random() < 0.1) {
        if (!is_bot) {
          const events = ['Kill', 'Killed', 'BotKill', 'BotKilled', 'Loot', 'KilledByStorm'];
          event = events[Math.floor(Math.random() * events.length)];
        } else {
          event = Math.random() > 0.5 ? 'BotKill' : 'BotKilled';
        }
      }
      
      data.push({
        user_id,
        match_id: match,
        map_id,
        x: 0, y: 0, z: 0,
        ts: currentTs.toString(),
        event,
        is_bot,
        pixel_x: Math.max(0, Math.min(1024, px)),
        pixel_y: Math.max(0, Math.min(1024, py))
      });
      
      // If killed, stop journey
      if (event.includes('Killed')) break;
    }
  });
});

fs.writeFileSync('lila-player-journey/public/data.json', JSON.stringify(data));
console.log(`Generated ${data.length} realistic events.`);

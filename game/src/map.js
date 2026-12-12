// map.js — the branching map of rooms a run climbs, floor by floor, to the boss.
// Room kinds: battle (normal fight + card reward), elite (harder fight + relic),
// rest (heal or upgrade a card), treasure (free relic), boss (ends the run).

const ROOM_ICONS = { battle: "⚔️", elite: "💀", rest: "🔥", treasure: "🎁", boss: "🌋" };
const ROOM_LABELS = { battle: "BATTLE", elite: "ELITE", rest: "REST", treasure: "TREASURE", boss: "BOSS" };
const MAP_FLOORS = 8; // floors 0..6 are choices, floor 7 is the boss alone

// Deterministic PRNG so ?seed= screenshots and shared runs reproduce exactly.
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function rngInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }

function shuffle(rng, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Build one run's map: 3 rooms per floor (2 on the first), each room linked to 1-2 rooms
// on the floor above, so the road ahead is always a real choice. Floor 3 holds a rest
// site on every path, floor 5 mixes elites and treasure, the last floor is the boss.
function generateMap(rng) {
  const floors = [];
  for (let floor = 0; floor < MAP_FLOORS; floor++) {
    if (floor === MAP_FLOORS - 1) {
      floors.push([{ id: "f7-0", floor, lane: 1, kind: "boss", next: [] }]);
      continue;
    }
    const lanes = floor === 0 ? [0, 2] : [0, 1, 2];
    floors.push(lanes.map((lane) => ({
      id: `f${floor}-${lane}`, floor, lane, kind: roomKindFor(rng, floor, lane), next: [],
    })));
  }
  for (let floor = 0; floor < MAP_FLOORS - 1; floor++) {
    for (const room of floors[floor]) {
      const above = floors[floor + 1];
      const near = above.filter((r) => Math.abs(r.lane - room.lane) <= 1);
      const picks = shuffle(rng, near).slice(0, rng() < 0.45 && near.length > 1 ? 2 : 1);
      room.next = picks.map((r) => r.id);
    }
    // No orphan rooms: every room above must be reachable from somewhere below.
    for (const room of floors[floor + 1]) {
      if (!floors[floor].some((r) => r.next.includes(room.id))) {
        const below = floors[floor].reduce((best, r) =>
          Math.abs(r.lane - room.lane) < Math.abs(best.lane - room.lane) ? r : best);
        below.next.push(room.id);
      }
    }
  }
  return floors;
}

function roomKindFor(rng, floor, lane) {
  if (floor === 0) return "battle";
  if (floor === 3) return lane === 1 ? "rest" : (rng() < 0.5 ? "battle" : "treasure");
  if (floor === 5) return ["elite", "battle", "treasure"][lane];
  if (floor === 6) return lane === 1 ? "rest" : "battle";
  const roll = rng();
  if (roll < 0.62) return "battle";
  if (roll < 0.76) return "elite";
  if (roll < 0.88) return "rest";
  return "treasure";
}

function findRoom(floors, id) {
  for (const floor of floors) for (const room of floor) if (room.id === id) return room;
  return null;
}

// Rooms the player may enter next: floor 0 at run start, else the current room's links.
function reachableRooms(run) {
  if (!run.currentRoomId) return run.floors[0];
  const current = findRoom(run.floors, run.currentRoomId);
  return current.next.map((id) => findRoom(run.floors, id)).filter(Boolean);
}

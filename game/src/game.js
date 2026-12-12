// game.js — run state and screen flow: title → map → battle → reward → … → boss.
// Also the deterministic ?shot= states used for the entry screenshots.

let run = null;      // { rng, hp, maxHp, gold, deck, relics, floors, currentRoomId, visited, floor }
let battle = null;   // current battle state from battle.js, or null outside combat
let pending = null;  // reward / relic waiting for the player's choice

function newRun(seed) {
  const rng = makeRng(seed);
  run = {
    rng, seed, hp: 72, maxHp: 72, gold: 40,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [], floors: generateMap(rng),
    currentRoomId: null, visited: [], floor: 0,
  };
  battle = null; pending = null;
  renderMap(run);
  toast("Choose a glowing room to begin the descent.");
}

function enterRoom(roomId) {
  const room = findRoom(run.floors, roomId);
  if (!room) return;
  run.currentRoomId = room.id;
  run.floor = room.floor;
  if (!run.visited.includes(room.id)) run.visited.push(room.id);
  if (room.kind === "battle" || room.kind === "elite" || room.kind === "boss") {
    battle = startBattle(run, room);
    renderBattle(run, battle);
  } else if (room.kind === "rest") {
    renderRest(run);
  } else if (room.kind === "treasure") {
    pending = { relic: rollRelic(run) };
    renderRelic(run, pending.relic, "🎁 TREASURE ROOM");
  }
}

function afterBattleWon() {
  const room = battle.room;
  battle = null;
  if (run.relics.includes("bloodstone")) run.hp = Math.min(run.maxHp, run.hp + 3);
  if (room.kind === "boss") { renderEnd(run, true); return; }
  const gold = room.kind === "elite" ? rngInt(run.rng, 35, 55) : rngInt(run.rng, 14, 28);
  run.gold += gold;
  if (room.kind === "elite") {
    pending = { relic: rollRelic(run), thenReward: true, gold };
    renderRelic(run, pending.relic, "💀 ELITE SLAIN — RELIC!");
  } else {
    pending = { choices: rollCardRewards(run, false), gold };
    renderReward(run, pending.choices, gold);
  }
}

function showReward() {
  pending = { choices: rollCardRewards(run, true), gold: pending.gold };
  renderReward(run, pending.choices, pending.gold);
}

function gainRelic(relic) {
  if (!relic) { run.hp = Math.min(run.maxHp, run.hp + 8); return; }
  run.relics.push(relic.id);
  if (relic.id === "glass_eye") { run.maxHp += 10; run.hp += 10; }
  toast(`${relic.icon} ${relic.name} added.`);
}

function settleBattle(events) {
  renderBattle(run, battle);
  floatNumbers(events);
  if (!battle.over) return;
  const won = battle.won;
  setTimeout(() => { if (won) afterBattleWon(); else renderEnd(run, false); }, 1150);
}

function onPlayCard(index) {
  if (!battle || battle.over) return;
  const card = battle.hand[index];
  if (card && CARD_POOL[card.id].cost > battle.energy) {
    toast(`Not enough ⚡ Energy for ${cardLabel(card)} — end the turn or play a cheaper card.`);
    return;
  }
  const events = playCard(run, battle, index);
  if (events) settleBattle(events);
}

function onEndTurn() {
  if (!battle || battle.over) return;
  settleBattle(endTurn(run, battle));
}

// ---- input: clicks are delegated from the stage, keys mirror the same actions ----
document.getElementById("stage").addEventListener("click", (event) => {
  const t = event.target;
  const roomEl = t.closest("[data-room]");
  const handEl = t.closest("[data-hand]");
  const enemyEl = t.closest("[data-enemy]");
  const rewardEl = t.closest("[data-reward]");
  const upgradeEl = t.closest("[data-upgrade]");
  if (t.id === "start-run") newRun((Date.now() % 100000) + 1);
  else if (roomEl) enterRoom(roomEl.dataset.room);
  else if (handEl) onPlayCard(Number(handEl.dataset.hand));
  else if (enemyEl && battle && !battle.over) {
    battle.targetUid = enemyEl.dataset.enemy;
    renderBattle(run, battle);
  } else if (t.id === "end-turn") onEndTurn();
  else if (rewardEl && pending) {
    const id = pending.choices[Number(rewardEl.dataset.reward)];
    run.deck.push(makeCard(id));
    toast(`${CARD_POOL[id].icon} ${CARD_POOL[id].name} added to your deck (${run.deck.length} cards).`);
    pending = null;
    renderMap(run);
  } else if (t.id === "skip-reward") { pending = null; renderMap(run); }
  else if (t.id === "take-relic" && pending) {
    const thenReward = pending.thenReward;
    gainRelic(pending.relic);
    if (thenReward) showReward();
    else { pending = null; renderMap(run); }
  } else if (t.id === "rest-heal") {
    run.hp = Math.min(run.maxHp, run.hp + Math.round(run.maxHp * 0.3));
    toast(`❤️ Healed to ${run.hp} HP.`);
    renderMap(run);
  } else if (t.id === "rest-upgrade") renderUpgrade(run);
  else if (upgradeEl) {
    const card = run.deck[Number(upgradeEl.dataset.upgrade)];
    card.upgraded = true;
    toast(`🔨 ${cardLabel(card)} forged stronger.`);
    renderMap(run);
  } else if (t.id === "skip-upgrade") renderRest(run);
});

document.getElementById("deck-button").addEventListener("click", () => {
  if (run) renderDeckOverlay(run);
  else toast("Start a run first — your starter deck has 10 cards.");
});
document.getElementById("deck-close").addEventListener("click", () => {
  document.getElementById("deck-overlay").hidden = true;
});

document.addEventListener("keydown", (event) => {
  const overlay = document.getElementById("deck-overlay");
  if (event.key === "Escape") { overlay.hidden = true; return; }
  if (!overlay.hidden) return;
  if (event.key >= "1" && event.key <= "9") {
    const i = Number(event.key) - 1;
    if (battle && !battle.over) onPlayCard(i);
    else if (pending && pending.choices && pending.choices[i]) {
      document.querySelector(`[data-reward="${i}"]`)?.click();
    }
  } else if (event.key === "e" || event.key === "E" || event.key === " ") {
    if (battle && !battle.over) { event.preventDefault(); onEndTurn(); }
  } else if (event.key === "Tab" && battle && !battle.over) {
    event.preventDefault();
    const alive = livingEnemies(battle);
    const at = alive.findIndex((e) => e.uid === battle.targetUid);
    battle.targetUid = alive[(at + 1) % alive.length].uid;
    renderBattle(run, battle);
  } else if (event.key === "d" || event.key === "D") {
    if (run) renderDeckOverlay(run);
  } else if (event.key === "Enter" && !run) {
    newRun((Date.now() % 100000) + 1);
  }
});

// ---- deterministic screenshot states: ?shot=battle|map|reward|boss&seed=1 ----
// Each builds a believable mid-run moment from the real game code, so the entry
// screenshots are honest renders of states a player actually reaches.
function shotState(kind, seed) {
  const rng = makeRng(seed);
  run = {
    rng, seed, hp: 54, maxHp: 72, gold: 96,
    deck: [...STARTER_DECK, "twin_fangs", "furnace_heart", "sweeping_arc", "toxic_cloud"]
      .map((id, i) => makeCard(id, i === 10)),
    relics: ["ember_charm", "venom_vial"],
    floors: generateMap(rng), currentRoomId: null, visited: [], floor: 2,
  };
  if (kind === "map") {
    // Walk a plausible road so done/current/reachable rooms all show.
    let room = run.floors[0][0];
    for (let step = 0; step < 3; step++) {
      run.visited.push(room.id);
      run.currentRoomId = room.id;
      run.floor = room.floor;
      room = findRoom(run.floors, room.next[0]);
    }
    renderMap(run);
    return;
  }
  if (kind === "reward") {
    pending = { choices: ["executioner", "toxic_cloud", "aegis_of_dawn"], gold: 24 };
    renderReward(run, pending.choices, pending.gold);
    return;
  }
  const room = kind === "boss"
    ? { id: "f7-0", floor: 7, lane: 1, kind: "boss", next: [] }
    : { id: "f2-1", floor: 2, lane: 1, kind: "battle", next: [] };
  run.floor = room.floor;
  run.currentRoomId = room.id;
  run.visited = ["f0-0", "f1-1"];
  battle = startBattle(run, room,
    kind === "boss" ? null : ["ember_witch", "rust_knight", "cave_bat"]);
  // Mid-turn tableau: one card already played (energy spent, block up, poison ticking),
  // a hand that shows attack/skill/power variety, intents about to matter.
  battle.turn = kind === "boss" ? 4 : 3;
  battle.energy = 2;
  battle.block = 9;
  battle.strength = 2;
  battle.hand = ["rending_claw", "venom_dart", "ember_dance", "furnace_heart", "kindle"]
    .map((id) => makeCard(id));
  battle.discardPile = [makeCard("ember_strike"), makeCard("ash_guard"), makeCard("cinder_bolt")];
  battle.drawPile = run.deck.slice(0, 6);
  const first = battle.enemies[0];
  first.hp = Math.max(6, first.hp - 11);
  first.poison = 4;
  first.vuln = 2;
  if (battle.enemies[1]) {
    battle.enemies[1].hp = Math.max(5, battle.enemies[1].hp - 6);
    battle.enemies[1].weak = 1;
  }
  // Intents that force a decision: a big hit, a brace, a poison — or the boss's 18.
  if (kind === "boss") first.intent = { kind: "attack", n: 18 };
  else {
    battle.enemies[0].intent = { kind: "attack", n: 9 };
    battle.enemies[1].intent = { kind: "block", n: 10 };
    if (battle.enemies[2]) battle.enemies[2].intent = { kind: "multi", n: 3, times: 2 };
    battle.targetUid = battle.enemies[0].uid;
  }
  battle.log = kind === "boss"
    ? "The Magma Lord rears back — 18 damage incoming. Block, or finish the imp first?"
    : "Poison ticks, Vulnerable is open — spend your last 2 ⚡ wisely.";
  renderBattle(run, battle);
}

const params = new URLSearchParams(location.search);
if (params.has("shot")) shotState(params.get("shot"), Number(params.get("seed")) || 1);
else renderTitle();

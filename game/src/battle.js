// battle.js — turn-based card combat: energy, hand, draw/discard piles, block, status
// effects (poison, vulnerable, weak, strength) and enemy intents telegraphed a turn ahead.
// Pure state transitions live here; render.js draws the result and game.js wires input.

function startBattle(run, room, packOverride) {
  const pack = ENCOUNTERS[room.kind === "boss" ? "boss" : room.kind === "elite" ? "elite" : "normal"];
  const chosen = packOverride || pack[Math.floor(run.rng() * pack.length)];
  const scale = 1 + room.floor * 0.07; // deeper rooms hit harder
  const enemies = chosen.map((id, i) => {
    const def = ENEMIES[id];
    const hp = Math.round(rngInt(run.rng, def.hp[0], def.hp[1]) * (def.boss ? 1 : scale));
    return {
      uid: `${id}-${i}`, def, name: def.name, icon: def.icon, boss: !!def.boss,
      hp, maxHp: hp, block: 0, poison: run.relics.includes("venom_vial") ? 2 : 0,
      vuln: 0, weak: 0, strength: 0, moveIndex: Math.floor(run.rng() * def.moves.length),
      intent: null,
    };
  });
  const battle = {
    room, enemies, turn: 1, energy: 3, maxEnergy: 3,
    drawPile: shuffle(run.rng, run.deck), hand: [], discardPile: [], exhaustPile: [],
    block: run.relics.includes("thick_hide") ? 6 : 0,
    strength: 0, poison: 0, weak: 0, vuln: 0,
    targetUid: enemies[0].uid, log: "The cavern stirs. Read their intents, then play your hand.",
    over: false, won: false,
  };
  if (run.relics.includes("ember_charm")) battle.energy += 1;
  for (const enemy of enemies) rollIntent(run, enemy);
  drawCards(run, battle, 5 + (run.relics.includes("war_drum") ? 1 : 0));
  return battle;
}

// Pick (and reveal) what an enemy will do on its next turn — the intent pill in the UI.
function rollIntent(run, enemy) {
  enemy.intent = enemy.def.moves[enemy.moveIndex % enemy.def.moves.length];
  enemy.moveIndex += 1;
}

function intentText(enemy) {
  const m = enemy.intent;
  if (!m) return { icon: "…", label: "" };
  const atk = Math.max(0, Math.round((m.n + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
  switch (m.kind) {
    case "attack": return { icon: `⚔️ ${atk}`, label: "ATTACK" };
    case "multi": return { icon: `⚔️ ${atk}×${m.times}`, label: "ATTACK" };
    case "block": return { icon: `🛡️ ${m.n}`, label: "DEFEND", safe: true };
    case "buff": return { icon: `💪 +${m.n}`, label: "BUFF", safe: true };
    case "poison": return { icon: `☠️ ${m.n}`, label: "POISON" };
    case "debuff": return { icon: "🍂 Weak", label: "HEX" };
    default: return { icon: "?", label: "" };
  }
}

function drawCards(run, battle, count) {
  for (let i = 0; i < count; i++) {
    if (battle.hand.length >= 10) return;
    if (battle.drawPile.length === 0) {
      if (battle.discardPile.length === 0) return;
      battle.drawPile = shuffle(run.rng, battle.discardPile);
      battle.discardPile = [];
      battle.log = "Discard shuffled back into the deck.";
    }
    battle.hand.push(battle.drawPile.pop());
  }
}

function livingEnemies(battle) { return battle.enemies.filter((e) => e.hp > 0); }

function currentTarget(battle) {
  return livingEnemies(battle).find((e) => e.uid === battle.targetUid) || livingEnemies(battle)[0];
}

// Damage one enemy through block, vulnerable and the Executioner bonus.
// Returns the HP actually lost, for the floating damage number.
function damageEnemy(battle, enemy, raw, opts = {}) {
  let amount = raw + (opts.fromCard ? battle.strength : 0);
  if (opts.execute && enemy.vuln > 0) amount *= 2;
  if (enemy.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const lost = Math.min(enemy.hp, amount - blocked);
  enemy.hp -= lost;
  if (enemy.hp <= 0) battle.log = `${enemy.name} crumbles to ash!`;
  return { lost, blocked };
}

// Damage the hero through block; vulnerable on the hero amplifies it.
function damageHero(run, battle, raw) {
  let amount = raw;
  if (battle.vuln > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(battle.block, amount);
  battle.block -= blocked;
  const lost = amount - blocked;
  run.hp = Math.max(0, run.hp - lost);
  return { lost, blocked };
}

// Play the hand card at index. Returns a list of floating-number events for render.js,
// or null when the card cannot be played (not enough energy / battle over).
function playCard(run, battle, index) {
  const card = battle.hand[index];
  if (!card || battle.over) return null;
  const def = CARD_POOL[card.id];
  if (def.cost > battle.energy) return null;
  const fx = cardFx(card);
  battle.energy -= def.cost;
  battle.hand.splice(index, 1);
  const events = [];
  const target = currentTarget(battle);
  const hit = (enemy, dmg) => {
    const r = damageEnemy(battle, enemy, dmg, { fromCard: true, execute: fx.execute });
    events.push({ uid: enemy.uid, text: r.lost > 0 ? `-${r.lost}` : "Blocked", kind: r.lost > 0 ? "dmg" : "blocked" });
  };
  if (fx.dmg && target) for (let i = 0; i < (fx.hits || 1); i++) if (target.hp > 0) hit(target, fx.dmg);
  if (fx.dmgAll) for (const e of livingEnemies(battle)) hit(e, fx.dmgAll);
  if (fx.poison && target) target.poison += fx.poison;
  if (fx.poisonAll) for (const e of livingEnemies(battle)) e.poison += fx.poisonAll;
  if (fx.vuln && target) target.vuln += fx.vuln;
  if (fx.weak && target) target.weak += fx.weak;
  if (fx.block) { battle.block += fx.block; events.push({ uid: "hero", text: `🛡️ +${fx.block}`, kind: "blocked" }); }
  if (fx.strength) battle.strength += fx.strength;
  if (fx.energy) battle.energy += fx.energy;
  if (fx.heal) {
    run.hp = Math.min(run.maxHp, run.hp + fx.heal);
    events.push({ uid: "hero", text: `+${fx.heal} HP`, kind: "heal" });
  }
  if (fx.draw) drawCards(run, battle, fx.draw);
  (fx.exhaust ? battle.exhaustPile : battle.discardPile).push(card);
  battle.log = `You play ${cardLabel(card)}.`;
  checkBattleEnd(run, battle);
  return events;
}

// End the player's turn: discard the hand, poison ticks, enemies act on their intents,
// then a fresh turn begins with full energy and a new hand of five.
function endTurn(run, battle) {
  if (battle.over) return [];
  const events = [];
  battle.discardPile.push(...battle.hand);
  battle.hand = [];
  for (const enemy of livingEnemies(battle)) {
    if (enemy.poison > 0) {
      const r = damageEnemy(battle, enemy, enemy.poison);
      events.push({ uid: enemy.uid, text: `☠️ -${r.lost}`, kind: "dmg" });
      enemy.poison = Math.max(0, enemy.poison - 1);
    }
  }
  checkBattleEnd(run, battle);
  if (battle.over) return events;
  for (const enemy of livingEnemies(battle)) {
    const m = enemy.intent;
    enemy.block = 0;
    if (m.kind === "attack" || m.kind === "multi") {
      const times = m.kind === "multi" ? m.times : 1;
      for (let i = 0; i < times; i++) {
        const raw = Math.max(0, Math.round((m.n + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
        const r = damageHero(run, battle, raw);
        events.push({ uid: "hero", text: r.lost > 0 ? `-${r.lost}` : "Blocked", kind: r.lost > 0 ? "dmg" : "blocked" });
        if (run.hp <= 0) break;
      }
      battle.log = `${enemy.name} strikes!`;
    } else if (m.kind === "block") { enemy.block += m.n; battle.log = `${enemy.name} braces.`; }
    else if (m.kind === "buff") { enemy.strength += m.n; battle.log = `${enemy.name} grows stronger!`; }
    else if (m.kind === "poison") { battle.poison += m.n; battle.log = `${enemy.name} poisons you!`; }
    else if (m.kind === "debuff") { battle.weak += 1; battle.log = `${enemy.name} hexes you: Weak.`; }
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    rollIntent(run, enemy);
    if (run.hp <= 0) break;
  }
  if (run.hp <= 0) { battle.over = true; battle.won = false; return events; }
  battle.turn += 1;
  battle.block = 0;
  battle.energy = battle.maxEnergy;
  if (battle.poison > 0) {
    const r = damageHero(run, battle, battle.poison);
    events.push({ uid: "hero", text: `☠️ -${r.lost}`, kind: "dmg" });
    battle.poison = Math.max(0, battle.poison - 1);
    if (run.hp <= 0) { battle.over = true; battle.won = false; return events; }
  }
  if (battle.weak > 0) battle.weak -= 1;
  if (battle.vuln > 0) battle.vuln -= 1;
  drawCards(run, battle, 5);
  return events;
}

function checkBattleEnd(run, battle) {
  if (livingEnemies(battle).length === 0) { battle.over = true; battle.won = true; }
  if (run.hp <= 0) { battle.over = true; battle.won = false; }
}

// Three reward choices after a win, rarity weighted, never a starter card.
function rollCardRewards(run, elite) {
  const pool = Object.keys(CARD_POOL).filter((id) => CARD_POOL[id].rarity !== "starter");
  const weight = (id) => ({ common: elite ? 3 : 6, uncommon: elite ? 4 : 3, rare: elite ? 3 : 1 })[CARD_POOL[id].rarity];
  const picks = [];
  while (picks.length < 3) {
    let total = pool.reduce((s, id) => s + weight(id), 0);
    let roll = run.rng() * total;
    for (const id of pool) { roll -= weight(id); if (roll <= 0) { if (!picks.includes(id)) picks.push(id); break; } }
  }
  return picks;
}

function rollRelic(run) {
  const left = RELICS.filter((r) => !run.relics.includes(r.id));
  return left.length ? left[Math.floor(run.rng() * left.length)] : null;
}

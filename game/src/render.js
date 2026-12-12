// render.js — draws every screen (title, map, battle, reward, rest, treasure, end) as DOM.
// Cards are HTML so their name, cost and effect stay legible at screenshot size.

const stage = () => document.getElementById("stage");
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function renderTopBar(run) {
  document.getElementById("run-stats").innerHTML = run
    ? `<span class="hp">❤️ ${run.hp}/${run.maxHp} HP</span>
       <span class="gold">🪙 ${run.gold} gold</span>
       <span>🗺️ Floor ${run.floor + 1}/${MAP_FLOORS}</span>`
    : "";
  document.getElementById("relics").innerHTML = run
    ? run.relics.map((id) => {
        const r = RELICS.find((x) => x.id === id);
        return `<span title="${esc(r.name)} — ${esc(r.text)}">${r.icon}</span>`;
      }).join("")
    : "";
  document.getElementById("deck-count").textContent = run ? run.deck.length : 10;
}

function cardHtml(card, opts = {}) {
  const def = CARD_POOL[card.id];
  const fx = cardFx(card);
  const classes = ["card", def.kind, def.rarity === "rare" ? "rare" : "",
    opts.playable ? "playable" : "", opts.unaffordable ? "unaffordable" : ""].join(" ");
  const text = card.upgraded ? upgradedText(def, fx) : def.text;
  return `<div class="${classes}" ${opts.attrs || ""}>
    <div class="cost">${def.cost}</div>
    ${opts.key ? `<div class="card-key">${opts.key}</div>` : ""}
    <div class="card-name">${esc(cardLabel(card))}</div>
    <div class="card-icon">${def.icon}</div>
    <div class="card-kind">${def.kind.toUpperCase()} · ${def.rarity.toUpperCase()}</div>
    <div class="card-text">${esc(text)}</div>
  </div>`;
}

// Upgraded cards show their bigger numbers, recomputed from the upgraded fx.
function upgradedText(def, fx) {
  const parts = [];
  if (fx.dmg) parts.push(`Deal ${fx.dmg} damage${fx.hits ? ` ${fx.hits} times` : ""}.`);
  if (fx.dmgAll) parts.push(`Deal ${fx.dmgAll} damage to ALL enemies.`);
  if (fx.poison) parts.push(`Apply ${fx.poison} Poison.`);
  if (fx.poisonAll) parts.push(`Apply ${fx.poisonAll} Poison to ALL enemies.`);
  if (fx.vuln) parts.push(`Apply ${fx.vuln} Vulnerable.`);
  if (fx.weak) parts.push(`Apply ${fx.weak} Weak.`);
  if (fx.block) parts.push(`Gain ${fx.block} Block.`);
  if (fx.strength) parts.push(`Gain ${fx.strength} Strength.`);
  if (fx.heal) parts.push(`Heal ${fx.heal} HP.`);
  if (fx.energy) parts.push(`Gain ${fx.energy} Energy.`);
  if (fx.draw) parts.push(`Draw ${fx.draw} card${fx.draw > 1 ? "s" : ""}.`);
  if (fx.execute) parts.push("Double vs Vulnerable.");
  if (fx.exhaust) parts.push("Exhaust.");
  return parts.join(" ") || def.text;
}

function statusPills(fighter) {
  const pills = [];
  if (fighter.block > 0) pills.push(`<span class="status-pill block">🛡️ Block ${fighter.block}</span>`);
  if (fighter.poison > 0) pills.push(`<span class="status-pill poison">☠️ Poison ${fighter.poison}</span>`);
  if (fighter.strength > 0) pills.push(`<span class="status-pill strength">💪 Strength ${fighter.strength}</span>`);
  if (fighter.vuln > 0) pills.push(`<span class="status-pill vuln">🎯 Vulnerable ${fighter.vuln}</span>`);
  if (fighter.weak > 0) pills.push(`<span class="status-pill weak">🍂 Weak ${fighter.weak}</span>`);
  return pills.join("");
}

function hpBar(hp, maxHp) {
  const pct = Math.max(0, Math.round((hp / maxHp) * 100));
  return `<div class="hpbar"><div class="fill" style="width:${pct}%"></div>
    <div class="hp-text">❤️ ${hp} / ${maxHp}</div></div>`;
}

function renderTitle() {
  renderTopBar(null);
  stage().innerHTML = `<div class="screen-center">
    <div class="game-title">🔥 EMBERFALL<br>DESCENT</div>
    <p class="game-subtitle">A roguelike deckbuilder. Climb a branching map of burning rooms,
      build a deck card by card, read every enemy's intent — and put out the Magma Lord.</p>
    <div class="howto">
      <div><b>🂠</b>Play cards with ⚡ Energy. Attacks, Block, Poison and Strength combine into plans.</div>
      <div><b>👹</b>Enemies telegraph their next move. Block the big hits, race the buffs.</div>
      <div><b>🗺️</b>Choose your road: elites for relics, rest sites to heal or upgrade, then the boss.</div>
    </div>
    <button class="big-button" id="start-run">▶ BEGIN THE DESCENT</button>
    <p class="keys-hint">Mouse or keys 1–9 to play cards · Tab to switch target · E to end turn · D to view deck</p>
  </div>`;
}

function renderMap(run) {
  renderTopBar(run);
  const reachable = new Set(reachableRooms(run).map((r) => r.id));
  const pos = (room) => ({ x: 24 + room.lane * 26, y: 93 - room.floor * 12.2 });
  let lines = "";
  for (const floor of run.floors) for (const room of floor) for (const nextId of room.next) {
    const a = pos(room), b = pos(findRoom(run.floors, nextId));
    const lit = run.currentRoomId === room.id && reachable.has(nextId);
    lines += `<line x1="${a.x}%" y1="${a.y}%" x2="${b.x}%" y2="${b.y}%"
      stroke="${lit ? "#ffb15e" : "rgba(209,196,233,.4)"}" stroke-width="${lit ? 5 : 3}"
      stroke-dasharray="${lit ? "" : "7 6"}" stroke-linecap="round"/>`;
  }
  const nodes = run.floors.flat().map((room) => {
    const p = pos(room);
    const cls = ["map-node", room.kind,
      run.visited.includes(room.id) ? "done" : "",
      run.currentRoomId === room.id ? "current" : "",
      reachable.has(room.id) ? "reachable" : ""].join(" ");
    return `<div class="${cls}" style="left:${p.x}%;top:${p.y}%"
      ${reachable.has(room.id) ? `data-room="${room.id}" role="button"` : ""}>
      <span>${ROOM_ICONS[room.kind]}</span><small>${ROOM_LABELS[room.kind]}</small></div>`;
  }).join("");
  stage().innerHTML = `<div class="map-screen">
    <div class="map-title">🗺️ CHOOSE YOUR ROAD DOWN</div>
    <p class="map-sub">Glowing rooms are reachable. Every road ends at the 🌋 Magma Lord — the run is won or lost there.</p>
    <div class="map-board"><svg preserveAspectRatio="none">${lines}</svg>${nodes}</div>
    <div class="map-legend"><span>⚔️ Battle</span><span>💀 Elite = relic</span>
      <span>🔥 Rest / upgrade</span><span>🎁 Treasure</span><span>🌋 Boss</span></div>
  </div>`;
}

function renderBattle(run, battle) {
  renderTopBar(run);
  const target = currentTarget(battle);
  const enemies = battle.enemies.map((e) => {
    const intent = e.hp > 0 ? intentText(e) : null;
    return `<div class="enemy ${e.boss ? "boss" : ""} ${e.hp <= 0 ? "dead" : ""}
        ${target && target.uid === e.uid && e.hp > 0 ? "targeted" : ""}" data-enemy="${e.uid}">
      ${intent ? `<div><span class="intent ${intent.safe ? "safe" : ""}">${intent.icon}
        <span class="intent-label">${intent.label}</span></span></div>` : "<div style='height:38px'></div>"}
      <div class="enemy-sprite">${e.icon}</div>
      <div class="fighter-name">${esc(e.name)}</div>
      ${hpBar(e.hp, e.maxHp)}
      <div class="status-row">${statusPills(e)}</div>
    </div>`;
  }).join("");
  const hand = battle.hand.map((card, i) => cardHtml(card, {
    playable: CARD_POOL[card.id].cost <= battle.energy && !battle.over,
    unaffordable: CARD_POOL[card.id].cost > battle.energy,
    key: i + 1, attrs: `data-hand="${i}"`,
  })).join("");
  stage().innerHTML = `<div class="battle">
    <div class="battle-top">
      <div class="room-banner">${ROOM_ICONS[battle.room.kind]} ${ROOM_LABELS[battle.room.kind]} · FLOOR ${battle.room.floor + 1}</div>
      <div class="turn-banner">TURN ${battle.turn} — ${battle.over ? (battle.won ? "VICTORY!" : "DEFEAT") : "your move"}</div>
    </div>
    <div class="arena">
      <div class="hero" data-fighter="hero">
        <div class="hero-sprite">🧝</div>
        <div class="fighter-name">EMBER WARDEN (you)</div>
        ${hpBar(run.hp, run.maxHp)}
        <div class="status-row">${statusPills(battle)}</div>
      </div>
      <div class="enemies">${enemies}</div>
    </div>
    <p class="battle-log">${esc(battle.log)}${target && !battle.over ? ` Target: <b>${esc(target.name)}</b> (click an enemy to switch).` : ""}</p>
    <div class="hand-row">
      <div class="pile"><div class="pile-stack">🂠<span class="pile-count">${battle.drawPile.length}</span></div>
        <div class="pile-label">DRAW PILE</div></div>
      <div class="energy-orb"><div class="orb">⚡${battle.energy}/${battle.maxEnergy}</div>
        <div class="orb-label">ENERGY</div></div>
      <div class="hand">${hand || "<p style='font-size:18px;color:#cbb8e8'>Hand empty — end your turn.</p>"}</div>
      <div class="pile discard"><div class="pile-stack">🗑️<span class="pile-count">${battle.discardPile.length}</span></div>
        <div class="pile-label">DISCARD</div></div>
      <button class="end-turn" id="end-turn" ${battle.over ? "disabled" : ""}>END<br>TURN ⏭️</button>
    </div>
  </div>`;
}

// Floating damage / heal numbers over a fighter, then they fade on their own.
function floatNumbers(events) {
  for (const ev of events || []) {
    const host = ev.uid === "hero"
      ? document.querySelector('[data-fighter="hero"]')
      : document.querySelector(`[data-enemy="${ev.uid}"]`);
    if (!host) continue;
    const el = document.createElement("div");
    el.className = `float-num ${ev.kind === "heal" ? "heal" : ev.kind === "blocked" ? "blocked" : ""}`;
    el.textContent = ev.text;
    host.appendChild(el);
    if (ev.kind === "dmg") { host.classList.remove("shake"); void host.offsetWidth; host.classList.add("shake"); }
    setTimeout(() => el.remove(), 1050);
  }
}

function renderReward(run, choices, gold) {
  renderTopBar(run);
  stage().innerHTML = `<div class="screen-center">
    <div class="game-title" style="font-size:46px">⚔️ VICTORY!</div>
    <p class="reward-gold">+${gold} 🪙 gold · Choose 1 card to add to your deck (${run.deck.length} cards)</p>
    <div class="choice-row">${choices.map((id, i) =>
      cardHtml(makeCard(id), { attrs: `data-reward="${i}"`, key: i + 1 })).join("")}</div>
    <button class="skip-button" id="skip-reward">Skip — keep the deck lean</button>
  </div>`;
}

function renderRelic(run, relic, heading) {
  renderTopBar(run);
  stage().innerHTML = `<div class="screen-center">
    <div class="game-title" style="font-size:44px">${heading}</div>
    ${relic ? `<div class="relic-offer">${relic.icon}</div>
      <div class="relic-name">${esc(relic.name)}</div>
      <p class="game-subtitle">${esc(relic.text)}</p>`
      : `<p class="game-subtitle">The chest holds only warm ashes. Heal 8 HP instead.</p>`}
    <button class="big-button" id="take-relic">${relic ? "TAKE IT" : "REST A MOMENT"}</button>
  </div>`;
}

function renderRest(run) {
  renderTopBar(run);
  const heal = Math.round(run.maxHp * 0.3);
  stage().innerHTML = `<div class="screen-center">
    <div class="game-title" style="font-size:46px">🔥 REST SITE</div>
    <p class="game-subtitle">A quiet ember shrine. HP ${run.hp}/${run.maxHp}. Choose one:</p>
    <div class="howto">
      <div><b>❤️</b><button class="big-button" id="rest-heal" style="font-size:19px;padding:11px 24px">
        Heal ${heal} HP</button></div>
      <div><b>🔨</b><button class="big-button" id="rest-upgrade" style="font-size:19px;padding:11px 24px">
        Upgrade a card</button></div>
    </div>
  </div>`;
}

function renderUpgrade(run) {
  renderTopBar(run);
  const upgradable = run.deck.map((card, i) => ({ card, i })).filter(({ card }) => !card.upgraded);
  stage().innerHTML = `<div class="screen-center">
    <div class="game-title" style="font-size:40px">🔨 UPGRADE WHICH CARD?</div>
    <div class="choice-row" style="flex-wrap:wrap;max-width:1060px">
      ${upgradable.slice(0, 10).map(({ card, i }) =>
        cardHtml(card, { attrs: `data-upgrade="${i}"` })).join("")}
    </div>
    <button class="skip-button" id="skip-upgrade">Never mind</button>
  </div>`;
}

function renderEnd(run, won) {
  renderTopBar(run);
  stage().innerHTML = `<div class="screen-center">
    <div class="game-title" style="font-size:60px">${won ? "🌅 THE EMBER IS FREE!" : "💀 THE DESCENT CLAIMS YOU"}</div>
    <p class="game-subtitle">${won
      ? `The Magma Lord cools to stone. You climbed out with ${run.hp} HP, ${run.gold} gold,
         a ${run.deck.length}-card deck and ${run.relics.length} relics.`
      : `You fell on floor ${run.floor + 1} with a ${run.deck.length}-card deck.
         Every run draws differently — build again, descend again.`}</p>
    <button class="big-button" id="start-run">▶ NEW RUN</button>
  </div>`;
}

function renderDeckOverlay(run) {
  document.getElementById("deck-list").innerHTML =
    run.deck.map((card) => cardHtml(card)).join("");
  document.getElementById("deck-overlay").hidden = false;
}

let toastTimer = null;
function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

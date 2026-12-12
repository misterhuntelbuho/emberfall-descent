// cards.js — the card pool, starter deck, relics and enemy roster for Emberfall Descent.
// Every name, creature and effect here is original to this game.

// Card fields: cost (energy), kind (attack/skill/power), rarity, icon, text shown on the
// card face, and fx: the numbers battle.js applies. dmg hits the chosen enemy, dmgAll hits
// every enemy, hits repeats the damage, block guards you, draw pulls cards, energy refunds,
// poison ticks at the enemy's turn start, vuln makes an enemy take +50% damage, weak makes
// it deal 25% less, strength adds to every hit you deal, heal restores HP, exhaust removes
// the card for the rest of the battle.
const CARD_POOL = {
  ember_strike: { name: "Ember Strike", cost: 1, kind: "attack", rarity: "starter", icon: "🗡️",
    text: "Deal 6 damage.", fx: { dmg: 6 } },
  ash_guard:    { name: "Ash Guard", cost: 1, kind: "skill", rarity: "starter", icon: "🛡️",
    text: "Gain 5 Block.", fx: { block: 5 } },
  cinder_bolt:  { name: "Cinder Bolt", cost: 1, kind: "attack", rarity: "common", icon: "✨",
    text: "Deal 4 damage. Draw 1 card.", fx: { dmg: 4, draw: 1 } },
  twin_fangs:   { name: "Twin Fangs", cost: 1, kind: "attack", rarity: "common", icon: "🐺",
    text: "Deal 3 damage twice.", fx: { dmg: 3, hits: 2 } },
  venom_dart:   { name: "Venom Dart", cost: 1, kind: "attack", rarity: "common", icon: "☠️",
    text: "Deal 3 damage. Apply 3 Poison.", fx: { dmg: 3, poison: 3 } },
  stone_skin:   { name: "Stone Skin", cost: 1, kind: "skill", rarity: "common", icon: "🪨",
    text: "Gain 8 Block.", fx: { block: 8 } },
  kindle:       { name: "Kindle", cost: 0, kind: "skill", rarity: "common", icon: "🕯️",
    text: "Gain 1 Energy. Exhaust.", fx: { energy: 1, exhaust: true } },
  battle_rhythm:{ name: "Battle Rhythm", cost: 1, kind: "skill", rarity: "common", icon: "🥁",
    text: "Draw 2 cards.", fx: { draw: 2 } },
  sweeping_arc: { name: "Sweeping Arc", cost: 1, kind: "attack", rarity: "common", icon: "🌙",
    text: "Deal 5 damage to ALL enemies.", fx: { dmgAll: 5 } },
  sap_strength: { name: "Sap Strength", cost: 1, kind: "skill", rarity: "common", icon: "🍂",
    text: "Apply 2 Weak. Gain 4 Block.", fx: { weak: 2, block: 4 } },
  crack_armor:  { name: "Crack Armor", cost: 1, kind: "attack", rarity: "common", icon: "🔨",
    text: "Deal 5 damage. Apply 2 Vulnerable.", fx: { dmg: 5, vuln: 2 } },
  second_wind:  { name: "Second Wind", cost: 1, kind: "skill", rarity: "uncommon", icon: "🌬️",
    text: "Heal 5 HP. Draw 1 card. Exhaust.", fx: { heal: 5, draw: 1, exhaust: true } },
  furnace_heart:{ name: "Furnace Heart", cost: 1, kind: "power", rarity: "uncommon", icon: "❤️‍🔥",
    text: "Gain 2 Strength.", fx: { strength: 2 } },
  iron_wall:    { name: "Iron Wall", cost: 2, kind: "skill", rarity: "uncommon", icon: "🧱",
    text: "Gain 14 Block.", fx: { block: 14 } },
  rending_claw: { name: "Rending Claw", cost: 2, kind: "attack", rarity: "uncommon", icon: "🦁",
    text: "Deal 14 damage.", fx: { dmg: 14 } },
  toxic_cloud:  { name: "Toxic Cloud", cost: 1, kind: "skill", rarity: "uncommon", icon: "🌫️",
    text: "Apply 4 Poison to ALL enemies.", fx: { poisonAll: 4 } },
  ember_dance:  { name: "Ember Dance", cost: 1, kind: "skill", rarity: "uncommon", icon: "💃",
    text: "Gain 6 Block. Draw 1 card.", fx: { block: 6, draw: 1 } },
  adrenaline:   { name: "Adrenaline Rush", cost: 0, kind: "skill", rarity: "uncommon", icon: "⚡",
    text: "Gain 1 Energy. Draw 1 card. Exhaust.", fx: { energy: 1, draw: 1, exhaust: true } },
  executioner:  { name: "Executioner", cost: 2, kind: "attack", rarity: "rare", icon: "🪓",
    text: "Deal 10 damage. Double vs Vulnerable.", fx: { dmg: 10, execute: true } },
  meteor_fall:  { name: "Meteor Fall", cost: 3, kind: "attack", rarity: "rare", icon: "☄️",
    text: "Deal 18 damage to ALL enemies.", fx: { dmgAll: 18 } },
  phoenix_pact: { name: "Phoenix Pact", cost: 2, kind: "power", rarity: "rare", icon: "🦅",
    text: "Gain 3 Strength. Heal 6 HP.", fx: { strength: 3, heal: 6 } },
  aegis_of_dawn:{ name: "Aegis of Dawn", cost: 2, kind: "skill", rarity: "rare", icon: "🌅",
    text: "Gain 12 Block. Draw 2 cards.", fx: { block: 12, draw: 2 } },
  thousand_cuts:{ name: "Thousand Cuts", cost: 2, kind: "attack", rarity: "rare", icon: "🌪️",
    text: "Deal 2 damage 5 times.", fx: { dmg: 2, hits: 5 } },
};

const STARTER_DECK = [
  "ember_strike", "ember_strike", "ember_strike", "ember_strike",
  "ash_guard", "ash_guard", "ash_guard", "ash_guard",
  "cinder_bolt", "venom_dart",
];

// Relics are passive run-long bonuses found in treasure rooms and dropped by elites.
const RELICS = [
  { id: "ember_charm", icon: "🔶", name: "Ember Charm", text: "+1 Energy on turn 1 of each battle." },
  { id: "thick_hide", icon: "🦏", name: "Thick Hide", text: "Start each battle with 6 Block." },
  { id: "venom_vial", icon: "🧪", name: "Venom Vial", text: "Enemies start each battle with 2 Poison." },
  { id: "war_drum", icon: "🪘", name: "War Drum", text: "Draw 1 extra card on turn 1." },
  { id: "bloodstone", icon: "🩸", name: "Bloodstone", text: "Heal 3 HP after each battle won." },
  { id: "glass_eye", icon: "👁️", name: "Glass Eye", text: "+10 max HP, heal 10 now." },
];

// Enemy roster: hp range, sprite, and an intent deck battle.js cycles through.
// Intent kinds: attack (hit for n), multi (hit n x times), block, buff (gain strength),
// poison (you take n at your turn start), debuff (you gain weak/vulnerable).
const ENEMIES = {
  ash_imp:   { name: "Ash Imp", icon: "👹", hp: [16, 20],
    moves: [{ kind: "attack", n: 6 }, { kind: "attack", n: 8 }, { kind: "block", n: 6 }] },
  cave_bat:  { name: "Cave Bat", icon: "🦇", hp: [13, 17],
    moves: [{ kind: "multi", n: 3, times: 2 }, { kind: "attack", n: 7 }] },
  spore_toad:{ name: "Spore Toad", icon: "🐸", hp: [20, 25],
    moves: [{ kind: "poison", n: 3 }, { kind: "attack", n: 7 }, { kind: "block", n: 8 }] },
  rust_knight:{ name: "Rust Knight", icon: "🤺", hp: [30, 36],
    moves: [{ kind: "attack", n: 10 }, { kind: "block", n: 10 }, { kind: "buff", n: 2 }] },
  ember_witch:{ name: "Ember Witch", icon: "🧙", hp: [24, 29],
    moves: [{ kind: "debuff", n: 1 }, { kind: "attack", n: 9 }, { kind: "poison", n: 4 }] },
  stone_golem:{ name: "Stone Golem", icon: "🗿", hp: [38, 46], elite: true,
    moves: [{ kind: "attack", n: 14 }, { kind: "block", n: 14 }, { kind: "multi", n: 5, times: 2 }] },
  dread_harpy:{ name: "Dread Harpy", icon: "🦅", hp: [32, 38], elite: true,
    moves: [{ kind: "multi", n: 4, times: 3 }, { kind: "debuff", n: 1 }, { kind: "attack", n: 12 }] },
  magma_lord:{ name: "MAGMA LORD", icon: "🌋", hp: [88, 88], boss: true,
    moves: [{ kind: "attack", n: 13 }, { kind: "buff", n: 2 }, { kind: "multi", n: 6, times: 2 },
            { kind: "poison", n: 4 }, { kind: "attack", n: 18 }] },
};

// Which packs can appear on a normal floor, an elite floor, and the boss floor.
const ENCOUNTERS = {
  normal: [["ash_imp", "cave_bat"], ["spore_toad"], ["ash_imp", "ash_imp"],
           ["cave_bat", "cave_bat", "ash_imp"], ["rust_knight"], ["ember_witch", "cave_bat"],
           ["spore_toad", "ash_imp"], ["rust_knight", "cave_bat"]],
  elite: [["stone_golem"], ["dread_harpy", "cave_bat"], ["stone_golem", "ash_imp"]],
  boss: [["magma_lord", "ash_imp"]],
};

// A card instance in a deck: its pool id plus whether a rest site upgraded it (+numbers).
function makeCard(id, upgraded) { return { id, upgraded: !!upgraded }; }

// The numbers a card actually plays with, upgrade bonus included.
function cardFx(card) {
  const base = CARD_POOL[card.id].fx;
  if (!card.upgraded) return base;
  const fx = { ...base };
  if (fx.dmg) fx.dmg += 3;
  if (fx.dmgAll) fx.dmgAll += 3;
  if (fx.block) fx.block += 3;
  if (fx.poison) fx.poison += 2;
  if (fx.poisonAll) fx.poisonAll += 2;
  if (fx.heal) fx.heal += 3;
  if (fx.strength) fx.strength += 1;
  return fx;
}

function cardLabel(card) {
  const c = CARD_POOL[card.id];
  return c.name + (card.upgraded ? "+" : "");
}

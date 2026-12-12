// Card, relic and potion definitions for EMBERFALL.
// A card definition is pure data; combat.js interprets the effect fields:
//   dmg / hits / aoe      damage (per hit), number of hits, hits every enemy
//   block                 gain Block
//   draw / energy         draw cards / gain energy this turn
//   poison / vulnerable / weak   status applied to the target (or all with aoe)
//   strength              permanent Strength for the combat
//   blockToDmg            deal damage equal to your current Block
//   poisonMult            multiply the target's Poison (rounded up)
//   discardForDmg         discard a random card, deal that much extra damage
//   exhaust               the card is exhausted instead of discarded
//   selfDmg / heal        lose HP / heal HP
//   thorns                gain Thorns for the combat
//   retainBlock           Block no longer expires at the start of your turn
//   doubleBlock           double your current Block
//   dmgPerExhaust         damage grows with cards exhausted this combat
//   vulnerableSelf        apply Vulnerable to yourself (a drawback)
//   drawIfExhausted       draw cards equal to cards exhausted this combat (cap 4)
// `up` holds the upgraded values that replace fields when the card is upgraded.

export const CARDS = {
  // ---- starting deck ----
  strike:   { name: 'Ember Strike', type: 'attack', cost: 1, rarity: 'starter', target: 'enemy',
              dmg: 6, up: { dmg: 9 }, art: 'blade', hue: 18,
              text: 'Deal <b>{dmg}</b> damage.' },
  guard:    { name: 'Ashen Guard', type: 'skill', cost: 1, rarity: 'starter', target: 'self',
              block: 5, up: { block: 8 }, art: 'shield', hue: 210,
              text: 'Gain <b>{block}</b> Block.' },
  kindle:   { name: 'Kindle', type: 'skill', cost: 0, rarity: 'starter', target: 'self',
              draw: 1, up: { draw: 2 }, art: 'flame', hue: 36,
              text: 'Draw <b>{draw}</b> card(s).' },

  // ---- common attacks ----
  twinFangs:{ name: 'Twin Fangs', type: 'attack', cost: 1, rarity: 'common', target: 'enemy',
              dmg: 4, hits: 2, up: { dmg: 5 }, art: 'fangs', hue: 350,
              text: 'Deal <b>{dmg}</b> damage <b>2</b> times.' },
  venomDart:{ name: 'Venom Dart', type: 'attack', cost: 1, rarity: 'common', target: 'enemy',
              dmg: 3, poison: 4, up: { dmg: 4, poison: 6 }, art: 'dart', hue: 110,
              text: 'Deal <b>{dmg}</b> damage. Apply <b>{poison}</b> Poison.' },
  shatter:  { name: 'Shatterpoint', type: 'attack', cost: 1, rarity: 'common', target: 'enemy',
              dmg: 7, vulnerable: 1, up: { dmg: 9, vulnerable: 2 }, art: 'crack', hue: 265,
              text: 'Deal <b>{dmg}</b> damage. Apply <b>{vulnerable}</b> Vulnerable.' },
  sweep:    { name: 'Cinder Sweep', type: 'attack', cost: 1, rarity: 'common', target: 'all',
              dmg: 5, aoe: true, up: { dmg: 7 }, art: 'wave', hue: 24,
              text: 'Deal <b>{dmg}</b> damage to <b>ALL</b> enemies.' },
  heavyBlow:{ name: 'Anvil Blow', type: 'attack', cost: 2, rarity: 'common', target: 'enemy',
              dmg: 14, up: { dmg: 19 }, art: 'anvil', hue: 200,
              text: 'Deal <b>{dmg}</b> damage.' },
  siphon:   { name: 'Blood Siphon', type: 'attack', cost: 1, rarity: 'common', target: 'enemy',
              dmg: 6, heal: 3, exhaust: true, up: { dmg: 8, heal: 5 }, art: 'drop', hue: 345,
              text: 'Deal <b>{dmg}</b> damage. Heal <b>{heal}</b> HP. Exhaust.' },
  discardBlade:{ name: 'Kindling Blade', type: 'attack', cost: 0, rarity: 'common', target: 'enemy',
              dmg: 5, discardForDmg: 4, up: { dmg: 7, discardForDmg: 6 }, art: 'blade', hue: 42,
              text: 'Deal <b>{dmg}</b> damage. Discard a random card: deal <b>{discardForDmg}</b> more.' },

  // ---- common skills ----
  brace:    { name: 'Brace', type: 'skill', cost: 1, rarity: 'common', target: 'self',
              block: 8, up: { block: 11 }, art: 'shield', hue: 215,
              text: 'Gain <b>{block}</b> Block.' },
  smokeVeil:{ name: 'Smoke Veil', type: 'skill', cost: 1, rarity: 'common', target: 'all',
              weak: 1, aoe: true, block: 4, up: { weak: 2, block: 6 }, art: 'smoke', hue: 280,
              text: 'Apply <b>{weak}</b> Weak to <b>ALL</b> enemies. Gain <b>{block}</b> Block.' },
  toxicCloud:{ name: 'Toxic Cloud', type: 'skill', cost: 1, rarity: 'common', target: 'all',
              poison: 3, aoe: true, up: { poison: 5 }, art: 'cloud', hue: 95,
              text: 'Apply <b>{poison}</b> Poison to <b>ALL</b> enemies.' },
  adrenaline:{ name: 'Adrenaline', type: 'skill', cost: 0, rarity: 'common', target: 'self',
              energy: 1, exhaust: true, up: { energy: 2 }, art: 'bolt', hue: 48,
              text: 'Gain <b>{energy}</b> Energy. Exhaust.' },
  deepBreath:{ name: 'Deep Breath', type: 'skill', cost: 1, rarity: 'common', target: 'self',
              draw: 2, block: 3, up: { draw: 3, block: 4 }, art: 'wind', hue: 175,
              text: 'Draw <b>{draw}</b> cards. Gain <b>{block}</b> Block.' },
  bloodPact:{ name: 'Blood Pact', type: 'skill', cost: 0, rarity: 'common', target: 'self',
              selfDmg: 3, draw: 2, up: { draw: 3 }, art: 'drop', hue: 355,
              text: 'Lose <b>{selfDmg}</b> HP. Draw <b>{draw}</b> cards.' },

  // ---- uncommon ----
  bulwarkSlam:{ name: 'Bulwark Slam', type: 'attack', cost: 1, rarity: 'uncommon', target: 'enemy',
              blockToDmg: true, up: { block: 6 }, art: 'wall', hue: 205,
              text: 'Deal damage equal to your <b>Block</b>.{upNote}' },
  catalyst: { name: 'Catalyst', type: 'skill', cost: 1, rarity: 'uncommon', target: 'enemy',
              poisonMult: 2, exhaust: true, up: { poisonMult: 3 }, art: 'flask', hue: 125,
              text: '<b>Multiply</b> the target\'s Poison by <b>{poisonMult}</b>. Exhaust.' },
  venomFangs:{ name: 'Venom Fangs', type: 'attack', cost: 2, rarity: 'uncommon', target: 'enemy',
              dmg: 8, poison: 6, up: { dmg: 10, poison: 9 }, art: 'fangs', hue: 130,
              text: 'Deal <b>{dmg}</b> damage. Apply <b>{poison}</b> Poison.' },
  echoStrike:{ name: 'Echo Strike', type: 'attack', cost: 1, rarity: 'uncommon', target: 'enemy',
              dmg: 4, hits: 3, up: { dmg: 5 }, art: 'echo', hue: 190,
              text: 'Deal <b>{dmg}</b> damage <b>3</b> times.' },
  ironStance:{ name: 'Iron Stance', type: 'power', cost: 1, rarity: 'uncommon', target: 'self',
              strength: 2, up: { strength: 3 }, art: 'fist', hue: 30,
              text: 'Gain <b>{strength}</b> Strength.' },
  thornmail:{ name: 'Thornmail', type: 'power', cost: 1, rarity: 'uncommon', target: 'self',
              thorns: 3, up: { thorns: 5 }, art: 'thorn', hue: 150,
              text: 'Gain <b>{thorns}</b> Thorns. Attackers take that much damage.' },
  secondWind:{ name: 'Second Wind', type: 'skill', cost: 1, rarity: 'uncommon', target: 'self',
              drawIfExhausted: true, block: 6, up: { block: 9 }, art: 'wind', hue: 165,
              text: 'Gain <b>{block}</b> Block. Draw a card for each card <b>Exhausted</b> this combat (max 4).' },
  reckless:{ name: 'Reckless Charge', type: 'attack', cost: 0, rarity: 'uncommon', target: 'enemy',
              dmg: 10, vulnerableSelf: 1, up: { dmg: 14 }, art: 'charge', hue: 8,
              text: 'Deal <b>{dmg}</b> damage. Gain <b>1</b> Vulnerable.' },
  fortify:  { name: 'Fortify', type: 'skill', cost: 2, rarity: 'uncommon', target: 'self',
              block: 12, draw: 1, up: { block: 16, draw: 2 }, art: 'wall', hue: 220,
              text: 'Gain <b>{block}</b> Block. Draw <b>{draw}</b> card(s).' },
  corpseBloom:{ name: 'Corpse Bloom', type: 'skill', cost: 1, rarity: 'uncommon', target: 'enemy',
              poison: 5, heal: 4, exhaust: true, up: { poison: 7, heal: 6 }, art: 'bloom', hue: 320,
              text: 'Apply <b>{poison}</b> Poison. Heal <b>{heal}</b> HP. Exhaust.' },

  // ---- rare ----
  immolate: { name: 'Immolate', type: 'attack', cost: 2, rarity: 'rare', target: 'all',
              dmg: 13, aoe: true, vulnerable: 1, up: { dmg: 17 }, art: 'flame', hue: 14,
              text: 'Deal <b>{dmg}</b> damage to <b>ALL</b> enemies. Apply <b>1</b> Vulnerable to all.' },
  aegisHeart:{ name: 'Aegis Heart', type: 'power', cost: 2, rarity: 'rare', target: 'self',
              retainBlock: true, block: 8, up: { block: 12, cost: 1 }, art: 'heart', hue: 200,
              text: 'Your <b>Block</b> no longer expires. Gain <b>{block}</b> Block.' },
  doubleAegis:{ name: 'Mirror Aegis', type: 'skill', cost: 1, rarity: 'rare', target: 'self',
              doubleBlock: true, up: { draw: 1 }, art: 'mirror', hue: 230,
              text: '<b>Double</b> your Block.{upNote}' },
  pyreJudgment:{ name: 'Pyre Judgment', type: 'attack', cost: 2, rarity: 'rare', target: 'enemy',
              dmg: 9, dmgPerExhaust: 3, up: { dmg: 12, dmgPerExhaust: 4 }, art: 'pyre', hue: 26,
              text: 'Deal <b>{dmg}</b> damage, plus <b>{dmgPerExhaust}</b> for each card <b>Exhausted</b> this combat.' },
  grandDesign:{ name: 'Grand Design', type: 'skill', cost: 1, rarity: 'rare', target: 'self',
              draw: 3, energy: 1, exhaust: true, up: { draw: 4 }, art: 'star', hue: 265,
              text: 'Draw <b>{draw}</b> cards. Gain <b>1</b> Energy. Exhaust.' },
  venomRequiem:{ name: 'Venom Requiem', type: 'attack', cost: 2, rarity: 'rare', target: 'all',
              poison: 7, aoe: true, dmg: 4, up: { poison: 10, dmg: 6 }, art: 'note', hue: 105,
              text: 'Deal <b>{dmg}</b> damage and apply <b>{poison}</b> Poison to <b>ALL</b> enemies.' },
};

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'kindle',
];

export const REWARD_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');

// Relics: passive run-long bonuses. `icon` is a single glyph drawn in the top bar.
export const RELICS = {
  emberHeart:  { name: 'Ember Heart', icon: '♥', text: 'Heal 6 HP after every combat.' },
  warDrum:     { name: 'War Drum', icon: '◉', text: 'Start each combat with 1 Strength.' },
  ironTeeth:   { name: 'Iron Teeth', icon: '♜', text: 'Start each combat with 8 Block.' },
  luckyCoin:   { name: 'Lucky Coin', icon: '◎', text: 'Gain 25% more gold from combat.' },
  venomVial:   { name: 'Venom Vial', icon: '☠', text: 'Your Poison deals +1 damage per tick.' },
  swiftBoots:  { name: 'Swift Boots', icon: '»', text: 'Draw 1 extra card on the first turn of each combat.' },
  bloodAmulet: { name: 'Blood Amulet', icon: '♦', text: 'Max HP +12. Heal 12 HP now.' },
  mirrorShard: { name: 'Mirror Shard', icon: '◇', text: 'The first Attack each combat deals double damage.' },
  ashCrown:    { name: 'Ash Crown', icon: '♛', text: '+1 Energy every turn. (Boss relic)' },
  thornCollar: { name: 'Thorn Collar', icon: '✿', text: 'Start each combat with 3 Thorns.' },
};

// Potions: one-shot, click in the top bar during combat.
export const POTIONS = {
  firePotion:   { name: 'Fire Potion', icon: '✹', color: '#ff7a2f', text: 'Deal 20 damage to a random enemy.' },
  blockPotion:  { name: 'Stone Potion', icon: '⬣', color: '#7db4ff', text: 'Gain 12 Block.' },
  energyPotion: { name: 'Spark Potion', icon: '⚡', color: '#f5c542', text: 'Gain 2 Energy.' },
  poisonPotion: { name: 'Venom Potion', icon: '☠', color: '#9be15d', text: 'Apply 8 Poison to ALL enemies.' },
  healPotion:   { name: 'Ember Tonic', icon: '♥', color: '#e5484d', text: 'Heal 15 HP.' },
};

// Resolve a card instance {id, upgraded} to its effective definition.
export function cardDef(instance) {
  const base = CARDS[instance.id];
  if (!instance.upgraded || !base.up) return base;
  return { ...base, ...base.up };
}

export function cardText(instance) {
  const def = cardDef(instance);
  let text = def.text.replace(/\{(\w+)\}/g, (_, key) => {
    if (key === 'upNote') {
      if (instance.id === 'bulwarkSlam' && instance.upgraded) return ' Gain <b>6</b> Block.';
      if (instance.id === 'doubleAegis' && instance.upgraded) return ' Draw <b>1</b> card.';
      return '';
    }
    return def[key] ?? '';
  });
  if (def.exhaust && !text.includes('Exhaust')) text += ' Exhaust.';
  return text;
}

export function cardDisplayName(instance) {
  return CARDS[instance.id].name + (instance.upgraded ? '+' : '');
}

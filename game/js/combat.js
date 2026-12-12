// Turn-based card combat engine for EMBERFALL.
// Pure state transitions: main.js owns the run, render.js draws, and every
// function here mutates the combat state and reports events (damage numbers,
// deaths, log lines) through the `fx` callback list so the UI can animate.

import { cardDef } from './cards.js';
import { ENEMIES } from './enemies.js';

let uidCounter = 1;
export const nextUid = () => uidCounter++;

export function makeCardInstance(id, upgraded = false) {
  return { uid: nextUid(), id, upgraded };
}

function freshStatuses() {
  return { poison: 0, vulnerable: 0, weak: 0, strength: 0, ritual: 0, thorns: 0 };
}

export function startCombat(run, enemyIds, rng) {
  const enemies = enemyIds.map((id) => {
    const def = ENEMIES[id];
    const hp = rng.int(def.hp[0], def.hp[1]);
    return {
      uid: nextUid(), id, name: def.name, art: def.art, hue: def.hue, tier: def.tier,
      hp, maxHp: hp, block: 0, statuses: freshStatuses(), intent: null, lastMove: -1,
    };
  });
  const combat = {
    enemies,
    drawPile: rng.shuffle(run.deck.map((c) => ({ ...c, uid: nextUid() }))),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 0, maxEnergy: 3 + (run.relics.includes('ashCrown') ? 1 : 0),
    heroBlock: run.relics.includes('ironTeeth') ? 8 : 0,
    heroStatuses: freshStatuses(),
    retainBlock: false,
    turn: 0,
    cardsPlayed: 0,
    firstAttackDone: false,
    over: false, victory: false,
    log: [],
  };
  if (run.relics.includes('warDrum')) combat.heroStatuses.strength += 1;
  if (run.relics.includes('thornCollar')) combat.heroStatuses.thorns += 3;
  for (const enemy of enemies) rollIntent(enemy, rng);
  return combat;
}

export function rollIntent(enemy, rng) {
  const moves = ENEMIES[enemy.id].moves;
  let idx = rng.int(0, moves.length - 1);
  // Avoid repeating a noRepeat buff twice in a row; also soften pure repeats.
  for (let tries = 0; tries < 4 && idx === enemy.lastMove && moves[idx].noRepeat; tries++) {
    idx = rng.int(0, moves.length - 1);
  }
  enemy.lastMove = idx;
  enemy.intent = { ...moves[idx] };
  return enemy.intent;
}

export function intentText(enemy) {
  const m = enemy.intent;
  if (!m) return '';
  const str = enemy.statuses.strength;
  switch (m.kind) {
    case 'attack': {
      const per = Math.max(0, m.dmg + str);
      return m.hits > 1 ? `${per} × ${m.hits}` : `${per}`;
    }
    case 'attackDebuff': return `${Math.max(0, m.dmg + str)} + hex`;
    case 'defend': return `Block ${m.block}`;
    case 'buff': return m.ritual ? `Ritual +${m.ritual}` : `Strength +${m.strength}`;
    case 'debuff': return m.weak && m.vulnerable ? 'Weak + Vuln' : m.weak ? `Weak ${m.weak}` : `Vuln ${m.vulnerable}`;
    default: return m.label;
  }
}

export function intentClass(enemy) {
  const k = enemy.intent?.kind;
  if (k === 'attack' || k === 'attackDebuff') return 'attack';
  if (k === 'defend') return 'defend';
  if (k === 'buff') return 'buff';
  return 'debuff';
}

function drawCards(combat, count, fx) {
  for (let i = 0; i < count; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = combat.discardPile;
      combat.discardPile = [];
      // Fisher-Yates with Math.random is fine here: reshuffles need no seed.
      for (let j = combat.drawPile.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [combat.drawPile[j], combat.drawPile[k]] = [combat.drawPile[k], combat.drawPile[j]];
      }
      fx.push({ type: 'log', text: 'Discard pile shuffled into the draw pile.' });
    }
    if (combat.hand.length >= 10) return;
    combat.hand.push(combat.drawPile.pop());
  }
}

export function beginHeroTurn(run, combat, fx) {
  combat.turn += 1;
  if (!combat.retainBlock) combat.heroBlock = 0;
  combat.energy = combat.maxEnergy;
  const opening = combat.turn === 1 && run.relics.includes('swiftBoots') ? 6 : 5;
  drawCards(combat, opening, fx);
  fx.push({ type: 'log', text: `— Turn ${combat.turn}: your move —` });
}

// Damage to an enemy, honouring Vulnerable (+50%) and Block.
function damageEnemy(run, combat, enemy, raw, fx, source = 'card') {
  if (enemy.hp <= 0) return 0;
  let amount = raw;
  if (enemy.statuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp = Math.max(0, enemy.hp - dealt);
  fx.push({ type: 'enemyHit', uid: enemy.uid, amount: dealt, blocked, source });
  if (enemy.hp <= 0) fx.push({ type: 'enemyDown', uid: enemy.uid, name: enemy.name });
  checkVictory(combat, fx);
  return dealt;
}

function damageHero(run, combat, raw, fx, attacker = null) {
  let amount = raw;
  if (combat.heroStatuses.vulnerable > 0) amount = Math.floor(amount * 1.5);
  const blocked = Math.min(combat.heroBlock, amount);
  combat.heroBlock -= blocked;
  const dealt = amount - blocked;
  run.hp = Math.max(0, run.hp - dealt);
  fx.push({ type: 'heroHit', amount: dealt, blocked });
  if (attacker && combat.heroStatuses.thorns > 0 && attacker.hp > 0) {
    damageEnemy(run, combat, attacker, combat.heroStatuses.thorns, fx, 'thorns');
  }
  if (run.hp <= 0) { combat.over = true; combat.victory = false; }
  return dealt;
}

function checkVictory(combat, fx) {
  if (!combat.over && combat.enemies.every((e) => e.hp <= 0)) {
    combat.over = true;
    combat.victory = true;
    fx.push({ type: 'victory' });
  }
}

export function canPlay(combat, instance) {
  return !combat.over && cardDef(instance).cost <= combat.energy;
}

// Play a card from hand. `targetUid` is required for single-target cards.
export function playCard(run, combat, instance, targetUid, fx) {
  const def = cardDef(instance);
  if (!canPlay(combat, instance)) return false;
  const handIdx = combat.hand.findIndex((c) => c.uid === instance.uid);
  if (handIdx < 0) return false;
  combat.hand.splice(handIdx, 1);
  combat.energy -= def.cost;
  combat.cardsPlayed += 1;

  const living = combat.enemies.filter((e) => e.hp > 0);
  const targets = def.target === 'all' ? living
    : def.target === 'enemy' ? living.filter((e) => e.uid === targetUid)
    : [];
  if (def.target === 'enemy' && targets.length === 0) return false;

  fx.push({ type: 'log', text: `You play ${def.name}${instance.upgraded ? '+' : ''}.` });

  if (def.discardForDmg && combat.hand.length > 0) {
    const idx = Math.floor(Math.random() * combat.hand.length);
    const [discarded] = combat.hand.splice(idx, 1);
    combat.discardPile.push(discarded);
    fx.push({ type: 'log', text: `Discarded ${cardDef(discarded).name} for +${def.discardForDmg} damage.` });
  }

  // Damage: base + Strength, per hit; Mirror Shard doubles the first attack.
  let perHit = (def.dmg ?? 0) + (def.dmg ? combat.heroStatuses.strength : 0);
  if (def.dmgPerExhaust) perHit += def.dmgPerExhaust * combat.exhaustPile.length;
  if (def.blockToDmg) perHit = combat.heroBlock + (def.block ? 0 : 0);
  if (def.type === 'attack' && run.relics.includes('mirrorShard') && !combat.firstAttackDone) {
    perHit *= 2;
    fx.push({ type: 'log', text: 'Mirror Shard doubles the blow!' });
  }
  if (def.type === 'attack') combat.firstAttackDone = true;
  const bonus = def.discardForDmg ?? 0;
  if (perHit > 0 || def.blockToDmg) {
    for (const enemy of targets) {
      for (let h = 0; h < (def.hits ?? 1); h++) {
        damageEnemy(run, combat, enemy, perHit + (h === 0 ? bonus : 0), fx);
      }
    }
  }

  for (const enemy of targets) {
    if (def.poison) { enemy.statuses.poison += def.poison; fx.push({ type: 'status', uid: enemy.uid, text: `Poison ${enemy.statuses.poison}` }); }
    if (def.vulnerable) enemy.statuses.vulnerable += def.vulnerable;
    if (def.weak) enemy.statuses.weak += def.weak;
    if (def.poisonMult && enemy.statuses.poison > 0) {
      enemy.statuses.poison = Math.ceil(enemy.statuses.poison * def.poisonMult);
      fx.push({ type: 'status', uid: enemy.uid, text: `Poison ${enemy.statuses.poison}!` });
    }
  }

  if (def.block) {
    combat.heroBlock += def.block;
    fx.push({ type: 'heroBlock', amount: def.block });
  }
  if (def.doubleBlock) {
    combat.heroBlock *= 2;
    fx.push({ type: 'heroBlock', amount: combat.heroBlock });
  }
  if (def.strength) combat.heroStatuses.strength += def.strength;
  if (def.thorns) combat.heroStatuses.thorns += def.thorns;
  if (def.retainBlock) combat.retainBlock = true;
  if (def.vulnerableSelf) combat.heroStatuses.vulnerable += def.vulnerableSelf;
  if (def.selfDmg) { run.hp = Math.max(0, run.hp - def.selfDmg); fx.push({ type: 'heroHit', amount: def.selfDmg, blocked: 0, self: true }); }
  if (def.heal) { run.hp = Math.min(run.maxHp, run.hp + def.heal); fx.push({ type: 'heroHeal', amount: def.heal }); }
  if (def.energy) combat.energy += def.energy;
  if (def.draw) drawCards(combat, def.draw, fx);
  if (def.drawIfExhausted) drawCards(combat, Math.min(4, combat.exhaustPile.length), fx);

  if (def.exhaust || def.type === 'power') combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);
  if (run.hp <= 0) { combat.over = true; combat.victory = false; }
  return true;
}

export function usePotion(run, combat, potionId, fx) {
  const living = combat.enemies.filter((e) => e.hp > 0);
  switch (potionId) {
    case 'firePotion': {
      if (!living.length) return false;
      const target = living[Math.floor(Math.random() * living.length)];
      damageEnemy(run, combat, target, 20, fx, 'potion');
      break;
    }
    case 'blockPotion': combat.heroBlock += 12; fx.push({ type: 'heroBlock', amount: 12 }); break;
    case 'energyPotion': combat.energy += 2; break;
    case 'poisonPotion':
      for (const e of living) e.statuses.poison += 8;
      break;
    case 'healPotion':
      run.hp = Math.min(run.maxHp, run.hp + 15);
      fx.push({ type: 'heroHeal', amount: 15 });
      break;
    default: return false;
  }
  fx.push({ type: 'log', text: 'Potion used.' });
  return true;
}

// End the hero turn: discard hand, tick poison, enemies act, statuses decay.
export function endHeroTurn(run, combat, rng, fx) {
  combat.discardPile.push(...combat.hand);
  combat.hand = [];

  for (const enemy of combat.enemies) {
    if (enemy.hp <= 0 || combat.over) continue;
    // Poison ticks at the start of the enemy's turn, then decays by 1.
    if (enemy.statuses.poison > 0) {
      const tick = enemy.statuses.poison + (run.relics.includes('venomVial') ? 1 : 0);
      enemy.hp = Math.max(0, enemy.hp - tick);
      enemy.statuses.poison -= 1;
      fx.push({ type: 'enemyHit', uid: enemy.uid, amount: tick, blocked: 0, source: 'poison' });
      if (enemy.hp <= 0) { fx.push({ type: 'enemyDown', uid: enemy.uid, name: enemy.name }); continue; }
    }
    enemy.block = 0;
    const move = enemy.intent;
    fx.push({ type: 'log', text: `${enemy.name} uses ${move.label}.` });
    const weakFactor = enemy.statuses.weak > 0 ? 0.75 : 1;
    if (move.kind === 'attack' || move.kind === 'attackDebuff') {
      const per = Math.floor(Math.max(0, move.dmg + enemy.statuses.strength) * weakFactor);
      for (let h = 0; h < (move.hits ?? 1); h++) {
        damageHero(run, combat, per, fx, enemy);
        if (combat.over) break;
      }
    }
    if (move.kind === 'defend') enemy.block += move.block;
    if (move.kind === 'buff') {
      if (move.strength) enemy.statuses.strength += move.strength;
      if (move.ritual) enemy.statuses.ritual += move.ritual;
    }
    if (move.weak) combat.heroStatuses.weak += move.weak;
    if (move.vulnerable) combat.heroStatuses.vulnerable += move.vulnerable;
    if (enemy.statuses.ritual > 0) enemy.statuses.strength += enemy.statuses.ritual;
    if (enemy.statuses.vulnerable > 0) enemy.statuses.vulnerable -= 1;
    if (enemy.statuses.weak > 0) enemy.statuses.weak -= 1;
    if (enemy.hp > 0) rollIntent(enemy, rng);
    if (combat.over) break;
  }

  checkVictory(combat, fx);
  if (!combat.over) {
    if (combat.heroStatuses.vulnerable > 0) combat.heroStatuses.vulnerable -= 1;
    if (combat.heroStatuses.weak > 0) combat.heroStatuses.weak -= 1;
    beginHeroTurn(run, combat, fx);
  }
}

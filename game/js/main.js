// EMBERFALL — Ashes of the Hollow Spire.
// A roguelike deckbuilder: climb a branching spire map, draft a deck card by
// card, and face the Hollow King. This module owns the run state and screens;
// combat.js is the rules engine, render.js draws cards and fighters.

import { CARDS, RELICS, POTIONS, STARTER_DECK, REWARD_POOL, cardDef } from './cards.js';
import { NORMAL_ENCOUNTERS, ELITE_ENCOUNTERS, BOSS_ENCOUNTER } from './enemies.js';
import { makeRng, generateMap, nodePos, NODE_META } from './map.js';
import {
  startCombat, beginHeroTurn, playCard, endHeroTurn, usePotion,
  canPlay, intentText, intentClass, makeCardInstance,
} from './combat.js';
import { cardElement, heroSprite, enemySprite, statusChips, esc } from './render.js';

const stage = document.getElementById('stage');
const combatBar = document.getElementById('combat-bar');
const overlay = document.getElementById('overlay');
const toastEl = document.getElementById('toast');

let run = null;       // persistent run state
let combat = null;    // active combat state, or null between rooms
let selectedUid = null;
let busy = false;     // true while enemy animations resolve
let screen = 'title';

const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------- run setup
function newRun(seed) {
  const rng = makeRng(seed);
  run = {
    seed, rng,
    hp: 72, maxHp: 72, gold: 99,
    deck: STARTER_DECK.map((id) => makeCardInstance(id)),
    relics: [], potions: [null, null, null],
    map: generateMap(rng),
    currentNodeId: null,
    stats: { combats: 0, elites: 0, cardsPlayed: 0, damageDealt: 0 },
  };
  combat = null;
  selectedUid = null;
}

function gainRelic(id) {
  if (run.relics.includes(id)) { run.gold += 40; return 'Already owned — +40 gold instead.'; }
  run.relics.push(id);
  if (id === 'bloodAmulet') { run.maxHp += 12; run.hp = Math.min(run.maxHp, run.hp + 12); }
  return null;
}

function randomRelic(exclude = []) {
  const pool = Object.keys(RELICS).filter(
    (id) => !run.relics.includes(id) && !exclude.includes(id) && id !== 'ashCrown',
  );
  return pool.length ? run.rng.pick(pool) : null;
}

function gainPotion() {
  const slot = run.potions.indexOf(null);
  if (slot < 0) return null;
  const id = run.rng.pick(Object.keys(POTIONS));
  run.potions[slot] = id;
  return id;
}

function rollRewardCards(count = 3, rarityBoost = 0) {
  const picks = [];
  const weights = { common: 62, uncommon: 30, rare: 8 + rarityBoost };
  while (picks.length < count) {
    const total = weights.common + weights.uncommon + weights.rare;
    let roll = run.rng.next() * total;
    let rarity = 'common';
    for (const r of ['common', 'uncommon', 'rare']) {
      if (roll < weights[r]) { rarity = r; break; }
      roll -= weights[r];
    }
    const pool = REWARD_POOL.filter((id) => CARDS[id].rarity === rarity && !picks.includes(id));
    if (pool.length) picks.push(run.rng.pick(pool));
  }
  return picks.map((id) => makeCardInstance(id));
}

// ---------------------------------------------------------------- top bar
function renderTopBar() {
  document.getElementById('hp-text').textContent = `${run.hp} / ${run.maxHp}`;
  document.getElementById('hp-fill').style.width = `${Math.max(0, (run.hp / run.maxHp) * 100)}%`;
  document.getElementById('gold-text').textContent = run.gold;
  const floor = run.currentNodeId ? run.map.byId[run.currentNodeId].row + 1 : 1;
  document.getElementById('floor-text').textContent = `Floor ${floor} / 13`;
  document.getElementById('deck-count').textContent = run.deck.length;
  document.getElementById('relics').innerHTML = run.relics
    .map((id) => `<div class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].icon}</div>`)
    .join('');
  document.getElementById('potions').innerHTML = run.potions
    .map((id, i) => id
      ? `<button class="potion" data-potion="${i}" title="${esc(POTIONS[id].name)} — ${esc(POTIONS[id].text)}" style="background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.75),transparent 50%),${POTIONS[id].color}">${POTIONS[id].icon}</button>`
      : '<div class="potion empty" title="Empty potion slot">·</div>')
    .join('');
  for (const btn of document.querySelectorAll('[data-potion]')) {
    btn.addEventListener('click', () => drinkPotion(Number(btn.dataset.potion)));
  }
}

let toastTimer = null;
function toast(text) {
  toastEl.textContent = text;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2600);
}

// ---------------------------------------------------------------- title
function showTitle() {
  screen = 'title';
  combatBar.classList.add('hidden');
  const seed = Math.floor(Math.random() * 900000) + 100000;
  const embers = Array.from({ length: 42 }, () => {
    const left = Math.random() * 100;
    const size = 3 + Math.random() * 6;
    const dur = 5 + Math.random() * 8;
    const delay = -Math.random() * 10;
    return `<span class="ember-dot" style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${dur}s;animation-delay:${delay}s"></span>`;
  }).join('');
  stage.innerHTML = `
    <div class="screen">
      <div class="embers">${embers}</div>
      <div class="subtitle">A roguelike deckbuilder</div>
      <h1 class="title">EMBERFALL</h1>
      <div class="subtitle">Ashes of the Hollow Spire</div>
      <p class="blurb">The spire burned, but its king still sits the throne of slag.
        Climb thirteen floors of branching rooms, draft a deck of ember, venom and iron,
        read every enemy's intent — and decide, each turn, what your three energy is worth.</p>
      <button class="big-btn" id="start-btn">Begin the Climb</button>
      <button class="ghost-btn" id="how-btn">How to Play</button>
      <div class="seed-row">RUN SEED ${seed} · DEATH IS PERMANENT · THE DECK IS YOURS TO BUILD</div>
    </div>`;
  document.getElementById('start-btn').addEventListener('click', () => {
    newRun(seed);
    renderTopBar();
    showMap();
  });
  document.getElementById('how-btn').addEventListener('click', showHelp);
}

// ---------------------------------------------------------------- map
function availableNodeIds() {
  if (!run.currentNodeId) return run.map.rows[0].map((n) => n.id);
  return run.map.byId[run.currentNodeId].next;
}

function mapSvg(interactive) {
  const { map } = run;
  const available = new Set(availableNodeIds());
  let edges = '';
  for (const row of map.rows) {
    for (const node of row) {
      const a = nodePos(map, node);
      for (const nextId of node.next) {
        const b = nodePos(map, map.byId[nextId]);
        const onPath = node.visited && map.byId[nextId].visited;
        const open = node.id === run.currentNodeId && available.has(nextId);
        edges += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
          stroke="${onPath ? '#ffb347' : open ? '#ff7a2f' : 'rgba(184,168,143,.30)'}"
          stroke-width="${onPath || open ? 4 : 2.5}" stroke-dasharray="${onPath ? '0' : '7 7'}"/>`;
      }
    }
  }
  let nodes = '';
  for (const row of map.rows) {
    for (const node of row) {
      const { x, y } = nodePos(map, node);
      const meta = NODE_META[node.kind];
      const isAvailable = interactive && available.has(node.id);
      const isCurrent = node.id === run.currentNodeId;
      const r = node.kind === 'boss' ? 27 : 17;
      nodes += `
      <g class="map-node ${isAvailable ? 'available' : ''}" data-node="${node.id}"
         opacity="${node.visited || isAvailable || isCurrent ? 1 : 0.62}">
        <circle class="ring" cx="${x}" cy="${y}" r="${r + 7}" fill="none"
          stroke="${isCurrent ? '#ffffff' : meta.color}" stroke-width="${isAvailable ? 3.5 : 1.6}"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="${node.visited ? '#3a2410' : '#1c1229'}"
          stroke="${meta.color}" stroke-width="2.5"/>
        <text x="${x}" y="${y + (node.kind === 'boss' ? 10 : 6)}" text-anchor="middle"
          font-size="${node.kind === 'boss' ? 27 : 17}" font-weight="900" fill="${meta.color}">${meta.glyph}</text>
        ${isCurrent ? `<text x="${x}" y="${y - r - 14}" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">YOU</text>` : ''}
        ${node.kind === 'boss' ? `<text x="${x}" y="${y - r - 16}" text-anchor="middle" font-size="17" font-weight="900" letter-spacing="3" fill="#ffb347">THE HOLLOW KING</text>` : ''}
      </g>`;
    }
  }
  return `<svg id="map-svg" viewBox="0 0 1000 640" role="img" aria-label="Spire map">${edges}${nodes}</svg>`;
}

function showMap() {
  screen = 'map';
  combat = null;
  combatBar.classList.add('hidden');
  renderTopBar();
  const legend = Object.entries(NODE_META)
    .filter(([k]) => k !== 'boss')
    .map(([, m]) => `<span><i style="background:${m.color}"></i>${m.label}</span>`)
    .join('');
  stage.innerHTML = `
    <div class="map-wrap">
      <div class="map-title">THE HOLLOW SPIRE</div>
      <div class="map-sub">Choose your next room. Elites guard relics; campfires heal or sharpen a card; the King waits at the top.</div>
      ${mapSvg(true)}
      <div class="map-legend">${legend}</div>
    </div>`;
  for (const g of stage.querySelectorAll('.map-node.available')) {
    g.addEventListener('click', () => enterNode(g.dataset.node));
  }
}

function enterNode(nodeId) {
  const node = run.map.byId[nodeId];
  node.visited = true;
  run.currentNodeId = nodeId;
  renderTopBar();
  switch (node.kind) {
    case 'combat': startEncounter(run.rng.pick(NORMAL_ENCOUNTERS), 'normal'); break;
    case 'elite': startEncounter(run.rng.pick(ELITE_ENCOUNTERS), 'elite'); break;
    case 'boss': startEncounter(BOSS_ENCOUNTER, 'boss'); break;
    case 'rest': showRest(); break;
    case 'shop': showShop(); break;
    case 'event': showEvent(); break;
    case 'treasure': showTreasure(); break;
  }
}

// ---------------------------------------------------------------- combat UI
function startEncounter(enemyIds, tier) {
  screen = 'combat';
  combat = startCombat(run, enemyIds, run.rng);
  combat.tier = tier;
  selectedUid = null;
  const fx = [];
  beginHeroTurn(run, combat, fx);
  renderCombat();
  applyFx(fx);
}

function enemyLeft(index, count) {
  if (count === 1) return '63%';
  if (count === 2) return index === 0 ? '52%' : '74%';
  return `${44 + index * 21}%`;
}

function routeStrip() {
  const row = run.currentNodeId ? run.map.byId[run.currentNodeId].row : 0;
  const dots = [];
  for (let r = 0; r < run.map.totalRows; r++) {
    const kind = r === run.map.totalRows - 1 ? 'boss'
      : run.map.rows[r].find((n) => n.visited)?.kind ?? 'combat';
    dots.push(`<span title="Floor ${r + 1}" style="display:inline-block;width:${r === row ? 15 : 10}px;height:${r === row ? 15 : 10}px;border-radius:50%;background:${NODE_META[kind].color};opacity:${r <= row ? 1 : 0.35};border:${r === row ? '2px solid #fff' : 'none'};vertical-align:middle"></span>`);
  }
  return `<div style="position:absolute;top:14px;right:20px;z-index:6;text-align:right">
    <div style="font-size:11px;letter-spacing:.24em;color:var(--dim);font-weight:800;margin-bottom:5px">SPIRE ROUTE · FLOOR ${row + 1}/13</div>
    <div style="display:flex;gap:5px;align-items:center;justify-content:flex-end">${dots.join('')}</div></div>`;
}

function renderCombat() {
  renderTopBar();
  combatBar.classList.remove('hidden');
  const enemies = combat.enemies.map((enemy, i) => {
    const dead = enemy.hp <= 0;
    const intent = dead ? '' : `
      <div class="intent ${intentClass(enemy)}" title="${esc(enemy.intent.label)}">
        <span class="intent-ico ${intentClass(enemy) === 'attack' ? 'ico-sword' : intentClass(enemy) === 'defend' ? 'ico-shield' : intentClass(enemy) === 'buff' ? 'ico-star' : 'ico-hex'}"></span>${esc(intentText(enemy))}
        <span style="font-size:12.5px;font-weight:700;opacity:.85"> ${esc(enemy.intent.label)}</span>
      </div>`;
    return `
    <div class="fighter enemy ${dead ? 'dead' : ''} ${selectedUid && !dead ? 'targetable' : ''}"
         data-enemy="${enemy.uid}" style="left:${enemyLeft(i, combat.enemies.length)}">
      ${intent}
      <div class="sprite">${enemySprite(enemy)}</div>
      <div class="shadow"></div>
      <div class="nameplate">${esc(enemy.name)}</div>
      <div class="hp-line">
        ${enemy.block > 0 ? `<div class="block-badge">${enemy.block}</div>` : ''}
        <div class="hp-track"><div class="fill" style="width:${(enemy.hp / enemy.maxHp) * 100}%"></div>
          <div class="hp-num">${enemy.hp} / ${enemy.maxHp}</div></div>
      </div>
      <div class="status-row">${statusChips(enemy.statuses)}</div>
    </div>`;
  }).join('');

  stage.innerHTML = `
    <div id="combat-scene">
      <div class="turn-banner">Turn <b>${combat.turn}</b> · ${combat.tier === 'boss' ? 'The Hollow King' : combat.tier === 'elite' ? 'Elite Encounter' : 'Combat'}</div>
      ${routeStrip()}
      <div class="combat-log">${combat.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
      <div class="fighter hero" data-hero="1">
        <div class="sprite">${heroSprite()}</div>
        <div class="shadow"></div>
        <div class="nameplate">The Ember Knight</div>
        <div class="hp-line">
          ${combat.heroBlock > 0 ? `<div class="block-badge">${combat.heroBlock}</div>` : ''}
          <div class="hp-track"><div class="fill" style="width:${(run.hp / run.maxHp) * 100}%"></div>
            <div class="hp-num">${run.hp} / ${run.maxHp}</div></div>
        </div>
        <div class="status-row">${statusChips(combat.heroStatuses)}</div>
      </div>
      ${enemies}
    </div>`;

  for (const el of stage.querySelectorAll('[data-enemy]')) {
    el.addEventListener('click', () => {
      if (selectedUid) attemptPlay(selectedUid, Number(el.dataset.enemy));
    });
  }

  // Hand: fan the cards, lift on hover (CSS), click to play / target.
  const hand = document.getElementById('hand');
  hand.innerHTML = '';
  const n = combat.hand.length;
  combat.hand.forEach((instance, i) => {
    const el = cardElement(instance, {
      playable: canPlay(combat, instance) && !busy,
      selected: instance.uid === selectedUid,
    });
    const tilt = n > 1 ? (i - (n - 1) / 2) * 4.2 : 0;
    const lift = n > 1 ? Math.abs(i - (n - 1) / 2) * 7 : 0;
    el.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    el.title = `Press ${i + 1}`;
    el.addEventListener('click', () => onCardClicked(instance));
    hand.appendChild(el);
  });

  document.getElementById('draw-count').textContent = combat.drawPile.length;
  document.getElementById('discard-count').textContent = combat.discardPile.length;
  document.getElementById('exhaust-count').textContent = combat.exhaustPile.length;
  document.getElementById('energy-text').textContent = `${combat.energy}/${combat.maxEnergy}`;
  const endBtn = document.getElementById('end-turn');
  endBtn.disabled = busy || combat.over;
}

function floater(targetEl, text, cls) {
  if (!targetEl) return;
  const scene = document.getElementById('combat-scene');
  if (!scene) return;
  const sceneRect = scene.getBoundingClientRect();
  const rect = targetEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${cls}`;
  el.textContent = text;
  el.style.left = `${rect.left - sceneRect.left + rect.width / 2 - 24 + (Math.random() * 44 - 22)}px`;
  el.style.top = `${rect.top - sceneRect.top + 66}px`;
  scene.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

function applyFx(fx) {
  for (const event of fx) {
    if (event.type === 'log') combat.log.push(event.text);
    if (event.type === 'enemyHit') {
      run.stats.damageDealt += event.amount;
      const el = stage.querySelector(`[data-enemy="${event.uid}"]`);
      if (el) {
        el.classList.add('hit');
        floater(el, event.amount > 0 ? `-${event.amount}` : 'Blocked',
          event.source === 'poison' ? 'poison' : event.amount > 0 ? 'dmg' : 'blocked');
        if (event.blocked > 0 && event.amount > 0) floater(el, `${event.blocked} blocked`, 'blocked');
      }
    }
    if (event.type === 'heroHit') {
      const el = stage.querySelector('[data-hero]');
      if (el) {
        el.classList.add('hit');
        floater(el, event.amount > 0 ? `-${event.amount}` : 'Blocked', event.amount > 0 ? 'dmg' : 'blocked');
      }
    }
    if (event.type === 'heroBlock') floater(stage.querySelector('[data-hero]'), `+${event.amount} Block`, 'blocked');
    if (event.type === 'heroHeal') floater(stage.querySelector('[data-hero]'), `+${event.amount} HP`, 'heal');
    if (event.type === 'status') floater(stage.querySelector(`[data-enemy="${event.uid}"]`), event.text, 'buff');
  }
  const logEl = stage.querySelector('.combat-log');
  if (logEl) logEl.innerHTML = combat.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join('');
}

function onCardClicked(instance) {
  if (busy || combat.over) return;
  const def = cardDef(instance);
  if (!canPlay(combat, instance)) { toast(`Not enough energy for ${def.name}.`); return; }
  if (def.target === 'enemy') {
    selectedUid = selectedUid === instance.uid ? null : instance.uid;
    renderCombat();
    if (selectedUid) toast(`${def.name}: choose a target.`);
  } else {
    attemptPlay(instance.uid, null);
  }
}

function attemptPlay(uid, targetUid) {
  const instance = combat.hand.find((c) => c.uid === uid);
  if (!instance) return;
  selectedUid = null;
  const fx = [];
  if (!playCard(run, combat, instance, targetUid, fx)) { renderCombat(); return; }
  run.stats.cardsPlayed += 1;
  renderCombat();
  applyFx(fx);
  afterCombatAction();
}

function drinkPotion(slot) {
  if (!combat || screen !== 'combat' || busy || combat.over) { toast('Potions can be drunk in combat.'); return; }
  const id = run.potions[slot];
  if (!id) return;
  run.potions[slot] = null;
  const fx = [];
  usePotion(run, combat, id, fx);
  renderCombat();
  applyFx(fx);
  afterCombatAction();
}

function endTurn() {
  if (!combat || busy || combat.over) return;
  selectedUid = null;
  busy = true;
  renderCombat();
  const fx = [];
  endHeroTurn(run, combat, run.rng, fx);
  setTimeout(() => {
    busy = false;
    renderCombat();
    applyFx(fx);
    afterCombatAction();
  }, 420);
}

function afterCombatAction() {
  if (!combat.over) return;
  busy = true;
  setTimeout(() => {
    busy = false;
    if (!combat.victory) { showGameOver(false); return; }
    if (combat.tier === 'boss') { showGameOver(true); return; }
    showReward();
  }, 950);
}
document.getElementById('end-turn').addEventListener('click', endTurn);

// ---------------------------------------------------------------- rewards & rooms
function lootChip(html) {
  return `<div class="loot">${html}</div>`;
}

function showReward() {
  screen = 'reward';
  combatBar.classList.add('hidden');
  run.stats.combats += 1;
  if (combat.tier === 'elite') run.stats.elites += 1;
  let gold = combat.tier === 'elite' ? run.rng.int(38, 55) : run.rng.int(14, 26);
  if (run.relics.includes('luckyCoin')) gold = Math.round(gold * 1.25);
  run.gold += gold;
  const loot = [lootChip(`<span class="stat-ico coin"></span> +${gold} gold`)];
  if (run.relics.includes('emberHeart')) {
    run.hp = Math.min(run.maxHp, run.hp + 6);
    loot.push(lootChip('<span style="color:#e5484d">♥</span> Ember Heart heals 6'));
  }
  if (combat.tier === 'elite') {
    const relicId = randomRelic();
    if (relicId) {
      gainRelic(relicId);
      loot.push(lootChip(`<span style="color:var(--ember2)">${RELICS[relicId].icon}</span> Relic: ${esc(RELICS[relicId].name)}`));
    }
  } else if (run.rng.chance(0.35)) {
    const potionId = gainPotion();
    if (potionId) loot.push(lootChip(`<span style="color:${POTIONS[potionId].color}">${POTIONS[potionId].icon}</span> ${esc(POTIONS[potionId].name)}`));
  }
  const choices = rollRewardCards(3, combat.tier === 'elite' ? 14 : 0);
  renderTopBar();
  stage.innerHTML = `
    <div class="panel-screen">
      <div class="panel-title">${combat.tier === 'elite' ? 'ELITE SLAIN' : 'VICTORY'}</div>
      <div class="panel-sub">The ash settles. Take the spoils, and add one card to your deck — or skip and keep it lean.</div>
      <div class="loot-row">${loot.join('')}</div>
      <div class="reward-cards" id="reward-cards"></div>
      <button class="ghost-btn" id="skip-reward">Skip — take no card</button>
    </div>`;
  const holder = document.getElementById('reward-cards');
  for (const instance of choices) {
    const el = cardElement(instance);
    el.addEventListener('click', () => {
      run.deck.push(instance);
      toast(`${cardDef(instance).name} added to your deck (${run.deck.length} cards).`);
      showMap();
    });
    holder.appendChild(el);
  }
  document.getElementById('skip-reward').addEventListener('click', showMap);
}

function showRest() {
  screen = 'rest';
  combatBar.classList.add('hidden');
  renderTopBar();
  const heal = Math.round(run.maxHp * 0.3);
  const upgradable = run.deck.filter((c) => !c.upgraded);
  stage.innerHTML = `
    <div class="panel-screen">
      <div class="panel-title">CAMPFIRE</div>
      <div class="panel-sub">A pocket of warmth in the ash. Rest, or hone one card until it glows.</div>
      <div class="choice-row">
        <button class="choice" id="rest-heal">
          <div class="choice-ico"><svg viewBox="0 0 100 100" width="72" height="72"><path d="M50 4 C58 24 78 34 78 58 A28 28 0 1 1 22 58 C22 40 34 32 40 20 C42 30 47 34 50 36 C47 24 47 14 50 4Z" fill="#ff7a2f"/><path d="M18 94 L82 78 L86 90 L22 100Z M82 94 L18 78 L14 90 L78 100Z" fill="#8a5a2b"/></svg></div>
          <h3>Rest</h3><p>Heal <b>${heal} HP</b> (30% of max). Currently ${run.hp} / ${run.maxHp}.</p>
        </button>
        <button class="choice" id="rest-upgrade" ${upgradable.length ? '' : 'disabled'}>
          <div class="choice-ico"><svg viewBox="0 0 100 100" width="72" height="72"><path d="M50 6 L60 38 L94 38 L66 58 L76 92 L50 70 L24 92 L34 58 L6 38 L40 38Z" fill="#37c8b4"/></svg></div>
          <h3>Sharpen</h3><p>Upgrade a card in your deck. Upgraded cards hit harder, block more, draw deeper.</p>
        </button>
      </div>
    </div>`;
  document.getElementById('rest-heal').addEventListener('click', () => {
    run.hp = Math.min(run.maxHp, run.hp + heal);
    toast(`Rested. HP ${run.hp} / ${run.maxHp}.`);
    showMap();
  });
  document.getElementById('rest-upgrade').addEventListener('click', () => {
    pickDeckCard('Choose a card to upgrade', (c) => !c.upgraded, (instance) => {
      instance.upgraded = true;
      toast(`${cardDef(instance).name} upgraded!`);
      closeOverlay();
      showMap();
    });
  });
}

function showShop() {
  screen = 'shop';
  combatBar.classList.add('hidden');
  const stock = rollRewardCards(3, 6).map((instance) => ({
    instance,
    price: { common: 48, uncommon: 74, rare: 128 }[cardDef(instance).rarity] + run.rng.int(-6, 10),
    sold: false,
  }));
  const relicId = randomRelic();
  let relicPrice = 165;
  let potionId = run.rng.pick(Object.keys(POTIONS));
  let removePrice = 75;
  const render = () => {
    renderTopBar();
    stage.innerHTML = `
      <div class="panel-screen">
        <div class="panel-title">THE ASH MERCHANT</div>
        <div class="panel-sub">"Cards for coin, knight. No refunds, no questions." &nbsp;·&nbsp; You carry <b style="color:var(--gold)">${run.gold} gold</b>.</div>
        <div class="shop-grid" id="shop-grid"></div>
        <div class="choice-row" style="margin-top:26px">
          ${relicId ? `<button class="choice" id="buy-relic" ${run.gold < relicPrice ? 'disabled' : ''} style="width:230px;padding:16px">
            <h3>${RELICS[relicId].icon} ${esc(RELICS[relicId].name)}</h3><p>${esc(RELICS[relicId].text)}</p>
            <div class="price">${relicPrice} gold</div></button>` : ''}
          ${potionId ? `<button class="choice" id="buy-potion" ${run.gold < 52 ? 'disabled' : ''} style="width:230px;padding:16px">
            <h3>${POTIONS[potionId].icon} ${esc(POTIONS[potionId].name)}</h3><p>${esc(POTIONS[potionId].text)}</p>
            <div class="price">52 gold</div></button>` : ''}
          <button class="choice" id="buy-remove" ${run.gold < removePrice ? 'disabled' : ''} style="width:230px;padding:16px">
            <h3>Card Removal</h3><p>Thin your deck: remove one card forever. Lean decks draw their best cards.</p>
            <div class="price">${removePrice} gold</div></button>
        </div>
        <button class="big-btn" id="leave-shop" style="margin-top:26px;padding:12px 36px;font-size:17px">Leave</button>
      </div>`;
    const grid = document.getElementById('shop-grid');
    stock.forEach((item, i) => {
      const wrap = document.createElement('div');
      wrap.className = `shop-item ${item.sold ? 'sold' : ''}`;
      const el = cardElement(item.instance, { playable: !item.sold && run.gold >= item.price });
      el.addEventListener('click', () => {
        if (item.sold) return;
        if (run.gold < item.price) { toast('Not enough gold.'); return; }
        run.gold -= item.price;
        item.sold = true;
        run.deck.push(item.instance);
        toast(`${cardDef(item.instance).name} bought.`);
        render();
      });
      wrap.appendChild(el);
      const price = document.createElement('div');
      price.className = 'shop-price';
      price.textContent = item.sold ? 'SOLD' : `${item.price} gold`;
      wrap.appendChild(price);
      grid.appendChild(wrap);
    });
    document.getElementById('leave-shop').addEventListener('click', showMap);
    const relicBtn = document.getElementById('buy-relic');
    if (relicBtn) relicBtn.addEventListener('click', () => {
      run.gold -= relicPrice;
      gainRelic(relicId);
      toast(`${RELICS[relicId].name} acquired!`);
      relicPrice = Infinity;
      render();
    });
    const potionBtn = document.getElementById('buy-potion');
    if (potionBtn) potionBtn.addEventListener('click', () => {
      const slot = run.potions.indexOf(null);
      if (slot < 0) { toast('Potion belt is full.'); return; }
      run.gold -= 52;
      run.potions[slot] = potionId;
      potionId = null;
      render();
    });
    document.getElementById('buy-remove').addEventListener('click', () => {
      pickDeckCard('Choose a card to remove forever', () => true, (instance) => {
        run.deck = run.deck.filter((c) => c.uid !== instance.uid);
        run.gold -= removePrice;
        removePrice += 25;
        toast('Card removed from your deck.');
        closeOverlay();
        render();
      });
    });
  };
  render();
}

const EVENTS = [
  {
    title: 'THE WEEPING STATUE',
    body: 'A knight of black glass weeps molten tears into a basin. The tears hiss where they land — and glitter like coin.',
    choices: [
      { label: 'Drink the tears', detail: 'Heal 18 HP, but gain a curse of ash: lose 4 max HP.', apply: () => { run.maxHp = Math.max(20, run.maxHp - 4); run.hp = Math.min(run.maxHp, run.hp + 18); return 'Warmth spreads. Something in you hardens.'; } },
      { label: 'Scoop the glitter', detail: 'Gain 65 gold. The statue watches you go.', apply: () => { run.gold += 65; return 'The tears cool into bright coin.'; } },
      { label: 'Walk away', detail: 'Nothing ventured.', apply: () => 'You leave the weeping to the dark.' },
    ],
  },
  {
    title: 'THE FORGE THAT REMEMBERS',
    body: 'An anvil still hot from a fire a century dead. Your blade hums near it, eager.',
    choices: [
      { label: 'Reforge a card', detail: 'Upgrade a random card in your deck.', apply: () => {
        const pool = run.deck.filter((c) => !c.upgraded);
        if (!pool.length) return 'Every card already glows.';
        const c = run.rng.pick(pool); c.upgraded = true;
        return `${cardDef(c).name} is reforged — upgraded!`;
      } },
      { label: 'Melt down a card', detail: 'Remove a random card, gain 45 gold.', apply: () => {
        const c = run.rng.pick(run.deck);
        run.deck = run.deck.filter((x) => x.uid !== c.uid);
        run.gold += 45;
        return `${cardDef(c).name} becomes 45 gold.`;
      } },
      { label: 'Rest by the heat', detail: 'Heal 12 HP.', apply: () => { run.hp = Math.min(run.maxHp, run.hp + 12); return 'You doze, and wake steadier.'; } },
    ],
  },
  {
    title: 'A DOOR OF TEETH',
    body: 'The doorway is lined with stone teeth, slowly chewing. Beyond it: a glint of something precious.',
    choices: [
      { label: 'Reach through', detail: 'Lose 9 HP. Gain a relic.', apply: () => {
        run.hp = Math.max(1, run.hp - 9);
        const id = randomRelic();
        if (!id) { run.gold += 60; return 'Only gold behind the teeth. +60.'; }
        gainRelic(id);
        return `Bloodied, you pull free the ${RELICS[id].name}!`;
      } },
      { label: 'Feed it a card', detail: 'Remove a random card. Gain 80 gold.', apply: () => {
        const c = run.rng.pick(run.deck);
        run.deck = run.deck.filter((x) => x.uid !== c.uid);
        run.gold += 80;
        return `The teeth crunch ${cardDef(c).name} and spit out coin.`;
      } },
      { label: 'Take the long way', detail: 'Lose nothing. Gain nothing.', apply: () => 'The teeth keep chewing, disappointed.' },
    ],
  },
];

function showEvent() {
  screen = 'event';
  combatBar.classList.add('hidden');
  renderTopBar();
  const event = run.rng.pick(EVENTS);
  stage.innerHTML = `
    <div class="panel-screen">
      <div class="panel-title">${event.title}</div>
      <div class="panel-sub">${event.body}</div>
      <div class="choice-row">
        ${event.choices.map((c, i) => `
          <button class="choice" data-choice="${i}">
            <h3>${c.label}</h3><p>${c.detail}</p>
          </button>`).join('')}
      </div>
    </div>`;
  for (const btn of stage.querySelectorAll('[data-choice]')) {
    btn.addEventListener('click', () => {
      const result = event.choices[Number(btn.dataset.choice)].apply();
      renderTopBar();
      stage.innerHTML = `
        <div class="panel-screen">
          <div class="panel-title">${event.title}</div>
          <div class="panel-sub" style="font-size:19px;color:var(--ink)">${esc(result)}</div>
          <button class="big-btn" id="event-continue">Climb On</button>
        </div>`;
      document.getElementById('event-continue').addEventListener('click', showMap);
    });
  }
}

function showTreasure() {
  screen = 'treasure';
  combatBar.classList.add('hidden');
  const relicId = randomRelic();
  const gold = run.rng.int(30, 55);
  run.gold += gold;
  if (relicId) gainRelic(relicId);
  renderTopBar();
  stage.innerHTML = `
    <div class="panel-screen">
      <div class="panel-title">TREASURE</div>
      <div class="panel-sub">A strongbox of blackened oak, its lock long melted. Inside, the spoils of some earlier climber.</div>
      <div class="loot-row">
        ${lootChip(`<span class="stat-ico coin"></span> +${gold} gold`)}
        ${relicId ? lootChip(`<span style="color:var(--ember2)">${RELICS[relicId].icon}</span> Relic: ${esc(RELICS[relicId].name)} — ${esc(RELICS[relicId].text)}`) : ''}
      </div>
      <button class="big-btn" id="treasure-continue">Climb On</button>
    </div>`;
  document.getElementById('treasure-continue').addEventListener('click', showMap);
}

function showGameOver(won) {
  screen = 'end';
  combatBar.classList.add('hidden');
  renderTopBar();
  const floor = run.map.byId[run.currentNodeId]?.row + 1 || 1;
  stage.innerHTML = `
    <div class="screen">
      <div class="subtitle">${won ? 'The throne of slag is empty' : 'The ash claims another'}</div>
      <h1 class="title" style="font-size:60px">${won ? 'THE KING FALLS' : 'YOU DIED'}</h1>
      <p class="blurb">${won
        ? 'The Hollow King crumbles into cinders, and somewhere below, the first rain in a century begins to fall on the spire.'
        : `Your ember gutters out on floor ${floor}. The spire keeps your deck — but the next climb starts fresh, with a new seed and new choices.`}</p>
      <div class="end-stats">
        <div class="end-stat"><div class="v">${floor}</div><div class="k">Floor reached</div></div>
        <div class="end-stat"><div class="v">${run.stats.combats}</div><div class="k">Combats won</div></div>
        <div class="end-stat"><div class="v">${run.deck.length}</div><div class="k">Cards in deck</div></div>
        <div class="end-stat"><div class="v">${run.relics.length}</div><div class="k">Relics held</div></div>
        <div class="end-stat"><div class="v">${run.stats.damageDealt}</div><div class="k">Damage dealt</div></div>
      </div>
      <button class="big-btn" id="again-btn">${won ? 'Climb Again — New Seed' : 'Try Again — New Seed'}</button>
      <div class="seed-row">THIS RUN: SEED ${run.seed}</div>
    </div>`;
  document.getElementById('again-btn').addEventListener('click', () => {
    newRun(Math.floor(Math.random() * 900000) + 100000);
    renderTopBar();
    showMap();
  });
}

// ---------------------------------------------------------------- overlays
function closeOverlay() {
  overlay.classList.add('hidden');
  overlay.innerHTML = '';
}
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(); });

function pickDeckCard(title, filter, onPick) {
  const cards = run.deck.filter(filter);
  overlay.innerHTML = `
    <div class="overlay-box">
      <h2>${esc(title)}</h2>
      <div class="deck-grid" id="pick-grid"></div>
      <button class="ghost-btn" id="pick-cancel">Cancel</button>
    </div>`;
  overlay.classList.remove('hidden');
  const grid = document.getElementById('pick-grid');
  for (const instance of cards) {
    const el = cardElement(instance);
    el.classList.add('pickable');
    el.addEventListener('click', () => onPick(instance));
    grid.appendChild(el);
  }
  document.getElementById('pick-cancel').addEventListener('click', closeOverlay);
}

function showDeck() {
  if (!run) return;
  const sorted = [...run.deck].sort((a, b) => cardDef(a).name.localeCompare(cardDef(b).name));
  overlay.innerHTML = `
    <div class="overlay-box">
      <h2>Your Deck — ${run.deck.length} cards</h2>
      <p>Every card you draft joins this deck for the rest of the run. A lean, focused deck beats a fat one: skip rewards that do not serve your plan.</p>
      <div class="deck-grid" id="deck-grid" style="margin-top:16px"></div>
      <button class="ghost-btn" id="deck-close">Close (Esc)</button>
    </div>`;
  overlay.classList.remove('hidden');
  const grid = document.getElementById('deck-grid');
  for (const instance of sorted) grid.appendChild(cardElement(instance));
  document.getElementById('deck-close').addEventListener('click', closeOverlay);
}

function showMapOverlay() {
  if (!run) return;
  if (screen === 'map') return;
  overlay.innerHTML = `
    <div class="overlay-box">
      <h2>The Hollow Spire</h2>
      ${mapSvg(false)}
      <button class="ghost-btn" id="map-close">Close (Esc)</button>
    </div>`;
  overlay.classList.remove('hidden');
  document.getElementById('map-close').addEventListener('click', closeOverlay);
}

function showHelp() {
  overlay.innerHTML = `
    <div class="overlay-box">
      <h2>How to Play EMBERFALL</h2>
      <p>Climb the spire floor by floor. Each room is a choice: fight, rest, shop, gamble on a mystery — until the <b>Hollow King</b> on floor 13. Death ends the run; the next climb gets a fresh seed, map and deck.</p>
      <ul>
        <li><b>Combat:</b> you have <b>3 Energy</b> per turn and draw 5 cards. Click a card to play it; attacks then ask for a target. Keys <b>1–9</b> play cards, <b>E</b> ends the turn.</li>
        <li><b>Intents:</b> the banner above each enemy shows exactly what it will do next — attack damage, block, buff or hex. Plan around it.</li>
        <li><b>Block</b> absorbs damage but expires at the start of your turn (unless you find the Aegis Heart).</li>
        <li><b>Poison</b> ticks at the start of the enemy's turn, ignoring Block. <b>Vulnerable</b> = +50% damage taken. <b>Weak</b> = −25% damage dealt. <b>Strength</b> adds to every hit.</li>
        <li><b>Drafting:</b> after each fight, add 1 of 3 cards — or skip. Build a plan: stack poison and multiply it, hoard Block and slam with it, exhaust cards and cash them in.</li>
        <li><b>Elites</b> are dangerous but drop <b>relics</b>. Campfires heal or upgrade a card. The merchant sells cards, relics, potions and card removal.</li>
        <li><b>Potions</b> sit in the top bar — click one during combat to drink it.</li>
      </ul>
      <button class="ghost-btn" id="help-close">Close (Esc)</button>
    </div>`;
  overlay.classList.remove('hidden');
  document.getElementById('help-close').addEventListener('click', closeOverlay);
}

document.getElementById('deck-btn').addEventListener('click', showDeck);
document.getElementById('map-btn').addEventListener('click', showMapOverlay);
document.getElementById('help-btn').addEventListener('click', showHelp);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!overlay.classList.contains('hidden')) closeOverlay();
    else if (selectedUid) { selectedUid = null; if (screen === 'combat') renderCombat(); }
    return;
  }
  if (!overlay.classList.contains('hidden')) return;
  const key = e.key.toLowerCase();
  if (key === 'd') showDeck();
  else if (key === 'm') showMapOverlay();
  else if (key === 'h') showHelp();
  else if (screen === 'combat' && combat && !busy) {
    if (key === 'e') endTurn();
    else if (/^[1-9]$/.test(key)) {
      const instance = combat.hand[Number(key) - 1];
      if (instance) onCardClicked(instance);
    }
  }
});

// ---------------------------------------------------------------- screenshot states
// ?shot=cover|map|reward|climax builds a rich, deterministic mid-run scene so
// screenshots show the real game at its best. Normal play never passes ?shot.
function setupShotState(kind) {
  newRun(424242);
  run.hp = 58; run.gold = 143;
  run.deck = ['strike', 'strike', 'guard', 'guard', 'kindle', 'venomDart', 'brace',
    'twinFangs', 'toxicCloud', 'bulwarkSlam', 'catalyst', 'echoStrike', 'ironStance', 'venomFangs']
    .map((id, i) => makeCardInstance(id, i === 4 || i === 10));
  run.relics = ['emberHeart', 'warDrum', 'venomVial'];
  run.potions = ['firePotion', 'blockPotion', null];
  // Mark a plausible climbed path for the map / route strip.
  let node = run.map.rows[0][1];
  const pathKinds = ['combat', 'event', 'combat', 'rest', 'elite', 'combat'];
  for (let r = 0; r < pathKinds.length; r++) {
    node.kind = pathKinds[r];
    node.visited = true;
    run.currentNodeId = node.id;
    const nextId = node.next[0];
    if (nextId) node = run.map.byId[nextId];
  }
  renderTopBar();

  if (kind === 'map') { showMap(); return; }

  if (kind === 'reward') {
    combat = { tier: 'elite' };
    screen = 'reward';
    combatBar.classList.add('hidden');
    const choices = ['immolate', 'aegisHeart', 'venomRequiem'].map((id) => makeCardInstance(id));
    stage.innerHTML = `
      <div class="panel-screen">
        <div class="panel-title">ELITE SLAIN</div>
        <div class="panel-sub">The Furnace Brute collapses into slag. Take the spoils, and add one card to your deck — or skip and keep it lean.</div>
        <div class="loot-row">
          ${lootChip('<span class="stat-ico coin"></span> +47 gold')}
          ${lootChip('<span style="color:var(--ember2)">♜</span> Relic: Iron Teeth — start combat with 8 Block')}
          ${lootChip('<span style="color:#e5484d">♥</span> Ember Heart heals 6')}
        </div>
        <div class="reward-cards" id="reward-cards"></div>
        <button class="ghost-btn">Skip — take no card</button>
      </div>`;
    const holder = document.getElementById('reward-cards');
    for (const instance of choices) holder.appendChild(cardElement(instance));
    return;
  }

  // cover & climax: staged combats with statuses, block and a full hand.
  const boss = kind === 'climax';
  if (boss) {
    const bossNode = run.map.byId.boss;
    bossNode.visited = true;
    run.currentNodeId = 'boss';
    renderTopBar();
  }
  combat = startCombat(run, boss ? BOSS_ENCOUNTER : ['pyreKnight', 'thornWraith'], run.rng);
  combat.tier = boss ? 'boss' : 'normal';
  combat.turn = boss ? 7 : 3;
  combat.energy = 3;
  combat.heroBlock = boss ? 18 : 9;
  combat.heroStatuses.strength = 2;
  combat.heroStatuses.thorns = boss ? 3 : 0;
  if (boss) {
    run.hp = 23;
    const king = combat.enemies[0];
    king.hp = 41; king.block = 12;
    king.statuses.poison = 12; king.statuses.vulnerable = 2; king.statuses.strength = 2;
    king.intent = { kind: 'attack', dmg: 22, label: 'Execution' };
    combat.hand = ['pyreJudgment', 'bulwarkSlam', 'catalyst', 'doubleAegis', 'echoStrike', 'kindle']
      .map((id, i) => makeCardInstance(id, i === 5));
    combat.log = ['The Hollow King uses Crown of Cinders.', 'Poison ticks for 13.', '— Turn 7: your move —'];
  } else {
    const [knight, wraith] = combat.enemies;
    knight.hp = 38; knight.block = 6;
    knight.statuses.poison = 6; knight.statuses.vulnerable = 2;
    knight.intent = { kind: 'attack', dmg: 13, label: 'Flamebrand' };
    wraith.hp = 27;
    wraith.statuses.weak = 1; wraith.statuses.poison = 3;
    wraith.intent = { kind: 'attackDebuff', dmg: 5, vulnerable: 1, label: 'Thorn Lash' };
    combat.hand = ['venomFangs', 'bulwarkSlam', 'catalyst', 'brace', 'echoStrike', 'kindle']
      .map((id, i) => makeCardInstance(id, i === 2 || i === 5));
    combat.log = ['You play Toxic Cloud.', 'Poison ticks on Pyre Knight.', '— Turn 3: your move —'];
  }
  combat.drawPile = run.deck.slice(0, 8).map((c) => ({ ...c }));
  combat.discardPile = run.deck.slice(0, 4).map((c) => ({ ...c }));
  combat.exhaustPile = [makeCardInstance('adrenaline')];
  screen = 'combat';
  renderCombat();
  if (boss) {
    // Frozen mid-blow: real floaters from the last exchange.
    const kingEl = stage.querySelector('[data-enemy]');
    const heroEl = stage.querySelector('[data-hero]');
    floater(kingEl, '-27', 'dmg');
    floater(kingEl, 'Poison 12!', 'poison');
    floater(heroEl, '+18 Block', 'blocked');
    for (const f of stage.querySelectorAll('.floater')) {
      f.style.animation = 'none';
      f.style.opacity = '1';
    }
    if (kingEl) kingEl.classList.add('hit');
  }
}

// ---------------------------------------------------------------- boot
const shot = params.get('shot');
if (shot) {
  setupShotState(shot);
} else {
  newRun(100000); // placeholder so the top bar has values behind the title
  renderTopBar();
  showTitle();
}

// Enemy definitions for EMBERFALL. Each enemy cycles through an intent pattern;
// combat.js rolls the next intent from `moves`, respecting `noRepeat` for buffs.
// Move kinds: attack (dmg x hits), defend (block), buff (strength/ritual),
// debuff (weak/vulnerable applied to the hero), attackDebuff (both).
// `art` names a shape family drawn by render.js; `hue` tints it.

export const ENEMIES = {
  ashImp: {
    name: 'Ash Imp', hp: [24, 30], art: 'imp', hue: 16, tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 6, label: 'Claw' },
      { kind: 'attack', dmg: 4, hits: 2, label: 'Double Scratch' },
      { kind: 'debuff', weak: 1, label: 'Soot in Eyes' },
    ],
  },
  sootHound: {
    name: 'Soot Hound', hp: [30, 38], art: 'hound', hue: 28, tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 8, label: 'Bite' },
      { kind: 'attack', dmg: 8, label: 'Bite' },
      { kind: 'buff', strength: 2, label: 'Howl', noRepeat: true },
    ],
  },
  cinderCultist: {
    name: 'Cinder Cultist', hp: [32, 40], art: 'cultist', hue: 275, tier: 'normal',
    moves: [
      { kind: 'buff', ritual: 2, label: 'Dark Ritual', noRepeat: true },
      { kind: 'attack', dmg: 6, label: 'Hex Bolt' },
      { kind: 'attack', dmg: 6, label: 'Hex Bolt' },
    ],
  },
  slagGolem: {
    name: 'Slag Golem', hp: [46, 56], art: 'golem', hue: 205, tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 11, label: 'Slam' },
      { kind: 'defend', block: 12, label: 'Harden' },
      { kind: 'attack', dmg: 7, hits: 2, label: 'Rockfall' },
    ],
  },
  thornWraith: {
    name: 'Thorn Wraith', hp: [34, 42], art: 'wraith', hue: 150, tier: 'normal',
    moves: [
      { kind: 'attackDebuff', dmg: 5, vulnerable: 1, label: 'Thorn Lash' },
      { kind: 'attack', dmg: 9, label: 'Drain' },
      { kind: 'defend', block: 9, label: 'Briar Shroud' },
    ],
  },
  emberMoth: {
    name: 'Ember Moth', hp: [22, 28], art: 'moth', hue: 42, tier: 'normal',
    moves: [
      { kind: 'attack', dmg: 5, hits: 2, label: 'Wing Buffet' },
      { kind: 'debuff', weak: 1, vulnerable: 1, label: 'Ash Dust' },
      { kind: 'attack', dmg: 10, label: 'Dive' },
    ],
  },
  pyreKnight: {
    name: 'Pyre Knight', hp: [52, 62], art: 'knight', hue: 355, tier: 'normal',
    moves: [
      { kind: 'defend', block: 14, label: 'Raise Aegis' },
      { kind: 'attack', dmg: 13, label: 'Flamebrand' },
      { kind: 'attack', dmg: 6, hits: 2, label: 'Twin Cuts' },
    ],
  },
  // ---- elites ----
  furnaceBrute: {
    name: 'Furnace Brute', hp: [88, 98], art: 'brute', hue: 10, tier: 'elite',
    moves: [
      { kind: 'attack', dmg: 14, label: 'Crush' },
      { kind: 'buff', strength: 3, label: 'Stoke the Furnace', noRepeat: true },
      { kind: 'attack', dmg: 8, hits: 2, label: 'Ember Fists' },
      { kind: 'defend', block: 16, label: 'Iron Skin' },
    ],
  },
  veilMatriarch: {
    name: 'Veil Matriarch', hp: [78, 88], art: 'matriarch', hue: 300, tier: 'elite',
    moves: [
      { kind: 'debuff', weak: 2, label: 'Veil of Sighs' },
      { kind: 'attack', dmg: 11, label: 'Soul Rend' },
      { kind: 'attackDebuff', dmg: 7, vulnerable: 2, label: 'Fate Snip' },
      { kind: 'defend', block: 14, label: 'Silk Cocoon' },
    ],
  },
  // ---- boss ----
  hollowKing: {
    name: 'The Hollow King', hp: [168, 168], art: 'king', hue: 45, tier: 'boss',
    moves: [
      { kind: 'attack', dmg: 15, label: 'Ashen Decree' },
      { kind: 'buff', strength: 2, label: 'Crown of Cinders', noRepeat: true },
      { kind: 'attack', dmg: 8, hits: 3, label: 'Triad of Ruin' },
      { kind: 'debuff', weak: 2, vulnerable: 1, label: 'Hollow Gaze' },
      { kind: 'defend', block: 22, label: 'Throne of Slag' },
      { kind: 'attack', dmg: 22, label: 'Execution' },
    ],
  },
};

export const NORMAL_ENCOUNTERS = [
  ['ashImp', 'ashImp'],
  ['sootHound'],
  ['cinderCultist'],
  ['ashImp', 'emberMoth'],
  ['slagGolem'],
  ['thornWraith'],
  ['emberMoth', 'emberMoth'],
  ['pyreKnight'],
  ['sootHound', 'ashImp'],
  ['cinderCultist', 'ashImp'],
  ['thornWraith', 'emberMoth'],
];

export const ELITE_ENCOUNTERS = [['furnaceBrute'], ['veilMatriarch']];
export const BOSS_ENCOUNTER = ['hollowKing'];

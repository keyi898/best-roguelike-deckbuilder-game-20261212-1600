// Rendering helpers for EMBERFALL: card DOM, SVG card art, fighter sprites,
// status chips. Everything is drawn with shapes — no image assets anywhere.

import { CARDS, cardDef, cardText, cardDisplayName } from './cards.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---- card art: one bold glyph composition per art family, tinted by hue ----
const ART_SHAPES = {
  blade: '<path d="M50 8 L58 52 L50 62 L42 52 Z"/><rect x="34" y="62" width="32" height="6" rx="3"/><rect x="46" y="68" width="8" height="16" rx="3"/>',
  shield: '<path d="M50 8 L84 20 V48 C84 70 68 84 50 94 C32 84 16 70 16 48 V20 Z"/><path d="M50 20 L72 28 V48 C72 63 62 73 50 80 C38 73 28 63 28 48 V28 Z" opacity=".45"/>',
  flame: '<path d="M50 4 C58 24 78 34 78 58 A28 28 0 1 1 22 58 C22 40 34 32 40 20 C42 30 47 34 50 36 C47 24 47 14 50 4 Z"/>',
  fangs: '<path d="M24 14 L38 14 L30 62 Z"/><path d="M62 14 L76 14 L70 62 Z"/><path d="M38 78 L46 78 L42 44 Z" opacity=".6"/><path d="M54 78 L62 78 L58 44 Z" opacity=".6"/>',
  dart: '<path d="M14 86 L72 28 L86 14 L78 42 L40 80 Z"/><circle cx="80" cy="20" r="7"/>',
  crack: '<path d="M52 4 L42 34 L60 40 L38 70 L54 74 L34 98 L72 58 L54 52 L74 30 L56 26 Z"/>',
  wave: '<path d="M4 62 C22 34 38 34 50 56 C62 78 78 78 96 50 L96 78 C78 98 60 96 48 76 C36 56 20 58 4 82 Z"/>',
  anvil: '<path d="M8 34 H70 L94 22 L86 44 H64 V58 H76 V76 H24 V58 H38 V44 H14 Z"/>',
  drop: '<path d="M50 6 C62 30 80 44 80 64 A30 30 0 1 1 20 64 C20 44 38 30 50 6 Z"/>',
  smoke: '<circle cx="34" cy="62" r="20" opacity=".55"/><circle cx="58" cy="48" r="24" opacity=".75"/><circle cx="72" cy="68" r="16" opacity=".5"/>',
  cloud: '<path d="M26 78 A20 20 0 0 1 30 40 A26 26 0 0 1 78 34 A18 18 0 0 1 78 78 Z"/><circle cx="40" cy="88" r="4"/><circle cx="60" cy="90" r="4"/>',
  bolt: '<path d="M56 2 L20 56 H44 L36 98 L80 40 H54 Z"/>',
  wind: '<path d="M8 36 H58 A14 14 0 1 0 44 16" fill="none" stroke-width="9" stroke-linecap="round"/><path d="M8 58 H72 A14 14 0 1 1 58 80" fill="none" stroke-width="9" stroke-linecap="round"/>',
  wall: '<rect x="10" y="22" width="80" height="58" rx="4"/><path d="M10 42 H90 M10 62 H90 M36 22 V42 M64 22 V42 M50 42 V62 M30 62 V80 M70 62 V80" stroke="rgba(0,0,0,.35)" stroke-width="4"/>',
  flask: '<path d="M42 8 H58 V34 L78 78 A10 10 0 0 1 69 92 H31 A10 10 0 0 1 22 78 L42 34 Z"/><path d="M32 62 H68 L76 80 H24 Z" opacity=".55"/>',
  echo: '<path d="M30 20 L42 50 L30 80 L18 50 Z"/><path d="M56 14 L72 50 L56 86 L40 50 Z" opacity=".65"/><path d="M80 24 L90 50 L80 76 L70 50 Z" opacity=".4"/>',
  fist: '<path d="M28 44 V30 a8 8 0 0 1 16 0 V26 a8 8 0 0 1 16 0 V30 a8 8 0 0 1 16 0 V58 a24 24 0 0 1 -24 24 H44 a16 16 0 0 1 -16 -16 Z"/>',
  thorn: '<path d="M50 96 C46 62 46 34 50 6 C54 34 54 62 50 96 Z"/><path d="M50 60 L24 44 L48 40 Z"/><path d="M50 44 L76 28 L52 26 Z"/><path d="M50 78 L28 68 L48 60 Z"/>',
  charge: '<path d="M6 50 L44 26 V42 H94 V58 H44 V74 Z"/>',
  bloom: '<circle cx="50" cy="30" r="15"/><circle cx="28" cy="50" r="15" opacity=".75"/><circle cx="72" cy="50" r="15" opacity=".75"/><circle cx="38" cy="72" r="15" opacity=".55"/><circle cx="62" cy="72" r="15" opacity=".55"/><circle cx="50" cy="52" r="11" fill="#fff3d6"/>',
  heart: '<path d="M50 92 C14 62 10 40 22 24 C34 9 50 16 50 30 C50 16 66 9 78 24 C90 40 86 62 50 92 Z"/>',
  mirror: '<ellipse cx="50" cy="44" rx="30" ry="38"/><ellipse cx="50" cy="44" rx="20" ry="28" fill="rgba(255,255,255,.55)"/><rect x="45" y="82" width="10" height="14" rx="4"/>',
  pyre: '<path d="M18 92 L82 60 L88 72 L24 98 Z"/><path d="M82 92 L18 60 L12 72 L76 98 Z"/><path d="M50 8 C56 24 70 30 70 46 A20 20 0 1 1 30 46 C30 32 42 26 46 16 C48 24 50 26 52 28 C50 20 49 14 50 8 Z"/>',
  star: '<path d="M50 4 L61 38 L97 38 L68 59 L79 94 L50 72 L21 94 L32 59 L3 38 L39 38 Z"/>',
  note: '<path d="M38 82 V22 L78 12 V70" fill="none" stroke-width="8"/><circle cx="28" cy="84" r="12"/><circle cx="68" cy="72" r="12"/>',
};

export function cardArtSvg(instance) {
  const def = cardDef(instance);
  const hue = def.hue ?? 30;
  const shape = ART_SHAPES[def.art] ?? ART_SHAPES.flame;
  return `<svg viewBox="0 0 100 100" width="86%" height="86%" aria-hidden="true">
    <rect width="100" height="100" fill="hsl(${hue} 55% 22%)"/>
    <circle cx="50" cy="50" r="40" fill="hsl(${hue} 70% 32%)" opacity=".65"/>
    <g fill="hsl(${hue} 92% 68%)" stroke="hsl(${hue} 92% 68%)">${shape}</g>
  </svg>`;
}

export function cardElement(instance, { playable = true, selected = false } = {}) {
  const def = cardDef(instance);
  const el = document.createElement('div');
  el.className = `card ${def.type} rarity-${def.rarity}${playable ? '' : ' unplayable'}${selected ? ' selected' : ''}`;
  el.dataset.uid = instance.uid;
  el.innerHTML = `
    <div class="cost">${def.cost}</div>
    ${instance.upgraded ? '<div class="upgraded-tag">+</div>' : ''}
    <div class="cname">${esc(cardDisplayName(instance))}</div>
    <div class="cart">${cardArtSvg(instance)}</div>
    <div class="ctype">${def.type} · ${def.rarity}</div>
    <div class="ctext">${cardText(instance)}</div>`;
  return el;
}

// ---- fighter sprites: bold layered silhouettes per art family ----
function spriteSvg(art, hue, scale = 1) {
  const body = `hsl(${hue} 62% 46%)`;
  const dark = `hsl(${hue} 58% 26%)`;
  const light = `hsl(${hue} 90% 70%)`;
  const eye = '<circle cx="88" cy="62" r="5" fill="#ffe9b0"/><circle cx="112" cy="62" r="5" fill="#ffe9b0"/>';
  const shapes = {
    hero: `<path d="M100 18 C76 30 62 58 60 104 L52 196 L148 196 L140 104 C138 58 124 30 100 18Z" fill="${dark}"/>
      <path d="M100 18 C84 28 74 48 72 84 L128 84 C126 48 116 28 100 18Z" fill="${body}"/>
      <circle cx="100" cy="58" r="24" fill="#e8c39a"/>
      <path d="M76 54 C78 30 122 30 124 54 L116 40 L100 52 L84 40Z" fill="${light}"/>
      ${eye.replaceAll('62', '60')}
      <path d="M140 96 L186 40 L194 48 L152 116Z" fill="#d9e6f2"/>
      <rect x="132" y="104" width="26" height="8" rx="4" transform="rotate(-52 145 108)" fill="${light}"/>
      <path d="M60 104 L34 150 L48 158 L66 124Z" fill="${body}"/>
      <circle cx="100" cy="112" r="11" fill="#ff7a2f"/><circle cx="100" cy="112" r="5" fill="#ffe9b0"/>`,
    imp: `<path d="M64 60 L40 18 L78 40Z" fill="${dark}"/><path d="M136 60 L160 18 L122 40Z" fill="${dark}"/>
      <ellipse cx="100" cy="118" rx="52" ry="66" fill="${body}"/>
      <ellipse cx="100" cy="140" rx="30" ry="38" fill="${light}" opacity=".55"/>
      ${eye}<path d="M78 92 L92 92 L85 108Z M108 92 L122 92 L115 108Z" fill="#fff6e0"/>
      <path d="M52 120 L18 158 L34 168 L60 140Z M148 120 L182 158 L166 168 L140 140Z" fill="${dark}"/>
      <path d="M76 196 L88 168 L98 196Z M104 196 L114 168 L126 196Z" fill="${dark}"/>`,
    hound: `<ellipse cx="104" cy="132" rx="66" ry="42" fill="${body}"/>
      <path d="M158 104 L196 122 L192 142 L150 140Z" fill="${dark}"/>
      <path d="M146 92 L132 56 L162 78Z" fill="${dark}"/><circle cx="166" cy="116" r="5" fill="#ffe9b0"/>
      <path d="M176 138 L186 138 L180 152Z" fill="#fff6e0"/>
      <path d="M44 116 C20 104 14 80 26 58 C34 84 46 94 58 100Z" fill="${light}"/>
      <rect x="62" y="158" width="15" height="40" rx="7" fill="${dark}"/><rect x="128" y="158" width="15" height="40" rx="7" fill="${dark}"/>
      <path d="M70 104 C90 88 122 88 140 104 L132 122 C114 110 88 110 78 122Z" fill="${light}" opacity=".8"/>`,
    cultist: `<path d="M100 26 C72 40 60 76 58 122 L48 198 L152 198 L142 122 C140 76 128 40 100 26Z" fill="${dark}"/>
      <path d="M100 26 C84 36 76 56 75 82 L125 82 C124 56 116 36 100 26Z" fill="${body}"/>
      <ellipse cx="100" cy="64" rx="17" ry="21" fill="#12081c"/>${eye.replaceAll('62', '62')}
      <rect x="148" y="60" width="7" height="128" rx="3" fill="#5a4028"/>
      <circle cx="151" cy="48" r="15" fill="${light}"/><circle cx="151" cy="48" r="7" fill="#fff3d6"/>
      <path d="M70 130 L130 130 L124 146 L76 146Z" fill="${light}" opacity=".7"/>`,
    golem: `<rect x="48" y="66" width="104" height="96" rx="18" fill="${body}"/>
      <rect x="72" y="26" width="56" height="48" rx="12" fill="${dark}"/>
      <rect x="82" y="46" width="13" height="8" rx="4" fill="#ffe9b0"/><rect x="106" y="46" width="13" height="8" rx="4" fill="#ffe9b0"/>
      <path d="M48 84 L16 140 L40 152 L58 112Z M152 84 L184 140 L160 152 L142 112Z" fill="${dark}"/>
      <circle cx="100" cy="112" r="17" fill="#ff7a2f"/><circle cx="100" cy="112" r="8" fill="#ffe9b0"/>
      <rect x="62" y="160" width="24" height="38" rx="8" fill="${dark}"/><rect x="114" y="160" width="24" height="38" rx="8" fill="${dark}"/>
      <path d="M60 80 L86 96 L74 118 M140 80 L120 100 L134 124" stroke="${light}" stroke-width="5" fill="none"/>`,
    wraith: `<path d="M100 22 C70 34 56 70 60 116 L50 196 L72 172 L88 196 L104 170 L120 196 L136 172 L150 196 L140 116 C144 70 130 34 100 22Z" fill="${body}" opacity=".92"/>
      <ellipse cx="100" cy="64" rx="21" ry="26" fill="#0a1410"/>${eye}
      <path d="M62 110 L22 84 L30 70 L68 92Z M138 110 L178 84 L170 70 L132 92Z" fill="${dark}"/>
      <path d="M84 128 L116 128 L108 150 L92 150Z" fill="${light}" opacity=".75"/>`,
    moth: `<ellipse cx="46" cy="92" rx="44" ry="62" transform="rotate(28 46 92)" fill="${body}" opacity=".9"/>
      <ellipse cx="154" cy="92" rx="44" ry="62" transform="rotate(-28 154 92)" fill="${body}" opacity=".9"/>
      <circle cx="42" cy="80" r="13" fill="${light}"/><circle cx="158" cy="80" r="13" fill="${light}"/>
      <ellipse cx="100" cy="124" rx="25" ry="58" fill="${dark}"/>
      <circle cx="100" cy="62" r="20" fill="${dark}"/>${eye.replaceAll('62', '60')}
      <path d="M88 46 C74 26 58 20 44 24 M112 46 C126 26 142 20 156 24" stroke="${light}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    knight: `<path d="M62 92 L138 92 L146 198 L54 198Z" fill="${dark}"/>
      <path d="M70 92 L130 92 L134 150 L66 150Z" fill="${body}"/>
      <path d="M74 30 H126 V78 C126 92 112 100 100 100 C88 100 74 92 74 78Z" fill="${body}"/>
      <rect x="82" y="56" width="36" height="7" rx="3" fill="#140b1e"/>
      <path d="M100 30 C104 12 122 4 140 10 C126 18 118 26 114 34Z" fill="#ff7a2f"/>
      <path d="M146 100 L188 58 L196 68 L158 122Z" fill="#d9e6f2"/>
      <path d="M40 104 L66 96 L68 158 C58 168 46 168 38 158Z" fill="${body}"/>
      <circle cx="100" cy="120" r="12" fill="#ff7a2f"/>`,
    brute: `<ellipse cx="100" cy="122" rx="64" ry="72" fill="${body}"/>
      <circle cx="100" cy="52" r="30" fill="${dark}"/>${eye.replaceAll('62', '50')}
      <path d="M74 30 L58 6 L88 20Z M126 30 L142 6 L112 20Z" fill="${light}"/>
      <ellipse cx="100" cy="140" rx="36" ry="42" fill="#2a1206"/>
      <path d="M78 118 C88 134 112 134 122 118 L116 152 C106 140 94 140 84 152Z" fill="#ff7a2f"/>
      <path d="M42 100 L8 156 L34 170 L56 128Z M158 100 L192 156 L166 170 L144 128Z" fill="${dark}"/>
      <rect x="66" y="184" width="24" height="18" rx="7" fill="${dark}"/><rect x="110" y="184" width="24" height="18" rx="7" fill="${dark}"/>`,
    matriarch: `<path d="M100 20 C76 32 66 60 68 96 L44 198 L156 198 L132 96 C134 60 124 32 100 20Z" fill="${dark}"/>
      <ellipse cx="100" cy="58" rx="19" ry="24" fill="#f0d8c8"/>
      <path d="M78 44 C84 20 116 20 122 44 L112 34 L100 44 L88 34Z" fill="${body}"/>
      ${eye.replaceAll('62', '56')}
      <path d="M68 104 L24 74 L32 60 L72 84Z M132 104 L176 74 L168 60 L128 84Z" fill="${body}"/>
      <circle cx="100" cy="124" r="13" fill="${light}"/><circle cx="100" cy="124" r="6" fill="#fff"/>
      <path d="M60 168 L140 168 L148 198 L52 198Z" fill="${body}" opacity=".8"/>`,
    king: `<path d="M56 96 L144 96 L156 198 L44 198Z" fill="${dark}"/>
      <path d="M66 96 L134 96 L140 158 L60 158Z" fill="${body}"/>
      <ellipse cx="100" cy="62" rx="24" ry="30" fill="#e8dcc4"/>
      <circle cx="90" cy="60" r="6" fill="#140b1e"/><circle cx="110" cy="60" r="6" fill="#140b1e"/>
      <path d="M86 84 L114 84 M92 78 V90 M100 78 V92 M108 78 V90" stroke="#8a7a5c" stroke-width="3"/>
      <path d="M70 38 L76 12 L92 30 L100 6 L108 30 L124 12 L130 38Z" fill="#f5c542"/>
      <path d="M150 104 L192 44 L200 54 L162 124Z" fill="#d9e6f2"/>
      <circle cx="100" cy="124" r="15" fill="#ff7a2f"/><circle cx="100" cy="124" r="7" fill="#ffe9b0"/>
      <path d="M44 110 L14 160 L36 170 L54 130Z" fill="${body}"/>`,
  };
  const inner = shapes[art] ?? shapes.imp;
  const h = Math.round(215 * scale);
  return `<svg viewBox="0 0 200 205" height="${h}" aria-hidden="true">${inner}</svg>`;
}

export function heroSprite() {
  return spriteSvg('hero', 24, 1.02);
}

export function enemySprite(enemy) {
  const scale = enemy.tier === 'boss' ? 1.28 : enemy.tier === 'elite' ? 1.14 : 1;
  return spriteSvg(enemy.art, enemy.hue, scale);
}

const STATUS_META = [
  ['poison', 'Poison', 'st-poison'],
  ['vulnerable', 'Vulnerable', 'st-vulnerable'],
  ['weak', 'Weak', 'st-weak'],
  ['strength', 'Strength', 'st-strength'],
  ['ritual', 'Ritual', 'st-ritual'],
  ['thorns', 'Thorns', 'st-thorns'],
];

export function statusChips(statuses) {
  return STATUS_META
    .filter(([key]) => statuses[key] > 0)
    .map(([key, label, cls]) => `<span class="status-chip ${cls}">${label} ${statuses[key]}</span>`)
    .join('');
}

export { esc };
export { CARDS };

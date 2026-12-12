// Seeded RNG and branching spire-map generation for EMBERFALL.
// The whole run (map, encounters, rewards) derives from one seed, so a run
// can be replayed or shared by its seed number.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    chance: (p) => next() < p,
  };
}

// Node kinds: combat, elite, rest, shop, event, treasure, boss.
export const NODE_META = {
  combat:   { label: 'Combat',   color: '#e5484d', glyph: '✕' },
  elite:    { label: 'Elite',    color: '#ff7a2f', glyph: '♞' },
  rest:     { label: 'Campfire', color: '#37c8b4', glyph: '♨' },
  shop:     { label: 'Merchant', color: '#f5c542', glyph: '◎' },
  event:    { label: 'Mystery',  color: '#9b7bff', glyph: '?' },
  treasure: { label: 'Treasure', color: '#ffd27a', glyph: '♦' },
  boss:     { label: 'The Hollow King', color: '#ffb347', glyph: '♛' },
};

const ROWS = 12; // climbing rows before the boss row

// Build a map: ROWS rows of 3-5 nodes, edges to the row above, one boss node.
// Row 0 is always combat; the row before the boss is always a campfire;
// elites appear from row 4, treasure sits mid-spire.
export function generateMap(rng) {
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const count = r === 0 ? 3 : rng.int(3, 5);
    const row = [];
    for (let c = 0; c < count; c++) {
      row.push({ id: `n${r}-${c}`, row: r, col: c, kind: 'combat', next: [], visited: false });
    }
    rows.push(row);
  }
  const boss = { id: 'boss', row: ROWS, col: 0, kind: 'boss', next: [], visited: false };
  rows.push([boss]);

  // Assign kinds with pacing rules.
  for (let r = 1; r < ROWS; r++) {
    for (const node of rows[r]) {
      if (r === ROWS - 1) { node.kind = 'rest'; continue; }
      const roll = rng.next();
      if (r >= 4 && roll < 0.14) node.kind = 'elite';
      else if (roll < 0.27) node.kind = 'event';
      else if (roll < 0.37) node.kind = 'rest';
      else if (roll < 0.46) node.kind = 'shop';
      else if (r >= 5 && r <= 8 && roll < 0.52) node.kind = 'treasure';
      else node.kind = 'combat';
    }
    // Guarantee at least one plain combat per row so the climb never stalls.
    if (!rows[r].some((n) => n.kind === 'combat')) rows[r][0].kind = 'combat';
  }

  // Wire edges: each node links to 1-3 nodes in the next row near its column;
  // then repair so every node above has at least one incoming edge.
  const xOf = (node, rowLen) => (rowLen === 1 ? 0.5 : node.col / (rowLen - 1));
  for (let r = 0; r < ROWS; r++) {
    const cur = rows[r];
    const above = rows[r + 1];
    for (const node of cur) {
      if (above.length === 1) { node.next = [above[0].id]; continue; }
      const x = xOf(node, cur.length);
      const sorted = [...above].sort(
        (a, b) => Math.abs(xOf(a, above.length) - x) - Math.abs(xOf(b, above.length) - x),
      );
      const links = rng.int(1, 2) + (rng.chance(0.25) ? 1 : 0);
      node.next = sorted.slice(0, Math.min(links, above.length)).map((n) => n.id);
    }
    const reached = new Set(cur.flatMap((n) => n.next));
    for (const target of above) {
      if (!reached.has(target.id)) {
        const nearest = [...cur].sort(
          (a, b) => Math.abs(xOf(a, cur.length) - xOf(target, above.length))
                  - Math.abs(xOf(b, cur.length) - xOf(target, above.length)),
        )[0];
        nearest.next.push(target.id);
      }
    }
  }

  const byId = {};
  for (const row of rows) for (const node of row) byId[node.id] = node;
  return { rows, byId, totalRows: ROWS + 1 };
}

// Pixel position of a node inside the map SVG viewBox (1000 x 640).
export function nodePos(map, node) {
  const rowLen = map.rows[node.row].length;
  const x = 500 + (node.col - (rowLen - 1) / 2) * 158;
  const y = 584 - (node.row / (map.totalRows - 1)) * 496;
  return { x, y };
}

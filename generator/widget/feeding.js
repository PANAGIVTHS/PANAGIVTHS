/* =============================================================================
   Commit-graph add-on for the Lantern Pond engine (engine/ is an unmodified copy).
   Loaded after render.js and before main.js. It only wraps engine functions; the
   koi's movement (swim, turning limits, keepApart, pairing, wander) is the engine's.

   - the contribution graph floats in the middle of the pond as bread crumbs
   - koi homes sit in the open water around it (they can still swim across)
   - now and then a koi picks a crumb near it and nibbles: darts in, bites,
     eases off, comes back a few times, then wanders off again
   ============================================================================= */

const GRAPH = window.GRAPH_DATA; // { start: "YYYY-MM-DD", counts: [371 numbers, Sunday-first weeks], label }
let baits = [], graphBox = null;

// ---- layout: one day = 2 cells wide × 1 cell tall, centred in the pond ----
function layoutGraph() {
  const weeks = Math.ceil(GRAPH.counts.length / 7);
  const gw = weeks * 2 * CW, gh = 7 * CH;
  const i0 = Math.round((W - gw) / 2 / CW), j0 = Math.round((H - gh) / 2 / CH);
  baits = [];
  GRAPH.counts.forEach((c, d) => {
    const i = i0 + ((d / 7) | 0) * 2, j = j0 + (d % 7);
    baits.push({ i, j, x: (i + 0.5) * CW, y: (j + 0.5) * CH, c, bitten: 0, jigUntil: -1 });
  });
  graphBox = { x0: i0 * CW, y0: j0 * CH, x1: (i0 + weeks * 2) * CW, y1: (j0 + 7) * CH, i0, j0, weeks };
}
const _resize = resize;
resize = function () {
  _resize();
  layoutGraph();
};

// ---- lily pads out in the margins, not on the graph ----
placePads = function () {
  const spots = [[0.07, 0.2, 46, 1], [0.94, 0.8, 52, 0], [0.9, 0.16, 30, 0], [0.12, 0.86, 28, 0]];
  pads = spots.map(([x, y, r, flower]) => ({ x: x * W, y: y * H, radius: r * SC, notch: rnd(0, 6.28), flower, bobPhase: rnd(0, 6) }));
};

// ---- homes and wander spots mostly in the open water around the graph ----
const inGraph = (x, y, m = 0) => graphBox && x > graphBox.x0 - m && x < graphBox.x1 + m && y > graphBox.y0 - m && y < graphBox.y1 + m;
function pushOutVertically(y, m) {
  const up = y - graphBox.y0 < graphBox.y1 - y;
  return up ? Math.max(H * 0.08, graphBox.y0 - m) : Math.min(H * 0.92, graphBox.y1 + m);
}
const _homeXY = homeXY;
homeXY = function (f) {
  let [x, y] = _homeXY(f);
  if (inGraph(x, y, f.radius * 2)) y = pushOutVertically(y, f.radius * 3);
  return [x, y];
};
const _nextWanderSpot = nextWanderSpot;
nextWanderSpot = function (f, h) {
  _nextWanderSpot(f, h);
  // usually around the graph; sometimes the spot is across it and the koi swims over
  if (inGraph(f.goalX, f.goalY, f.radius * 0.5) && Math.random() < 0.97) f.goalY = pushOutVertically(f.goalY, f.radius * rnd(2.4, 3.6));
};

// ---- nibbling ----
const NIB = { firstAfter: [1, 3], every: [4, 8], bites: [3, 6], reach: 1 }; // reach: crumbs within 1 day of the chosen one
function pickBait(f, h) {
  const fed = baits.filter(b => b.c > 0);
  if (!fed.length) return null;
  // bigger crumbs and nearer ones are likelier
  const w = fed.map(b => Math.sqrt(b.c) * Math.exp(-Math.hypot(b.x - h.x, b.y - h.y) / (420 * SC)));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < fed.length; k++) if ((r -= w[k]) <= 0) return fed[k];
  return fed[fed.length - 1];
}
function crumbNear(b) {
  // the bite lands on this crumb or one of its neighbours (radius 1 day) that also has commits
  const near = baits.filter(o => o.c > 0 && Math.abs(o.i - b.i) <= 2 * NIB.reach && Math.abs(o.j - b.j) <= NIB.reach);
  return near[(Math.random() * near.length) | 0] || b;
}
function bite(b) {
  b.bitten++;
  b.jigUntil = t + 0.3;
  addRipple(b.x, b.y, 24 * SC, 0.75, 36);
  tick(b.x);
}

const _chooseGoal = chooseGoal;
chooseGoal = function (f, h, food, foodDist, dt) {
  if (food || f.fleeTimer > 0 || f.visitTimer > 0 || f.herdLantern) {
    f.nib = null;
    return _chooseGoal(f, h, food, foodDist, dt);
  }
  if (f.nib) return nibbleGoal(f, h, dt);
  f.nibCool = (f.nibCool ?? rnd(...NIB.firstAfter)) - dt;
  if (f.nibCool < 0) {
    const b = pickBait(f, h);
    if (b) {
      f.nib = { b, stage: "approach", bites: Math.round(rnd(...NIB.bites)), timer: 0, inward: true, back: null };
      if (f.buddy) { f.buddy.buddy = null; f.buddy = null; }
    } else f.nibCool = rnd(...NIB.every);
  }
  return f.nib ? nibbleGoal(f, h, dt) : _chooseGoal(f, h, food, foodDist, dt);
};

function endNibble(f) {
  f.nib = null;
  f.nibCool = rnd(...NIB.every);
  f.goalTimer = 0; // pick a fresh wander spot (out in the open water)
}

function nibbleGoal(f, h, dt) {
  const n = f.nib, b = n.b;
  n.timer += dt;
  if (n.timer > 30) { endNibble(f); return { x: f.goalX, y: f.goalY, urgency: 0 }; }
  const d = Math.hypot(b.x - h.x, b.y - h.y);
  if (n.stage === "approach") {
    if (d < f.radius * 1.3) { n.stage = "bite"; n.inward = true; n.phase = 0; }
    return { x: b.x, y: b.y, urgency: 0.25 };
  }
  // biting: dart at the crumb, then ease away just past it, and come round again
  n.phase += dt;
  if (n.inward) {
    if (d < CW * 1.6 || n.phase > 1.8) {
      bite(b);
      n.bites--;
      const away = f.heading + rnd(-0.6, 0.6);
      n.back = { x: b.x + Math.cos(away) * f.radius * rnd(1.4, 2.2), y: b.y + Math.sin(away) * f.radius * rnd(1.4, 2.2) };
      n.inward = false;
      n.phase = 0;
      if (n.bites <= 0) { endNibble(f); return { x: n.back.x, y: n.back.y, urgency: 0.1 }; }
      n.b = crumbNear(b);
    }
    return { x: n.b.x, y: n.b.y, urgency: 0.85 };
  }
  if (Math.hypot(n.back.x - h.x, n.back.y - h.y) < f.radius * 0.9 || n.phase > 1.5) { n.inward = true; n.phase = 0; }
  return { x: n.back.x, y: n.back.y, urgency: 0.1 };
}

// ---- drawing the crumbs (in the slot the engine uses for the name, so koi pass under them) ----
const CRUMB = [null, ["•", [168, 122, 74]], ["•", [232, 170, 98]], ["●", [222, 160, 92]], ["●", [255, 204, 136]]];
const level = c => (c <= 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : c <= 8 ? 3 : 4);
drawTitle = function () {
  if (!graphBox) return;
  for (const b of baits) {
    let i = b.i, j = b.j;
    const lv = level(b.c);
    if (!lv) {
      // empty days: the faintest trace, only where the water is calm, so the calendar's shape still reads
      const k = j * COLS + i;
      if (k >= 0 && k < N && (cellGlyph[k] === " " || cellGlyph[k] === ".")) {
        cellGlyph[k] = "·";
        cellR[k] = lerp(cellR[k], 46, 0.6); cellG[k] = lerp(cellG[k], 78, 0.6); cellB[k] = lerp(cellB[k], 86, 0.6);
      }
      continue;
    }
    if (t < b.jigUntil) i += ((t * 40) | 0) % 2 ? 1 : -1; // tugged by a bite
    if (i < 0 || i >= COLS || j < 0 || j >= ROWS) continue;
    const k = j * COLS + i, [g, c] = CRUMB[lv], under = koiDepth[k] >= 0 ? 0.85 : 1;
    cellGlyph[k] = g;
    cellR[k] = c[0] * under + lanternGlow[k] * 40;
    cellG[k] = c[1] * under + lanternGlow[k] * 30;
    cellB[k] = c[2] * under;
  }
  // a quiet label under the graph
  if (GRAPH.label) {
    const j = graphBox.j0 + 8, s = GRAPH.label, i0 = graphBox.i0;
    for (let n = 0; n < s.length; n++) {
      const k = j * COLS + i0 + n;
      if (s[n] === " " || k < 0 || k >= N) continue;
      cellGlyph[k] = s[n];
      cellR[k] = lerp(cellR[k], 170, 0.65); cellG[k] = lerp(cellG[k], 190, 0.65); cellB[k] = lerp(cellB[k], 184, 0.65);
    }
  }
};

// ---- leaves settle in the open water too, not on the graph ----
const _leafSpot = leafSpot;
leafSpot = function () {
  let s = _leafSpot();
  for (let n = 0; n < 8 && inGraph(s[0], s[1], 60 * SC); n++) s = _leafSpot();
  return s;
};

/* ---- v3: the graph is avoided like the name; koi eat with their mouth; leaves get pushed off ---- */
homeXY = _homeXY;            // the engine's own title-avoidance now handles homes and wander spots
leafSpot = _leafSpot;        // leaves may land on the graph again
const _resize2 = resize;
resize = function () {
  _resize2();
  const m = 24 * SC; // buffer around the graph, as around the name
  titleBoxes = [{ x0: graphBox.x0 - m, y0: graphBox.y0 - m, x1: graphBox.x1 + m, y1: graphBox.y1 + m }];
};
nextWanderSpot = function (f, h) {
  _nextWanderSpot(f, h);
  f.passThru = Math.random() < 0.12; // now and then a koi may cross the graph on its way
};
const _avoidTitle = avoidTitle;
avoidTitle = function (f, h, steer) {
  if (f.nib || f.leafJob || f.passThru) return;
  _avoidTitle(f, h, steer);
};

// crumbs a koi has taken are gone for a while
const withGone = fn => { const s = baits.map(b => b.c); baits.forEach(b => { if (b.gone > t) b.c = 0; }); const r = fn(); baits.forEach((b, k) => (b.c = s[k])); return r; };
const _drawTitle = drawTitle; drawTitle = () => withGone(_drawTitle);
const _pickBait = pickBait; pickBait = (f, h) => withGone(() => _pickBait(f, h));

endNibble = function (f) {
  if (f.nib && f.nib.cruise) f.cruise = f.nib.cruise;
  f.nib = null;
  f.nibCool = rnd(...NIB.every);
  f.goalTimer = 0;
};
nibbleGoal = function (f, h, dt) {
  const n = f.nib, b = n.b;
  n.timer += dt;
  if (n.timer > 20 || b.gone > t) { endNibble(f); return { x: f.goalX, y: f.goalY, urgency: 0 }; }
  if (n.stage === "approach") {
    if (Math.hypot(b.x - h.x, b.y - h.y) < CW * 1.6) { n.stage = "hold"; n.hold = 0; n.cruise = f.cruise; f.cruise = 4 * SC; n.heading = f.heading; }
    return { x: b.x, y: b.y, urgency: Math.hypot(b.x - h.x, b.y - h.y) > f.radius * 3 ? FAST(f) : 0.2 };
  }
  return { x: b.x + Math.cos(f.heading) * 40, y: b.y + Math.sin(f.heading) * 40, urgency: 0 };
};
// holding on: mouth on the crumb, tail beating, tugging back, then it's taken
const _updateKoi = updateKoi;
updateKoi = function (f, dt) {
  _updateKoi(f, dt);
  const n = f.nib;
  if (!n || n.stage !== "hold" || !dt) return;
  n.hold += dt;
  f.heading = n.heading;
  f.speed = 0;
  const tug = Math.max(0, Math.sin(n.hold * 5.5)) * 6 * SC;
  const h = f.nodes[0];
  h.x = n.b.x - Math.cos(f.heading) * (CW * 0.5 + tug);
  h.y = n.b.y - Math.sin(f.heading) * (CW * 0.5 + tug);
  for (let k = 1; k < f.nodes.length; k++) {
    const p = f.nodes[k - 1], c = f.nodes[k], ex = c.x - p.x, ey = c.y - p.y, d = Math.hypot(ex, ey) || 1;
    c.x = p.x + (ex / d) * f.segLen;
    c.y = p.y + (ey / d) * f.segLen;
  }
  f.tailPhase += dt * 7;
  if (tug > 4.5 * SC && !n.tugged) { n.tugged = true; n.b.jigUntil = t + 0.25; addRipple(n.b.x, n.b.y, 20 * SC, 0.6, 34); }
  if (tug < 1) n.tugged = false;
  if (n.hold > 2.8) {
    // it takes a mouthful: up to 4 crumbs within 2 days of the one it held
    const mouth = baits.filter(o => o.c > 0 && !(o.gone > t) && Math.abs(o.i - n.b.i) <= 4 && Math.abs(o.j - n.b.j) <= 2)
      .sort((a, b) => Math.hypot(a.x - n.b.x, a.y - n.b.y) - Math.hypot(b.x - n.b.x, b.y - n.b.y)).slice(0, 4);
    const back = Infinity; // eaten for good (they come back only at the end of the loop)
    mouth.forEach(o => (o.gone = back));
    n.b.gone = back;
    addRipple(n.b.x, n.b.y, 30 * SC, 0.9, 40);
    tick(n.b.x);
    window.__bites = (window.__bites || 0) + 1;
    endNibble(f);
  }
};

// a leaf settled on the graph: one koi, picked at random, comes and noses it out past the buffer
const _chooseGoal2 = chooseGoal;
chooseGoal = function (f, h, food, foodDist, dt) {
  if (f.leafJob) {
    const d = f.leafJob, m = 70 * SC;
    if (!leaves.includes(d) || d.sink > 0 || !inGraph(d.x, d.y, m)) { f.leafJob = null; f.goalTimer = 0; }
    else {
      const dir = d.y < (graphBox.y0 + graphBox.y1) / 2 ? -1 : 1; // out the nearer side
      const near = Math.hypot(h.x - d.x, h.y - d.y) < f.radius * 1.8;
      if (near) { d.vy += dir * 85 * SC * dt; d.vx += Math.cos(f.heading) * 10 * SC * dt; }
      const gy = near ? d.y + dir * f.radius : d.y - dir * f.radius * 1.2; // come at it from the graph side
      return { x: d.x, y: gy, urgency: FAST(f) };
    }
  }
  if (!f.leafJob && !f.nib) {
    const d = leaves.find(l => l.fall === 0 && l.sink === 0 && inGraph(l.x, l.y, 0) && !fish.some(o => o.leafJob === l));
    if (d && !d.picked) {
      const free = fish.filter(o => !o.nib && !o.leafJob);
      if (free.length) { free[(Math.random() * free.length) | 0].leafJob = d; d.picked = true; }
    }
  }
  return _chooseGoal2(f, h, food, foodDist, dt);
};

// as fast as a koi fleeing a ripple: swim() gives cruise*(1+1.5u), a flight adds 110*SC
function FAST(f) { return (110 * SC) / (1.5 * f.cruise); }
// leaves float over the graph and hide its crumbs: draw them after it
const _renderLeaves = renderLeaves; let __leafPass = false;
renderLeaves = function () { if (__leafPass) _renderLeaves(); };
const _drawTitle3 = drawTitle;
const _drawSurfaceBits = drawSurfaceBits;
drawSurfaceBits = function () { _drawSurfaceBits(); __leafPass = true; renderLeaves(); __leafPass = false; };

// leaves fall on the graph more often (they hide crumbs until a koi moves them)
leafSpot = function () { return graphBox && Math.random() < 0.45 ? [rnd(graphBox.x0 + 40 * SC, graphBox.x1 - 40 * SC), rnd(graphBox.y0, graphBox.y1)] : _leafSpot(); };

// crumb choice: the nearest one, with bigger crumbs counting as closer (no randomness)
pickBait = (f, h) => withGone(() => {
  let best = null, bestScore = Infinity;
  for (const b of baits) {
    if (b.c <= 0) continue;
    const score = Math.hypot(b.x - h.x, b.y - h.y) / (1 + Math.log2(b.c));
    if (score < bestScore) { bestScore = score; best = b; }
  }
  return best;
});

// two koi don't go for the same crumb
const _pickBait2 = pickBait;
pickBait = (f, h) => {
  const taken = fish.filter(o => o !== f && o.nib).map(o => o.nib.b);
  taken.forEach(b => ((b.__c = b.c), (b.c = 0)));
  const r = _pickBait2(f, h);
  taken.forEach(b => (b.c = b.__c));
  return r;
};
// one of the koi is the blue one (asagi)
VARIETIES[2] = VARIETIES[5];

/* ---- a clean loop: start with every crumb, no leaves, koi outside; they eat everything;
        then the leaves sink, the koi stay out, and the crumbs drift back in ---- */
window.__phase = "warm";
window.__done = false;
let __fadeStart = null;
const koiInGraph = () => fish.some(f => f.nodes.some(n => inGraph(n.x, n.y, 12 * SC)));
const _update = update;
update = function (dt) {
  if (window.__phase !== "run") {
    leafTimer = Math.max(leafTimer, 5);
    fish.forEach(f => { f.nibCool = rnd(1, 3); f.nib = null; });
  }
  _update(dt);
  if (window.__phase === "run" && baits.every(b => b.c <= 0 || b.gone > t)) window.__phase = "finale";
  if (window.__phase === "finale") {
    fish.forEach(f => (f.leafJob = null));
    leaves.forEach(d => { d.age = Math.max(d.age, d.life); });
    if (__fadeStart === null && !leaves.length && !koiInGraph()) __fadeStart = t;
    if (__fadeStart !== null) {
      const k = (t - __fadeStart) / 2.5;
      baits.forEach(b => { if (b.c > 0 && b.gone > t && (b.order ?? (b.order = Math.random())) < k) b.gone = -1; });
      if (k > 1.3) window.__done = true;
    }
  }
};

// the crumb nearest the koi's mouth (just ahead of its head); size only breaks near-ties
const mouthOf = f => ({ x: f.nodes[0].x + Math.cos(f.heading) * f.radius * 0.5, y: f.nodes[0].y + Math.sin(f.heading) * f.radius * 0.5 });
pickBait = (f, h) => withGone(() => {
  const m = mouthOf(f), taken = fish.filter(o => o !== f && o.nib).map(o => o.nib.b);
  let best = null, bestScore = Infinity;
  for (const b of baits) {
    if (b.c <= 0 || taken.includes(b)) continue;
    const score = Math.hypot(b.x - m.x, b.y - m.y) / (1 + 0.3 * Math.log2(b.c));
    if (score < bestScore) { bestScore = score; best = b; }
  }
  return best;
});

// after eating, it leaves the graph quickly
const _endNibble2 = endNibble;
endNibble = function (f) { const ate = f.nib && f.nib.stage === "hold"; _endNibble2(f); if (ate) f.exitFast = true; };
const _chooseGoal3 = chooseGoal;
chooseGoal = function (f, h, food, foodDist, dt) {
  if (f.exitFast && !food) {
    if (!inGraph(h.x, h.y, f.radius * 1.5)) f.exitFast = false;
    else return { x: h.x + Math.cos(f.heading) * f.radius * 2, y: pushOutVertically(h.y, f.radius * 3), urgency: FAST(f) };
  }
  return _chooseGoal3(f, h, food, foodDist, dt);
};

// a little stiffness in the spine: each joint (tail included) bends at most ~20° from the one before,
// so a koi can't fold back over its own tail on a hard turn
const MAX_BEND = 0.35;
const _updateKoiStiff = updateKoi;
updateKoi = function (f, dt) {
  _updateKoiStiff(f, dt);
  const nd = f.nodes;
  let prev = Math.atan2(nd[0].y - nd[1].y, nd[0].x - nd[1].x); // direction of the first segment, toward the head
  for (let k = 1; k < nd.length - 1; k++) {
    const a = Math.atan2(nd[k].y - nd[k + 1].y, nd[k].x - nd[k + 1].x);
    const lim = prev + clamp(wrapAngle(a - prev), -MAX_BEND, MAX_BEND);
    nd[k + 1].x = nd[k].x - Math.cos(lim) * f.segLen;
    nd[k + 1].y = nd[k].y - Math.sin(lim) * f.segLen;
    prev = lim;
  }
};

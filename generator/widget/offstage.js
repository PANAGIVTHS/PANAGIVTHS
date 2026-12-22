/* The visible widget is window.CROP inside a bigger pond (loaded after the other add-ons, before main.js).
   - homes and wander spots stay inside the frame while the koi live their lives
   - __spawn(): every koi starts just outside the frame on a different side, heading in
   - exit: each koi leaves through its nearest edge and waits in the hidden water
   - the loop is only done once every koi is fully out of the frame */
(function () {
  const R = window.CROP;
  const inCrop = (x, y, m = 0) => x > R.x - m && x < R.x + R.w + m && y > R.y - m && y < R.y + R.h + m;
  window.allOut = () => fish.every(f => f.nodes.every(n => !inCrop(n.x, n.y, f.radius * 1.1)));
  window.__exiting = false;
  if (window.__phase === undefined) window.__phase = "warm";

  // homes: the engine's home patches, mapped into the frame (then the same push out from under the graph)
  homeXY = function (f) {
    if (window.__exiting && f.exitAt) return [f.exitAt.x, f.exitAt.y];
    let x = R.x + R.w * clamp(f.home[0] + (noise(t * 0.015 + f.seed, 1) - 0.5) * 0.25, 0.06, 0.94);
    let y = R.y + R.h * clamp(f.home[1] + (noise(t * 0.015 + f.seed, 9) - 0.5) * 0.25, 0.1, 0.9);
    if (titleVisible()) for (const b of titleBoxes) {
      const a = boxAway(b, x, y);
      if (a.d < f.radius * 2) {
        if (a.ux) x = a.ux < 0 ? b.x0 - f.radius * 3 : b.x1 + f.radius * 3;
        else y = a.uy < 0 ? b.y0 - f.radius * 1.6 : b.y1 + f.radius * 1.6;
      }
    }
    return [x, y];
  };
  const _nws = nextWanderSpot;
  nextWanderSpot = function (f, h) {
    if (window.__exiting && f.exitAt) { f.goalX = f.exitAt.x + rnd(-40, 40); f.goalY = f.exitAt.y + rnd(-40, 40); return; }
    _nws(f, h);
    f.goalX = clamp(f.goalX, R.x + 20, R.x + R.w - 20);
    f.goalY = clamp(f.goalY, R.y + 10, R.y + R.h - 10);
  };

  // leaving: head for a point in the hidden water past the nearest edge
  function exitPoint(f) {
    const h = f.nodes[0], d = 230;
    const opts = [
      { x: R.x - d, y: clamp(h.y, R.y, R.y + R.h), dist: h.x - R.x },
      { x: R.x + R.w + d, y: clamp(h.y, R.y, R.y + R.h), dist: R.x + R.w - h.x },
      { x: clamp(h.x, R.x, R.x + R.w), y: R.y - d, dist: h.y - R.y },
      { x: clamp(h.x, R.x, R.x + R.w), y: R.y + R.h + d, dist: R.y + R.h - h.y },
    ];
    opts.sort((a, b) => a.dist - b.dist);
    return opts[0];
  }
  window.__startExit = function () {
    window.__exiting = true;
    fish.forEach(f => { f.exitAt = exitPoint(f); f.goalTimer = 0; if (typeof endNibble === "function" && f.nib) endNibble(f); f.leafJob = null; f.buddy = null; });
  };
  const _cg = chooseGoal;
  chooseGoal = function (f, h, food, foodDist, dt) {
    if (window.__exiting && f.exitAt) return { x: f.exitAt.x, y: f.exitAt.y, urgency: 0.5 };
    return _cg(f, h, food, foodDist, dt);
  };

  // entering: start every koi just outside the frame, sides taken in turn, heading in
  window.__spawn = function () {
    const sides = ["left", "right", "top", "bottom"];
    fish.forEach((f, i) => {
      const side = sides[i % 4], s = (i / fish.length + 0.15) % 1;
      let hx, hy, a;
      const back = f.radius * 1.4;
      if (side === "left") { hx = R.x - back; hy = R.y + R.h * (0.25 + 0.5 * s); a = rnd(-0.35, 0.35); }
      if (side === "right") { hx = R.x + R.w + back; hy = R.y + R.h * (0.25 + 0.5 * s); a = Math.PI + rnd(-0.35, 0.35); }
      if (side === "top") { hx = R.x + R.w * (0.2 + 0.6 * s); hy = R.y - back; a = Math.PI / 2 + rnd(-0.5, 0.5); }
      if (side === "bottom") { hx = R.x + R.w * (0.2 + 0.6 * s); hy = R.y + R.h + back; a = -Math.PI / 2 + rnd(-0.5, 0.5); }
      f.heading = a; f.speed = f.cruise;
      f.nodes.forEach((n, k) => { n.x = hx - Math.cos(a) * f.segLen * k; n.y = hy - Math.sin(a) * f.segLen * k; });
      f.goalX = hx + Math.cos(a) * 240; f.goalY = hy + Math.sin(a) * 240; f.goalTimer = rnd(3, 6);
      f.exitAt = null; f.nib = null; f.leafJob = null; f.fleeTimer = 0;
    });
    window.__exiting = false;
  };
})();

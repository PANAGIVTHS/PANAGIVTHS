/* More life in the header (loaded after offstage.js, before main.js):
   - food drops into the frame now and then and the koi race for it (the engine's own feed())
   - leaves fall and drift inside the frame
   - the line under the name types itself, cycling through phrases with a blinking cursor
   The loop still begins and ends empty: food stops before the exit, leaves sink, and the
   phrase cycle is lined up so the same phrase is showing at both ends. */
(function () {
  const R = window.CROP, C = window.CHROME;
  const PHRASES = ["GPU and processor architecture", "RTL · CUDA · operating systems", "currently: a SIMT GPGPU on an FPGA"];
  const CYCLE = 5; // s per phrase: hold, erase, type the next
  let nextFood = 3, leafOn = true;

  // leaves land in the frame
  leafSpot = function () { return [rnd(R.x + 40, R.x + R.w - 40), rnd(R.y + 20, R.y + R.h - 20)]; };

  const _update = update;
  update = function (dt) {
    _update(dt);
    if (window.__phase !== "run") { nextFood = 3; return; }
    const tr = t - (window.__t0 ?? t);
    // food, but not in the last stretch before the koi leave (so none is left in the frame)
    nextFood -= dt;
    if (!window.__exiting && tr < (window.__runFor ?? 45) - 15 && nextFood < 0) {
      nextFood = rnd(7, 11);
      feed(rnd(R.x + 120, R.x + R.w - 120), rnd(R.y + 30, R.y + R.h - 30));
    }
    if (window.__exiting) { leafTimer = 1e9; leaves.forEach(d => (d.age = Math.max(d.age, d.life))); }
  };

  // the typed line
  Object.defineProperty(C, "sub", {
    get() {
      const tr = window.__phase === "run" && window.__t0 !== undefined ? t - window.__t0 : 0;
      if (window.__exiting || window.__phase !== "run") return PHRASES[0] + "  ";
      const k = Math.floor(tr / CYCLE), u = tr - k * CYCLE, cur = PHRASES[k % PHRASES.length], next = PHRASES[(k + 1) % PHRASES.length];
      const blink = Math.floor(tr * 2) % 2 ? "▍" : " ";
      if (u < 3.2) return cur + " " + blink;                                          // hold
      if (u < 3.8) return cur.slice(0, Math.round(cur.length * (1 - (u - 3.2) / 0.6))) + "▍"; // erase
      return next.slice(0, Math.round(next.length * Math.min(1, (u - 3.8) / 1.0))) + "▍";    // type
    },
  });

  // done only when the frame is empty of koi, leaves and food
  const _allOut = window.allOut;
  window.allOut = () => _allOut() && !leaves.some(d => d.x > R.x - 60 && d.x < R.x + R.w + 60 && d.y > R.y - 60 && d.y < R.y + R.h + 60) && !pellets.length;
})();

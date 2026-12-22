/* Turns the pond into a broadsheet widget (loaded before main.js).
   GitHub's dark colour behind everything, no caustic texture or lily pads (just koi, ripples, rain),
   and the panel frame drawn on top: 1px border, '+' corners, [ LABELS ]; optional name header. */
(function () {
  const C = window.CHROME || {};
  if (typeof GRAPH !== "undefined") GRAPH.label = "";
  const _dc = drawCaustics;
  drawCaustics = function (a, s) { _dc(a, s); causticNet.fill(0); };
  placePads = function () { pads = []; };
  if (C.noLeaves) updateLeaves = function () { leaves = []; };
  const _paint = paint;
  paint = function (a) {
    const f = ctx.fillRect.bind(ctx); let first = true;
    ctx.fillRect = function (...r) { if (first) { first = false; ctx.fillStyle = "#0d1117"; } return f(...r); };
    _paint(a); ctx.fillRect = f;
    chrome();
  };
  const M = '"JetBrains Mono", monospace';
  function chrome() {
    ctx.save();
    const R = window.CROP || { x: 0, y: 0, w: W, h: H };
    ctx.translate(R.x, R.y);
    const W2 = R.w, H2 = R.h;
    ctx.shadowBlur = 0; ctx.textBaseline = "alphabetic"; ctx.textAlign = "left";
    ctx.strokeStyle = "#30363d"; ctx.lineWidth = 1; ctx.strokeRect(0.5, 0.5, W2 - 1, H2 - 1);
    ctx.font = `10px ${M}`; ctx.fillStyle = "#f5a35c"; ctx.fillText("+", 6, 14); ctx.fillText("+", W2 - 13, 14);
    ctx.font = `10.5px ${M}`; ctx.letterSpacing = "1.6px"; ctx.fillStyle = "#7d8590";
    if (C.label) ctx.fillText(`[ ${C.label} ]`, 22, 15);
    if (C.right) { ctx.textAlign = "right"; ctx.fillText(C.right, W2 - 28, 15); ctx.textAlign = "left"; }
    ctx.letterSpacing = "0px";
    if (C.name) {
      // the koi swim under the text; a soft dark halo keeps it readable
      const text = (s, x, y, font, col, align = "left") => {
        ctx.font = font; ctx.textAlign = align;
        ctx.shadowColor = "#0d1117"; ctx.shadowBlur = 10; ctx.fillStyle = col;
        for (let k = 0; k < 3; k++) ctx.fillText(s, x, y);
        ctx.shadowBlur = 0; ctx.fillText(s, x, y);
      };
      text(C.name, 28, 76, `300 34px ${M}`, "#e6edf3");
      text(C.handle, 30, 106, `14px ${M}`, "#f5a35c");
      text(C.sub, W2 - 28, 106, `12px ${M}`, "#b1bac4", "right");
    }
    ctx.restore();
  }
})();

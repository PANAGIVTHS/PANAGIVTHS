/* Keep the engine's 13px grid however big the canvas is (loaded right after render.js, before any add-on wraps resize).
   The engine picks 11/13/14px from the canvas width; the widgets draw a larger, mostly hidden pond and must keep
   the same koi and crumb size. Everything else in resize() is unchanged. */
const __resizeEngine = resize;
resize = function () {
  __resizeEngine();
  if (FS === 13) return;
  FS = 13;
  SC = FS / 14;
  ctx.font = `${FS}px ${FONT}`;
  CW = ctx.measureText("M").width;
  CH = Math.round(FS * 1.22);
  COLS = Math.ceil(W / CW);
  ROWS = Math.ceil(H / CH);
  N = COLS * ROWS;
  cellGlyph = new Array(N); cellR = new Float32Array(N); cellG = new Float32Array(N); cellB = new Float32Array(N);
  rippleStrength = new Float32Array(N); rippleGlyph = new Array(N); lanternGlow = new Float32Array(N);
  koiShadow = new Float32Array(N); causticNet = new Float32Array(N); koiDepth = new Float32Array(N);
  koiGlyph = new Array(N); koiR = new Float32Array(N); koiG = new Float32Array(N); koiB = new Float32Array(N);
  buildTitle();
  placePads();
};

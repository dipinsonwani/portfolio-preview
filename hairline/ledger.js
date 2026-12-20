/**
 * Ledger: a phone lying flat, its screen holding ten blocks, one for each of
 * Budgie's categories. The block under the pointer rises; the rest settle a
 * little lower, staggered outwards from it on the 700ms lift curve. At rest the
 * tallest block carries the bright edge. The slider is the lift, in units.
 *
 * Blocks stand at different heights, so the hit test unprojects the pointer
 * onto each block's own resting top and takes the one it lands nearest the
 * middle of (rule 01): a block rising out from under the pointer cannot flip it.
 */
const { Cam, fit, proj, facing, unproj, rings, prism, rrect, ringAt, poly, open, tween, tset, tval, tdone, mk, solid, put, register, pointer, disposer, reflect } = HL;

const PW = 58, PL = 126, PT = 5, PR = 9;
const BW = 20, BL = 15, GX = 6, GX2 = 32, Y0 = 15, PITCH = 21.4;
const NAMES = ["food", "travel", "bills", "shopping", "health", "entertainment", "investment", "transfer", "salary", "misc"];
const REST = [14, 8, 22, 11, 6, 17, 9, 27, 12, 7];
const HOME = REST.indexOf(Math.max(...REST));
const SETTLE = 0.72, STEP = 40;

/** Block i: its footprint, grid cell and resting height. */
function block(i) {
  const col = i % 2, row = Math.floor(i / 2);
  const x0 = col ? GX2 : GX, y0 = Y0 + row * PITCH;
  return { col, row, x0, y0, x1: x0 + BW, y1: y0 + BL, cx: x0 + BW / 2, cy: y0 + BL / 2, h: REST[i] };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;

  const C = Cam(45, 0.5, 2.08);
  fit(C, [[0, 0, 0], [PW, PL, 0], [PW, 0, 0], [0, PL, 0], [GX, Y0, PT + 27 + 24], [GX2 + BW, Y0, PT + 27 + 24]], 200, 170);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pRing, pInner] = rings(0, 0, PW, PL, PR, 1.6);
  reflect(svg, g, P, front, pRing, 0, 12);
  put(solid(g), prism(P, front, pRing, pInner, 0, PT));
  // the screen's edge, and the earpiece slot above it
  mk("path", { d: poly(ringAt(P, rrect(3.5, 10, PW - 3.5, PL - 4, 5, 6), PT)), class: "nf lo" }, g);
  mk("path", { d: poly(ringAt(P, rrect(PW / 2 - 7, 4.2, PW / 2 + 7, 6.6, 1.2, 4), PT)), class: "nf lo" }, g);

  // blocks, appended far to near (ascending x + y)
  const order = NAMES.map((_, i) => i).sort((a, b) => { const A = block(a), B = block(b); return A.x0 + A.y0 - (B.x0 + B.y0); });
  const blocks = [];
  for (const i of order) {
    const b = block(i), [ring, inner] = rings(b.x0, b.y0, b.x1, b.y1, 3.2, 1.2);
    blocks[i] = { ...b, ring, inner, s: solid(g), z: tween(b.h), last: -1 };
  }

  function draw(i, h) {
    const b = blocks[i];
    if (Math.abs(h - b.last) < 0.01) return;
    b.last = h;
    put(b.s, prism(P, front, b.ring, b.inner, PT, PT + h));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    blocks.forEach((b, i) => { draw(i, tval(b.z, now)); if (!tdone(b.z, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  /** The block whose resting top the point lands on, nearest its middle; -1 off every top. */
  function hit([sx, sy]) {
    let best = -1, bd = Infinity;
    blocks.forEach((b, i) => {
      const [wx, wy] = unproj(C, sx, sy, PT + b.h);
      if (wx < b.x0 - 2 || wx > b.x1 + 2 || wy < b.y0 - 2 || wy > b.y1 + 2) return;
      const d = Math.hypot(wx - b.cx, wy - b.cy);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  let act = -2;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act >= 0 ? act : HOME;
    act = a;
    const fb = blocks[from];
    blocks.forEach((b, i) => {
      const delay = (Math.abs(b.col - fb.col) + Math.abs(b.row - fb.row)) * STEP;
      const to = a < 0 ? b.h : i === a ? b.h + lift : b.h * SETTLE;
      tset(b.z, to, now, delay);
      b.s.sil.classList.toggle("hi", a < 0 ? i === HOME : i === a);
    });
    read.textContent = a < 0 ? "rest" : NAMES[a];
    B.wake();
  }

  setActive(-1);
  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (act >= 0) { const a = act; act = -2; setActive(a); } },
    destroy: bag.dispose,
  };
}

hairline({
  name: "ledger",
  means: "A phone holding ten spending categories: the one under the pointer rises, and the rest settle back.",
  rules: [1, 2, 5, 10],
  range: [6, 14, 24],
  tour: [[170, 120], [215, 175], [250, 215], null],
  mount,
});

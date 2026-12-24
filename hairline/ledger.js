/**
 * Ledger: a phone lying flat, its screen holding ten blocks, one for each of
 * Budgie's categories, each in its own colour. The block under the pointer
 * springs up and lights, its neighbours ride up with it, and the rest sink.
 * lap() runs that once through all ten. The slider is the lift, in units.
 *
 * Blocks stand at different heights, so the hit test unprojects the pointer
 * onto each block's own resting top and takes the one it lands nearest the
 * middle of (rule 01): a block rising out from under the pointer cannot flip it.
 */
const { Cam, fit, proj, facing, unproj, rings, prism, rrect, ringAt, poly, open, spring, stepS, mk, solid, put, register, pointer, disposer, reflect } = HL;

const PW = 58, PL = 126, PT = 5, PR = 9;
const BW = 20, BL = 15, GX = 6, GX2 = 32, Y0 = 15, PITCH = 21.4;
const NAMES = ["Food", "Travel", "Bills", "Shopping", "Health", "Entertainment", "Investment", "Transfer", "Salary", "Misc"];
// the first four are the colours Budgie itself uses
const COLORS = [
  "oklch(74% 0.16 55)", "oklch(70% 0.14 245)", "oklch(66% 0.19 285)", "oklch(68% 0.2 355)", "oklch(70% 0.18 25)",
  "oklch(72% 0.18 320)", "oklch(78% 0.14 165)", "oklch(78% 0.12 205)", "oklch(80% 0.17 145)", "oklch(82% 0.13 90)",
];
const REST = [14, 8, 22, 11, 6, 17, 9, 27, 12, 7];
const SETTLE = 0.6, STEP = 420;
const IDLE = "Ten categories";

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
    blocks[i] = { ...b, ring, inner, s: solid(g), z: spring(b.h, { k: 190, c: 13 }), last: -1 };
    blocks[i].s.g.classList.add("cat");
    blocks[i].s.g.style.setProperty("--c", COLORS[i]);
    blocks[i].top = mk("path", { class: "top" }, blocks[i].s.g);
  }

  function draw(i, h) {
    const b = blocks[i];
    if (Math.abs(h - b.last) < 0.01) return;
    b.last = h;
    put(b.s, prism(P, front, b.ring, b.inner, PT, PT + h));
    b.top.setAttribute("d", poly(ringAt(P, b.inner, PT + h)));
  }

  const B = register(stage, (dt) => {
    let moving = false;
    blocks.forEach((b, i) => { if (stepS(b.z, dt)) moving = true; draw(i, Math.max(1, b.z.x)); });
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
    act = a;
    const on = blocks[a];
    blocks.forEach((b, i) => {
      const near = on && Math.abs(b.col - on.col) + Math.abs(b.row - on.row) === 1;
      b.z.t = !on ? b.h : i === a ? b.h + lift : near ? b.h + lift * 0.2 : b.h * SETTLE;
      b.s.g.classList.toggle("on", i === a);
    });
    stage.parentElement?.style.setProperty("--cat", on ? COLORS[a] : "");
    read.textContent = on ? NAMES[a] : IDLE;
    B.wake();
  }

  /** Once through all ten, then rest; the pointer takes over at any moment. */
  let timer = 0;
  const stop = () => clearTimeout(timer);
  function lap(i = 0) {
    setActive(i < NAMES.length ? i : -1);
    if (i < NAMES.length) timer = setTimeout(lap, STEP, i + 1);
  }
  bag.add(stop);

  setActive(-1);
  bag.add(pointer(stage, { move: (p) => { stop(); setActive(hit(p)); }, leave: () => { stop(); setActive(-1); } }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (act >= 0) { const a = act; act = -2; setActive(a); } },
    lap: () => lap(),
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

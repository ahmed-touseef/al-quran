// The liquid pill: its two edges ride separate springs, so it stretches as it travels, with three small drops behind it.
const calm = matchMedia('(prefers-reduced-motion:reduce)'), TOP = 5;
let H = 48, L, R, drops, run = 0, last = 0;
const nav = document.getElementById('nav'), blobs = [...nav.querySelectorAll('#goo i')], shine = document.getElementById('shine');
const spring = x => ({ x, v: 0 }), step = (s, to, k, c, dt) => { s.v += ((to - s.x) * k - s.v * c) * dt; s.x += s.v * dt };
const target = () => { const b = nav.querySelector('[aria-current]') || nav.querySelector('a'); return [b.offsetLeft + 3, b.offsetLeft + b.offsetWidth - 3] };
function paint() {
  const w = Math.max(H * .7, R.x - L.x), rest = nav.querySelector('a').offsetWidth - 6, sq = Math.min(9, Math.max(0, (w - rest) * .08)), h = H - sq * 2;
  blobs[0].style.cssText = `width:${w}px;height:${h}px;transform:translate(${L.x}px,${TOP + sq}px)`;
  const mid = (L.x + R.x) / 2;
  drops.forEach((d, i) => { const z = [13, 9, 7][i]; blobs[i + 1].style.cssText = `width:${z}px;height:${z}px;transform:translate(${d.x - z / 2}px,${TOP + H / 2 - z / 2 + [-7, 6, 0][i] * Math.min(1, Math.abs(d.x - mid) / 70)}px)` });
  shine.style.cssText = `width:${Math.max(0, w - 30)}px;transform:translate(${L.x + 15}px,${sq * .6}px)`;
}
function frame(t) {
  const dt = Math.min(.032, (t - last) / 1000 || .016); last = t; const [a, b] = target();
  for (let i = 0; i < 4; i++) { const q = dt / 4;
    step(L, a, L.fast ? 300 : 120, L.fast ? 27 : 18, q); step(R, b, R.fast ? 300 : 120, R.fast ? 27 : 18, q);
    drops.forEach((d, j) => step(d, (a + b) / 2, [80, 58, 44][j], [15, 13, 11.5][j], q)) }
  paint();
  if ([L, R, ...drops].every(s => Math.abs(s.v) < 2) && Math.abs(L.x - a) < .3 && Math.abs(R.x - b) < .3) { snap(); run = 0 } else run = requestAnimationFrame(frame);
}
export function snap() { H = nav.clientHeight - TOP * 2; const [a, b] = target(); L = spring(a); R = spring(b); drops = [0, 1, 2].map(() => spring((a + b) / 2)); paint() }
export function go() {
  if (!L || calm.matches) return snap();
  R.fast = target()[0] > L.x; L.fast = !R.fast;
  if (!run) { last = performance.now(); run = requestAnimationFrame(frame) }
}
addEventListener('resize', snap); document.fonts?.ready.then(snap);

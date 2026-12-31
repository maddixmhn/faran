// The stage: every dot is a student, every circle a desk, every spark one finished request travelling to its desk.
const INNER = ['president', 'deputy', 'trustees', 'founders', 'trustees-chair', 'new-programs', 'university-council', 'protection', 'president-office'];
const GROUPS = ['engineering', 'management', 'law', 'economics', 'languages', 'social'], SHARE = [0.3, 0.25, 0.17, 0.14, 0.08, 0.06];
const TAU = Math.PI * 2, still = matchMedia('(prefers-reduced-motion: reduce)');

// Drawn in the tone of the page: dark ink on white, light ink on black.
const LIGHT = globalThis.document?.documentElement?.dataset?.tone === 'light', INK = LIGHT ? '10,10,10' : '250,250,250', PAPER = LIGHT ? '#fff' : '#0a0a0a';
export function createScene(canvas, { onPick = () => {}, label = d => d.desk } = {}) {
  const c = canvas.getContext('2d'), nodes = new Map(), sparks = [], dots = [];
  let w = 0, h = 0, k = 1, turn = 0, o = null, hot = null, count = 0, last = 0, raf = 0;
  const size = () => { const b = canvas.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); w = b.width; h = b.height; k = Math.min(w, h * 1.62) / 2; canvas.width = w * d; canvas.height = h * d; c.setTransform(d, 0, 0, d, 0, 0); if (still.matches) draw(0); };
  new ResizeObserver(size).observe(canvas); size();
  const project = (r, a) => { const x = Math.cos(a + turn) * r, y = Math.sin(a + turn) * r, z = 1 / (1.18 - y * 0.22); return [w / 2 + x * k * z * 0.94, h / 2 + y * k * z * 0.56, z]; };

  function place(view) {
    const middle = view.desks.filter(d => !d.desk.includes(':') && !INNER.includes(d.desk));
    view.desks.forEach(d => {
      const n = nodes.get(d.desk) ?? {}; let r, a;
      if (d.desk.includes(':')) {
        const [role, rest] = d.desk.split(':'), g = GROUPS.findIndex(x => rest.startsWith(x)), at = SHARE.slice(0, g).reduce((p, q) => p + q, 0) + SHARE[g] / 2;
        const i = role === 'lead' ? Number(rest.split('-').at(-1)) : 0;
        r = role === 'teacher' ? 0.66 : role === 'head' ? 0.55 : 0.6; a = at * TAU + (role === 'lead' ? (i % 2 ? 1 : -1) * (0.07 + 0.05 * Math.floor((i - 1) / 2)) : 0);
      } else if (d.desk === 'president') { r = 0; a = 0; }
      else if (INNER.includes(d.desk)) { r = 0.17; a = INNER.indexOf(d.desk) / (INNER.length - 1) * TAU; }
      else { r = 0.37; a = middle.indexOf(d) / middle.length * TAU + 0.15; }
      nodes.set(d.desk, Object.assign(n, { r, a, d, flash: n.flash ?? 0 }));
    });
    if (count !== view.students) {
      count = view.students; dots.length = 0;
      for (let i = 0; i < count; i++) { let g = 0, x = (i * 0.61803398875) % 1, from = 0; while (g < 5 && x > from + SHARE[g]) from += SHARE[g++]; const edge = 0.012; dots.push([0.8 + 0.2 * Math.sqrt((i * 0.754877666) % 1), (from + edge + (x - from) * (1 - 2 * edge / SHARE[g])) * TAU, g]); }
    }
  }

  function draw(dt) {
    c.clearRect(0, 0, w, h); if (!o) return;
    const mood = o.mood ?? 1;
    c.fillStyle = `rgba(${INK},${0.28 + 0.42 * mood})`;
    for (const [r, a] of dots) { const [x, y, z] = project(r, a); c.fillRect(x, y, z * 1.5, z * 1.5); }
    c.lineWidth = 1; c.strokeStyle = `rgba(${INK},.09)`;
    for (const r of [0.17, 0.37, 0.6]) { c.beginPath(); for (let i = 0; i <= 72; i++) { const [x, y] = project(r, i / 72 * TAU); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    c.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.t += dt * s.v; const n = nodes.get(s.desk);
      if (s.t >= 1 || !n) { if (n) n.flash = Math.min(1, n.flash + 0.35); sparks.splice(i, 1); continue; }
      const at = t => { const e = t * t * (3 - 2 * t), [x1, y1] = project(s.r, s.a), [x2, y2] = project(n.r, n.a), lift = Math.sin(Math.PI * e) * k * 0.13; return [x1 + (x2 - x1) * e, y1 + (y2 - y1) * e - lift]; };
      const [x, y] = at(s.t), [px, py] = at(Math.max(0, s.t - 0.09));
      c.strokeStyle = s.color; c.lineWidth = s.bad ? 2.2 : 1.3; c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke();
    }
    const list = [...nodes.values()].map(n => ({ n, p: project(n.r, n.a) })).sort((a, b) => a.p[1] - b.p[1]);
    for (const { n, p: [x, y, z] } of list) {
      const d = n.d, share = d.ended ? d.late / d.ended : 0, tone = d.load > 0.85 || d.waiting > d.staff * 25 ? '255,92,82' : share > 0.2 || d.waiting > d.staff * 8 ? '255,184,77' : '250,250,250';
      const size = (3.5 + Math.sqrt(d.staff) * 2.6) * z * Math.min(1.15, k / 330), halo = Math.min(k * 0.13, Math.sqrt(d.waiting) * 1.5 * z);
      n.x = x; n.y = y; n.size = size;
      if (halo > 1) { c.fillStyle = `rgba(${tone},.13)`; c.beginPath(); c.arc(x, y, size + halo, 0, TAU); c.fill(); }
      c.fillStyle = PAPER; c.beginPath(); c.arc(x, y, size, 0, TAU); c.fill();
      c.strokeStyle = `rgba(${INK},.28)`; c.lineWidth = 1.4; c.stroke();
      c.strokeStyle = `rgb(${tone})`; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, size, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, d.load)); c.stroke();
      if (n.flash > 0.02) { c.fillStyle = `rgba(${tone},${n.flash * 0.55})`; c.beginPath(); c.arc(x, y, size * 0.6, 0, TAU); c.fill(); n.flash *= Math.exp(-dt * 4); }
      if (n === hot || (k > 300 && (d.waiting > 5 || n.r === 0 || d.desk.startsWith('teacher')))) { c.font = `${n === hot ? 600 : 400} ${n === hot ? 14 : 11.5}px Vazirmatn, system-ui, sans-serif`; c.textAlign = 'center'; c.fillStyle = n === hot ? `rgb(${INK})` : `rgba(${INK},.78)`; c.fillText(label(d) + (d.waiting ? ` · ${d.waiting.toLocaleString(document.documentElement.lang === 'fa' ? 'fa' : 'en')}` : ''), x, y - size - 7); }
    }
  }
  function loop(now) { const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now; if (!still.matches) { turn += dt * 0.018; draw(dt); } raf = requestAnimationFrame(loop); }
  raf = requestAnimationFrame(loop);
  const near = e => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, far = 26; for (const n of nodes.values()) { const q = Math.hypot(n.x - x, n.y - y) - n.size; if (q < far) { far = q; best = n; } } return best; };
  canvas.addEventListener('pointermove', e => { hot = near(e); canvas.style.cursor = hot ? 'pointer' : ''; });
  canvas.addEventListener('pointerleave', () => { hot = null; });
  canvas.addEventListener('click', e => { const n = near(e); if (n) onPick(n.d.desk); });
  return {
    update(view) { o = view; if (!view.desks) return; if (nodes.size !== view.desks.length || count !== view.students) nodes.clear(); place(view); if (still.matches) draw(0); },
    spark(e, desk) { if (sparks.length > 420 || still.matches || !dots.length) return; const n = nodes.get(desk); if (!n) return; const g = desk.includes(':') ? GROUPS.findIndex(x => desk.split(':')[1].startsWith(x)) : -1; let d; for (let i = 0; i < 9; i++) { d = dots[Math.floor(Math.random() * dots.length)]; if (g < 0 || d[2] === g) break; } const bad = e.status === 'failed', late = e.wait_ms + e.duration_ms > e.allowed_ms; sparks.push({ r: d[0], a: d[1], desk, t: 0, v: 0.7 + Math.random() * 0.7, bad, color: bad ? 'rgba(255,92,82,.95)' : late ? 'rgba(255,184,77,.9)' : 'rgba(255,255,255,.62)' }); },
    stop() { cancelAnimationFrame(raf); },
  };
}

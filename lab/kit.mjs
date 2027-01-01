// Small helpers of the lab: elements, language, a canvas that moves and zooms.
export const fa = document.documentElement.lang === 'fa';
export const t = (en, ir) => fa ? ir : en;
export const num = n => Number(n).toLocaleString(fa ? 'fa-IR' : 'en-US');
export const time = at => new Date(at).toLocaleTimeString(fa ? 'fa-IR' : 'en-GB');
export const el = (tag, props = {}, ...kids) => { const { data, css, ...rest } = props, e = Object.assign(document.createElement(tag), rest); if (data) Object.assign(e.dataset, data); for (const [k, v] of Object.entries(css ?? {})) e.style.setProperty(k, v); e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
export const svg = (tag, props = {}, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
export const button = (text, onclick, props = {}) => el('button', { type: 'button', textContent: text, onclick, ...props });
const ICONS = { hand: 'M5 3l6 16 2.4-6.6L20 10z', clock: 'M12 3a9 9 0 1 0 .01 0M12 7v5l3.5 2', globe: 'M12 3a9 9 0 1 0 .01 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', person: 'M12 4a4 4 0 1 0 .01 0M4 21c0-5 3.5-8 8-8s8 3 8 8', filter: 'M3 5h18l-7 8v6l-4 2v-8z', split: 'M3 12h6l5-6h7M9 12l5 6h7M18 3l3 3-3 3M18 15l3 3-3 3', pen: 'M4 20l1-5L16 4l4 4L9 19zM13 7l4 4', sum: 'M18 5H6l6 7-6 7h12', unknown: 'M12 3a9 9 0 1 0 .01 0M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1.9-1.1 1.8M12 17v.3' };
export const TINT = { hand: '#ffb35c', clock: '#ffb35c', globe: '#6fb1ff', person: '#b794f6', filter: '#5fd0c5', split: '#5fd0c5', pen: '#ffd166', sum: '#ffd166', unknown: '#ff6b60' };
export const icon = name => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: ICONS[name] ?? ICONS.unknown }));
export const keep = (key, value) => { try { if (value === undefined) return JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify(value)); } catch {} return null; };

/** A surface to move and zoom. Things on it are dragged with `drag`. */
export function surface() {
  const world = el('div', { className: 'world' }), lines = svg('svg', { class: 'lines' }), stage = el('div', { className: 'stage', dir: 'ltr' }, world); world.append(lines);
  let x = 30, y = 30, k = 1;
  const put = () => { world.style.transform = `translate(${x}px,${y}px) scale(${k})`; stage.style.backgroundPosition = `${x}px ${y}px`; };
  const zoom = (f, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) => { const n = Math.min(2, Math.max(.3, k * f)); x = cx - (cx - x) * n / k; y = cy - (cy - y) * n / k; k = n; put(); };
  const fit = boxes => { if (!boxes.length || !stage.clientWidth) return; const x0 = Math.min(...boxes.map(b => b[0])), y0 = Math.min(...boxes.map(b => b[1])), x1 = Math.max(...boxes.map(b => b[0] + b[2])), y1 = Math.max(...boxes.map(b => b[1] + b[3])); k = Math.min(1.25, Math.max(.3, Math.min((stage.clientWidth - 60) / (x1 - x0), (stage.clientHeight - 90) / (y1 - y0)))); x = (stage.clientWidth - (x1 - x0) * k) / 2 - x0 * k; y = (stage.clientHeight - 40 - (y1 - y0) * k) / 2 - y0 * k; put(); };
  const place = e => { const r = stage.getBoundingClientRect(); return [(e.clientX - r.left - x) / k, (e.clientY - r.top - y) / k]; };
  const follow = (e, move, end = () => {}) => { const id = e.pointerId, on = v => v.pointerId === id && move(v), off = v => { if (v.pointerId !== id) return; removeEventListener('pointermove', on); removeEventListener('pointerup', off); removeEventListener('pointercancel', off); end(v); }; addEventListener('pointermove', on); addEventListener('pointerup', off); addEventListener('pointercancel', off); };
  stage.addEventListener('pointerdown', e => { if (e.target !== stage && e.target !== world) return; const [sx, sy] = [e.clientX - x, e.clientY - y]; stage.classList.add('pull'); follow(e, v => { x = v.clientX - sx; y = v.clientY - sy; put(); }, () => stage.classList.remove('pull')); });
  stage.addEventListener('wheel', e => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * .0016), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const drag = (e, at, move, end) => { const [sx, sy] = place(e), [ox, oy] = at; follow(e, v => { const [nx, ny] = place(v); move(Math.round(ox + nx - sx), Math.round(oy + ny - sy)); }, end); };
  put(); return { stage, world, lines, zoom, fit, place, follow, drag };
}
export const curve = (a, b) => { const d = Math.max(40, Math.abs(b[0] - a[0]) / 2); return `M${a[0]} ${a[1]}C${a[0] + d} ${a[1]} ${b[0] - d} ${b[1]} ${b[0]} ${b[1]}`; };
export const zoomBar = (s, fit) => el('div', { className: 'zoom' }, button('+', () => s.zoom(1.25), { ariaLabel: t('Closer', 'نزدیک‌تر') }), button('−', () => s.zoom(.8), { ariaLabel: t('Farther', 'دورتر') }), button('⛶', fit, { ariaLabel: t('Show all', 'نمایش همه') }));

// Shared helpers used by every page.

/** Escape text before putting it in HTML (stops script injection through names, notes…). */
export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** fetch() wrapper: JSON in, JSON out, friendly errors. */
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let data = {};
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status}).`);
    Object.assign(err, data, { status: res.status });
    throw err;
  }
  return data;
}

export const avatarSrc = (a) => (a?.startsWith('preset:') ? `/avatars/${a.slice(7)}.svg` : a?.startsWith('data:image/') ? a : '/avatars/maple.svg');
export const avatarImg = (a, size = 'md', alt = '') => `<img class="avatar ${size}" src="${esc(avatarSrc(a))}" alt="${esc(alt)}">`;

export function toast(message) {
  let el = $('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2600);
}

export const fmtDate = (d, opts = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', opts);
export const tone = (v20) => (v20 == null ? '' : v20 >= 14 ? 'tone-good' : v20 < 10 ? 'tone-low' : '');
export const n1 = (v) => (v == null ? '–' : Number(v).toFixed(1).replace(/\.0$/, ''));

/* ---------- Icons (inline, 24px grid, stroke) ---------- */
const P = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  people: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM22 19v-1a4 4 0 0 0-3-3.9M16 3.1a3.5 3.5 0 0 1 0 6.8',
  card: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM7 15h4M14 9h3v3h-3z',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  print: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
  download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
  camera: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  key: 'M21 2l-2 2m-7.6 7.6a5.5 5.5 0 1 1-7.8 7.8 5.5 5.5 0 0 1 7.8-7.8zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  close: 'M18 6 6 18M6 6l12 12',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  scan: 'M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 12h10',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  check: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
};
export const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name]}"/></svg>`;

export const LOGO = `<svg class="brand-mark" viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="5" width="26" height="22" rx="5" fill="#1E5A43"/><rect x="12" y="8" width="8" height="2.5" rx="1.25" fill="#F2F3EE"/><circle cx="11" cy="18" r="3.5" fill="#E1EDE5"/><rect x="18" y="15" width="7" height="7" rx="1.5" fill="#fff"/></svg>`;

/* ---------- Light / dark switch (logic lives in theme.js, loaded first) ---------- */
const SUN = '<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON = '<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
export const themeToggle = (withLabel = true) =>
  `<button type="button" class="btn ghost small theme-toggle" data-theme-toggle aria-label="Dark mode" aria-pressed="false">${MOON}${SUN}${withLabel ? '<span data-theme-label>Dark mode</span>' : ''}</button>`;

/* ---------- Shell (sidebar / mobile tab bar) ---------- */
export async function mountShell(active) {
  const session = await api('/api/session');
  const teacher = session.role === 'teacher';
  const links = teacher
    ? [['teacher', '/teacher', 'Classes', 'book'], ['attendance', '/teacher/attendance', 'Attendance', 'clock'], ['homework', '/teacher/homework', 'Homework', 'check'],
      ['import', '/teacher/import', 'Import', 'upload'], ['people', '/people', 'Students', 'people'], ...(session.isAdmin ? [['staff', '/teacher/staff', 'Staff', 'key']] : [])]
    : [['home', '/home', 'Home', 'home'], ['homework', '/homework', 'Homework', 'check'], ['people', '/people', 'People', 'people'], ['card', '/card', 'My card', 'card'], ['settings', '/settings', 'Profile', 'settings']];

  const side = document.createElement('aside');
  side.className = 'side';
  side.innerHTML = `
    <a class="brand" href="${teacher ? '/teacher' : '/home'}">${LOGO}<span>Classbook</span></a>
    <nav class="nav" aria-label="Main">
      ${links.map(([key, href, label, ic]) => `<a href="${href}" ${key === active ? 'aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a>`).join('')}
    </nav>
    <div class="side-foot">
      ${teacher
        ? `<div class="who"><span class="avatar sm initial">${esc(session.name?.[0] || 'T')}</span><span><b>${esc(session.name)}</b><small>${session.isAdmin ? 'Head teacher · admin' : 'Teacher'}</small></span></div>`
        : `<a class="who" href="/u/${esc(session.code)}">${avatarImg(session.avatar, 'sm')}<span><b>${esc(session.name)}</b><small>${esc(session.className)} · ${esc(session.code)}</small></span></a>`}
      ${themeToggle()}
      <button class="btn ghost small" id="logout" title="Sign out">${icon('logout')}<span>Sign out</span></button>
    </div>`;
  document.body.querySelector('.shell').prepend(side);
  window.classbookTheme?.sync();
  $('#logout').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST', body: {} });
    location.href = teacher ? '/teacher/login' : '/login';
  });
  return session;
}

/* ---------- Slide-out panel (drawer) ----------
   Slides in from the right on wide screens, up from the bottom on phones.
   Esc, the ✕ button or a click on the dimmed page closes it. */
let closeCurrent = null;
export function openDrawer({ title, body = '', onClose }) {
  closeCurrent?.(true);
  const prev = document.activeElement;
  const wrap = document.createElement('div');
  wrap.className = 'drawer-wrap';
  wrap.innerHTML = `
    <div class="drawer-backdrop" data-close></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" tabindex="-1">
      <header class="drawer-head">
        <h2 id="drawer-title">${esc(title)}</h2>
        <button type="button" class="btn ghost small icon-btn" data-close aria-label="Close panel">${icon('close')}</button>
      </header>
      <div class="drawer-body">${body}</div>
    </aside>`;
  document.body.append(wrap);
  document.body.classList.add('drawer-open');
  const panel = wrap.querySelector('.drawer');
  requestAnimationFrame(() => { wrap.classList.add('open'); panel.focus(); });

  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // keep keyboard focus inside the panel
      const f = [...panel.querySelectorAll('a[href], button:not([disabled]), input, select, textarea')];
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });

  function close(instant = false) {
    if (closeCurrent !== close) return;
    closeCurrent = null;
    document.removeEventListener('keydown', onKey);
    wrap.classList.remove('open');
    document.body.classList.remove('drawer-open');
    setTimeout(() => wrap.remove(), instant ? 0 : 320);
    if (!instant) prev?.focus?.();
    onClose?.();
  }
  closeCurrent = close;
  return { body: wrap.querySelector('.drawer-body'), close };
}

/** Make links open in the drawer on a normal click (Ctrl/middle-click still opens a new tab). */
export function drawerLinks(root, selector, open) {
  root.addEventListener('click', (e) => {
    const a = e.target.closest(selector);
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    open(a);
  });
}

/** Animate a number from 0 to its value (used once, on page load). */
export function countUp(el, to, ms = 800) {
  if (to == null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - start) / ms);
    el.textContent = n1(to * (1 - (1 - p) ** 3));
    if (p < 1) requestAnimationFrame(step); else el.textContent = n1(to);
  };
  requestAnimationFrame(step);
}

export const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
export function timeAgo(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : fmtDate(iso.slice(0, 10));
}

/* ---------- Charts (plain SVG) ---------- */
export function sparkline(series, { w = 520, h = 72 } = {}) {
  if (series.length < 2) return '<p class="faint">Not enough results yet for a trend line.</p>';
  const xs = (i) => (i / (series.length - 1)) * w;
  const ys = (v) => h - (v / 20) * h;
  // Rolling average (window 5) gives a calm line over noisy individual tests.
  const roll = series.map((_, i) => {
    const win = series.slice(Math.max(0, i - 4), i + 1);
    return `${xs(i).toFixed(1)},${ys(win.reduce((a, b) => a + b.value, 0) / win.length).toFixed(1)}`;
  });
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="Results over time">
    <line class="ch-ref" x1="0" x2="${w}" y1="${ys(10)}" y2="${ys(10)}" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
    ${series.map((p, i) => `<circle class="ch-dot${p.value < 10 ? ' low' : ''}" cx="${xs(i)}" cy="${ys(p.value)}" r="2.2"><title>${esc(p.subject)}: ${p.value}/20</title></circle>`).join('')}
    <polyline class="ch-line" points="${roll.join(' ')}" fill="none" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

export function radar(subjects) {
  const items = subjects.filter((s) => s.avg != null);
  if (items.length < 3) return '<p class="faint">The chart appears once you have grades in three subjects.</p>';
  const size = 300; const c = size / 2; const R = 104;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + (i / items.length) * Math.PI * 2;
    return [c + Math.cos(a) * R * (v / 20), c + Math.sin(a) * R * (v / 20)];
  };
  const poly = (key) => items.map((s, i) => pt(i, s[key] ?? 0).map((n) => n.toFixed(1)).join(',')).join(' ');
  const rings = [5, 10, 15, 20].map((v) => `<polygon points="${items.map((_, i) => pt(i, v).join(',')).join(' ')}" class="ch-grid"/>`).join('');
  const labels = items.map((s, i) => {
    const [x, y] = pt(i, 24.5);
    const anchor = Math.abs(x - c) < 8 ? 'middle' : x > c ? 'start' : 'end';
    return `<text x="${x}" y="${y + 5}" text-anchor="${anchor}" font-size="15" font-weight="500" class="ch-label">${esc(s.short)}</text>`;
  }).join('');
  return `<svg class="radar" viewBox="-20 -6 ${size + 40} ${size + 12}" role="img" aria-label="Average per subject compared with class">
    ${rings}
    <polygon class="ch-class" points="${poly('classAvg')}" stroke-width="1.5" stroke-dasharray="4 4"/>
    <polygon class="ch-area" points="${poly('avg')}" stroke-width="2.5" stroke-linejoin="round"/>
    ${items.map((s, i) => { const [x, y] = pt(i, s.avg); return `<circle class="ch-point" cx="${x}" cy="${y}" r="3.5"/>`; }).join('')}
    ${labels}
  </svg>`;
}

/* ---------- The access card ---------- */
export function idCard(card, { showPass = true } = {}) {
  return `<div class="idcard" aria-label="Access card for ${esc(card.name)}">
    <div class="school"><span>Classbook student card</span><span>${esc(card.code)}</span></div>
    <div class="who-line">
      ${avatarImg(card.avatar, 'lg')}
      <div><div class="name">${esc(card.name)}</div><div class="meta">Class ${esc(card.className)}</div></div>
    </div>
    <div class="pass">Passcode<b data-pass>${showPass ? esc(card.passcode) : '•••••-•••••'}</b></div>
    <div class="qr">${card.qrSvg}</div>
  </div>`;
}

export function downloadQr(card) {
  const blob = new Blob([`<?xml version="1.0"?>${card.qrSvg.replace('<svg', '<svg style="background:#fff"')}`], { type: 'image/svg+xml' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `classbook-${card.code}.svg`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

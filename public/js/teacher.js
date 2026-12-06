import { $, $$, api, esc, avatarImg, mountShell, fmtDate, tone, n1, icon, toast, timeAgo } from './core.js';

await mountShell('teacher');
const d = await api('/api/teacher/overview');

$('#app').innerHTML = `
  <header class="page-head">
    <div><h1>Hello, ${esc(d.teacher)}</h1><p class="muted">Open a class to add tests and grades, or import a spreadsheet.</p></div>
    <div class="row">
      <a class="btn ghost small" href="/people">${icon('search')}Find a student</a>
      <a class="btn small" href="/teacher/import">${icon('upload')}Import from Excel</a>
    </div>
  </header>
  <div id="moderation"></div>
  <div class="dash">
    ${d.classes.map((c) => `
      <a class="panel span-4" href="/teacher/class/${c.id}" style="text-decoration:none;color:var(--ink);display:grid;gap:14px">
        <div class="row" style="justify-content:space-between">
          <h2 class="serif" style="font-size:1.6rem">${esc(c.name)}</h2>
          <span class="tag">${c.students} students</span>
        </div>
        <div class="row" style="justify-content:space-between;align-items:flex-end">
          <div><p class="faint">Class average</p><p class="score ${tone(c.avg)}" style="font-size:1.8rem">${n1(c.avg)}<small> /20</small></p></div>
          <p class="faint">${c.upcoming ? `${c.upcoming} test${c.upcoming > 1 ? 's' : ''} coming up` : 'No tests planned'}</p>
        </div>
        <span style="color:var(--green);font-weight:600">Open gradebook</span>
      </a>`).join('')}

    <section class="panel span-7">
      <div class="panel-head"><h2>Recent and upcoming tests</h2></div>
      <ul class="list">${d.recent.map((t) => `<li>
        <div class="grow">
          <a href="/teacher/class/${t.class_id}" style="font-weight:600;color:var(--ink);text-decoration:none">${esc(t.title)}</a>
          <p class="faint">${esc(t.class_name)} · ${esc(t.subject)} · ${fmtDate(t.date)}</p>
        </div>
        ${t.graded ? `<span class="score ${tone((t.avg / t.max) * 20)}">${n1(t.avg)}<small> avg</small></span>` : '<span class="tag">Not graded</span>'}
      </li>`).join('')}</ul>
    </section>

    <section class="panel span-5">
      <div class="panel-head"><h2>Latest notes</h2></div>
      ${d.notes.length ? `<ul class="list">${d.notes.map((n) => `<li style="align-items:flex-start">
        ${avatarImg(n.avatar, 'sm')}
        <div class="grow">
          <a href="/teacher/student/${esc(n.code)}" style="font-weight:600;color:var(--ink);text-decoration:none">${esc(n.name)}</a>
          <p class="muted" style="font-size:.92rem">${esc(n.text)}</p>
          <p class="faint">${n.kind === 'praise' ? 'Praise' : 'Concern'} · ${esc(n.author)} · ${fmtDate(n.date)}</p>
        </div>
      </li>`).join('')}</ul>` : '<p class="empty">No notes yet.</p>'}
    </section>
  </div>`;

/* ---------- Moderation: new profiles waiting for approval, and reports ---------- */
async function loadModeration() {
  const m = await api('/api/teacher/moderation');
  const box = $('#moderation');
  if (!m.pending.length && !m.reports.length) { box.innerHTML = ''; return; }
  box.innerHTML = `
    ${m.pending.length ? `<section class="panel" style="margin-bottom:18px;border-color:var(--marker)">
      <div class="panel-head">
        <h2>New profiles waiting for you <span class="badge" style="vertical-align:middle">${m.pending.length}</span></h2>
        ${m.pending.length > 1 ? '<button class="btn ghost small" id="reject-all">Reject all</button>' : ''}
      </div>
      <p class="faint" style="margin:-6px 0 14px">Nobody can see these students until you approve them. Check the name, class and photo are real.</p>
      <ul class="list">${m.pending.map((p) => `<li style="align-items:flex-start">
        ${avatarImg(p.avatar, 'md')}
        <div class="grow">
          <p style="font-weight:600">${esc(p.name)} <span class="faint">· ${esc(p.code)} · Class ${esc(p.className)} · ${timeAgo(p.createdAt.replace(' ', 'T') + 'Z')}</span></p>
          ${p.about ? `<p class="muted" style="font-size:.92rem">${esc(p.about)}</p>` : ''}
          ${p.warnings.map((w) => `<p style="margin-top:4px"><span class="tag amber">⚠ ${esc(w)}</span></p>`).join('')}
        </div>
        <div class="row" style="flex-wrap:nowrap">
          <button class="btn small" data-approve="${esc(p.code)}">Approve</button>
          <button class="btn ghost small" data-reject="${esc(p.code)}">Reject</button>
        </div>
      </li>`).join('')}</ul>
    </section>` : ''}
    ${m.reports.length ? `<section class="panel" style="margin-bottom:18px;border-color:var(--red)">
      <div class="panel-head"><h2>Reported profiles</h2></div>
      <ul class="list">${m.reports.map((r) => `<li style="align-items:flex-start">
        ${avatarImg(r.avatar, 'md')}
        <div class="grow">
          <a href="/teacher/student/${esc(r.code)}" style="font-weight:600;color:var(--ink)">${esc(r.name)}</a>
          <span class="faint">· ${esc(r.code)} · Class ${esc(r.class_name)}</span>
          <p style="margin-top:4px"><span class="tag red">${r.count} report${r.count > 1 ? 's' : ''}</span> <span class="muted" style="font-size:.92rem">${r.reasons.map(esc).join(' · ')}</span></p>
        </div>
        <div class="row" style="flex-wrap:nowrap">
          <button class="btn ghost small" data-dismiss="${esc(r.code)}">Dismiss</button>
          <button class="btn danger small" data-remove="${esc(r.code)}">Remove profile</button>
        </div>
      </li>`).join('')}</ul>
    </section>` : ''}`;

  const act = async (url, body, msg) => {
    try { await api(url, { method: 'POST', body }); toast(msg); loadModeration(); } catch (e) { toast(e.message); }
  };
  $$('[data-approve]').forEach((b) => b.onclick = () => act(`/api/teacher/approvals/${b.dataset.approve}`, { action: 'approve' }, 'Approved. The student is now visible.'));
  $$('[data-reject]').forEach((b) => b.onclick = () => confirm('Reject and delete this profile?') && act(`/api/teacher/approvals/${b.dataset.reject}`, { action: 'reject' }, 'Profile rejected and deleted.'));
  $$('[data-dismiss]').forEach((b) => b.onclick = () => act(`/api/teacher/reports/${b.dataset.dismiss}`, { action: 'dismiss' }, 'Reports dismissed.'));
  $$('[data-remove]').forEach((b) => b.onclick = () => confirm('Remove this profile and everything in it (grades, notes, attendance)? This can’t be undone.') && act(`/api/teacher/reports/${b.dataset.remove}`, { action: 'remove' }, 'Profile removed.'));
  $('#reject-all')?.addEventListener('click', () => confirm(`Reject and delete all ${m.pending.length} waiting profiles?`) && act('/api/teacher/reject-all-pending', {}, 'All waiting profiles were rejected.'));
}
loadModeration();

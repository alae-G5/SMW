import { $, api, esc, avatarImg, mountShell, fmtDate, tone, n1, icon } from './core.js';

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

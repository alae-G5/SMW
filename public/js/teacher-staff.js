// Head teacher only: add teachers, give them passcodes, limit their subjects, see who did what.
import { $, $$, api, esc, mountShell, toast, openDrawer, timeAgo, icon } from './core.js';

await mountShell('staff');
let data;

function passcodePanel(name, passcode, isNew) {
  openDrawer({
    title: isNew ? 'Teacher added' : 'Teacher passcode',
    body: `
      <p>Give this passcode to <b>${esc(name)}</b>. They type it on the teacher sign-in page.</p>
      <div class="panel" style="text-align:center;padding:28px">
        <p class="faint">Teacher passcode</p>
        <p class="serif" style="font-size:2.2rem;font-weight:600;letter-spacing:.12em;margin-top:6px">${esc(passcode)}</p>
      </div>
      <p class="faint">You can see it again on this page any time. If it leaks, click “New passcode”: the old one stops working at once.</p>
      <button class="btn ghost" data-print>${icon('print')}Print</button>`,
  }).body.querySelector('[data-print]').addEventListener('click', () => window.print());
}

const subjectChecks = (selected = []) => data.subjects.map((s) => `
  <label class="choice"><input type="checkbox" name="subj" value="${s.id}" ${selected.includes(s.id) ? 'checked' : ''}><span>${esc(s.name)}</span></label>`).join('');

async function load() {
  data = await api('/api/teacher/staff');
  $('#app').innerHTML = `
    <header class="page-head">
      <div><h1>Staff</h1><p class="muted">Every teacher gets their own passcode, so notes and grades always show who really did them.</p></div>
    </header>
    <div class="dash" style="align-items:start">
      <form class="panel form span-5" id="add" novalidate>
        <h2>Add a teacher</h2>
        <label class="field"><span>Name</span><input class="input" name="tname" placeholder="Ms. Haddad" maxlength="60"></label>
        <div class="field"><span>Subjects they can grade</span>
          <div class="choices">${subjectChecks()}</div>
          <small>Leave all empty to allow every subject.</small>
        </div>
        <p class="error" role="alert" hidden></p>
        <div><button class="btn" type="submit">Add teacher</button></div>
      </form>
      <section class="panel span-7">
        <div class="panel-head"><h2>Teachers</h2><span class="faint">${data.teachers.filter((t) => t.active).length} active</span></div>
        ${data.teachers.length ? `<ul class="list">${data.teachers.map((t) => `<li style="align-items:flex-start;flex-wrap:wrap;${t.active ? '' : 'opacity:.55'}">
          <span class="avatar sm initial">${esc(t.name[0])}</span>
          <div class="grow">
            <p style="font-weight:600">${esc(t.name)} ${t.active ? '' : '<span class="tag red">Turned off</span>'}</p>
            <p class="faint">${t.subjectNames.length ? t.subjectNames.map(esc).join(' · ') : 'All subjects'}</p>
          </div>
          <div class="row" style="gap:6px;flex-basis:100%;padding-left:50px">
            <button class="btn ghost small" data-show="${t.id}">Passcode</button>
            <button class="btn ghost small" data-new="${t.id}">New passcode</button>
            <button class="btn ghost small" data-edit="${t.id}">Subjects</button>
            <button class="btn ghost small" data-toggle="${t.id}" data-on="${t.active}">${t.active ? 'Turn off' : 'Turn on'}</button>
          </div>
        </li>`).join('')}</ul>` : '<p class="empty">No teachers yet. Add the first one on the left.</p>'}
      </section>
      <section class="panel span-12">
        <div class="panel-head"><h2>Activity</h2><span class="faint">Who changed what, newest first</span></div>
        ${data.activity.length ? `<ul class="list">${data.activity.map((a) => `<li>
          <div class="grow"><p><b>${esc(a.teacher_name)}</b> · ${esc(a.action)}</p><p class="faint ellipsis">${esc(a.detail)}</p></div>
          <span class="faint" style="white-space:nowrap">${timeAgo(a.at)}</span>
        </li>`).join('')}</ul>` : '<p class="empty">Nothing yet.</p>'}
      </section>
    </div>`;

  $('#add').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const err = $('.error', f);
    try {
      const r = await api('/api/teacher/staff', { method: 'POST', body: { name: f.tname.value, subjects: $$('input[name=subj]:checked', f).map((c) => c.value) } });
      await load();
      passcodePanel(r.name, r.passcode, true);
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
  $$('[data-show]').forEach((b) => b.onclick = async () => { const r = await api(`/api/teacher/staff/${b.dataset.show}/passcode`); passcodePanel(r.name, r.passcode); });
  $$('[data-new]').forEach((b) => b.onclick = async () => {
    if (!confirm('Make a new passcode? The old one stops working and this teacher is signed out.')) return;
    const r = await api(`/api/teacher/staff/${b.dataset.new}`, { method: 'PATCH', body: { action: 'new-passcode' } });
    passcodePanel(r.name, r.passcode);
    load();
  });
  $$('[data-toggle]').forEach((b) => b.onclick = async () => {
    const on = b.dataset.on === '1';
    if (on && !confirm('Turn this teacher off? They are signed out and can’t sign in until you turn them back on.')) return;
    await api(`/api/teacher/staff/${b.dataset.toggle}`, { method: 'PATCH', body: { action: on ? 'deactivate' : 'activate' } });
    toast(on ? 'Teacher turned off.' : 'Teacher turned back on.');
    load();
  });
  $$('[data-edit]').forEach((b) => b.onclick = () => {
    const t = data.teachers.find((x) => String(x.id) === b.dataset.edit);
    const d = openDrawer({
      title: `Subjects for ${t.name}`,
      body: `<div class="choices">${subjectChecks(t.subjects)}</div><p class="faint">Leave all empty to allow every subject.</p><button class="btn" data-save>Save</button>`,
    });
    d.body.querySelector('[data-save]').onclick = async () => {
      await api(`/api/teacher/staff/${t.id}`, { method: 'PATCH', body: { subjects: $$('input[name=subj]:checked', d.body).map((c) => c.value) } });
      d.close(); toast('Subjects saved.'); load();
    };
  });
}
load();

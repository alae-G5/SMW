import { $, $$, api, esc, avatarImg, mountShell, toast } from './core.js';
import { summaryPanel, subjectsPanel, latestPanel, upcomingPanel, notesPanel, stylePanel, attendancePanel } from './report-view.js';
import { mountCard } from './card-actions.js';

await mountShell('people');
const code = decodeURIComponent(location.pathname.split('/').pop());

async function render() {
  let r;
  try { r = await api(`/api/teacher/student/${encodeURIComponent(code)}`); } catch (err) {
    $('#app').innerHTML = `<p class="empty">${esc(err.message)} <a href="/people">Find a student</a></p>`;
    return;
  }
  const p = r.profile;
  document.title = `${p.name} · Classbook`;
  $('#app').innerHTML = `
    <p style="margin-bottom:16px" class="no-print"><a href="/people">← Students</a></p>
    <header class="page-head no-print">
      <div class="row" style="gap:18px">
        ${avatarImg(p.avatar, 'lg', p.name)}
        <div>
          <h1>${esc(p.name)}</h1>
          <p class="muted">${esc(p.code)} · Class ${esc(p.className)}${p.genderLabel ? ` · ${esc(p.genderLabel)}` : ''} · ${p.style.emoji} ${esc(p.style.name)}</p>
        </div>
      </div>
      <button class="btn ghost small" id="show-card">Show access card</button>
    </header>
    <div id="card-root" style="margin-bottom:24px" hidden></div>
    <div class="dash no-print">
      <div class="span-7">${summaryPanel(r, { you: false })}</div>
      <section class="panel span-5">
        <div class="panel-head"><h2>Add a note</h2></div>
        <form class="form" id="note-form">
          <div class="choices">
            <label class="choice"><input type="radio" name="kind" value="praise" checked><span>Praise</span></label>
            <label class="choice"><input type="radio" name="kind" value="concern"><span>Concern</span></label>
          </div>
          <label class="field"><span class="sr-only">Note</span><textarea class="input" name="text" maxlength="300" placeholder="What happened? The student and their parents will read this." required></textarea></label>
          <div><button class="btn small" type="submit">Add note</button></div>
        </form>
      </section>
      <div class="span-7">${subjectsPanel(r)}</div>
      <div class="span-5">${upcomingPanel(r)}</div>
      <div class="span-7">${latestPanel(r)}</div>
      <div class="span-5">${stylePanel(p.style)}</div>
      <div class="span-7">${notesPanel(r, { onDelete: true })}</div>
      <div class="span-5">${attendancePanel(r.attendance, { you: false })}</div>
      <section class="panel span-12" id="manage">
        <div class="panel-head"><h2>Fix or remove this student</h2></div>
        <form class="row" id="manage-form" style="align-items:flex-end;gap:16px">
          <label class="field" style="flex:2;min-width:220px"><span>Full name</span><input class="input" name="fullname" value="${esc(p.name)}" maxlength="60"></label>
          <label class="field" style="flex:1;min-width:140px"><span>Class</span><select class="input" name="cls"></select></label>
          <button class="btn small" type="submit">Save changes</button>
          <button class="btn danger small" type="button" id="remove-student">Remove student</button>
        </form>
        <p class="faint" style="margin-top:10px">Students can't change their own name, so fix spelling mistakes or a fake name here. Removing deletes the profile with all its grades, notes and attendance.</p>
      </section>
    </div>`;

  $('#show-card').onclick = async (e) => {
    const root = $('#card-root');
    if (!root.hidden) { root.hidden = true; e.target.textContent = 'Show access card'; return; }
    const card = await api(`/api/teacher/student/${encodeURIComponent(code)}/card`);
    mountCard(root, card, { resetUrl: `/api/teacher/student/${encodeURIComponent(code)}/card/reset`, who: 'them' });
    root.hidden = false;
    e.target.textContent = 'Hide access card';
  };

  const { classes } = await api('/api/join/options');
  const sel = $('#manage-form').cls;
  sel.innerHTML = classes.map((c) => `<option value="${c.id}" ${c.name === p.className ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  $('#manage-form').onsubmit = async (e) => {
    e.preventDefault();
    try {
      await api(`/api/teacher/student/${encodeURIComponent(code)}`, { method: 'PATCH', body: { name: e.target.fullname.value, classId: sel.value } });
      toast('Student updated.');
      render();
    } catch (ex) { toast(ex.message); }
  };
  $('#remove-student').onclick = async () => {
    if (!confirm(`Remove ${p.name} (${p.code}) and all their grades, notes and attendance? This can't be undone.`)) return;
    try {
      await api(`/api/teacher/student/${encodeURIComponent(code)}`, { method: 'DELETE' });
      location.href = '/teacher';
    } catch (ex) { toast(ex.message); }
  };

  $('#note-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await api(`/api/teacher/student/${encodeURIComponent(code)}/notes`, { method: 'POST', body: { kind: f.kind.value, text: f.text.value } });
      toast('Note added.');
      render();
    } catch (ex) { toast(ex.message); }
  };

  $$('[data-del-note]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Delete this note? The student will no longer see it.')) return;
    await api(`/api/teacher/notes/${b.dataset.delNote}`, { method: 'DELETE' });
    toast('Note deleted.');
    render();
  }));
}

render();

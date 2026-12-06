import { $, $$, api, esc, avatarImg, mountShell, fmtDate, toast, n1, drawerLinks } from './core.js';
import { openTeacherQuickView } from './quick-view.js';

await mountShell('teacher');
const classId = Number(location.pathname.split('/').pop());
let subject = new URLSearchParams(location.search).get('subject') || '';
let data;

const today = new Date().toISOString().slice(0, 10);

async function load() {
  data = await api(`/api/teacher/class/${classId}?subject=${subject}`);
  render();
}

// Clicking a student's name slides out their quick view.
drawerLinks($('#app'), '.gradebook a[href^="/teacher/student/"]', (a) => {
  openTeacherQuickView(decodeURIComponent(a.getAttribute('href').split('/').pop()));
});

function gradeOf(aid, sid) {
  return data.grades.find((g) => g.assessment_id === aid && g.student_id === sid)?.score;
}
function whoOf(aid, sid) {
  return data.grades.find((g) => g.assessment_id === aid && g.student_id === sid)?.updated_by;
}

function rowAvg(sid) {
  const vals = data.assessments.map((a) => { const s = gradeOf(a.id, sid); return s == null ? null : (s / a.max) * 20; }).filter((v) => v != null);
  return vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null;
}
function colAvg(aid) {
  const vals = data.grades.filter((g) => g.assessment_id === aid).map((g) => g.score);
  return vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null;
}

function render() {
  const c = data.class;
  document.title = `${c.name} gradebook · Classbook`;
  $('#app').innerHTML = `
    <p style="margin-bottom:16px"><a href="/teacher">← All classes</a></p>
    <header class="page-head">
      <div><h1>Class ${esc(c.name)}</h1><p class="muted">Type a score and press Tab or Enter. It saves on its own.</p></div>
      <div class="row">
        <select class="input" id="cls" aria-label="Class" style="width:auto">${data.classes.map((x) => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <select class="input" id="sub" aria-label="Subject" style="width:auto">
          <option value="">All subjects</option>
          ${data.subjects.map((s) => `<option value="${s.id}" ${String(s.id) === subject ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>
        <button class="btn small" id="new">New test</button>
      </div>
    </header>

    ${data.assessments.length ? `
    <div class="panel" style="padding:0;overflow:auto;max-height:72vh">
      <table class="gradebook">
        <thead><tr>
          <th scope="col" class="sticky">Student</th>
          ${data.assessments.map((a) => `<th scope="col" title="${esc(a.title)}">
            <span class="t">${esc(a.title)}</span>
            <span class="faint">${esc(a.subject)} · ${fmtDate(a.date)}${a.date > today ? ' · upcoming' : ''}</span>
            <button class="link-btn del" data-del="${a.id}" aria-label="Delete ${esc(a.title)}">Delete</button>
          </th>`).join('')}
          <th scope="col">Average</th>
        </tr></thead>
        <tbody>
          ${data.students.map((s) => `<tr>
            <th scope="row" class="sticky"><a href="/teacher/student/${esc(s.code)}">${avatarImg(s.avatar, 'xs')}<span>${esc(s.name)}</span></a></th>
            ${data.assessments.map((a) => { const v = gradeOf(a.id, s.id); return `<td><input class="cell" inputmode="decimal" data-a="${a.id}" data-s="${s.id}" data-max="${a.max}" value="${v ?? ''}" aria-label="${esc(s.name)}, ${esc(a.title)}, out of ${a.max}" title="${whoOf(a.id, s.id) ? `Last changed by ${esc(whoOf(a.id, s.id))}` : ''}"></td>`; }).join('')}
            <td class="avg" data-row="${s.id}">${n1(rowAvg(s.id))}</td>
          </tr>`).join('')}
        </tbody>
        <tfoot><tr>
          <th scope="row" class="sticky">Class average</th>
          ${data.assessments.map((a) => `<td data-col="${a.id}">${n1(colAvg(a.id))}<span class="faint"> /${n1(a.max)}</span></td>`).join('')}
          <td></td>
        </tr></tfoot>
      </table>
    </div>` : '<p class="empty">No tests yet for this filter. Create one with "New test".</p>'}

    <dialog id="dlg">
      <h2>New test</h2>
      <form class="form" id="new-form" method="dialog">
        <label class="field"><span>Name</span><input class="input" name="title" placeholder="Quiz 3: Fractions" required maxlength="80"></label>
        <div class="grid-2">
          <label class="field"><span>Subject</span><select class="input" name="subjectId" required>${data.subjects.map((s) => `<option value="${s.id}" ${String(s.id) === subject ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${today}" required></label>
        </div>
        <label class="field"><span>Scored out of</span><input class="input" type="number" name="max" value="20" min="1" max="1000" required></label>
        <p class="faint">A test with a future date shows up as "Coming up" on students' home pages until you grade it.</p>
        <p class="error" role="alert" hidden></p>
        <div class="row" style="justify-content:flex-end">
          <button class="btn ghost" value="cancel" formnovalidate>Cancel</button>
          <button class="btn" value="create" id="create">Create test</button>
        </div>
      </form>
    </dialog>`;

  $('#cls').onchange = (e) => { location.href = `/teacher/class/${e.target.value}${subject ? `?subject=${subject}` : ''}`; };
  $('#sub').onchange = (e) => { subject = e.target.value; history.replaceState(null, '', subject ? `?subject=${subject}` : location.pathname); load(); };

  const dlg = $('#dlg');
  $('#new').onclick = () => dlg.showModal();
  $('#create').onclick = async (e) => {
    e.preventDefault();
    const f = $('#new-form');
    const err = $('.error', f);
    try {
      await api('/api/teacher/assessments', { method: 'POST', body: { classId, subjectId: f.subjectId.value, title: f.title.value, date: f.date.value, max: f.max.value } });
      dlg.close();
      toast('Test created.');
      load();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };

  $$('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    const a = data.assessments.find((x) => x.id === Number(b.dataset.del));
    if (!confirm(`Delete "${a.title}" and all its grades? This can't be undone.`)) return;
    await api(`/api/teacher/assessments/${a.id}`, { method: 'DELETE' });
    toast('Test deleted.');
    load();
  }));

  $$('.cell').forEach((input) => {
    input.dataset.saved = input.value;
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); moveDown(input); } });
    input.addEventListener('change', () => save(input));
  });
}

function moveDown(input) {
  const td = input.closest('td');
  const idx = [...td.parentElement.children].indexOf(td);
  const next = td.parentElement.nextElementSibling?.children[idx]?.querySelector('input');
  (next || input).focus();
  next?.select();
}

async function save(input) {
  const raw = input.value.trim().replace(',', '.');
  const aid = Number(input.dataset.a);
  const sid = Number(input.dataset.s);
  input.classList.remove('bad', 'ok');
  try {
    await api('/api/teacher/grades', { method: 'PUT', body: { assessmentId: aid, studentId: sid, score: raw === '' ? null : Number(raw) } });
    data.grades = data.grades.filter((g) => !(g.assessment_id === aid && g.student_id === sid));
    if (raw !== '') data.grades.push({ assessment_id: aid, student_id: sid, score: Number(raw) });
    input.dataset.saved = input.value;
    input.classList.add('ok');
    $(`[data-row="${sid}"]`).textContent = n1(rowAvg(sid));
    const col = $(`[data-col="${aid}"]`);
    col.firstChild.textContent = n1(colAvg(aid));
  } catch (ex) {
    input.classList.add('bad');
    input.title = ex.message;
    toast(ex.message);
  }
}

load();

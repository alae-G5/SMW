// Import one test's scores from an Excel or CSV file.
// The browser reads the file (SheetJS); the server checks every row again.
import { $, api, esc, mountShell, toast, icon } from './core.js';

await mountShell('import');
const overview = await api('/api/teacher/overview');
const today = new Date().toISOString().slice(0, 10);
let roster = [];
let rows = [];

$('#app').innerHTML = `
  <header class="page-head">
    <div><h1>Import grades</h1><p class="muted">Bring in one test from an Excel or CSV file. You'll see a preview before anything is saved.</p></div>
  </header>
  <div class="dash" style="align-items:start">
    <form class="panel form span-5" id="meta" novalidate>
      <h2>The test</h2>
      <label class="field"><span>Class</span><select class="input" name="classId">${overview.classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Subject</span><select class="input" name="subjectId">${overview.subjects.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Test name</span><input class="input" name="title" placeholder="Test: Probability" maxlength="80"></label>
      <div class="grid-2">
        <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${today}"></label>
        <label class="field"><span>Scored out of</span><input class="input" type="number" name="max" value="20" min="1" max="1000"></label>
      </div>
      <button type="button" class="btn ghost small" id="template">${icon('download')}Download class template</button>
      <p class="faint">The template lists every student in the class with their ID. Fill in the Score column and upload it.</p>
    </form>
    <section class="panel span-7">
      <h2>The file</h2>
      <label class="upload-drop" id="drop">
        <input type="file" id="file" accept=".xlsx,.xls,.csv" class="sr-only">
        <span>${icon('upload')}</span>
        <b>Choose an Excel or CSV file</b>
        <span class="faint">Needs a "Student ID" or "Name" column, and a "Score" column.</span>
      </label>
      <div id="preview" style="margin-top:18px"></div>
    </section>
  </div>`;

const meta = $('#meta');

async function loadRoster() {
  const d = await api(`/api/teacher/class/${meta.classId.value}`);
  roster = d.students;
  if (rows.length) renderPreview();
}
meta.classId.addEventListener('change', loadRoster);
await loadRoster();

$('#template').onclick = () => {
  if (!window.XLSX) return toast('The spreadsheet tool is still loading. Try again in a second.');
  const cls = overview.classes.find((c) => String(c.id) === meta.classId.value);
  const ws = XLSX.utils.json_to_sheet(roster.map((s) => ({ 'Student ID': s.code, Name: s.name, Score: '' })));
  ws['!cols'] = [{ wch: 12 }, { wch: 26 }, { wch: 8 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `Class ${cls.name}`);
  XLSX.writeFile(wb, `classbook-${cls.name}-template.xlsx`);
};

const pickKey = (keys, words) => keys.find((k) => words.some((w) => k.toLowerCase().replace(/[^a-z]/g, '') === w));

$('#file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!window.XLSX) return toast('The spreadsheet tool is still loading. Try again in a second.');
  try {
    const wb = XLSX.read(await file.arrayBuffer());
    const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' });
    if (!json.length) throw new Error('empty');
    const keys = Object.keys(json[0]);
    const idKey = pickKey(keys, ['studentid', 'id', 'code', 'studentcode']);
    const nameKey = pickKey(keys, ['name', 'student', 'fullname', 'studentname']);
    const scoreKey = pickKey(keys, ['score', 'grade', 'mark', 'note', 'result', 'points']);
    if (!scoreKey || (!idKey && !nameKey)) {
      $('#preview').innerHTML = `<p class="error">Couldn't find the columns. The first row must have "Student ID" or "Name", and "Score". Found: ${esc(keys.join(', '))}.</p>`;
      rows = [];
      return;
    }
    rows = json.map((r) => ({ code: idKey ? String(r[idKey]).trim() : '', name: nameKey ? String(r[nameKey]).trim() : '', score: r[scoreKey] }))
      .filter((r) => r.code || r.name);
    $('#drop b').textContent = file.name;
    renderPreview();
  } catch {
    $('#preview').innerHTML = '<p class="error">That file couldn\'t be read. Save it as .xlsx or .csv and try again.</p>';
  }
});

function match(r) {
  return roster.find((s) => r.code && s.code.toUpperCase() === r.code.toUpperCase())
    || roster.find((s) => r.name && s.name.toLowerCase() === r.name.toLowerCase());
}

function renderPreview() {
  const max = Number(meta.max.value) || 20;
  const checked = rows.map((r) => {
    const s = match(r);
    const n = Number(String(r.score).replace(',', '.'));
    const problem = !s ? 'Not in this class' : r.score === '' ? 'No score' : !Number.isFinite(n) || n < 0 || n > max ? `Must be 0–${max}` : '';
    return { ...r, student: s, problem };
  });
  const good = checked.filter((r) => !r.problem).length;
  $('#preview').innerHTML = `
    <p style="margin-bottom:12px"><b>${good}</b> of ${checked.length} rows are ready.${checked.length - good ? ` ${checked.length - good} will be skipped.` : ''}</p>
    <div style="max-height:360px;overflow:auto;border:1px solid var(--rule);border-radius:var(--r-md)">
      <table class="simple">
        <thead><tr><th>Student</th><th>Score</th><th></th></tr></thead>
        <tbody>${checked.map((r) => `<tr>
          <td>${esc(r.student ? `${r.student.name} (${r.student.code})` : r.name || r.code)}</td>
          <td>${esc(r.score)}</td>
          <td>${r.problem ? `<span class="tag red">${esc(r.problem)}</span>` : '<span class="tag green">Ready</span>'}</td>
        </tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="row" style="margin-top:16px"><button class="btn" id="go" ${good ? '' : 'disabled'}>Import ${good} grade${good === 1 ? '' : 's'}</button></div>`;
  $('#go')?.addEventListener('click', doImport);
}

meta.max.addEventListener('input', () => rows.length && renderPreview());

async function doImport() {
  const btn = $('#go');
  btn.disabled = true;
  try {
    const r = await api('/api/teacher/import', {
      method: 'POST',
      body: {
        classId: meta.classId.value, subjectId: meta.subjectId.value, title: meta.title.value,
        date: meta.date.value, max: meta.max.value, rows,
      },
    });
    $('#preview').innerHTML = `<div class="panel" style="background:var(--mint);border-color:var(--mint)">
      <h3>Imported ${r.imported} grades</h3>
      <p class="muted" style="margin:6px 0 14px">${r.skipped.length ? `${r.skipped.length} rows were skipped.` : 'Every row was imported.'} Students can see them now.</p>
      <a class="btn small" href="/teacher/class/${meta.classId.value}?subject=${meta.subjectId.value}">Open gradebook</a>
    </div>`;
    rows = [];
    $('#file').value = '';
  } catch (ex) {
    toast(ex.message);
    btn.disabled = false;
  }
}

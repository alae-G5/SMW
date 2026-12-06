// Teachers post homework with a due date and see how many students finished it.
import { $, $$, api, esc, mountShell, toast, fmtDate } from './core.js';

await mountShell('homework');
let classId = Number(new URLSearchParams(location.search).get('class')) || null;
const tomorrow = new Date(Date.now() + 864e5);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dueLabel = (n) => (n < 0 ? `${-n} day${n === -1 ? '' : 's'} late` : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`);

async function load() {
  const d = await api(`/api/teacher/homework${classId ? `?class=${classId}` : ''}`);
  classId = d.classId;
  $('#app').innerHTML = `
    <header class="page-head">
      <div><h1>Homework</h1><p class="muted">Students and parents see it on their home page and tick it off when it’s done.</p></div>
      <select class="input" id="cls" aria-label="Class" style="width:auto">${d.classes.map((c) => `<option value="${c.id}" ${c.id === d.classId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    </header>
    <div class="dash" style="align-items:start">
      <form class="panel form span-5" id="post" novalidate>
        <h2>Post homework for ${esc(d.classes.find((c) => c.id === d.classId)?.name || '')}</h2>
        ${d.subjects.length ? `
        <label class="field"><span>Subject</span><select class="input" name="subjectId">${d.subjects.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Title</span><input class="input" name="title" maxlength="100" placeholder="Exercises 4–8, page 52"></label>
        <label class="field"><span>Details <small>(optional)</small></span><textarea class="input" name="details" maxlength="1000" placeholder="Show your working. Bring it on paper."></textarea></label>
        <label class="field"><span>Due date</span><input class="input" type="date" name="dueDate" value="${ymd(tomorrow)}" min="${ymd(new Date())}"></label>
        <p class="error" role="alert" hidden></p>
        <div><button class="btn" type="submit">Post homework</button></div>` : '<p class="empty">You don’t have any subjects yet. Ask the head teacher.</p>'}
      </form>
      <section class="panel span-7">
        <div class="panel-head"><h2>Posted homework</h2></div>
        ${d.items.length ? `<ul class="list">${d.items.map((h) => {
          const pct = h.total ? Math.round((h.done / h.total) * 100) : 0;
          return `<li style="align-items:flex-start">
            <div class="grow">
              <p style="font-weight:600">${esc(h.title)}</p>
              <p class="faint">${esc(h.subject)} · ${esc(h.by)} · due ${fmtDate(h.dueDate, { weekday: 'short', day: 'numeric', month: 'short' })}</p>
              ${h.details ? `<p class="muted" style="font-size:.92rem;margin-top:4px;white-space:pre-line">${esc(h.details)}</p>` : ''}
              <div class="row" style="margin-top:10px;gap:12px;flex-wrap:nowrap">
                <div class="bar" style="flex:1"><i style="width:${pct}%"></i></div>
                <span class="faint" style="white-space:nowrap">${h.done} of ${h.total} done</span>
              </div>
            </div>
            <span class="tag ${h.inDays < 0 ? '' : h.inDays <= 1 ? 'amber' : 'green'}">${h.inDays < 0 ? 'Finished' : dueLabel(h.inDays)}</span>
            ${h.canDelete ? `<button class="link-btn" data-del="${h.id}" style="color:var(--ink-3)">Delete</button>` : ''}
          </li>`;
        }).join('')}</ul>` : '<p class="empty">No homework for this class yet.</p>'}
      </section>
    </div>`;

  $('#cls').onchange = (e) => { classId = Number(e.target.value); history.replaceState(null, '', `?class=${classId}`); load(); };
  $('#post').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target;
    const err = $('.error', f);
    try {
      await api('/api/teacher/homework', { method: 'POST', body: { classId, subjectId: f.subjectId.value, title: f.title.value, details: f.details.value, dueDate: f.dueDate.value } });
      toast('Homework posted. Students can see it now.');
      load();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
  };
  $$('[data-del]').forEach((b) => b.onclick = async () => {
    if (!confirm('Delete this homework? Students will no longer see it.')) return;
    try { await api(`/api/teacher/homework/${b.dataset.del}`, { method: 'DELETE' }); toast('Homework deleted.'); load(); } catch (ex) { toast(ex.message); }
  });
}
load();

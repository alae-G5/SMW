import { $, api, mountShell } from './core.js';
import { homeworkList, bindHomework } from './homework-view.js';

await mountShell('homework');

async function load() {
  const { items } = await api('/api/me/homework');
  const todo = items.filter((h) => !h.done);
  const done = items.filter((h) => h.done);
  const late = todo.filter((h) => h.inDays < 0).length;
  $('#app').innerHTML = `
    <header class="page-head">
      <div><h1>Homework</h1><p class="muted">${todo.length ? `${todo.length} to do${late ? `, ${late} late` : ''}.` : 'All done. 🎉'} Tick it off when you finish.</p></div>
    </header>
    <div class="dash" style="align-items:start">
      <section class="panel span-7"><div class="panel-head"><h2>To do</h2></div>${homeworkList(todo, { details: true })}</section>
      <section class="panel span-5"><div class="panel-head"><h2>Done</h2><span class="faint">Last 30 days</span></div>${done.length ? homeworkList(done) : '<p class="empty">Nothing ticked off yet.</p>'}</section>
    </div>`;
  bindHomework($('#app'), load);
}
load();
